<?php

require_once __DIR__ . '/_lib/cors.php';
apply_cors('GET,POST,PUT,DELETE,OPTIONS', 'Content-Type, X-Role, X-User-Id');

require_once __DIR__ . '/_lib/db.php';
require_once __DIR__ . '/_lib/response.php';
require_once __DIR__ . '/_lib/auth.php';
require_once __DIR__ . '/_lib/eventos.php';

const MAX_OCORRENCIAS_EVENTO = 500;

function build_event_card_payload(array $body): string
{
    $midias = $body['midias'] ?? [];
    if (!is_array($midias)) {
        $midias = [];
    }

    $midias = array_values(array_filter(array_map(static function ($midia) {
        $valor = trim((string)$midia);
        return $valor === '' ? null : $valor;
    }, $midias)));

    $capa = trim((string)($body['capa'] ?? ''));
    if ($capa !== '' && !in_array($capa, $midias, true)) {
        $capa = '';
    }

    return json_encode([
        'midias' => $midias,
        'capa' => $capa,
    ], JSON_UNESCAPED_UNICODE);
}

/**
 * @return array<int, string> id => nome
 */
function mapa_nomes(PDO $pdo, string $tabela): array
{
    if (!in_array($tabela, ['cadastro_local', 'sala', 'areacurso', 'projeto_extensao'], true)) {
        return [];
    }
    $mapa = [];
    foreach ($pdo->query("SELECT id, nome FROM {$tabela}")->fetchAll() as $row) {
        $mapa[(int)$row['id']] = (string)$row['nome'];
    }
    return $mapa;
}

function parse_data_hora($valor): ?string
{
    $texto = trim((string)$valor);
    if ($texto === '') {
        return null;
    }
    $ts = strtotime($texto);
    return $ts === false ? null : date('Y-m-d H:i:s', $ts);
}

function formatar_data_hora(string $valor): string
{
    return date('d/m/Y H:i', strtotime($valor));
}

/**
 * Valida o corpo do POST/PUT e devolve os dados prontos para gravar.
 */
