import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkgPath = path.join(root, "package.json");

// Limpa export anterior.
fs.rmSync(path.join(root, "out"), { recursive: true, force: true });

// Resolve o binário do Next instalado em node_modules — evita usar "npx",
// que pode ignorar a instalação local e baixar outra versão do registry.
let nextCli;
try {
  const require = createRequire(pkgPath);
  nextCli = require.resolve("next/dist/bin/next");
} catch {
  console.error("[build] Next não encontrado. Rode `npm install` primeiro.");
  process.exit(1);
}

// next.config.ts já define output: "export", então isso gera ./out estático.
const build = spawnSync(process.execPath, [nextCli, "build"], {
  cwd: root,
  stdio: "inherit",
  shell: false,
});
if (build.status !== 0) process.exit(build.status ?? 1);

// Redirecionamento client-side: evita o 404.html padrão do Next piscando
// antes do router assumir em links profundos (ex.: refresh em /dashboard).
const redirect404 = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta http-equiv="refresh" content="0;url=/"/>
  <title>Redirecionando...</title>
  <script>location.replace("/")</script>
</head>
<body><p style="text-align:center;margin-top:2rem">Redirecionando...</p></body>
</html>
`;
fs.writeFileSync(path.join(root, "out", "404.html"), redirect404, "utf8");
console.log("[build] out/404.html -> redirect to /");
