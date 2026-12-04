package org.example.utils;

public class Credenciais {

    private Credenciais() {
    }

    public static String getLogin() {
        String login = System.getenv("APP_EVIDENCIAS_LOGIN");
        if (login == null || login.isBlank()) {
            throw new IllegalStateException(
                    "Defina a variável de ambiente APP_EVIDENCIAS_LOGIN antes de rodar os testes."
            );
        }
        return login;
    }

    public static String getSenha() {
        String senha = System.getenv("APP_EVIDENCIAS_SENHA");
        if (senha == null || senha.isBlank()) {
            throw new IllegalStateException(
                    "Defina a variável de ambiente APP_EVIDENCIAS_SENHA antes de rodar os testes."
            );
        }
        return senha;
    }
}