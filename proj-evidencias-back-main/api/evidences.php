<?php

require_once __DIR__ . '/_lib/cors.php';
apply_cors('GET,POST,OPTIONS', 'Content-Type, X-Role, X-User-Id');

require_once __DIR__ . '/_lib/db.php';
require_once __DIR__ . '/_lib/response.php';

try {
    $pdo = db();

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->query('
            SELECT ee.id, ee.idevento, te.nome AS tipo
            FROM eventoevidencia ee
            JOIN tipoevidencia te ON te.id = ee.idtipoevidencia
            ORDER BY ee.id DESC
        ');
        json_response(['data' => $stmt->fetchAll()]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $body = read_json_body();
        if (empty($body['idevento']) || empty($body['idtipoevidencia'])) {
            json_response(['message' => 'Campos obrigatórios: idevento e idtipoevidencia.'], 422);
        }

        $stmt = $pdo->prepare('INSERT INTO eventoevidencia (idevento, idtipoevidencia) VALUES (:idevento, :idtipo)');
        $stmt->execute([
            ':idevento' => (int)$body['idevento'],
            ':idtipo' => (int)$body['idtipoevidencia'],
        ]);
        json_response(['message' => 'Evidência vinculada com sucesso.'], 201);
    }

    json_response(['message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    json_response(['message' => 'Erro interno.', 'detail' => $e->getMessage()], 500);
}
