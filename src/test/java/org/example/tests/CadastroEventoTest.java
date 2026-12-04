package org.example.tests;

import org.example.base.BaseTest;
import org.example.pages.CadastroEventoPage;
import org.example.pages.LoginPage;
import org.example.utils.Credenciais;
import org.testng.Assert;
import org.testng.annotations.Test;

/**
 * Teste do CADASTRO DE EVENTO (autor: Arthur Joseph).
 *
 * Faz login, abre a tela de eventos, preenche o formulário inteiro,
 * salva e confere se o evento aparece na lista "Eventos cadastrados".
 */
public class CadastroEventoTest extends BaseTest {

    @Test(description = "Cadastrar um evento com todos os dados corretos")
    public void deveCadastrarEventoComSucesso() {
        CadastroEventoPage pagina = new LoginPage(getDriver())
                .logar(Credenciais.getLogin(), Credenciais.getSenha())
                .irParaEventos();

        String nomeEvento = "Workshop de Testes Automatizados";

        String textoListaEventos = pagina
                .informarNome(nomeEvento)
                .informarData("2026-12-10")
                .informarHorario("19:00", "21:30")
                .selecionarLocalPorTexto("Sem local definido")
                .selecionarProjetoExtensaoPorTexto("Não pertence a um projeto de extensão")
                .adicionarProfessor("Professor Teste")
                .informarPublicoAlvo("Alunos de Sistemas de Informação e ADS")
                .informarCargaHoraria(2.5)
                .informarQtdParticipantes(40)
                .informarRelatorioQualitativo("Evento prático focado em automação web com Selenium e TestNG.")
                .clicarSalvarEvento()
                .obterTextoEventosCadastrados(nomeEvento);

        Assert.assertTrue(textoListaEventos.contains(nomeEvento),
                "O evento não apareceu em 'Eventos cadastrados'. Conteúdo atual: " + textoListaEventos);
    }
}
