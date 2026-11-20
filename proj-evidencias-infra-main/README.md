# Infraestrutura do projeto

Este repositório controla como o seu projeto **roda** no servidor — os
containers, a rede, os dados. Ele é separado do `-front` (interface) e
do `-back` (sua aplicação) de propósito: código e infraestrutura mudam
por motivos diferentes, em ritmos diferentes, e misturar os dois deixa
difícil saber por que algo quebrou quando quebra.

## O que já vem pronto, e por quê

- **Uma rede Docker própria do seu projeto** (`${PROJECT_NAME}_net`).
  Containers de outros projetos não conseguem alcançar os seus, nem
  por acidente — isso não é estilo, é a fronteira de segurança entre
  o seu projeto e os outros.
- **Limites de CPU/memória já no exemplo.** O servidor é compartilhado
  com outros projetos e com sites reais de clientes. Sem limite, um
  bug de performance seu pode degradar o desempenho de outra pessoa,
  não só o seu — e isso vale tanto pra erro de código quanto pra uma
  query mal otimizada que ninguém notou.
- **Pipeline de CI/CD** (pasta `.github/workflows/`) — ver seção
  abaixo. Você não precisa entender Actions do GitHub a fundo pra usar
  isso; só precisa saber o que cada parte faz.

## O que você pode alterar / o que não deve

Os comentários dentro do `docker-compose.yml` já marcam isso linha por
linha (`PODE ALTERAR` / `NÃO ALTERAR`). Resumo:

- **Pode**: adicionar quantos serviços quiser (cache, fila de
  mensagens, outro banco), trocar a imagem/versão de um serviço,
  ajustar os números de `cpus`/`memory` pro que seu serviço realmente
  precisa.
- **Não deve**: remover os limites de recurso, mudar o nome das redes
  (`default` / `fadconecta_net`), ou colocar um serviço interno (banco,
  cache) na rede `fadconecta_net` sem necessidade real.

## Adicionando um novo serviço

Copie o formato do `example_db` no `docker-compose.yml`: imagem com
versão fixa (nunca `:latest`), `container_name` com o prefixo
`${PROJECT_NAME}-`, bloco de `deploy.resources.limits`, e `networks`
apontando só pra `default` — a menos que esse serviço específico
precise responder requisições de fora, caso em que o instrutor vai te
orientar separadamente sobre como conectá-lo.

Depois de editar, sempre confira antes de subir:

```bash
docker compose config
```

Isso mostra exatamente o que o Compose vai realmente usar, com as
variáveis já substituídas — pega erro de estrutura/indentação antes
dele virar um problema em produção. Se algo que você declarou (uma
rede, um volume) não aparecer nesse output, normalmente é porque
nenhum serviço está usando aquilo ainda — não é um bug, é o Compose
escondendo o que não está em uso.

## Variáveis de ambiente e segredos

- Tudo que é senha/chave fica no `.env` — **nunca commitado** (já está
  no `.gitignore`). Use `.env.example` como referência do que precisa
  existir.
- Se você commitar um segredo de verdade por acidente: apagar o
  arquivo no commit seguinte **não resolve nada** — ele continua
  visível pra sempre no histórico do git, mesmo depois de removido. A
  ação certa é **trocar a senha/chave imediatamente**, sempre, mesmo
  que o repositório seja privado. Isso é parte real do trabalho de
  desenvolvedor: um erro de configuração pode expor informação, e
  saber reagir certo a isso é tão importante quanto não cometer o
  erro.
- O scan de segredos no CI (ver abaixo) existe como uma segunda
  camada — ele pega o que passar batido, mas não substitui prestar
  atenção.

## Seus dados não têm backup automático

O volume nomeado (`${PROJECT_NAME}_pg_data` no exemplo) é a **única
cópia** dos dados do seu banco. Rodar:

```bash
docker compose down -v
```

remove esse volume **permanentemente, sem confirmação**. Use
`docker compose down` (sem `-v`) quando só quiser parar os
containers — os dados continuam intactos pra próxima vez que subir.

## CI/CD — o que cada workflow faz

| Workflow | Quando roda | Onde roda | O que faz |
|---|---|---|---|
| `validate.yml` | toda PR e push fora da `main` | runner do GitHub | confere se o `docker-compose.yml` está estruturalmente correto |
| `secret-scan.yml` | toda PR e push | runner do GitHub | procura por senhas/chaves commitadas por engano |
| `deploy.yml` | push na `main` | runner do servidor | sobe/atualiza os containers de verdade |

Só o `deploy.yml` toca o servidor real, e só depois que algo chega na
`main` — ou seja, depois de revisado e aprovado, nunca direto de uma
PR aberta. Isso é deliberado: nada que alguém escreva numa PR roda no
servidor compartilhado antes de passar por revisão.

Na prática, o fluxo do dia a dia é: editar, abrir PR, esperar os dois
primeiros workflows passarem (ficam verdes/vermelhos automaticamente
no PR), mergear, e o `deploy.yml` sobe a versão nova sozinho. Sem SSH,
sem reiniciar nada manualmente — esse é o ponto.

## Branch de desenvolvimento/teste

Use a branch `dev` para testar mudanças antes de ir pra `main`.

```bash
git checkout -b dev
# ... suas mudanças ...
git push origin dev
```

Isso sobe uma cópia separada da infraestrutura, com nomes diferentes
dos de produção (`${PROJECT_NAME}-dev` em vez de `${PROJECT_NAME}`) —
não compartilha rede, banco, nem volume com a versão real.

Comandos pra essa versão precisam do `-p` com o sufixo `-dev`:

```bash
docker compose -p ${PROJECT_NAME}-dev ps
docker compose -p ${PROJECT_NAME}-dev logs -f
docker compose -p ${PROJECT_NAME}-dev down       # para, mantém os dados
docker compose -p ${PROJECT_NAME}-dev down -v    # para E apaga os dados
```

Quando terminar de testar, derrube a stack de dev — ela ainda consome
os mesmos limites de CPU/memória configurados, mesmo parada de
ninguém olhar.

## Gotchas (coisas que já nos morderam — não repetir)

- **Serviços com armazenamento próprio podem travar com "Operation not
  permitted" na primeira inicialização.** O kernel deste servidor é
  antigo (RHEL7-era), e o filtro seccomp padrão do Docker assume um
  kernel mais novo — bancos de dados, filas de mensagens, e qualquer
  coisa que grava arquivos durante seu próprio `init` pode travar nisso,
  mesmo com as permissões de arquivo corretas. Já está resolvido no
  `example_db` (`security_opt: - seccomp:unconfined`) — copie esse
  bloco pra qualquer novo serviço que faça inicialização própria.
  Confirmado via teste direto no servidor (`docker run` simples falha
  sem a flag, funciona perfeitamente com ela).
- **`docker compose up -d` sozinho só prova que um container *iniciou*,
  não que ele funciona.** Um container pode reportar sucesso e ficar
  travado num loop de crash silenciosamente. Use sempre `--wait
  --wait-timeout 60` junto com um `healthcheck:` real no serviço —
  é isso que transforma "o container existe" em "o container
  realmente funciona" como critério de sucesso no CI.
- **`docker compose down -v` no passo de limpeza só roda DEPOIS de
  capturar os logs.** Se a ordem for invertida, a evidência do que
  deu errado desaparece junto com o container — já aconteceu aqui.

## Comandos úteis

```bash
docker compose config        # valida a estrutura antes de subir
docker compose up -d --build # sobe/reconstrói os containers
docker compose ps            # status dos containers deste projeto
docker compose logs -f       # acompanha os logs em tempo real
docker compose down          # para tudo, mantém os dados
```
