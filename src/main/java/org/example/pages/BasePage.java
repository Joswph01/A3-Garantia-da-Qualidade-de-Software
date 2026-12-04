package org.example.pages;

import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.PageFactory;

/**
 * Base de todas as "páginas" (padrão Page Object).
 *
 * Cada tela do sistema vira uma classe que sabe ONDE ficam os campos e botões.
 * Esta classe guarda o navegador (driver) e liga os campos marcados com @FindBy.
 */
public class BasePage {

    /** O navegador controlado pelo Selenium. */
    protected WebDriver driver;

    public BasePage(WebDriver driver) {
        this.driver = driver;
        // Procura na tela os elementos marcados com @FindBy
        PageFactory.initElements(driver, this);
    }
}
