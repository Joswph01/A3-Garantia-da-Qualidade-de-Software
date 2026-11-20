# Backend do projeto (template genérico)

Este template funciona pra qualquer linguagem/framework — mas só
cobre o que é igual em todo projeto. O resto é decisão de quem está
construindo, exatamente como você decidiria entre compilar Java ou
rodar PHP direto.

## O que é protegido (não altere a estrutura, só os valores via Variables/Secrets)

- `docker-compose.yml` — nomes de rede e do container vêm de
  `${PROJECT_NAME}`, nunca digitados à mão. Isso existe pra um erro
  de digitação não quebrar o roteamento do nginx global ou a conexão
  com o banco.
- `deploy.yml` / `deploy-dev.yml` — genéricos de propósito. Eles só
  rodam `docker compose up --build --wait` — todo o comportamento
  específico da sua stack vive dentro do `Dockerfile`, não aqui.
- `secret-scan.yml` — igual em todo repo do FADConecta.

## O que é seu — substitua completamente

- **`Dockerfile`** — o que está aqui agora é um placeholder (nginx
  servindo a página padrão) só pra provar que a rede e os nomes
  funcionam. Troque pelo Dockerfile real da sua stack. As únicas
  regras: expor a porta 80, e ter um `HEALTHCHECK` que reflita de
  verdade se a aplicação está pronta.
- **`validate.yml`** — defina a validação real da sua stack (lint,
  testes, ou simplesmente "compila sem erro").
- **Os nomes das variáveis em `environment:`** no `docker-compose.yml`
  — adapte pro que sua aplicação espera ler.

## Configuração necessária (Settings → Secrets and variables → Actions)

| Tipo | Nome | Valor |
|---|---|---|
| Variable | `PROJECT_NAME` | mesmo valor do `PROJECT_NAME` do `${PROJECT_NAME}-infra` |
| Secret | `DB_PASS` | mesmo valor do `DB_PASS` do `${PROJECT_NAME}-infra` |

Esses dois valores **têm que ser idênticos** aos do repositório
`-infra` do mesmo projeto — é assim que esta API encontra o banco que
a infra já criou.

## Branch `dev`

Sobe um container de teste temporário, conectado na rede e no banco
**reais** do projeto — seguro porque o healthcheck deveria ser
sempre só leitura. Builda, confirma saudável, derruba. Nunca fica
nada rodando depois.

## Gotchas (coisas que já nos morderam — não repetir)

- **`container_name` precisa usar `${CONTAINER_NAME}`, não
  `${PROJECT_NAME}-api` direto.** Sem essa indireção, o container de
  teste do `dev` tenta usar o mesmo nome do container de produção e
  trava com "Conflict. The container name is already in use" — só
  aparece quando os dois rodam ao mesmo tempo, então pode passar
  despercebido até alguém testar de verdade.
- **`DB_PASS` precisa ser idêntico, caractere por caractere, ao do
  repositório `-infra`.** Um valor diferente não dá erro óbvio — dá
  "password authentication failed", que parece um problema de rede
  ou de configuração, não de senha errada. Sempre copiar o valor
  literal, nunca gerar um novo.
- **Extensões PHP que compilam do zero (`pdo_pgsql`, etc.) geralmente
  precisam da lib de desenvolvimento correspondente instalada
  primeiro** (`libpq-dev` pro Postgres) — sem isso o build falha com
  "Cannot find libpq-fe.h", mesmo com o comando de instalação da
  extensão escrito corretamente.
- **Um `HEALTHCHECK` com janela de tempo curta pode reportar
  `unhealthy` mesmo numa aplicação que funciona perfeitamente** —
  simplesmente porque o processo (Apache, etc.) ainda não tinha
  terminado de inicializar quando a primeira tentativa rodou. Dê um
  `start-period` generoso (15–30s) antes de desconfiar da aplicação
  em si.
