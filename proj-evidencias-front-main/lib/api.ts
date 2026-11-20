const trimSlash = (s: string): string => s.trim().replace(/\/+$/, "");

/** Base padrao local sem .env: servidor PHP embutido em backend/ (npm run dev:api). XAMPP: use NEXT_PUBLIC_API_BASE_URL em .env.local */
const LOCAL_DEFAULT_API = "http://127.0.0.1:9999";

const useEdgeProxy = process.env.NEXT_PUBLIC_API_VIA_PROXY === "1";

/**
 * URLs geradas pela Vercel (preview ou deploy unico) costumam ser
 * `{projeto}-{hash}-{time}.vercel.app` — varios segmentos. Nao devemos acrescentar `-api`
 * (geraria hosts inexistentes como `...-projects-api.vercel.app`).
 */
function isLikelyVercelDeploymentHostname(slug: string): boolean {
  if (slug.toLowerCase().includes("-git-")) return true;
  const parts = slug.split("-").filter(Boolean);
  return parts.length >= 5;
}

/**
 * Base absoluta do backend PHP (sem barra final).
 * 1) NEXT_PUBLIC_API_BASE_URL — prioridade (Vercel / .env.local)
 * 2) NEXT_PUBLIC_API_HOST — apenas hostname (ex.: meu-projeto-api.vercel.app) ou URL completa
 * 3) localhost → PHP embutido http://127.0.0.1:9999 (npm run dev:api) ou XAMPP via .env.local
 * 4) Producao Vercel: alias estavel `https://<slug>.vercel.app` → `https://<slug>-api.vercel.app`
 * 5) Preview (VERCEL_ENV), `-git-` no slug, ou hostname de deploy longo: "" — defina NEXT_PUBLIC_API_BASE_URL
 *
 * Modo proxy (NEXT_PUBLIC_API_VIA_PROXY=1, build na Vercel): mesma origem + rewrite `/api-proxy/*` → PHP.
 */
function resolvePhpApiBaseUrl(options: { allowProxyOrigin: boolean }): string {
  if (options.allowProxyOrigin && useEdgeProxy) {
    if (typeof window !== "undefined") {
      return trimSlash(window.location.origin);
    }
    if (process.env.VERCEL_URL) {
      return trimSlash(`https://${process.env.VERCEL_URL}`);
    }
    const port = process.env.PORT || "3000";
    return trimSlash(`http://127.0.0.1:${port}`);
  }

  const fromEnv = trimSlash(process.env.NEXT_PUBLIC_API_BASE_URL ?? "");
  if (fromEnv) return fromEnv;

  const fromHost = trimSlash(process.env.NEXT_PUBLIC_API_HOST ?? "");
  if (fromHost) {
    return fromHost.includes("://") ? fromHost : `https://${fromHost}`;
  }

  if (typeof window !== "undefined") {
    const { hostname, protocol } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return trimSlash(LOCAL_DEFAULT_API);
    }

    const m = hostname.match(/^([a-z0-9-]+)\.vercel\.app$/i);
    if (m) {
      const slug = m[1];
      if (slug.toLowerCase().endsWith("-api")) {
        return trimSlash(`${protocol}//${hostname}`);
      }
      const vercelEnv = (process.env.NEXT_PUBLIC_VERCEL_ENV ?? "").toLowerCase();
      if (vercelEnv === "preview") {
        return "";
      }
      if (isLikelyVercelDeploymentHostname(slug)) {
        return "";
      }
      return `https://${slug}-api.vercel.app`;
    }
  }

  if (process.env.NODE_ENV === "development") {
    return trimSlash(LOCAL_DEFAULT_API);
  }

  return "";
}

export function getApiBaseUrl(): string {
  return resolvePhpApiBaseUrl({ allowProxyOrigin: true });
}

/** URL direta do PHP — uploads grandes nao passam pelo proxy Next (limite padrao 10MB). */
export function getDirectApiBaseUrl(): string {
  return resolvePhpApiBaseUrl({ allowProxyOrigin: false });
}

export function isApiBaseConfigured(): boolean {
  return useEdgeProxy || Boolean(getApiBaseUrl());
}

export function apiUrl(path: string): string {
  const raw = path.startsWith("/") ? path : `/${path}`;
  const p =
    useEdgeProxy && raw.startsWith("/api/") ? `/api-proxy${raw.slice(4)}` : raw;
  const base = trimSlash(getApiBaseUrl());
  if (!base) return p;
  return `${base}${p}`;
}

export function apiDirectUrl(path: string): string {
  const raw = path.startsWith("/") ? path : `/${path}`;
  const base = trimSlash(getDirectApiBaseUrl());
  if (!base) return raw;
  return `${base}${raw}`;
}
