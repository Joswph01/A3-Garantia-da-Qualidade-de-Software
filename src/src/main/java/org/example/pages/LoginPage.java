package org.example.pages;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.FindBy;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.time.Duration;

public class LoginPage extends BasePage {

    private final WebDriverWait wait;

    @FindBy(id = "login-login")
    private WebElement txtLogin;

    @FindBy(id = "login-senha")
    private WebElement txtSenha;

    @FindBy(css = "button[type='submit']")
    private WebElement btnEntrar;

    public LoginPage(WebDriver driver) {
        super(driver);
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(10));
    }

    public CadastroEventoPage logar(String login, String senha) {
    WebElement campoLogin = wait.until(ExpectedConditions.visibilityOf(txtLogin));
    campoLogin.clear();
    campoLogin.sendKeys(login);

    WebElement campoSenha = wait.until(ExpectedConditions.visibilityOf(txtSenha));
    campoSenha.clear();
    campoSenha.sendKeys(senha);

    WebElement botaoEntrar = wait.until(ExpectedConditions.elementToBeClickable(btnEntrar));
    botaoEntrar.click();

    // Garante o envio caso o clique não tenha disparado o submit do formulário
    if (!driver.getCurrentUrl().contains("/dashboard")) {
        campoSenha.sendKeys(org.openqa.selenium.Keys.ENTER);
    }

    wait.until(d -> d.getCurrentUrl().contains("/dashboard"));
    return new CadastroEventoPage(driver);
}
}