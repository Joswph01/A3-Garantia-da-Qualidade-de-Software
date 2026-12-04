package org.example.pages;

import org.example.Config;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.FindBy;
import org.openqa.selenium.support.PageFactory;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.Select;
import org.openqa.selenium.support.ui.WebDriverWait;

import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

/**
 * Página de CADASTRO DE EVENTOS do Evidencias (autor: Arthur Joseph).
 *
 * "Mapa" do formulário de eventos: sabe onde ficam os campos
 * (nome, data, horário, local, professores...) e como preenchê-los.
 * Cada método devolve a própria página, permitindo encadear as ações:
 * page.informarNome(...).informarData(...).clicarSalvarEvento()
 */
public class CadastroEventoPage extends BasePage {

    private final WebDriverWait wait;

    @FindBy(name = "nome")
    private WebElement txtNome;

    @FindBy(css = ".horario-row input[type='date']")
    private WebElement txtData;

    @FindBy(css = ".horario-row input[type='time']")
    private List<WebElement> camposHora;

    @FindBy(css = ".horario-row select")
    private WebElement selLocal;

    @FindBy(xpath = "//label[contains(.,'Projeto de extensão')]/select")
    private WebElement selProjetoExtensao;

    @FindBy(css = "input[list='lista-usuarios-professores']")
    private WebElement txtProfessor;

    @FindBy(xpath = "//fieldset[legend[contains(.,'Professores envolvidos')]]//button[@type='button']")
    private WebElement btnAdicionarProfessor;

    @FindBy(xpath = "//label[contains(.,'Público alvo')]/input")
    private WebElement txtPublicoAlvo;

    @FindBy(name = "cargahoraria")
    private WebElement txtCargaHoraria;

    @FindBy(name = "qtdparticipantes")
    private WebElement txtQtdParticipantes;

    @FindBy(xpath = "//label[contains(.,'Relatório qualitativo')]/textarea")
    private WebElement txtRelatorioQualitativo;

    @FindBy(css = "input[type='file']")
    private WebElement inputArquivo;

    @FindBy(css = "button[type='submit']")
    private WebElement btnSalvarEvento;

    @FindBy(css = "form .error-text")
    private WebElement lblErroFormulario;

    @FindBy(xpath = "//div[@class='card'][.//h2[text()='Eventos cadastrados']]")
    private WebElement cardEventosCadastrados;

    public CadastroEventoPage(WebDriver driver) {
        super(driver);
        this.wait = new WebDriverWait(driver, Duration.ofSeconds(Config.ESPERA_SEGUNDOS));
    }

    public CadastroEventoPage irParaEventos() {
        driver.get(Config.URL_SITE + "eventos");
        PageFactory.initElements(driver, this);
        wait.until(ExpectedConditions.visibilityOf(txtNome));
        return this;
    }

    public CadastroEventoPage informarNome(String nome) {
        WebElement el = wait.until(ExpectedConditions.visibilityOf(txtNome));
        el.clear();
        el.sendKeys(nome);
        return this;
    }

    public CadastroEventoPage informarData(String dataIso) {
        String[] partes = dataIso.split("-");
        String ddmmaaaa = partes[2] + partes[1] + partes[0];

        WebElement el = wait.until(ExpectedConditions.visibilityOf(txtData));
        el.click();
        el.sendKeys(ddmmaaaa);
        return this;
    }

    public CadastroEventoPage informarHorario(String inicio, String fim) {
        wait.until(ExpectedConditions.visibilityOfAllElements(camposHora));

        WebElement campoInicio = camposHora.get(0);
        campoInicio.clear();
        campoInicio.sendKeys(inicio);

        WebElement campoFim = camposHora.get(1);
        campoFim.clear();
        campoFim.sendKeys(fim);

        return this;
    }

    public CadastroEventoPage selecionarLocalPorTexto(String textoVisivel) {
        Select select = new Select(wait.until(ExpectedConditions.visibilityOf(selLocal)));
        select.selectByVisibleText(textoVisivel);
        return this;
    }

    public CadastroEventoPage selecionarProjetoExtensaoPorTexto(String textoVisivel) {
        Select select = new Select(wait.until(ExpectedConditions.visibilityOf(selProjetoExtensao)));
        select.selectByVisibleText(textoVisivel);
        return this;
    }

    public CadastroEventoPage adicionarProfessor(String nomeProfessor) {
        WebElement el = wait.until(ExpectedConditions.visibilityOf(txtProfessor));
        el.clear();
        el.sendKeys(nomeProfessor);
        wait.until(ExpectedConditions.elementToBeClickable(btnAdicionarProfessor)).click();
        return this;
    }

    public CadastroEventoPage informarPublicoAlvo(String publicoAlvo) {
        WebElement el = wait.until(ExpectedConditions.visibilityOf(txtPublicoAlvo));
        el.clear();
        el.sendKeys(publicoAlvo);
        return this;
    }

    public CadastroEventoPage informarCargaHoraria(double cargaHoraria) {
        WebElement el = wait.until(ExpectedConditions.visibilityOf(txtCargaHoraria));
        el.clear();
        el.sendKeys(String.valueOf(cargaHoraria));
        return this;
    }

    public CadastroEventoPage informarQtdParticipantes(int qtd) {
        WebElement el = wait.until(ExpectedConditions.visibilityOf(txtQtdParticipantes));
        el.clear();
        el.sendKeys(String.valueOf(qtd));
        return this;
    }

    public CadastroEventoPage informarRelatorioQualitativo(String relatorio) {
        WebElement el = wait.until(ExpectedConditions.visibilityOf(txtRelatorioQualitativo));
        el.clear();
        el.sendKeys(relatorio);
        return this;
    }

    public CadastroEventoPage anexarArquivo(Path caminhoArquivo) {
        inputArquivo.sendKeys(caminhoArquivo.toAbsolutePath().toString());
        return this;
    }

    public CadastroEventoPage clicarSalvarEvento() {
        wait.until(ExpectedConditions.elementToBeClickable(btnSalvarEvento)).click();
        return this;
    }

    public String obterTextoErroFormulario() {
        return wait.until(ExpectedConditions.visibilityOf(lblErroFormulario)).getText();
    }

    public CadastroEventoPage aguardarEventoCadastrado(String nomeEvento) {
        wait.until(ExpectedConditions.textToBePresentInElement(cardEventosCadastrados, nomeEvento));
        return this;
    }

    public String obterTextoEventosCadastrados() {
        return wait.until(ExpectedConditions.visibilityOf(cardEventosCadastrados)).getText();
    }

    public String obterTextoEventosCadastrados(String nomeEventoEsperado) {
        aguardarEventoCadastrado(nomeEventoEsperado);
        return cardEventosCadastrados.getText();
    }
}