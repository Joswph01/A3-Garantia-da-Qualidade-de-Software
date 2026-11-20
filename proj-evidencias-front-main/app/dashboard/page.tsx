"use client";

import { useEffect, useState } from "react";
import { AppShell } from "../components/AppShell";
import { AgendaCalendario } from "../components/AgendaCalendario";
import { apiRequest } from "../../lib/api-fetch";
import { authHeaders, getSessionUser, SessionUser } from "../../lib/session";

type Relatorio = {
  total_eventos: number;
  total_usuarios: number;
  total_evidencias: number;
  total_participantes: number;
};

const intervaloMesAtual = () => {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  const inicio = `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  const fim = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(ultimoDia).padStart(2, "0")}`;
  return { inicio, fim };
};

export default function DashboardPage() {
  const [dados, setDados] = useState<Relatorio | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const session = getSessionUser();
    if (!session) return;
    setUser(session);
    let cancelled = false;
    (async () => {
      try {
        const { inicio, fim } = intervaloMesAtual();
        const [json, jsonMes] = await Promise.all([
          apiRequest("/api/reports.php", { headers: authHeaders(session) }),
          apiRequest(`/api/reports.php?start_date=${inicio}&end_date=${fim}`, { headers: authHeaders(session) })
        ]);
        if (cancelled) return;
        if (json.ok && json.data) {
          const base = json.data as Relatorio;
          const mes = jsonMes.ok && jsonMes.data ? (jsonMes.data as Relatorio) : null;
          setDados({
            ...base,
            total_participantes: mes?.total_participantes ?? 0
          });
        } else {
          setDados(null);
        }
      } catch {
        if (!cancelled) setDados(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppShell>
      <section className="grid">
        <div className="hero-card">
          <h2>Painel de eventos acadêmicos</h2>
          <p>
            {user?.perfil === "coordenador"
              ? "Visão completa para coordenação: controle de usuários, eventos e relatórios."
              : "Visão do professor: consulte todos os eventos no calendário e gerencie apenas os seus."}
          </p>
        </div>
        <AgendaCalendario />
        <div className="grid grid-3">
          <article className="card">
            <h3>Total de eventos</h3>
            <p className="kpi">{dados?.total_eventos ?? 0}</p>
          </article>
          <article className="card">
            <h3>Total de evidências</h3>
            <p className="kpi">{dados?.total_evidencias ?? 0}</p>
          </article>
          <article className="card">
            <h3>Total de participantes no mês</h3>
            <p className="kpi">{dados?.total_participantes ?? 0}</p>
          </article>
        </div>
      </section>
    </AppShell>
  );
}
