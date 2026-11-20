<?php

declare(strict_types=1);

require_once __DIR__ . '/response.php';

/**
 * Interrompe com 503 se a migracao 002 (ocorrencias, areas, professores, projetos) nao foi aplicada.
 */
function eventos_exigir_schema(PDO $pdo): void
{
    $pronto = $pdo->query("SELECT to_regclass('public.evento_ocorrencia') IS NOT NULL")->fetchColumn();
    if (!$pronto) {
        json_response([
            'message' => 'Banco de dados desatualizado. Execute a migração: npm run db:migrate (database/migrations/002_eventos_relacoes.sql).',
        ], 503);
    }
}

/**
 * SELECT base dos eventos (alias "e"), com nome do projeto de extensao.
 */
function eventos_sql_select(): string
{
    return 'SELECT e.id, e.nome, e.data, e."local" AS local, e.sala, e.qtdparticipantes, e.card, e.idusuario,
                   e.idareacurso, e.publicoalvo, e.cargahoraria, e.qtdprofessores, e.relatorioqualitativo,
                   e.idprojetoextensao, pe.nome AS projeto_nome
            FROM evento e
            LEFT JOIN projeto_extensao pe ON pe.id = e.idprojetoextensao';
}

/**
 * @param array<int, int> $ids
 */
function eventos_ids_pg_array(array $ids): string
{
    return '{' . implode(',', array_map('intval', $ids)) . '}';
}

/**
 * Normaliza tipos e anexa areas, professores e ocorrencias (horarios) a cada evento.
 *
 * @param array<int, array<string, mixed>> $eventos
 * @return array<int, array<string, mixed>>
 */
function eventos_anexar_relacoes(PDO $pdo, array $eventos): array
{
    if ($eventos === []) {
        return [];
    }

    $ids = eventos_ids_pg_array(array_map(static fn (array $e): int => (int)$e['id'], $eventos));

    $areas = [];
    $stmt = $pdo->prepare('
        SELECT ea.idevento, a.id, a.nome
        FROM evento_area ea
        JOIN areacurso a ON a.id = ea.idareacurso
        WHERE ea.idevento = ANY(CAST(:ids AS INT[]))
        ORDER BY a.nome ASC
    ');
    $stmt->execute([':ids' => $ids]);
    foreach ($stmt->fetchAll() as $row) {
        $areas[(int)$row['idevento']][] = ['id' => (int)$row['id'], 'nome' => (string)$row['nome']];
    }

    $professores = [];
    $stmt = $pdo->prepare('
        SELECT idevento, id, nome, idusuario
        FROM evento_professor
        WHERE idevento = ANY(CAST(:ids AS INT[]))
        ORDER BY id ASC
    ');
    $stmt->execute([':ids' => $ids]);
    foreach ($stmt->fetchAll() as $row) {
        $professores[(int)$row['idevento']][] = [
            'id' => (int)$row['id'],
            'nome' => (string)$row['nome'],
            'idusuario' => $row['idusuario'] !== null ? (int)$row['idusuario'] : null,
        ];
    }

    $ocorrencias = [];
    $stmt = $pdo->prepare('
        SELECT o.idevento, o.id, o.inicio, o.fim, o.idlocal, o.idsala,
               COALESCE(l.nome, \'\') AS local, COALESCE(s.nome, \'\') AS sala
        FROM evento_ocorrencia o
        LEFT JOIN cadastro_local l ON l.id = o.idlocal
        LEFT JOIN sala s ON s.id = o.idsala
        WHERE o.idevento = ANY(CAST(:ids AS INT[]))
        ORDER BY o.inicio ASC, o.id ASC
    ');
    $stmt->execute([':ids' => $ids]);
    foreach ($stmt->fetchAll() as $row) {
        $ocorrencias[(int)$row['idevento']][] = [
            'id' => (int)$row['id'],
            'inicio' => (string)$row['inicio'],
            'fim' => $row['fim'] !== null ? (string)$row['fim'] : null,
            'idlocal' => $row['idlocal'] !== null ? (int)$row['idlocal'] : null,
            'idsala' => $row['idsala'] !== null ? (int)$row['idsala'] : null,
            'local' => (string)$row['local'],
            'sala' => (string)$row['sala'],
        ];
    }

    return array_map(static function (array $e) use ($areas, $professores, $ocorrencias): array {
        $id = (int)$e['id'];
        $e['id'] = $id;
        $e['idusuario'] = (int)$e['idusuario'];
        $e['qtdparticipantes'] = (int)($e['qtdparticipantes'] ?? 0);
        $e['idareacurso'] = isset($e['idareacurso']) ? (int)$e['idareacurso'] : null;
        $e['publicoalvo'] = (string)($e['publicoalvo'] ?? '');
        $e['cargahoraria'] = isset($e['cargahoraria']) ? (float)$e['cargahoraria'] : null;
        $e['relatorioqualitativo'] = (string)($e['relatorioqualitativo'] ?? '');
        $e['idprojetoextensao'] = isset($e['idprojetoextensao']) ? (int)$e['idprojetoextensao'] : null;
        $e['projeto_nome'] = (string)($e['projeto_nome'] ?? '');
        $e['areas'] = $areas[$id] ?? [];
        $e['area_nome'] = implode(', ', array_column($e['areas'], 'nome'));
        $e['professores'] = $professores[$id] ?? [];
        $e['qtdprofessores'] = count($e['professores']) > 0 ? count($e['professores']) : (int)($e['qtdprofessores'] ?? 0);
        $e['ocorrencias'] = $ocorrencias[$id] ?? [];
        return $e;
    }, $eventos);
}
