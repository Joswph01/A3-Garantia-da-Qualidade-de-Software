# A3 – Garantia da Qualidade de Software

Testes automatizados do sistema **Evidencias** (gestão de eventos acadêmicos da FADERGS), desenvolvidos para o trabalho A3 da disciplina de **Qualidade de Software**.

**Integrantes:** Nestor Omar da Silva · Ana Vitoria Oliveira Nunes Da Silva · Arthur Joseph Hermann Bandeira
**Orientador:** Prof. Adalto Selau Sparremberger

> Este repositório contém **apenas os testes**. O código do sistema Evidencias pertence ao seu autor e não está incluído aqui.
> Os testes rodam somente contra uma **cópia local** do sistema (`http://localhost:3000`), nunca contra o sistema publicado.

## Ferramentas

| Ferramenta | Para que serve |
|---|---|
| **Java 21** | Linguagem dos testes |
| **Maven** | Baixa as bibliotecas e organiza o projeto (`pom.xml`) |
| **Selenium** | "Robô" que controla o navegador Chrome |
| **TestNG** | Organiza os testes e confere os resultados (Assert) |

## Organização (padrão Page Object)

```
src/main/java/org/example
├── Config.java                  → endereço do sistema e tempo de espera (um lugar só)
└── pages/                       → "mapas" das telas: onde estão os campos e botões
    ├── BasePage.java
    ├── LoginPage.java
    └── CadastroEventoPage.java
src/test/java/org/example
├── base/BaseTest.java           → abre o Chrome antes de cada teste e fecha depois
├── utils/Credenciais.java       → lê usuário e senha FORA do código
└── tests/                       → os casos de teste
    ├── LoginTest.java
    └── CadastroEventoTest.java
```

## Casos de teste

| ID | Teste | Tipo | Resultado esperado |
|---|---|---|---|
| CT-01 | `LoginTest.deveLogarComSucesso` | Caminho feliz | Usuário e senha válidos levam ao painel (`/dashboard`) |
| CT-02 | `LoginTest.naoDeveLogarComSenhaErrada` | Caminho triste | Senha errada mostra mensagem de erro e não entra |
| CT-03 | `LoginTest.naoDeveEnviarLoginVazio` | Caminho triste | Formulário vazio não é enviado (campo obrigatório) |
| CT-08 | `CadastroEventoTest.deveCadastrarEventoComSucesso` | Caminho feliz | Evento preenchido aparece em "Eventos cadastrados" |

## Como rodar

1. Deixe o sistema Evidencias rodando localmente (banco + API no Docker e o site em `http://localhost:3000`).
2. Copie `credenciais.example.properties` para `credenciais.properties` e preencha com um usuário do sistema **local**.
   O arquivo `credenciais.properties` está no `.gitignore` e **nunca** vai para o GitHub.
3. No IntelliJ, abra `LoginTest` e clique no ▶ verde, ou rode no terminal: `mvn test`.

## Cuidados de segurança

- Nenhuma senha fica no código: as credenciais vêm de variáveis de ambiente ou de um arquivo local ignorado pelo Git.
- Os testes acessam apenas `localhost`.
- Fragilidades de segurança encontradas no sistema foram reportadas primeiro ao autor, e não são detalhadas aqui.
