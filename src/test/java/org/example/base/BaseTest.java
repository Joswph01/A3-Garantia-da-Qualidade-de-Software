package org.example.base;                                         // pacote da base dos testes

import org.example.Config;                                        // endereço do sistema
import org.openqa.selenium.WebDriver;                             // o navegador controlado pelo robô
import org.openqa.selenium.chrome.ChromeDriver;                   // o "motorista" do Chrome
import org.testng.annotations.AfterMethod;                        // marca o que roda DEPOIS de cada teste
import org.testng.annotations.BeforeMethod;                       // marca o que roda ANTES de cada teste

/**
 * Base de todos os testes: prepara e limpa o "palco".
 * Cada teste começa com um Chrome novo e termina fechando o Chrome.
 */
public class BaseTest {

    private WebDriver driver;                                     // guarda o navegador deste teste

    @BeforeMethod                                                 // roda ANTES de cada teste
    public void abrirNavegador() {
        driver = new ChromeDriver();                              // abre um Chrome controlado pelo robô
        driver.manage().window().maximize();                      // deixa a janela em tela cheia
        driver.get(Config.URL_SITE);                              // vai para o sistema (tela de login)
    }

    @AfterMethod(alwaysRun = true)                                // roda DEPOIS de cada teste, mesmo se falhar
    public void fecharNavegador() {
        if (driver != null) {                                     // se o Chrome foi aberto...
            driver.quit();                                        // ...fecha ele
        }
    }

    public WebDriver getDriver() {                                // entrega o navegador para os testes
        return driver;
    }
}
