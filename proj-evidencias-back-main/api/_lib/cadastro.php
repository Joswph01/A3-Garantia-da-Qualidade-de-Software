<?php

declare(strict_types=1);

require_once __DIR__ . '/response.php';

/**
 * PUT dos cadastros simples (locais, salas, areas, projetos): renomeia o item `id` do corpo JSON.
 * Responde e encerra a requisicao. $aposRenomear recebe (nomeAntigo, nomeNovo) dentro da transacao.
 */
function cadastro_renomear(PDO $pdo, string $tabela, ?callable $aposRenomear = null): void
{
    if (!in_array($tabela, ['cadastro_local', 'sala', 'areacurso', 'projeto_extensao'], true)) {
        json_response(['message' => 'Cadastro inválido.'], 400);
    }

    $body = read_json_body();
    $id = (int)($body['id'] ?? 0);
    $nome = trim((string)($body['nome'] ?? ''));
    if ($id <= 0) {
        json_response(['message' => 'Informe o id do registro.'], 422);
    }
    if ($nome === '') {
        json_response(['message' => 'Informe o novo nome.'], 422);
    }

    $stmt = $pdo->prepare("SELECT nome FROM {$tabela} WHERE id = :id");
    $stmt->execute([':id' => $id]);
    $nomeAntigo = $stmt->fetchColumn();
    if ($nomeAntigo === false) {
        json_response(['message' => 'Registro não encontrado.'], 404);
    }

    $stmt = $pdo->prepare("SELECT id FROM {$tabela} WHERE nome = :nome AND id <> :id LIMIT 1");
    $stmt->execute([':nome' => $nome, ':id' => $id]);
    if ($stmt->fetch()) {
        json_response(['message' => 'Já existe um cadastro com esse nome (ativo ou removido).'], 409);
    }

    $pdo->beginTransaction();
    $pdo->prepare("UPDATE {$tabela} SET nome = :nome WHERE id = :id")->execute([':nome' => $nome, ':id' => $id]);
    if ($aposRenomear !== null) {
        $aposRenomear((string)$nomeAntigo, $nome);
    }
    $pdo->commit();

    json_response(['message' => 'Alterado com sucesso.', 'data' => ['id' => $id, 'nome' => $nome]]);
}
