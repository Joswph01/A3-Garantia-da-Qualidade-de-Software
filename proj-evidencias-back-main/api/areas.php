<?php

require_once __DIR__ . '/_lib/cors.php';
apply_cors('GET,POST,PUT,DELETE,OPTIONS', 'Content-Type, X-Role, X-User-Id');

require_once __DIR__ . '/_lib/db.php';
require_once __DIR__ . '/_lib/response.php';
require_once __DIR__ . '/_lib/auth.php';
require_once __DIR__ . '/_lib/cadastro.php';

function ensure_areacurso_table(PDO $pdo): void
{
    $pdo->exec('
        CREATE TABLE IF NOT EXISTS areacurso (
            id SERIAL PRIMARY KEY,
            nome VARCHAR(180) NOT NULL,
            status VARCHAR(1) NOT NULL DEFAULT \'A\' CHECK (status IN (\'A\',\'I\')),
            idusuario INTEGER NULL,
            dtcadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT uk_areacurso_nome UNIQUE (nome)
        )
    ');
}

try {
    $pdo = db();
    $auth = require_authenticated();
    $role = $auth['role'];
    $userId = $auth['user_id'];

    ensure_areacurso_table($pdo);

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->query('SELECT id, nome FROM areacurso WHERE status = \'A\' ORDER BY nome ASC');
        json_response(['data' => $stmt->fetchAll()]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!is_coordinator($role)) {
            json_response(['message' => 'Somente coordenador pode cadastrar áreas do curso.'], 403);
        }

        $body = read_json_body();
        $nome = trim((string)($body['nome'] ?? ''));
        if ($nome === '') {
            json_response(['message' => 'Informe o nome da área do curso.'], 422);
        }

        $stmtExiste = $pdo->prepare('SELECT id, status FROM areacurso WHERE nome = :nome LIMIT 1');
        $stmtExiste->execute([':nome' => $nome]);
        $existente = $stmtExiste->fetch();
        if ($existente) {
            if ($existente['status'] === 'I') {
                $stmtReativar = $pdo->prepare('UPDATE areacurso SET status = \'A\' WHERE id = :id');
                $stmtReativar->execute([':id' => (int)$existente['id']]);
                json_response(['message' => 'Área reativada.', 'data' => ['id' => (int)$existente['id'], 'nome' => $nome]], 200);
            }
            json_response(['message' => 'Já existe uma área com esse nome.'], 409);
        }

        $stmt = $pdo->prepare('INSERT INTO areacurso (nome, status, idusuario) VALUES (:nome, \'A\', :idusuario) RETURNING id');
        $stmt->execute([
            ':nome' => $nome,
            ':idusuario' => $userId,
        ]);
        $id = (int)$stmt->fetchColumn();
        json_response(['message' => 'Área cadastrada com sucesso.', 'data' => ['id' => $id, 'nome' => $nome]], 201);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
        if (!is_coordinator($role)) {
            json_response(['message' => 'Somente coordenador pode editar áreas.'], 403);
        }
        cadastro_renomear($pdo, 'areacurso', null);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        if (!is_coordinator($role)) {
            json_response(['message' => 'Somente coordenador pode remover áreas.'], 403);
        }

        $id = (int)($_GET['id'] ?? 0);
        if ($id <= 0) {
            json_response(['message' => 'Informe o id da área.'], 422);
        }
        $stmt = $pdo->prepare('UPDATE areacurso SET status = \'I\' WHERE id = :id');
        $stmt->execute([':id' => $id]);
        json_response(['message' => 'Área removida com sucesso.']);
    }

    json_response(['message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    json_response(['message' => 'Erro interno.', 'detail' => $e->getMessage()], 500);
}
