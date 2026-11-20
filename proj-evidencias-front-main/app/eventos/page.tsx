"use client";

import { FormEvent, useEffect, useState } from "react";
import { dedupeById } from "../../lib/dedupe-by-id";
import { apiRequest, apiUploadFetch, readApiJson } from "../../lib/api-fetch";
import { AppShell } from "../components/AppShell";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { FlashMessageOverlay } from "../components/FlashMessageOverlay";
import {
  HorariosEventoEditor,
  LinhaHorario,
  linhasDeOcorrencias,
  novaLinhaHorario,
  ocorrenciasDeLinhas
} from "../components/HorariosEventoEditor";
import { MediaPreview } from "../components/MediaPreview";
import { useFlashMessage } from "../../lib/use-flash-message";
import { getMediaType } from "../../lib/media-url";
import {
  Evento,
  ItemCadastro,
  ProfessorEvento,
  descreverOcorrencia,
  ordenarOcorrencias,
  parseDataApi,
  parseEventCard,
  resumoOcorrencias,
  somaHorasOcorrencias
} from "../../lib/eventos";
import { authHeaders, getSessionUser, SessionUser } from "../../lib/session";

type Usuario = ItemCadastro & { status?: string };

const formatarHoras = (horas: number) => `${horas.toLocaleString("pt-BR")}h`;

