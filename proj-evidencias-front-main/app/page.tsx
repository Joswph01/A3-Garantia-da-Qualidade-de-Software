"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getApiBaseUrl } from "../lib/api";
import { apiFetch, getApiConfigErrorMessage, readApiJson } from "../lib/api-fetch";
import { setSessionUser, type SessionUser } from "../lib/session";
import fadergsLogo from "./assets/fadergs-logo.png";

export default function LoginPage() {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [semApiUrl, setSemApiUrl] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const session = window.localStorage.getItem("app-evidencias-user");
    if (session) router.replace("/dashboard");
  }, [router]);

  useEffect(() => {
    setSemApiUrl(!getApiBaseUrl());
  }, []);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setErro("");
    const payload = {
      nome: login.trim(),
      senha
    };
    try {
      const res = await apiFetch("/api/login.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const json = await readApiJson(res);

      if (!json.ok) {
        if (json.code === "schema_missing") {
          setErro(json.message ?? "Base de dados não configurada. Contate o administrador.");
          return;
        }
        if (json.status === 401) {
          setErro("Tente novamente ou entre em contato com um coordenador.");
          return;
        }
        if (json.status === 403 || /perfil sem acesso ao sistema/i.test(json.message ?? "")) {
          setErro("Perfil sem permissão para acessar o sistema.");
          return;
        }
        const extra = json.detail ? ` (${json.detail})` : "";
        setErro((json.message || "Falha no login.") + extra);
        return;
      }

      if (!json.data || typeof json.data !== "object") {
        setErro("Resposta da API sem dados de sessão.");
        return;
      }

      setSessionUser(json.data as SessionUser);
      router.replace("/dashboard");
    } catch (err) {
      setErro(err instanceof Error ? err.message : getApiConfigErrorMessage());
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="login-screen">
      <div className="login-card">
        <img className="login-logo" src={fadergsLogo.src} alt="FADERGS Centro Universitário" />
        <h1>Acesso ao sistema</h1>
        <p>Entre como professor ou coordenador para gerenciar eventos acadêmicos.</p>
        {semApiUrl && (
          <p className="error-text" role="alert">
            URL da API não detectada (preview/deploy). Defina <code>NEXT_PUBLIC_API_BASE_URL</code> na Vercel ou em{" "}
            <code>frontend/.env.local</code>. Local: use <code>npm run dev:local</code> (PHP na porta 9999).
          </p>
        )}
        <form onSubmit={onSubmit} className="grid" autoComplete="on">
          <label htmlFor="login-login">
            Login
            <input
              id="login-login"
              name="login"
              type="text"
              autoCapitalize="words"
              autoComplete="username"
              className="field"
              required
              suppressHydrationWarning
              value={login ?? ""}
              onChange={(ev) => setLogin(ev.target.value ?? "")}
            />
          </label>
          <label htmlFor="login-senha">
            Senha
            <input
              id="login-senha"
              name="senha"
              type="password"
              autoComplete="current-password"
              className="field"
              required
              suppressHydrationWarning
              value={senha ?? ""}
              onChange={(ev) => setSenha(ev.target.value ?? "")}
            />
          </label>
          <button className="btn" disabled={loading} type="submit">
            {loading ? "Entrando..." : "Entrar"}
          </button>
          {erro && <p className="error-text">{erro}</p>}
        </form>
      </div>
    </section>
  );
}
