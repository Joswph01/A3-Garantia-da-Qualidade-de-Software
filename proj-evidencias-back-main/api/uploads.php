<?php

declare(strict_types=1);

require_once __DIR__ . '/_lib/cors.php';
apply_cors('GET,OPTIONS', 'Content-Type');

require_once __DIR__ . '/_lib/upload_storage.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    http_response_code(405);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => 'Método não permitido.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$file = basename((string) ($_GET['f'] ?? ''));
if ($file === '' || preg_match('/[^a-zA-Z0-9._-]/', $file)) {
    http_response_code(400);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => 'Arquivo inválido.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$dir = upload_filesystem_dir();
if ($dir === '') {
    http_response_code(404);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => 'Arquivo não encontrado.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$path = $dir . DIRECTORY_SEPARATOR . $file;
if (!is_file($path)) {
    http_response_code(404);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => 'Arquivo não encontrado.'], JSON_UNESCAPED_UNICODE);
    exit;
}

$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
header('Content-Type: ' . upload_mime_from_extension($ext));
header('Cache-Control: public, max-age=86400');
header('Content-Length: ' . (string) filesize($path));
readfile($path);
exit;