export default function EventosPage() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [erro, setErro] = useState("");
  const { message: sucesso, showSuccess, clear: clearSucesso } = useFlashMessage();
  const [midias, setMidias] = useState<string[]>([]);
  const [capaEvento, setCapaEvento] = useState("");
  const [editando, setEditando] = useState<Evento | null>(null);
  // Muda a cada novo/editar/cancelar para remontar os campos nao controlados do formulario.
  const [formKey, setFormKey] = useState(0);
  const [confirmarExclusaoId, setConfirmarExclusaoId] = useState<number | null>(null);
  const [confirmarRemoverMidia, setConfirmarRemoverMidia] = useState<{ url: string; index: number } | null>(null);
  const [conflitoMensagem, setConflitoMensagem] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const [locais, setLocais] = useState<ItemCadastro[]>([]);
  const [salas, setSalas] = useState<ItemCadastro[]>([]);
  const [areas, setAreas] = useState<ItemCadastro[]>([]);
  const [projetos, setProjetos] = useState<ItemCadastro[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);

  const [linhasHorario, setLinhasHorario] = useState<LinhaHorario[]>([novaLinhaHorario()]);
  const [areasSelecionadas, setAreasSelecionadas] = useState<number[]>([]);
  const [projetoSelecionado, setProjetoSelecionado] = useState("");
  const [professores, setProfessores] = useState<ProfessorEvento[]>([]);
  const [professorTexto, setProfessorTexto] = useState("");
  const [publicoAlvoTexto, setPublicoAlvoTexto] = useState("");
  const [relatorioQualitativo, setRelatorioQualitativo] = useState("");

  const isCoordenador = user?.perfil === "coordenador";

  const ordenarPorDataDesc = (lista: Evento[]) =>
    [...lista].sort((a, b) => (parseDataApi(b.data)?.getTime() ?? 0) - (parseDataApi(a.data)?.getTime() ?? 0));

  const carregar = async (silencioso = false) => {
    const session = getSessionUser();
    if (!session) return;
    setUser(session);
    if (!silencioso) setErro("");
    try {
      const json = await apiRequest("/api/events.php", { headers: authHeaders(session) });
      if (!json.ok) {
        if (!silencioso) {
          setErro((json.message || "Não foi possível carregar os eventos.") + (json.detail ? ` (${json.detail})` : ""));
          setEventos([]);
        }
        return;
      }
      setEventos(ordenarPorDataDesc(dedupeById((json.data as Evento[]) || [])));
    } catch (e) {
      if (!silencioso) {
        setErro(e instanceof Error ? e.message : "Não foi possível carregar os eventos.");
        setEventos([]);
      }
    }
  };

  const carregarConfiguracoes = async () => {
    const session = getSessionUser();
    if (!session) return;
    try {
      const [resLocais, resSalas, resAreas, resProjetos, resUsuarios] = await Promise.all([
        apiRequest("/api/locais.php", { headers: authHeaders(session) }),
        apiRequest("/api/salas.php", { headers: authHeaders(session) }),
        apiRequest("/api/areas.php", { headers: authHeaders(session) }),
        apiRequest("/api/projetos.php", { headers: authHeaders(session) }),
        apiRequest("/api/users.php", { headers: authHeaders(session) })
      ]);
      if (resLocais.ok) setLocais((resLocais.data as ItemCadastro[]) || []);
      if (resSalas.ok) setSalas((resSalas.data as ItemCadastro[]) || []);
      if (resAreas.ok) setAreas((resAreas.data as ItemCadastro[]) || []);
      if (resProjetos.ok) setProjetos((resProjetos.data as ItemCadastro[]) || []);
      if (resUsuarios.ok) {
        setUsuarios(((resUsuarios.data as Usuario[]) || []).filter((u) => !u.status || u.status === "A"));
      }
    } catch {
      // silencioso: apenas deixa as listas vazias
    }
  };

  useEffect(() => {
    void carregar();
    void carregarConfiguracoes();
  }, []);

  const limparFormulario = () => {
    setEditando(null);
    setMidias([]);
    setCapaEvento("");
    setLinhasHorario([novaLinhaHorario()]);
    setAreasSelecionadas([]);
    setProjetoSelecionado("");
    setProfessores([]);
    setProfessorTexto("");
    setPublicoAlvoTexto("");
    setRelatorioQualitativo("");
    setFormKey((k) => k + 1);
  };

  const adicionarProfessor = () => {
    const nome = professorTexto.trim().replace(/\s+/g, " ");
    if (!nome) return;
    setProfessorTexto("");
    if (professores.some((p) => p.nome.toLowerCase() === nome.toLowerCase())) return;
    const usuario = usuarios.find((u) => u.nome.trim().toLowerCase() === nome.toLowerCase());
    setProfessores((prev) => [...prev, { nome: usuario ? usuario.nome.trim() : nome, idusuario: usuario?.id ?? null }]);
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro("");
    clearSucesso();

    const fd = new FormData(e.currentTarget);
    const payload = {
      id: editando?.id,
      nome: String(fd.get("nome") ?? ""),
      cargahoraria: String(fd.get("cargahoraria") ?? ""),
      qtdparticipantes: Number(fd.get("qtdparticipantes") ?? 0),
      ocorrencias: ocorrenciasDeLinhas(linhasHorario, locais),
      areas: areasSelecionadas,
      idprojetoextensao: projetoSelecionado ? Number(projetoSelecionado) : null,
      // Nome digitado e nao adicionado ainda conta como professor.
      professores: professorTexto.trim() ? [...professores, { nome: professorTexto.trim(), idusuario: null }] : professores,
      publicoalvo: publicoAlvoTexto.trim(),
      relatorioqualitativo: relatorioQualitativo.trim(),
      capa: capaEvento,
      midias
    };
    const session = getSessionUser();
    if (!session) return;

    try {
      const json = await apiRequest("/api/events.php", {
        method: editando ? "PUT" : "POST",
        headers: authHeaders(session),
        body: JSON.stringify(payload)
      });

      if (!json.ok) {
        if (json.status === 409) {
          setConflitoMensagem(json.message || "Já existe um evento marcado neste horário e local.");
          return;
        }
        setErro((json.message || "Falha ao salvar evento.") + (json.detail ? ` (${json.detail})` : ""));
        return;
      }

      const eraEdicao = !!editando;
      limparFormulario();
      await carregar(true);
      showSuccess(
        json.message || (eraEdicao ? "Evento atualizado com sucesso." : "Evento criado com sucesso.")
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao salvar evento.");
    }
  };

  const podeEditarEvento = (ev: Evento) => isCoordenador || ev.idusuario === user?.id;

  const iniciarEdicao = (ev: Evento) => {
    if (!podeEditarEvento(ev)) return;
    setEditando(ev);
    const card = parseEventCard(ev.card);
    setMidias(card.midias);
    setCapaEvento(card.capa);
    setLinhasHorario(linhasDeOcorrencias(ordenarOcorrencias(ev.ocorrencias)));
    setAreasSelecionadas((ev.areas ?? []).map((a) => a.id));
    setProjetoSelecionado(ev.idprojetoextensao ? String(ev.idprojetoextensao) : "");
    setProfessores(ev.professores ?? []);
    setProfessorTexto("");
    setPublicoAlvoTexto(ev.publicoalvo ?? "");
    setRelatorioQualitativo(ev.relatorioqualitativo ?? "");
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const excluir = async (id: number) => {
    const session = getSessionUser();
    if (!session || session.perfil !== "coordenador") return;
    setConfirmarExclusaoId(null);
    try {
      const json = await apiRequest(`/api/events.php?id=${id}`, {
        method: "DELETE",
        headers: authHeaders(session)
      });
      if (!json.ok) {
        setErro((json.message || "Falha ao excluir evento.") + (json.detail ? ` (${json.detail})` : ""));
        return;
      }
      if (editando?.id === id) limparFormulario();
      await carregar();
      showSuccess("Excluído com sucesso.");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao excluir evento.");
    }
  };

  const uploadArquivo = async (file: File) => {
    const session = getSessionUser();
    if (!session) return;
    setErro("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("arquivo", file);
      const res = await apiUploadFetch("/api/upload.php", {
        method: "POST",
        headers: {
          "X-Role": session.perfil,
          "X-User-Id": String(session.id)
        },
        body: fd
      });
      const json = await readApiJson(res);
      if (!json.ok) {
        setErro((json.message || "Falha no upload.") + (json.detail ? ` (${json.detail})` : ""));
        return;
      }
      const data = json.data as { url?: string } | undefined;
      const url = data?.url;
      if (url) {
        setMidias((prev) => [...prev, url]);
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível enviar o arquivo.");
    } finally {
      setUploading(false);
    }
  };

  const removerMidia = (midiaParaRemover: string, indiceParaRemover: number) => {
    setMidias((prev) => prev.filter((midia, index) => index !== indiceParaRemover || midia !== midiaParaRemover));
    setCapaEvento((capaAtual) => (capaAtual === midiaParaRemover ? "" : capaAtual));
    setConfirmarRemoverMidia(null);
  };

  const horasDosHorarios = somaHorasOcorrencias(
    linhasHorario
      .filter((l) => l.data && l.horaInicio && l.horaFim)
      .map((l) => ({ inicio: `${l.data}T${l.horaInicio}`, fim: `${l.data}T${l.horaFim}` }))
  );

  const avisoCadastroVazio = (texto: string) => (
    <p style={{ margin: 0, color: "#7f1d28" }}>
      {texto}
      {isCoordenador ? " Acesse Configurações para cadastrar." : " Solicite ao coordenador se quiser usar esse campo."}
    </p>
  );

  return (
    <AppShell>
      <FlashMessageOverlay message={sucesso} />
      <section className="grid">
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{editando ? "Editar evento" : "Cadastrar evento"}</h2>
          <form key={formKey} onSubmit={onSubmit} className="grid">
            <label>Nome<input name="nome" className="field" required defaultValue={editando?.nome ?? ""} /></label>

            <HorariosEventoEditor linhas={linhasHorario} onChange={setLinhasHorario} locais={locais} salas={salas} />
            {locais.length === 0 && avisoCadastroVazio("Nenhum local cadastrado.")}

            <fieldset className="form-section">
              <legend>Áreas do curso</legend>
              {areas.length === 0 ? (
                avisoCadastroVazio("Nenhuma área do curso cadastrada.")
              ) : (
                <div className="chip-list">
                  {areas.map((a) => {
                    const ativo = areasSelecionadas.includes(a.id);
                    return (
                      <label key={a.id} className={`chip${ativo ? " is-selected" : ""}`}>
                        <input
                          type="checkbox"
                          checked={ativo}
                          onChange={() =>
                            setAreasSelecionadas((prev) => (ativo ? prev.filter((id) => id !== a.id) : [...prev, a.id]))
                          }
                        />
                        {a.nome}
                      </label>
                    );
                  })}
                </div>
              )}
            </fieldset>

            <label>
              Projeto de extensão
              <select className="field" value={projetoSelecionado} onChange={(e) => setProjetoSelecionado(e.target.value)}>
                <option value="">Não pertence a um projeto de extensão</option>
                {projetos.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </label>

            <fieldset className="form-section">
              <legend>Professores envolvidos ({professores.length})</legend>
              <div className="row">
                <input
                  className="field"
                  style={{ flex: 1, marginTop: 0 }}
                  list="lista-usuarios-professores"
                  placeholder="Digite o nome ou escolha um usuário"
                  value={professorTexto}
                  maxLength={180}
                  onChange={(e) => setProfessorTexto(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      adicionarProfessor();
                    }
                  }}
                />
                <datalist id="lista-usuarios-professores">
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.nome.trim()} />
                  ))}
                </datalist>
                <button className="btn" type="button" onClick={adicionarProfessor}>Adicionar</button>
              </div>
              {professores.length > 0 && (
                <div className="chip-list" style={{ marginTop: 10 }}>
                  {professores.map((p) => (
                    <span key={p.nome} className="chip is-selected">
                      {p.nome}
                      <button
                        type="button"
                        className="chip-remove"
                        aria-label={`Remover ${p.nome}`}
                        onClick={() => setProfessores((prev) => prev.filter((x) => x.nome !== p.nome))}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </fieldset>

            <label>
              Público alvo
              <input
                className="field"
                placeholder="Ex.: Alunos do 1º semestre, professores convidados..."
                value={publicoAlvoTexto}
                onChange={(e) => setPublicoAlvoTexto(e.target.value)}
                maxLength={255}
              />
            </label>
            <div className="row">
              <label style={{ flex: 1 }}>
                Carga horária total do evento
                <input
                  name="cargahoraria"
                  type="number"
                  className="field"
                  min={0}
                  step="0.5"
                  defaultValue={editando?.cargahoraria ?? ""}
                />
                {horasDosHorarios > 0 && (
                  <span className="hint-text">Referência: soma dos horários = {formatarHoras(horasDosHorarios)}</span>
                )}
              </label>
              <label style={{ flex: 1 }}>
                Qtd. participantes
                <input name="qtdparticipantes" type="number" className="field" min={0} defaultValue={editando?.qtdparticipantes ?? 0} />
              </label>
            </div>
            <label>
              Relatório qualitativo
              <textarea
                className="field"
                rows={5}
                placeholder="Descreva como foi o evento: objetivos alcançados, participação, pontos de destaque e melhorias..."
                value={relatorioQualitativo}
                onChange={(e) => setRelatorioQualitativo(e.target.value)}
              />
            </label>
            <label>
              Upload real de foto/vídeo
              <input
                type="file"
                className="field"
                accept="image/*,video/*"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  uploadArquivo(file);
                  e.currentTarget.value = "";
                }}
              />
              {uploading && <p style={{ margin: "6px 0 0 0" }}>Enviando arquivo...</p>}
            </label>
            {capaEvento && (
              <div className="list-item">
                <strong>Capa do evento</strong>
                <div style={{ marginTop: 8 }}>
                  <MediaPreview url={capaEvento} alt="Capa do evento" variant="full" />
                </div>
                <button
                  className="btn danger"
                  type="button"
                  style={{ marginTop: 8 }}
                  onClick={() => {
                    const indice = midias.findIndex((m) => m === capaEvento);
                    if (indice >= 0) {
                      setConfirmarRemoverMidia({ url: capaEvento, index: indice });
                    } else {
                      setCapaEvento("");
                    }
                  }}
                >
                  Remover capa
                </button>
              </div>
            )}
            {midias.length > 0 && (
              <div className="media-thumb-list">
                {midias.map((midia, index) => (
                  <div key={`${midia}-${index}`} className="media-thumb-item">
                    <MediaPreview url={midia} alt={`Anexo ${index + 1}`} variant="thumb" />
                    <div className="row" style={{ margin: 0 }}>
                      <button
                        className="btn danger"
                        type="button"
                        style={{ padding: "6px 10px", fontSize: 13 }}
                        onClick={(e) => {
                          e.preventDefault();
                          setConfirmarRemoverMidia({ url: midia, index });
                        }}
                      >
                        Remover
                      </button>
                      {getMediaType(midia) === "image" && (
                        <button
                          className="btn"
                          type="button"
                          style={{ padding: "6px 10px", fontSize: 13 }}
                          disabled={capaEvento === midia}
                          onClick={() => setCapaEvento(midia)}
                        >
                          {capaEvento === midia ? "Capa fixada" : "Fixar capa"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="row">
              <button className="btn" type="submit">{editando ? "Salvar alterações" : "Salvar evento"}</button>
              {editando && (
                <button className="btn" type="button" onClick={limparFormulario} style={{ background: "#8a8a8a" }}>
                  Cancelar
                </button>
              )}
            </div>
            {erro && <p className="error-text">{erro}</p>}
          </form>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Eventos cadastrados</h2>
          <div className="grid">
            {eventos.map((ev) => {
              const { midias: anexos, capa } = parseEventCard(ev.card);
              const ocorrencias = ordenarOcorrencias(ev.ocorrencias);
              const publicoAlvoEvento = (ev.publicoalvo ?? "").trim();
              const relatorio = (ev.relatorioqualitativo ?? "").trim();
              return (
                <div key={ev.id} className="list-item">
                  {capa && (
                    <div style={{ marginBottom: 10, maxWidth: 420 }}>
                      <MediaPreview url={capa} alt={`Capa do evento ${ev.nome}`} variant="full" />
                    </div>
                  )}
                  <strong>{ev.nome}</strong>
                  {ocorrencias.length === 1 ? (
                    <p style={{ margin: "8px 0" }}>{descreverOcorrencia(ocorrencias[0])}</p>
                  ) : (
                    <details style={{ margin: "8px 0" }}>
                      <summary>{resumoOcorrencias(ocorrencias)}</summary>
                      <ul className="horario-lista">
                        {ocorrencias.map((oc, i) => (
                          <li key={oc.id ?? i}>{descreverOcorrencia(oc)}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {ev.area_nome && (
                    <p style={{ margin: "4px 0" }}>
                      <strong>{(ev.areas?.length ?? 0) > 1 ? "Áreas do curso:" : "Área do curso:"}</strong> {ev.area_nome}
                    </p>
                  )}
                  {ev.projeto_nome && (
                    <p style={{ margin: "4px 0" }}>
                      <strong>Projeto de extensão:</strong> {ev.projeto_nome}
                    </p>
                  )}
                  {publicoAlvoEvento && (
                    <p style={{ margin: "4px 0" }}>
                      <strong>Público alvo:</strong> {publicoAlvoEvento}
                    </p>
                  )}
                  {ev.cargahoraria !== null && ev.cargahoraria !== undefined && (
                    <p style={{ margin: "4px 0" }}>
                      <strong>Carga horária:</strong> {ev.cargahoraria}h
                    </p>
                  )}
                  {(ev.professores?.length ?? 0) > 0 ? (
                    <p style={{ margin: "4px 0" }}>
                      <strong>Professores envolvidos:</strong> {ev.professores!.map((p) => p.nome).join(", ")}
                    </p>
                  ) : (
                    !!ev.qtdprofessores && (
                      <p style={{ margin: "4px 0" }}>
                        <strong>Professores envolvidos:</strong> {ev.qtdprofessores}
                      </p>
                    )
                  )}
                  {relatorio && (
                    <details style={{ margin: "4px 0" }}>
                      <summary><strong>Relatório qualitativo</strong></summary>
                      <p style={{ margin: "6px 0", whiteSpace: "pre-wrap" }}>{relatorio}</p>
                    </details>
                  )}
                  {Array.isArray(anexos) && anexos.length > 0 && (
                    <div style={{ marginBottom: 8 }}>
                      <p style={{ margin: "0 0 8px 0" }}>Anexos: {anexos.length}</p>
                      <div className="media-thumb-list">
                        {anexos.map((anexo, anexoIndex) => (
                          <div key={`${anexo}-${anexoIndex}`} className="media-thumb-item">
                            <MediaPreview url={anexo} alt={`Anexo ${anexoIndex + 1}`} variant="thumb" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="row">
                    {podeEditarEvento(ev) && (
                      <button className="btn" type="button" onClick={() => iniciarEdicao(ev)}>Editar</button>
                    )}
                    {user?.perfil === "coordenador" && (
                      <button className="btn danger" type="button" onClick={() => setConfirmarExclusaoId(ev.id)}>Excluir</button>
                    )}
                  </div>
                </div>
              );
            })}
            {eventos.length === 0 && <p>Nenhum evento cadastrado.</p>}
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmarExclusaoId !== null}
        title="Excluir evento"
        message="Você realmente deseja excluir este evento? Todos os horários dele também serão removidos."
        onConfirm={() => confirmarExclusaoId !== null && void excluir(confirmarExclusaoId)}
        onCancel={() => setConfirmarExclusaoId(null)}
      />

      <ConfirmDialog
        open={confirmarRemoverMidia !== null}
        title="Remover anexo"
        message="Você realmente deseja remover esta imagem ou vídeo?"
        confirmLabel="Sim, remover"
        onConfirm={() => {
          if (confirmarRemoverMidia) removerMidia(confirmarRemoverMidia.url, confirmarRemoverMidia.index);
        }}
        onCancel={() => setConfirmarRemoverMidia(null)}
      />

      {conflitoMensagem !== null && (
        <div className="confirm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="conflito-evento-titulo">
          <div className="confirm-modal" style={{ textAlign: "center" }}>
            <h3 id="conflito-evento-titulo">Horário indisponível</h3>
            <p>{conflitoMensagem}</p>
            <div className="confirm-modal-actions" style={{ justifyContent: "center" }}>
              <button className="btn" type="button" onClick={() => setConflitoMensagem(null)}>
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
