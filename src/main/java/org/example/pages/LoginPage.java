package org.example.pages;                                        // pacote das "páginas" (Page Object)

import org.example.Config;                                        // nossas configurações (tempo de espera)
import org.openqa.selenium.By;                                    // forma de "procurar" algo na tela
import org.openqa.selenium.JavascriptExecutor;                    // permite perguntar coisas direto ao navegador
import org.openqa.selenium.WebDriver;                             // o navegador controlado pelo robô
import org.openqa.selenium.WebElement;                            // um elemento da tela (campo, botão...)
import org.openqa.selenium.support.FindBy;                        // anotação que diz ONDE achar o elemento
import org.openqa.selenium.support.ui.ExpectedConditions;         // condições de espera ("até ficar visível")
import org.openqa.selenium.support.ui.WebDriverWait;              // a "paciência" do robô

import java.time.Duration;                                        // para dizer o tempo em segundos

/**
 * Página de LOGIN (autor: Nestor).
 * É o "mapa" da tela de login: sabe ONDE estão os campos e COMO usá-los.
 */
public class LoginPage extends BasePage {                         // herda o navegador da BasePage

    private final WebDriverWait wait;                             // espera inteligente: aguarda até X segundos

    // ---------- ONDE estão os elementos na tela ----------

    @FindBy(id = "login-login")                                   // procura o elemento com id "login-login"
    private WebElement campoLogin;                                // = o campo "Login"

    @FindBy(id = "login-senha")                                   // procura o elemento com id "login-senha"
    private WebElement campoSenha;                                // = o campo "Senha"

    @FindBy(css = "button[type='submit']")                        // procura o botão de enviar o formulário
    private WebElement botaoEntrar;                               // = o botão "Entrar"

    public LoginPage(WebDriver driver) {                          // construtor: roda quando criamos a página
        super(driver);                                            // a BasePage guarda o navegador e liga os @FindBy
        this.wait = new WebDriverWait(driver,                     // cria a "paciência" do robô...
                Duration.ofSeconds(Config.ESPERA_SEGUNDOS));      // ...com o tempo definido no Config (30 s)
    }

    // ---------- O QUE dá para fazer nesta tela ----------

    /** Preenche login e senha e clica em Entrar (não exige que dê certo). */
    public LoginPage tentarLogar(String login, String senha) {
        wait.until(ExpectedConditions.visibilityOf(campoLogin));  // espera o campo Login aparecer
        campoLogin.clear();                                       // apaga o que estiver escrito
        campoLogin.sendKeys(login);                               // digita o login

        campoSenha.clear();                                       // apaga a senha
        campoSenha.sendKeys(senha);                               // digita a senha

        wait.until(ExpectedConditions.elementToBeClickable(botaoEntrar)) // espera o botão poder ser clicado
                .click();                                         // clica em "Entrar"
        return this;                                              // devolve a própria página (para continuar usando)
    }

    /** Faz login e ESPERA chegar no painel. Usado quando o login deve funcionar. */
    public CadastroEventoPage logar(String login, String senha) {
        tentarLogar(login, senha);                                // preenche e clica em Entrar
        wait.until(navegador ->                                   // espera até que...
                navegador.getCurrentUrl().contains("/dashboard"));// ...o endereço tenha "/dashboard" (o painel)
        return new CadastroEventoPage(driver);                    // já logado, devolve a página de eventos
    }

    /** Lê a mensagem de erro do formulário (ex.: senha errada). */
    public String obterMensagemErro() {
        return wait.until(ExpectedConditions.visibilityOfElementLocated( // espera a mensagem aparecer...
                By.cssSelector("form .error-text")))               // ...no elemento de erro do formulário
                .getText();                                       // e devolve o texto dela
    }

    /** Pergunta ao navegador: o campo Login é obrigatório e está vazio? */
    public boolean campoLoginObrigatorioNaoPreenchido() {
        return (Boolean) ((JavascriptExecutor) driver)            // usa o "atalho" de perguntar ao navegador
                .executeScript(                                   // roda um comando JavaScript na página:
                        "return arguments[0].validity.valueMissing;", // "falta preencher este campo?"
                        campoLogin);                              // o campo perguntado é o Login
    }
}
