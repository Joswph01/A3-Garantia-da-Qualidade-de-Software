package org.example;                                   // "pasta" (pacote) onde esta classe mora

/**
 * Configurações gerais dos testes, em UM lugar só.
 * Se algo mudar (endereço, tempo de espera), mudamos só aqui.
 */
public final class Config {                            // "final" = ninguém pode criar uma variação desta classe

    // Endereço do Evidencias rodando NO NOTEBOOK (nunca o sistema publicado)
    public static final String URL_SITE = "http://localhost:3000/";

    // Quantos segundos o robô espera algo aparecer na tela antes de desistir.
    // Era 10 e o teste de login falhava (TimeoutException): o site demorava
    // para montar o painel. Aumentamos para 30 e o teste passou.
    public static final int ESPERA_SEGUNDOS = 30;

    private Config() {                                 // construtor privado: não precisamos criar objetos
    }                                                  // desta classe, só ler os valores acima
}
