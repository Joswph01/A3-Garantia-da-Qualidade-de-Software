<?php

require_once __DIR__ . '/_lib/cors.php';
apply_cors('GET,PUT,DELETE,OPTIONS', 'Content-Type, X-Role, X-User-Id');

require_once __DIR__ . '/_lib/db.php';
require_once __DIR__ . '/_lib/response.php';
require_once __DIR__ . '/_lib/auth.php';
require_once __DIR__ . '/_lib/eventos.php';

function parse_date_param(?string $value, bool $endOfDay = false): ?string
{
    if ($value === null || trim($value) === '') {
        return null;
    }
    $dt = DateTime::createFromFormat('Y-m-d', trim($value));
    if (!$dt) {
        json_response(['message' => 'Data invalida. Use o formato YYYY-MM-DD.'], 422);
    }
    if ($endOfDay) {
        $dt->setTime(23, 59, 59);
    } else {
        $dt->setTime(0, 0, 0);
    }
    return $dt->format('Y-m-d H:i:s');
}

/**
 * Filtros comuns (alias "e"): periodo pelas ocorrencias, projeto de extensao e dono (professor).
 * Um evento entra no periodo se tiver pelo menos um horario dentro dele.
 */
function build_report_filter_sql(?string $startDate, ?string $endDate, ?int $idProjeto, ?int $idUsuario): array
{
    $parts = [];
    $params = [];
    if ($startDate !== null || $endDate !== null) {
        $ocParts = ['o.idevento = e.id'];
        if ($startDate !== null) {
            $ocParts[] = 'o.inicio >= :start_date';
            $params[':start_date'] = $startDate;
        }
        if ($endDate !== null) {
            $ocParts[] = 'o.inicio <= :end_date';
            $params[':end_date'] = $endDate;
        }
        $parts[] = 'EXISTS (SELECT 1 FROM evento_ocorrencia o WHERE ' . implode(' AND ', $ocParts) . ')';
    }
    if ($idProjeto !== null) {
        $parts[] = 'e.idprojetoextensao = :idprojeto';
        $params[':idprojeto'] = $idProjeto;
    }
    if ($idUsuario !== null) {
        $parts[] = 'e.idusuario = :idusuario';
        $params[':idusuario'] = $idUsuario;
    }
    $sql = count($parts) > 0 ? ' AND ' . implode(' AND ', $parts) : '';
    return ['sql' => $sql, 'params' => $params];
}

function get_report_data(PDO $pdo, string $role, int $userId, ?string $startDate, ?string $endDate, ?int $idProjeto): array
{
    $coordenador = is_coordinator($role);
    $filtro = build_report_filter_sql($startDate, $endDate, $idProjeto, $coordenador ? null : $userId);
    $where = ' WHERE 1=1' . $filtro['sql'];
    $params = $filtro['params'];

    $stmt = $pdo->prepare('
        SELECT COUNT(*) AS total, COALESCE(SUM(e.qtdparticipantes), 0) AS participantes,
               COALESCE(AVG(e.qtdparticipantes), 0) AS media
        FROM evento e' . $where
    );
    $stmt->execute($params);
    $totais = $stmt->fetch();

    $stmtEvid = $pdo->prepare('SELECT COUNT(*) FROM eventoevidencia ee JOIN evento e ON e.id = ee.idevento' . $where);
    $stmtEvid->execute($params);

    $stmtEventos = $pdo->prepare(eventos_sql_select() . $where . ' ORDER BY e.data ASC LIMIT 500');
    $stmtEventos->execute($params);

    return [
        'total_eventos' => (int)$totais['total'],
        'total_usuarios' => $coordenador ? (int)$pdo->query('SELECT COUNT(*) FROM usuario')->fetchColumn() : 0,
        'total_evidencias' => (int)$stmtEvid->fetchColumn(),
        'total_participantes' => (int)$totais['participantes'],
        'media_participantes' => round((float)$totais['media'], 2),
        'eventos' => eventos_anexar_relacoes($pdo, $stmtEventos->fetchAll()),
    ];
}

if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'PUT', 'DELETE'], true)) {
    json_response(['message' => 'Metodo nao permitido.'], 405);
}

try {
    $auth = require_authenticated();
    $role = $auth['role'];
    $userId = $auth['user_id'];
    $pdo = db();
    eventos_exigir_schema($pdo);

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $startDate = parse_date_param(isset($_GET['start_date']) ? (string)$_GET['start_date'] : null, false);
        $endDate = parse_date_param(isset($_GET['end_date']) ? (string)$_GET['end_date'] : null, true);
        if ($startDate !== null && $endDate !== null && strtotime($startDate) > strtotime($endDate)) {
            json_response(['message' => 'Data inicial nao pode ser maior que a data final.'], 422);
        }
        $idProjeto = (int)($_GET['idprojetoextensao'] ?? 0);
        $report = get_report_data($pdo, $role, $userId, $startDate, $endDate, $idProjeto > 0 ? $idProjeto : null);

        json_response([
            'data' => [
                'total_eventos' => $report['total_eventos'],
                'total_usuarios' => $report['total_usuarios'],
                'total_evidencias' => $report['total_evidencias'],
                'total_participantes' => $report['total_participantes'],
                'media_participantes' => $report['media_participantes'],
                'eventos' => $report['eventos'],
            ]
        ]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
        require_coordinator();
        $body = read_json_body();
        $id = (int)($body['id'] ?? 0);
        if ($id <= 0) {
            json_response(['message' => 'Informe o id do evento.'], 422);
        }
        if (trim((string)($body['nome'] ?? '')) === '') {
            json_response(['message' => 'Informe o nome do evento.'], 422);
        }

        // Datas, horarios e locais sao editados na tela de Eventos (ocorrencias).
        $stmt = $pdo->prepare('UPDATE evento SET nome = :nome, qtdparticipantes = :qtdparticipantes WHERE id = :id');
        $stmt->execute([
            ':id' => $id,
            ':nome' => trim((string)($body['nome'] ?? '')),
            ':qtdparticipantes' => max(0, (int)($body['qtdparticipantes'] ?? 0)),
        ]);
        json_response(['message' => 'Relatorio atualizado com sucesso.']);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        require_coordinator();
        $id = (int)($_GET['id'] ?? 0);
        if ($id <= 0) {
            json_response(['message' => 'Informe o id do evento.'], 422);
        }
        $stmt = $pdo->prepare('DELETE FROM eventoevidencia WHERE idevento = :id');
        $stmt->execute([':id' => $id]);
        $stmt = $pdo->prepare('DELETE FROM evento WHERE id = :id');
        $stmt->execute([':id' => $id]);
        json_response(['message' => 'Relatorio excluido com sucesso.']);
    }
} catch (Throwable $e) {
    json_response(['message' => 'Erro interno.', 'detail' => $e->getMessage()], 500);
}