function ler_payload_evento(PDO $pdo, array $body): array
{
    $nome = trim((string)($body['nome'] ?? ''));
    if ($nome === '') {
        json_response(['message' => 'Campo obrigatório: nome'], 422);
    }

    $locais = mapa_nomes($pdo, 'cadastro_local');
    $salas = mapa_nomes($pdo, 'sala');

    $ocorrenciasBody = is_array($body['ocorrencias'] ?? null) ? $body['ocorrencias'] : [];
    if (count($ocorrenciasBody) === 0) {
        json_response(['message' => 'Informe pelo menos um horário para o evento.'], 422);
    }
    if (count($ocorrenciasBody) > MAX_OCORRENCIAS_EVENTO) {
        json_response(['message' => 'Limite de ' . MAX_OCORRENCIAS_EVENTO . ' horários por evento.'], 422);
    }

    $ocorrencias = [];
    foreach ($ocorrenciasBody as $i => $item) {
        $item = is_array($item) ? $item : [];
        $linha = $i + 1;
        $inicio = parse_data_hora($item['inicio'] ?? '');
        $fim = parse_data_hora($item['fim'] ?? '');
        if ($inicio === null || $fim === null) {
            json_response(['message' => "Horário {$linha}: informe data, hora de início e hora de fim."], 422);
        }
        if (strtotime($fim) <= strtotime($inicio)) {
            json_response(['message' => "Horário {$linha}: a hora de fim deve ser depois do início."], 422);
        }
        $idlocal = (int)($item['idlocal'] ?? 0);
        $idlocal = isset($locais[$idlocal]) ? $idlocal : null;
        $idsala = (int)($item['idsala'] ?? 0);
        $idsala = $idlocal !== null && isset($salas[$idsala]) ? $idsala : null;
        $ocorrencias[] = ['inicio' => $inicio, 'fim' => $fim, 'idlocal' => $idlocal, 'idsala' => $idsala];
    }
    usort($ocorrencias, static fn (array $a, array $b): int => strcmp($a['inicio'], $b['inicio']));

    // Sobreposicao entre horarios do proprio evento no mesmo local/sala.
    $n = count($ocorrencias);
    for ($a = 0; $a < $n; $a++) {
        for ($b = $a + 1; $b < $n; $b++) {
            $oa = $ocorrencias[$a];
            $ob = $ocorrencias[$b];
            if ($ob['inicio'] >= $oa['fim']) {
                break; // ordenado por inicio: nenhuma outra sobrepoe $oa
            }
            if ($oa['idlocal'] !== null && $oa['idlocal'] === $ob['idlocal'] && $oa['idsala'] === $ob['idsala']) {
                json_response([
                    'message' => 'Há horários sobrepostos no próprio evento no mesmo local: ' . formatar_data_hora($ob['inicio']) . '.',
                ], 422);
            }
        }
    }

    $areasValidas = mapa_nomes($pdo, 'areacurso');
    $areas = [];
    foreach ((is_array($body['areas'] ?? null) ? $body['areas'] : []) as $idArea) {
        $idArea = (int)$idArea;
        if (isset($areasValidas[$idArea]) && !in_array($idArea, $areas, true)) {
            $areas[] = $idArea;
        }
    }

    $professores = [];
    $nomesVistos = [];
    foreach ((is_array($body['professores'] ?? null) ? $body['professores'] : []) as $prof) {
        $prof = is_array($prof) ? $prof : ['nome' => $prof];
        $nomeProf = mb_substr(trim((string)($prof['nome'] ?? '')), 0, 180);
        $chave = mb_strtolower($nomeProf);
        if ($nomeProf === '' || isset($nomesVistos[$chave])) {
            continue;
        }
        $nomesVistos[$chave] = true;
        $idUsuarioProf = (int)($prof['idusuario'] ?? 0);
        $professores[] = ['nome' => $nomeProf, 'idusuario' => $idUsuarioProf > 0 ? $idUsuarioProf : null];
    }
    if (count($professores) > 0) {
        // Descarta vinculos com usuarios inexistentes (mantem o nome digitado).
        $idsUsuarios = array_values(array_filter(array_column($professores, 'idusuario')));
        if (count($idsUsuarios) > 0) {
            $stmt = $pdo->prepare('SELECT id FROM usuario WHERE id = ANY(CAST(:ids AS INT[]))');
            $stmt->execute([':ids' => eventos_ids_pg_array($idsUsuarios)]);
            $existentes = array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
            foreach ($professores as &$prof) {
                if ($prof['idusuario'] !== null && !in_array($prof['idusuario'], $existentes, true)) {
                    $prof['idusuario'] = null;
                }
            }
            unset($prof);
        }
    }

    $idProjeto = (int)($body['idprojetoextensao'] ?? 0);
    $idProjeto = isset(mapa_nomes($pdo, 'projeto_extensao')[$idProjeto]) ? $idProjeto : null;

    $publicoAlvo = mb_substr(trim((string)($body['publicoalvo'] ?? '')), 0, 255);
    $relatorio = trim((string)($body['relatorioqualitativo'] ?? ''));
    $cargaHoraria = isset($body['cargahoraria']) && $body['cargahoraria'] !== '' && $body['cargahoraria'] !== null
        ? max(0, (float)$body['cargahoraria'])
        : null;

    $primeira = $ocorrencias[0];

    return [
        'nome' => $nome,
        'ocorrencias' => $ocorrencias,
        'areas' => $areas,
        'professores' => $professores,
        'campos' => [
            // Resumo (primeira ocorrencia/area) mantido em evento para compatibilidade.
            ':nome' => $nome,
            ':data' => $primeira['inicio'],
            ':local' => $primeira['idlocal'] !== null ? $locais[$primeira['idlocal']] : '',
            ':sala' => $primeira['idsala'] !== null ? $salas[$primeira['idsala']] : '',
            ':idareacurso' => $areas[0] ?? null,
            ':qtdparticipantes' => max(0, (int)($body['qtdparticipantes'] ?? 0)),
            ':card' => build_event_card_payload($body),
            ':publicoalvo' => $publicoAlvo === '' ? null : $publicoAlvo,
            ':cargahoraria' => $cargaHoraria,
            ':qtdprofessores' => count($professores),
            ':relatorioqualitativo' => $relatorio === '' ? null : $relatorio,
            ':idprojetoextensao' => $idProjeto,
        ],
        'locais' => $locais,
        'salas' => $salas,
    ];
}

