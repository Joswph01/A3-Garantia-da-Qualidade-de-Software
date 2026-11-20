<?php

declare(strict_types=1);

/**
 * Agenda publica (somente leitura) para a tela de eventos da TV.
 * GET /api/agenda.php?inicio=AAAA-MM-DD&fim=AAAA-MM-DD
 * Devolve uma entrada por horario (ocorrencia) dentro do intervalo, sem dados internos.
 */

require_once __DIR__ . '/_lib/cors.php';
apply_cors('GET,OPTIONS', 'Content-Type');

require_once __DIR__ . '/_lib/db.php';
require_once __DIR__ . '/_lib/response.php';
require_once __DIR__ . '/_lib/eventos.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    json_response(['message' => 'Método não permitido.'], 405);
}

function agenda_data_param(string $nome, string $padrao): string
{
    $valor = trim((string)($_GET[$nome] ?? ''));
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor) && strtotime($valor) !== false ? $valor : $padrao;
}

/**
 * Capa do evento: a capa escolhida se for imagem, senao a primeira imagem das midias.
 */
function agenda_imagem(?string $card): string
{
    $dados = json_decode((string)$card, true);
    if (!is_array($dados)) {
        return '';
    }
    $midias = array_key_exists('midias', $dados) ? $dados['midias'] : $dados;
    $midias = is_array($midias) ? array_values(array_filter($midias, 'is_string')) : [];
    $ehImagem = static fn (string $url): bool =>
        !preg_match('/[?&]kind=video|\.(mp4|mov|avi|mkv|webm)(\?|$)/i', $url);

    $capa = is_string($dados['capa'] ?? null) ? $dados['capa'] : '';
    if ($capa !== '' && $ehImagem($capa)) {
        return $capa;
    }
    foreach ($midias as $url) {
        if ($ehImagem($url)) {
            return $url;
        }
    }
    return '';
}

try {
    $segunda = date('Y-m-d', strtotime('monday this week'));
    $inicio = agenda_data_param('inicio', $segunda);
    $fim = agenda_data_param('fim', date('Y-m-d', strtotime($segunda . ' +6 days')));
    if (strtotime($fim) < strtotime($inicio) || strtotime($fim) - strtotime($inicio) > 31 * 86400) {
        json_response(['message' => 'Intervalo inválido (máximo de 31 dias).'], 422);
    }

    $pdo = db();
    eventos_exigir_schema($pdo);

    $stmt = $pdo->prepare('
        SELECT o.id AS idocorrencia, o.inicio, o.fim,
               COALESCE(l.nome, \'\') AS local, COALESCE(s.nome, \'\') AS sala,
               e.id, e.nome, e.card, e.publicoalvo, pe.nome AS projeto_nome
        FROM evento_ocorrencia o
        JOIN evento e ON e.id = o.idevento
        LEFT JOIN cadastro_local l ON l.id = o.idlocal
        LEFT JOIN sala s ON s.id = o.idsala
        LEFT JOIN projeto_extensao pe ON pe.id = e.idprojetoextensao
        WHERE o.inicio >= CAST(:inicio AS DATE)
          AND o.inicio < CAST(:fim AS DATE) + 1
        ORDER BY o.inicio ASC, o.id ASC
    ');
    $stmt->execute([':inicio' => $inicio, ':fim' => $fim]);
    $linhas = $stmt->fetchAll();

    // Areas e professores de todos os eventos de uma vez
    $areas = [];
    $professores = [];
    if ($linhas !== []) {
        $ids = eventos_ids_pg_array(array_unique(array_map(static fn (array $r): int => (int)$r['id'], $linhas)));

        $q = $pdo->prepare('
            SELECT ea.idevento, a.nome
            FROM evento_area ea
            JOIN areacurso a ON a.id = ea.idareacurso
            WHERE ea.idevento = ANY(CAST(:ids AS INT[]))
            ORDER BY a.nome ASC
        ');
        $q->execute([':ids' => $ids]);
        foreach ($q->fetchAll() as $row) {
            $areas[(int)$row['idevento']][] = (string)$row['nome'];
        }

        $q = $pdo->prepare('
            SELECT idevento, nome
            FROM evento_professor
            WHERE idevento = ANY(CAST(:ids AS INT[]))
            ORDER BY id ASC
        ');
        $q->execute([':ids' => $ids]);
        foreach ($q->fetchAll() as $row) {
            $professores[(int)$row['idevento']][] = ['nome' => (string)$row['nome'], 'cargo' => 'Professor(a)'];
        }
    }

    $eventos = array_map(static function (array $r) use ($areas, $professores): array {
        $id = (int)$r['id'];
        $publico = trim((string)($r['publicoalvo'] ?? ''));
        // Na TV a sala aparece em destaque e o local (predio/campus) como detalhe
        $local = trim((string)$r['local']);
        $sala = trim((string)$r['sala']);
        if ($sala !== '' && ctype_digit($sala)) {
            $sala = 'Sala ' . $sala;
        }
        return [
            'id' => $id . '-' . (int)$r['idocorrencia'],
            'idevento' => $id,
            'titulo' => (string)$r['nome'],
            'subtitulo' => (string)($r['projeto_nome'] ?? ''),
            'descricao' => $publico !== '' ? 'Público-alvo: ' . $publico : '',
            'inicio' => (string)$r['inicio'],
            'fim' => $r['fim'] !== null ? (string)$r['fim'] : null,
            'local' => $sala !== '' ? $sala : ($local !== '' ? $local : 'A definir'),
            'local_detalhe' => $sala !== '' ? $local : '',
            'curso' => implode(', ', $areas[$id] ?? []),
            'imagem' => agenda_imagem($r['card']),
            'palestrantes' => $professores[$id] ?? [],
        ];
    }, $linhas);

    json_response(['inicio' => $inicio, 'fim' => $fim, 'data' => $eventos]);
} catch (Throwable $e) {
    json_response(['message' => 'Erro interno.', 'detail' => $e->getMessage()], 500);
}
