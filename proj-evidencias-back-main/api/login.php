<?php

require_once __DIR__ . '/_lib/cors.php';
apply_cors('POST,OPTIONS', 'Content-Type');

require_once __DIR__ . '/_lib/db.php';
require_once __DIR__ . '/_lib/response.php';

function normalize_login_nome(string $nome): string
{
    return mb_strtolower(trim($nome), 'UTF-8');
}

function ensure_test_user(PDO $pdo, string $nomeLogin, string $senha): void
{
    if ($senha !== 'Senha123') {
        return;
    }

    $contas = [
        'professor teste' => [
            'nome' => 'Professor Teste',
            'email' => 'professor.teste@fadergs.com.br',
            'celular' => '51990000001',
            'perfil' => 'professor',
        ],
        'coordenador teste' => [
            'nome' => 'Coordenador Teste',
            'email' => 'coordenador.teste@fadergs.com.br',
            'celular' => '51990000002',
            'perfil' => 'coordenador',
        ],
    ];

    $chave = normalize_login_nome($nomeLogin);
    if (!isset($contas[$chave])) {
        return;
    }

    $conta = $contas[$chave];
    $hash = password_hash($senha, PASSWORD_BCRYPT);

    $stmt = $pdo->prepare('SELECT id FROM usuario WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $conta['email']]);
    $usuario = $stmt->fetch(\PDO::FETCH_ASSOC);

    if ($usuario) {
        $userId = (int)$usuario['id'];
        $stmtUpdate = $pdo->prepare('
            UPDATE usuario
            SET nome = :nome, celular = :celular, senha = :senha, status = \'A\'
            WHERE id = :id
        ');
        $stmtUpdate->execute([
            ':nome' => $conta['nome'],
            ':celular' => $conta['celular'],
            ':senha' => $hash,
            ':id' => $userId,
        ]);
    } else {
        $stmtInsert = $pdo->prepare('
            INSERT INTO usuario (nome, email, celular, senha, status, idusuario)
            VALUES (:nome, :email, :celular, :senha, \'A\', NULL)
            RETURNING id
        ');
        $stmtInsert->execute([
            ':nome' => $conta['nome'],
            ':email' => $conta['email'],
            ':celular' => $conta['celular'],
            ':senha' => $hash,
        ]);
        $userId = (int)$stmtInsert->fetchColumn();
    }

    $stmtPerfil = $pdo->prepare('
        SELECT id FROM perfil
        WHERE idusuario = :idusuario AND nome = :perfil
        LIMIT 1
    ');
    $stmtPerfil->execute([
        ':idusuario' => $userId,
        ':perfil' => $conta['perfil'],
    ]);
    $perfil = $stmtPerfil->fetch(\PDO::FETCH_ASSOC);

    if ($perfil) {
        $stmtUpdatePerfil = $pdo->prepare('UPDATE perfil SET status = \'A\' WHERE id = :id');
        $stmtUpdatePerfil->execute([':id' => (int)$perfil['id']]);
    } else {
        $stmtInsertPerfil = $pdo->prepare('
            INSERT INTO perfil (nome, status, idusuario)
            VALUES (:perfil, \'A\', :idusuario)
        ');
        $stmtInsertPerfil->execute([
            ':perfil' => $conta['perfil'],
            ':idusuario' => $userId,
        ]);
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['message' => 'Método não permitido.'], 405);
}

try {
    $body = read_json_body();
    $loginRaw = trim((string)($body['login'] ?? $body['nome'] ?? ''));
    $senha = isset($body['senha']) ? (string)$body['senha'] : '';
    if ($loginRaw === '' || $senha === '') {
        json_response(['message' => 'Informe login e senha.'], 422);
    }

    $pdo = db();

    $stmt = $pdo->prepare('
        SELECT id, nome, email, senha
        FROM usuario
        WHERE status = \'A\'
          AND (LOWER(TRIM(nome)) = LOWER(:login) OR LOWER(TRIM(email)) = LOWER(:login))
        LIMIT 1
    ');
    $stmt->execute([':login' => $loginRaw]);
    $user = $stmt->fetch(\PDO::FETCH_ASSOC);

    if (!$user || !password_verify($senha, (string)$user['senha'])) {
        ensure_test_user($pdo, $loginRaw, $senha);

        $stmt->execute([':login' => $loginRaw]);
        $user = $stmt->fetch(\PDO::FETCH_ASSOC);

        if (!$user || !password_verify($senha, (string)$user['senha'])) {
            json_response(['message' => 'Credenciais inválidas.'], 401);
        }
    }

    ensure_test_user($pdo, $loginRaw, $senha);

    $stmtPerfil = $pdo->prepare('
        SELECT nome FROM perfil
        WHERE idusuario = :uid AND status = \'A\' AND nome IN (\'professor\', \'coordenador\')
        ORDER BY CASE nome WHEN \'coordenador\' THEN 0 WHEN \'professor\' THEN 1 ELSE 2 END
        LIMIT 1
    ');
    $stmtPerfil->execute([':uid' => $user['id']]);
    $rowPerfil = $stmtPerfil->fetch(\PDO::FETCH_ASSOC);
    $perfilNome = isset($rowPerfil['nome']) ? strtolower((string)$rowPerfil['nome']) : '';

    if (!in_array($perfilNome, ['professor', 'coordenador'], true)) {
        json_response(['message' => 'Perfil sem acesso ao sistema. Use professor ou coordenador.'], 403);
    }

    json_response([
        'data' => [
            'id' => (int)$user['id'],
            'nome' => $user['nome'],
            'email' => $user['email'],
            'perfil' => $perfilNome,
        ]
    ]);
} catch (Throwable $e) {
    $msg = $e->getMessage();
    $sqlState = '';
    if ($e instanceof PDOException && isset($e->errorInfo[0])) {
        $sqlState = (string) $e->errorInfo[0];
    }
    $relationMissing = $sqlState === '42P01'
        || stripos($msg, 'does not exist') !== false
        || (stripos($msg, 'relation') !== false && stripos($msg, 'does not exist') !== false);

    if ($relationMissing) {
        json_response([
            'message' => 'Base PostgreSQL sem tabelas do aplicativo. No repositório, execute database/schema_postgres.sql na mesma base (Neon: SQL Editor; local Docker: npm run docker:schema). Depois configure DATABASE_URL ou DB_* no projeto PHP na Vercel.',
            'code' => 'schema_missing',
            'detail' => $msg,
        ], 503);
    }

    json_response(['message' => 'Erro interno.', 'detail' => $msg], 500);
}
