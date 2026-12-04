package org.example.utils;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

/**
 * Busca o usuário e a senha usados nos testes SEM escrevê-los no código.
 *
 * Ordem de busca:
 *  1) variáveis de ambiente APP_EVIDENCIAS_LOGIN e APP_EVIDENCIAS_SENHA;
 *  2) arquivo "credenciais.properties" na pasta do projeto
 *     (esse arquivo está no .gitignore, então NUNCA vai para o GitHub).
 *
 * Por quê? Senha escrita no código fica pública para sempre no histórico do Git.
 */
public final class Credenciais {

    private static final Path ARQUIVO = Path.of("credenciais.properties");

    private Credenciais() {
    }

    public static String getLogin() {
        return buscar("APP_EVIDENCIAS_LOGIN", "login");
    }

    public static String getSenha() {
        return buscar("APP_EVIDENCIAS_SENHA", "senha");
    }

    private static String buscar(String variavelAmbiente, String chaveArquivo) {
        // 1) tenta a variável de ambiente
        String valor = System.getenv(variavelAmbiente);
        if (valor != null && !valor.isBlank()) {
            return valor;
        }
        // 2) tenta o arquivo credenciais.properties
        if (Files.exists(ARQUIVO)) {
            try (InputStream entrada = Files.newInputStream(ARQUIVO)) {
                Properties props = new Properties();
                props.load(entrada);
                valor = props.getProperty(chaveArquivo);
                if (valor != null && !valor.isBlank()) {
                    return valor.trim();
                }
            } catch (IOException e) {
                throw new IllegalStateException("Não consegui ler o arquivo " + ARQUIVO, e);
            }
        }
        throw new IllegalStateException(
                "Credencial '" + chaveArquivo + "' não encontrada. Copie o arquivo "
                + "credenciais.example.properties para credenciais.properties e preencha.");
    }
}
