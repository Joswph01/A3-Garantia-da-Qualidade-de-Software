package org.example.tests;                                        // pacote dos testes

import org.example.base.BaseTest;                                 // abre/fecha o Chrome em cada teste
import org.example.pages.LoginPage;                               // o "mapa" da tela de login
import org.example.utils.Credenciais;                             // busca usuário e senha fora do código
import org.testng.Assert;                                         // o "juiz": confere se o resultado está certo
import org.testng.annotations.Test;                               // marca um método como caso de teste

/**
 * Testes da tela de LOGIN (autor: Nestor).
 * Cada @Test é um caso de teste: segue os passos e no fim CONFERE (Assert).
 */
public class LoginTest extends BaseTest {                         // herda do BaseTest: ganha o Chrome pronto

    // CT-01 (caminho feliz): usuário e senha corretos
    @Test(description = "Login com usuário e senha válidos leva ao painel (dashboard)")
    public void deveLogarComSucesso() {
        new LoginPage(getDriver())                                // abre o "mapa" da tela de login
                .logar(Credenciais.getLogin(),                    // faz login com o usuário...
                       Credenciais.getSenha());                   // ...e a senha do arquivo seguro

        Assert.assertTrue(                                        // JUIZ: confere se é VERDADE que...
                getDriver().getCurrentUrl().contains("/dashboard"), // ...o endereço atual é o painel
                "Deveria estar no painel (dashboard) depois do login."); // mensagem se falhar
    }

    // CT-02 (caminho triste): senha errada
    @Test(description = "Senha errada mostra mensagem de erro e não entra no sistema")
    public void naoDeveLogarComSenhaErrada() {
        LoginPage pagina = new LoginPage(getDriver())             // abre o "mapa" da tela de login
                .tentarLogar(Credenciais.getLogin(),              // usuário certo...
                             "senha-errada-123");                 // ...com uma senha ERRADA de propósito

        String mensagem = pagina.obterMensagemErro();             // lê a mensagem de erro da tela

        Assert.assertFalse(mensagem.isBlank(),                    // JUIZ: a mensagem NÃO pode estar vazia
                "Deveria aparecer uma mensagem de erro.");
        Assert.assertFalse(                                       // JUIZ: NÃO pode ter entrado...
                getDriver().getCurrentUrl().contains("/dashboard"), // ...no painel
                "Não deveria entrar no sistema com a senha errada.");
    }

    // CT-03 (caminho triste): formulário vazio
    @Test(description = "Formulário vazio não é enviado (o campo Login é obrigatório)")
    public void naoDeveEnviarLoginVazio() {
        LoginPage pagina = new LoginPage(getDriver())             // abre o "mapa" da tela de login
                .tentarLogar("", "");                             // tenta entrar SEM preencher nada

        Assert.assertTrue(                                        // JUIZ: confere se é VERDADE que...
                pagina.campoLoginObrigatorioNaoPreenchido(),      // ...o navegador barrou o campo vazio
                "O campo Login deveria ser obrigatório.");
        Assert.assertFalse(                                       // JUIZ: NÃO pode ter entrado...
                getDriver().getCurrentUrl().contains("/dashboard"), // ...no painel
                "Não deveria entrar no sistema com o formulário vazio.");
    }
}
