import { apiDirectUrl, apiUrl, getApiBaseUrl, getDirectApiBaseUrl } from "./api";

export const getApiConfigErrorMessage = (): string =>
  "Não foi possível determinar a URL da API. Em preview ou em URLs `*.vercel.app` longas (deploy único), defina NEXT_PUBLIC_API_BASE_URL (ou NEXT_PUBLIC_API_HOST) no projeto Next — aponte para o host do projeto PHP (ex.: https://seu-projeto-api.vercel.app). Em produção estável, pode omitir se o PHP for `<mesmo-slug>-api.vercel.app`.";

async function fetchApi(url: string, base: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, {
      mode: "cors",
      cache: "no-store",
      ...init
    });
  } catch (e) {
    if (e instanceof TypeError) {
      const localHint =
        base.includes("127.0.0.1:9999") || base.includes("localhost:9999")
          ? " Inicie a API com `npm run dev:api` (ou `npm run dev:local` para Next + PHP juntos)."
          : "";
      throw new Error(
        `Não foi possível conectar à API (${base}).${localHint} Na Vercel: rewrite /api-proxy. Local: confira PostgreSQL, backend/.env e NEXT_PUBLIC_API_BASE_URL.`
      );
    }
    throw e;
  }
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const base = getApiBaseUrl();
  if (!base) {
    throw new Error(getApiConfigErrorMessage());
  }
  return fetchApi(apiUrl(path), base, init);
}

/** Upload direto ao PHP — evita limite de 10MB do proxy Next em dev/producao. */
export async function apiUploadFetch(path: string, init?: RequestInit): Promise<Response> {
  const base = getDirectApiBaseUrl();
  if (!base) {
    throw new Error(getApiConfigErrorMessage());
  }
  return fetchApi(apiDirectUrl(path), base, init);
}

export async function readApiJson(res: Response): Promise<{
  ok: boolean;
  status: number;
  data?: unknown;
  message?: string;
  detail?: string;
  code?: string;
}> {
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        /* fall through to HTML hint */
      }
    }
    if (Object.keys(parsed).length > 0) {
      return {
        ok: res.ok,
        status: res.status,
        data: parsed.data,
        message: typeof parsed.message === "string" ? parsed.message : undefined,
        detail: typeof parsed.detail === "string" ? parsed.detail : undefined,
        code: typeof parsed.code === "string" ? parsed.code : undefined
      };
    }
    const looksHtml = /^\s*</.test(text) || /<html[\s>]/i.test(text);
    const hint = looksHtml
      ? " A API devolveu HTML (rewrite errado ou projeto PHP inexistente). Vercel Web: confira NEXT_PUBLIC_API_BASE_URL no build e GET https://<php>/api/health.php. Local: npm run dev:api + URL http://127.0.0.1:9999."
      : "";
    return {
      ok: false,
      status: res.status,
      message: `Resposta inválida (${res.status}). Verifique a URL da API.${hint}`
    };
  }
  return {
    ok: res.ok,
    status: res.status,
    data: parsed.data,
    message: typeof parsed.message === "string" ? parsed.message : undefined,
    detail: typeof parsed.detail === "string" ? parsed.detail : undefined,
    code: typeof parsed.code === "string" ? parsed.code : undefined
  };
}

export async function apiRequest(
  path: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data?: unknown; message?: string; detail?: string; code?: string }> {
  const res = await apiFetch(path, init);
  return readApiJson(res);
}
