import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Garante que .env.development seja lido antes do rewrite abaixo. */
const projectDir = path.dirname(fileURLToPath(import.meta.url));
loadEnvConfig(projectDir);

/**
 * Dev local apenas: same-origin /api-proxy/* evita CORS ao testar contra um
 * PHP local. Ative com NEXT_PUBLIC_API_VIA_PROXY=1 + DEV_PHP_ORIGIN no
 * .env.development.
 *
 * Em produção isso não é usado — lib/api.ts lê NEXT_PUBLIC_API_BASE_URL e
 * chama a API PHP direto (CORS já está liberado no lado PHP).
 */
const enableLocalApiProxy = process.env.NEXT_PUBLIC_API_VIA_PROXY === "1";
const phpDevOrigin =
  (process.env.DEV_PHP_ORIGIN ?? "").trim() || "http://127.0.0.1:9999";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Uploads de mídia (fotos/vídeos) passam pelo rewrite /api-proxy em dev.
    proxyClientMaxBodySize: "50mb",
  },
  async rewrites() {
    if (!enableLocalApiProxy) return [];
    const origin = phpDevOrigin.replace(/\/+$/, "");
    return [{ source: "/api-proxy/:path*", destination: `${origin}/api/:path*` }];
  },
  // Site estático — sem rotas de API ou server actions no Next, então
  // sempre exportamos para HTML/JS estático (deploy: Cloudflare Pages).
  output: "export",
};

export default nextConfig;