/**
 * Conflito: mesmo local e mesma sala com horarios sobrepostos em outro evento.
 * Eventos antigos sem hora de fim conflitam apenas no mesmo horario de inicio.
 */
function validar_conflitos(PDO $pdo, array $dados, ?int $ignorarId = null): void
{
    $filtroId = $ignorarId !== null ? ' AND o.idevento <> :id' : '';
    $stmt = $pdo->prepare("
        SELECT e.nome, o.inicio
        FROM evento_ocorrencia o
        JOIN evento e ON e.id = o.idevento
        WHERE o.idlocal = :idlocal
          AND o.idsala IS NOT DISTINCT FROM CAST(:idsala AS INT)
          AND (o.inicio = :inicio OR (o.inicio < :fim AND COALESCE(o.fim, o.inicio) > :inicio))
          {$filtroId}
        LIMIT 1
    ");

    foreach ($dados['ocorrencias'] as $oc) {
        if ($oc['idlocal'] === null) {
            continue; // sem local definido: nao ha conflito de espaco fisico
        }
        $params = [
            ':idlocal' => $oc['idlocal'],
            ':idsala' => $oc['idsala'],
            ':inicio' => $oc['inicio'],
            ':fim' => $oc['fim'],
        ];
        if ($ignorarId !== null) {
            $params[':id'] = $ignorarId;
        }
        $stmt->execute($params);
        $conflito = $stmt->fetch();
        if ($conflito) {
            $lugar = $dados['locais'][$oc['idlocal']];
            if ($oc['idsala'] !== null) {
                $lugar .= ' / sala ' . $dados['salas'][$oc['idsala']];
            }
            json_response([
                'message' => 'Conflito detectado: em ' . formatar_data_hora($oc['inicio']) . " o local \"{$lugar}\" já está ocupado pelo evento \"{$conflito['nome']}\".",
            ], 409);
        }
    }
}

function gravar_relacoes(PDO $pdo, int $idEvento, array $dados): void
{
    foreach (['evento_ocorrencia', 'evento_area', 'evento_professor'] as $tabela) {
        $pdo->prepare("DELETE FROM {$tabela} WHERE idevento = :id")->execute([':id' => $idEvento]);
    }

    $stmt = $pdo->prepare('INSERT INTO evento_ocorrencia (idevento, inicio, fim, idlocal, idsala) VALUES (:id, :inicio, :fim, :idlocal, :idsala)');
    foreach ($dados['ocorrencias'] as $oc) {
        $stmt->execute([':id' => $idEvento, ':inicio' => $oc['inicio'], ':fim' => $oc['fim'], ':idlocal' => $oc['idlocal'], ':idsala' => $oc['idsala']]);
    }

    $stmt = $pdo->prepare('INSERT INTO evento_area (idevento, idareacurso) VALUES (:id, :idarea)');
    foreach ($dados['areas'] as $idArea) {
        $stmt->execute([':id' => $idEvento, ':idarea' => $idArea]);
    }

    $stmt = $pdo->prepare('INSERT INTO evento_professor (idevento, nome, idusuario) VALUES (:id, :nome, :idusuario)');
    foreach ($dados['professores'] as $prof) {
        $stmt->execute([':id' => $idEvento, ':nome' => $prof['nome'], ':idusuario' => $prof['idusuario']]);
    }
}

function buscar_evento(PDO $pdo, int $id): array
{
    $stmt = $pdo->prepare(eventos_sql_select() . ' WHERE e.id = :id');
    $stmt->execute([':id' => $id]);
    return eventos_anexar_relacoes($pdo, [$stmt->fetch()])[0];
}

try {
    $pdo = db();
    $auth = require_authenticated();
    $role = $auth['role'];
    $userId = $auth['user_id'];

    eventos_exigir_schema($pdo);

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->query(eventos_sql_select() . ' ORDER BY e.id DESC LIMIT 200');
        json_response(['data' => eventos_anexar_relacoes($pdo, $stmt->fetchAll())]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $dados = ler_payload_evento($pdo, read_json_body());
        validar_conflitos($pdo, $dados);

        $pdo->beginTransaction();
        $stmt = $pdo->prepare('
            INSERT INTO evento (nome, data, "local", sala, qtdparticipantes, card, idusuario, idareacurso, publicoalvo,
                                cargahoraria, qtdprofessores, relatorioqualitativo, idprojetoextensao, dtcadastro)
            VALUES (:nome, :data, :local, :sala, :qtdparticipantes, :card, :idusuario, :idareacurso, :publicoalvo,
                    :cargahoraria, :qtdprofessores, :relatorioqualitativo, :idprojetoextensao, NOW())
            RETURNING id
        ');
        $stmt->execute($dados['campos'] + [':idusuario' => $userId]);
        $novoId = (int)$stmt->fetchColumn();
        gravar_relacoes($pdo, $novoId, $dados);
        $pdo->commit();

        json_response(['message' => 'Evento cadastrado com sucesso.', 'data' => buscar_evento($pdo, $novoId)], 201);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
        $body = read_json_body();
        $id = (int)($body['id'] ?? 0);
        if ($id <= 0) {
            json_response(['message' => 'Informe o id do evento.'], 422);
        }

        $stmtEvento = $pdo->prepare('SELECT idusuario FROM evento WHERE id = :id');
        $stmtEvento->execute([':id' => $id]);
        $evento = $stmtEvento->fetch();
        if (!$evento) {
            json_response(['message' => 'Evento não encontrado.'], 404);
        }
        if (!is_coordinator($role) && (int)$evento['idusuario'] !== $userId) {
            json_response(['message' => 'Sem permissão para alterar este evento.'], 403);
        }

        $dados = ler_payload_evento($pdo, $body);
        validar_conflitos($pdo, $dados, $id);

        $pdo->beginTransaction();
        $stmt = $pdo->prepare('
            UPDATE evento
            SET nome = :nome,
                data = :data,
                "local" = :local,
                sala = :sala,
                qtdparticipantes = :qtdparticipantes,
                card = :card,
                idareacurso = :idareacurso,
                publicoalvo = :publicoalvo,
                cargahoraria = :cargahoraria,
                qtdprofessores = :qtdprofessores,
                relatorioqualitativo = :relatorioqualitativo,
                idprojetoextensao = :idprojetoextensao
            WHERE id = :id
        ');
        $stmt->execute($dados['campos'] + [':id' => $id]);
        gravar_relacoes($pdo, $id, $dados);
        $pdo->commit();

        json_response(['message' => 'Evento atualizado com sucesso.', 'data' => buscar_evento($pdo, $id)]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        if (!is_coordinator($role)) {
            json_response(['message' => 'Somente coordenador pode excluir eventos.'], 403);
        }
        $id = (int)($_GET['id'] ?? 0);
        if ($id <= 0) {
            json_response(['message' => 'Informe o id do evento.'], 422);
        }

        // Ocorrencias, areas e professores saem por ON DELETE CASCADE.
        $stmt = $pdo->prepare('DELETE FROM eventoevidencia WHERE idevento = :id');
        $stmt->execute([':id' => $id]);
        try {
            $stmt = $pdo->prepare('DELETE FROM eventopublicoalvo WHERE idevento = :id');
            $stmt->execute([':id' => $id]);
        } catch (Throwable $e) {
            // ignora caso a tabela legada nao exista
        }
        $stmt = $pdo->prepare('DELETE FROM evento WHERE id = :id');
        $stmt->execute([':id' => $id]);
        json_response(['message' => 'Evento excluído com sucesso.']);
    }

    json_response(['message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    json_response(['message' => 'Erro interno.', 'detail' => $e->getMessage()], 500);
}
