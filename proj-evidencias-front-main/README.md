# Evidências — frontend

Next.js (App Router), exportado como site estático. Sem rotas de API ou
server actions — é uma SPA que chama a API PHP (repo `evidencias-back`)
direto via `fetch`, usando CORS aberto do lado PHP.

## Rodar localmente

1. `npm install`
2. Suba a API PHP localmente (veja o repo `evidencias-back`).
3. `npm run dev` — usa `.env.development` (proxy same-origin `/api-proxy`
   para `DEV_PHP_ORIGIN`, evita CORS em dev).

## Build

```
npm run build
```

Gera `./out` (estático). `next.config.ts` já define `output: "export"`,
então isso funciona em qualquer host de arquivos estáticos.

## Variáveis de ambiente (produção)

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_API_VIA_PROXY` | `0` |
| `NEXT_PUBLIC_API_BASE_URL` | `https://api.evidencias.fadconecta.com.br` |

Veja `.env.example`.

## Deploy — Cloudflare Pages

1. Crie um projeto Pages a partir deste repo.
2. Build command: `npm run build`
3. Build output directory: `out`
4. Variável de ambiente: `NODE_VERSION=20` (ou superior)
5. Adicione as duas variáveis da tabela acima.
6. Domínio customizado: `evidencias.fadconecta.com.br`

## Estrutura

```
app/          rotas (App Router): dashboard, eventos, relatorios, usuarios, configuracoes
lib/          cliente da API PHP (lib/api.ts, lib/api-fetch.ts), sessão, helpers
scripts/build.mjs   build estático + redirect de 404
```
