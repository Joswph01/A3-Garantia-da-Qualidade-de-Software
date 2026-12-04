package org.example.tests;

import org.example.base.BaseTest;
import org.example.pages.CadastroEventoPage;
import org.example.pages.LoginPage;
import org.example.utils.Credenciais;
import org.testng.Assert;
import org.testng.annotations.Test;

public class CadastroEventoTest extends BaseTest {

    @Test
    public void deveCadastrarEventoComSucesso() {
        CadastroEventoPage page = new LoginPage(getDriver())
                .logar(Credenciais.getLogin(), Credenciais.getSenha())
                .irParaEventos();

        String nomeEvento = "Workshop de Testes Automatizados";

        String textoCardEventos = page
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

        Assert.assertTrue(
                textoCardEventos.contains(nomeEvento),
                "Evento não apareceu em Eventos cadastrados. Conteúdo atual: " + textoCardEventos
        );
    }
}