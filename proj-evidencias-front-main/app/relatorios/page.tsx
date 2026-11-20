"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { dedupeById } from "../../lib/dedupe-by-id";
import { apiRequest } from "../../lib/api-fetch";
import { gerarRelatorioInstitucionalPpt } from "../../lib/gerar-relatorio-ppt";
import { AppShell } from "../components/AppShell";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { FlashMessageOverlay } from "../components/FlashMessageOverlay";
import { useFlashMessage } from "../../lib/use-flash-message";
import { Evento, ItemCadastro, descreverOcorrencia, ordenarOcorrencias, resumoOcorrencias } from "../../lib/eventos";
import { authHeaders, getSessionUser, SessionUser } from "../../lib/session";

type Relatorio = {
  total_eventos: number;
  total_usuarios: number;
  total_evidencias: number;
  media_participantes: number;
  eventos: Evento[];
};

export default function RelatoriosPage() {
  const [dados, setDados] = useState<Relatorio | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [erro, setErro] = useState("");
  const { message: sucesso, showSuccess, clear: clearSucesso } = useFlashMessage();
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [confirmarExclusaoId, setConfirmarExclusaoId] = useState<number | null>(null);
  const [dataInicial, setDataInicial] = useState("");
  const [dataFinal, setDataFinal] = useState("");
  const [gerandoPpt, setGerandoPpt] = useState(false);
  const [projetos, setProjetos] = useState<ItemCadastro[]>([]);
  const [projetoFiltro, setProjetoFiltro] = useState("");

  const carregar = async (start = dataInicial, end = dataFinal, projeto = projetoFiltro) => {
    const session = getSessionUser();
    if (!session) return;
    setUser(session);
    setErro("");
    try {
      const qs = new URLSearchParams();
      if (start) qs.set("start_date", start);
      if (end) qs.set("end_date", end);
      if (projeto) qs.set("idprojetoextensao", projeto);
      const path = qs.toString() ? `/api/reports.php?${qs.toString()}` : "/api/reports.php";
      const json = await apiRequest(path, { headers: authHeaders(session) });
      if (!json.ok) {
        setErro((json.message || "Falha ao carregar relatorios.") + (json.detail ? ` (${json.detail})` : ""));
        setDados(null);
        return;
      }
      const payload = json.data as Relatorio;
      setDados({ ...payload, eventos: dedupeById(payload.eventos ?? []) });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao carregar relatorios.");
      setDados(null);
    }
  };

  useEffect(() => {
    const hoje = new Date();
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const dataIni = inicioMes.toISOString().slice(0, 10);
    const dataFim = hoje.toISOString().slice(0, 10);
    setDataInicial(dataIni);
    setDataFinal(dataFim);
    void carregar(dataIni, dataFim);
    const session = getSessionUser();
    if (session) {
      void apiRequest("/api/projetos.php", { headers: authHeaders(session) }).then((json) => {
        if (json.ok) setProjetos((json.data as ItemCadastro[]) || []);
      });
    }
  }, []);

  const gerarPowerPoint = async () => {
    if (!dados) {
      setErro("Carregue os dados do periodo antes de gerar o relatorio.");
      return;
    }
    setGerandoPpt(true);
    setErro("");
    try {
      await gerarRelatorioInstitucionalPpt({
        eventos: dados.eventos,
        dataInicial,
        dataFinal
      });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao gerar relatorio institucional.");
    } finally {
      setGerandoPpt(false);
    }
  };

  const excluirRelatorio = async (id: number) => {
    const session = getSessionUser();
    if (!session || session.perfil !== "coordenador") return;
    setConfirmarExclusaoId(null);
    clearSucesso();
    const json = await apiRequest(`/api/reports.php?id=${id}`, {
      method: "DELETE",
      headers: authHeaders(session)
    });
    if (!json.ok) {
      setErro((json.message || "Falha ao excluir relatorio.") + (json.detail ? ` (${json.detail})` : ""));
      return;
    }
    await carregar();
    showSuccess("Excluido com sucesso.");
  };

  const salvarRelatorio = async (evento: { id: number; nome: string; qtdparticipantes: number }) => {
    const session = getSessionUser();
    if (!session || session.perfil !== "coordenador") return;
    clearSucesso();
    const json = await apiRequest("/api/reports.php", {
      method: "PUT",
      headers: authHeaders(session),
      body: JSON.stringify(evento)
    });
    if (!json.ok) {
      setErro((json.message || "Falha ao editar relatorio.") + (json.detail ? ` (${json.detail})` : ""));
      return;
    }
    setEditandoId(null);
    showSuccess();
    await carregar();
  };

  return (
    <AppShell>
      <FlashMessageOverlay message={sucesso} />
      <section className="grid">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>
            {user?.perfil === "coordenador" ? "Relatorios gerais da coordenacao" : "Relatorios dos seus eventos"}
          </h2>
          <div className="row" style={{ alignItems: "end" }}>
            <label>
              Data inicial
              <input type="date" className="field" value={dataInicial} onChange={(e) => setDataInicial(e.target.value)} />
            </label>
            <label>
              Data final
              <input type="date" className="field" value={dataFinal} onChange={(e) => setDataFinal(e.target.value)} />
            </label>
            <label>
              Projeto de extensão
              <select className="field" value={projetoFiltro} onChange={(e) => setProjetoFiltro(e.target.value)}>
                <option value="">Todos</option>
                {projetos.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </label>
            <button className="btn" type="button" onClick={() => void carregar()}>
              Aplicar filtro
            </button>
            <button className="btn" type="button" disabled={gerandoPpt || !dados} onClick={() => void gerarPowerPoint()}>
              {gerandoPpt ? "Gerando..." : "Gerar Relatório Institucional"}
            </button>
          </div>
          {!dados && !erro && <p>Carregando...</p>}
          {erro ? <p className="error-text">{erro}</p> : null}
          {dados && (
            <div className="grid grid-3">
              <div className="card"><strong>Total de eventos</strong><p>{dados.total_eventos}</p></div>
              {user?.perfil === "coordenador" && <div className="card"><strong>Total de usuarios</strong><p>{dados.total_usuarios}</p></div>}
              <div className="card"><strong>Total de evidencias</strong><p>{dados.total_evidencias}</p></div>
              <div className="card"><strong>Media de participantes</strong><p>{dados.media_participantes}</p></div>
            </div>
          )}
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Eventos do relatorio</h3>
          {!dados && erro ? (
            <p style={{ margin: "8px 0 0", color: "#6b2b33", fontSize: 14 }}>
              Os eventos do periodo aparecem aqui quando a API responder.
            </p>
          ) : null}
          {!erro && dados && dados.eventos.length === 0 ? (
            <p style={{ margin: "8px 0 0", color: "#6b2b33", fontSize: 14 }}>Nenhum evento no periodo selecionado.</p>
          ) : null}
          <div className="grid">
            {dados?.eventos?.map((evento) => (
              <div key={evento.id} className="list-item">
                {editandoId === evento.id ? (
                  <form
                    className="grid"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      salvarRelatorio({
                        id: evento.id,
                        nome: String(fd.get("nome") ?? ""),
                        qtdparticipantes: Number(fd.get("qtdparticipantes") ?? 0)
                      });
                    }}
                  >
                    <label>Nome<input name="nome" className="field" defaultValue={evento.nome} required /></label>
                    <label>
                      Qtd. participantes
                      <input name="qtdparticipantes" type="number" className="field" defaultValue={evento.qtdparticipantes} required min={0} />
                    </label>
                    <p className="hint-text" style={{ margin: 0 }}>Horários, locais e demais campos são editados na tela de Eventos.</p>
                    <div className="row">
                      <button className="btn" type="submit">Salvar</button>
                      <button className="btn" type="button" onClick={() => setEditandoId(null)}>Cancelar</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <strong>{evento.nome}</strong>
                    <p style={{ margin: "6px 0" }}>
                      {(evento.ocorrencias?.length ?? 0) === 1
                        ? descreverOcorrencia(ordenarOcorrencias(evento.ocorrencias)[0])
                        : resumoOcorrencias(evento.ocorrencias)}
                    </p>
                    {(evento.area_nome || evento.projeto_nome) && (
                      <p style={{ margin: "4px 0" }} className="hint-text">
                        {[evento.area_nome, evento.projeto_nome && `Projeto: ${evento.projeto_nome}`].filter(Boolean).join(" | ")}
                      </p>
                    )}
                  </>
                )}
                {user?.perfil === "coordenador" && (
                  <div className="row">
                    <button className="btn" type="button" onClick={() => setEditandoId(evento.id)}>
                      Editar
                    </button>
                    <Link href="/eventos" className="btn" style={{ textDecoration: "none" }}>
                      Abrir Eventos
                    </Link>
                    <button className="btn danger" type="button" onClick={() => setConfirmarExclusaoId(evento.id)}>
                      Excluir
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmarExclusaoId !== null}
        title="Excluir registro"
        message="Voce realmente deseja excluir este evento do relatorio?"
        onConfirm={() => confirmarExclusaoId !== null && void excluirRelatorio(confirmarExclusaoId)}
        onCancel={() => setConfirmarExclusaoId(null)}
      />
    </AppShell>
  );
}
