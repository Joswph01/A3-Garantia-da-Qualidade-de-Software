"use client";

import { useState } from "react";
import { DIAS_SEMANA_CURTO, ItemCadastro, Ocorrencia, gerarDatasRecorrentes, parseDataApi } from "../../lib/eventos";

/** Linha do formulario: uma data com hora de inicio/fim e local/sala. */
export type LinhaHorario = {
  chave: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  idlocal: string;
  idsala: string;
};

const LOCAL_SALA_DE_AULA = "Sala de aula";

export const localExigeSala = (nomeLocal?: string) =>
  (nomeLocal ?? "").trim().toLowerCase() === LOCAL_SALA_DE_AULA.toLowerCase();

let contadorChave = 0;
const novaChave = () => `h${Date.now()}-${contadorChave++}`;

/** Nova linha herdando horario e local da linha base (para nao redigitar). */
export const novaLinhaHorario = (base?: LinhaHorario): LinhaHorario => ({
  chave: novaChave(),
  data: "",
  horaInicio: base?.horaInicio ?? "",
  horaFim: base?.horaFim ?? "",
  idlocal: base?.idlocal ?? "",
  idsala: base?.idsala ?? ""
});

export const linhasDeOcorrencias = (ocorrencias: Ocorrencia[] = []): LinhaHorario[] => {
  const linhas = ocorrencias.map((oc) => ({
    chave: novaChave(),
    data: oc.inicio.slice(0, 10),
    horaInicio: oc.inicio.slice(11, 16),
    horaFim: oc.fim ? oc.fim.slice(11, 16) : "",
    idlocal: oc.idlocal ? String(oc.idlocal) : "",
    idsala: oc.idsala ? String(oc.idsala) : ""
  }));
  return linhas.length > 0 ? linhas : [novaLinhaHorario()];
};

/** Converte as linhas para o payload da API; sala so vale para locais que exigem sala. */
export const ocorrenciasDeLinhas = (linhas: LinhaHorario[], locais: ItemCadastro[]) =>
  linhas.map((l) => {
    const local = locais.find((x) => String(x.id) === l.idlocal);
    return {
      inicio: `${l.data}T${l.horaInicio}`,
      fim: `${l.data}T${l.horaFim}`,
      idlocal: local ? local.id : null,
      idsala: local && localExigeSala(local.nome) && l.idsala ? Number(l.idsala) : null
    };
  });

const ordenarLinhas = (linhas: LinhaHorario[]) =>
  [...linhas].sort((a, b) => `${a.data} ${a.horaInicio}`.localeCompare(`${b.data} ${b.horaInicio}`));

type LocalSalaProps = {
  idlocal: string;
  idsala: string;
  locais: ItemCadastro[];
  salas: ItemCadastro[];
  onChange: (idlocal: string, idsala: string) => void;
};

function LocalSalaCampos({ idlocal, idsala, locais, salas, onChange }: LocalSalaProps) {
  const local = locais.find((l) => String(l.id) === idlocal);
  return (
    <>
      <label>
        Local
        <select
          className="field"
          value={idlocal}
          onChange={(e) => {
            const novo = locais.find((l) => String(l.id) === e.target.value);
            onChange(e.target.value, localExigeSala(novo?.nome) ? idsala : "");
          }}
        >
          <option value="">Sem local definido</option>
          {locais.map((l) => (
            <option key={l.id} value={l.id}>{l.nome}</option>
          ))}
        </select>
      </label>
      {localExigeSala(local?.nome) && (
        <label>
          Sala
          <select className="field" value={idsala} onChange={(e) => onChange(idlocal, e.target.value)}>
            <option value="">Sem sala definida</option>
            {salas.map((s) => (
              <option key={s.id} value={s.id}>{s.nome}</option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

type Props = {
  linhas: LinhaHorario[];
  onChange: (linhas: LinhaHorario[]) => void;
  locais: ItemCadastro[];
  salas: ItemCadastro[];
};

export function HorariosEventoEditor({ linhas, onChange, locais, salas }: Props) {
  const [mostrarRecorrencia, setMostrarRecorrencia] = useState(false);
  const [rec, setRec] = useState({ dias: [] as number[], dataInicio: "", dataFim: "", horaInicio: "", horaFim: "", idlocal: "", idsala: "" });
  const [recMensagem, setRecMensagem] = useState("");

  const atualizarLinha = (chave: string, campos: Partial<LinhaHorario>) =>
    onChange(linhas.map((l) => (l.chave === chave ? { ...l, ...campos } : l)));

  const abrirRecorrencia = () => {
    const ultima = linhas[linhas.length - 1];
    setRec((r) => ({
      ...r,
      horaInicio: r.horaInicio || ultima?.horaInicio || "",
      horaFim: r.horaFim || ultima?.horaFim || "",
      idlocal: r.idlocal || ultima?.idlocal || "",
      idsala: r.idsala || ultima?.idsala || ""
    }));
    setRecMensagem("");
    setMostrarRecorrencia((v) => !v);
  };

  const gerarRecorrencia = () => {
    if (rec.dias.length === 0 || !rec.dataInicio || !rec.dataFim || !rec.horaInicio || !rec.horaFim) {
      setRecMensagem("Escolha os dias da semana e preencha período e horários.");
      return;
    }
    if (rec.horaFim <= rec.horaInicio) {
      setRecMensagem("A hora de fim deve ser depois da hora de início.");
      return;
    }
    const datas = gerarDatasRecorrentes(rec.dataInicio, rec.dataFim, rec.dias);
    if (datas.length === 0) {
      setRecMensagem("Nenhuma data encontrada nesse período para os dias escolhidos.");
      return;
    }
    const existentes = new Set(linhas.map((l) => `${l.data} ${l.horaInicio}`));
    const novas = datas
      .filter((d) => !existentes.has(`${d} ${rec.horaInicio}`))
      .map((data) => ({ chave: novaChave(), data, horaInicio: rec.horaInicio, horaFim: rec.horaFim, idlocal: rec.idlocal, idsala: rec.idsala }));
    // Linhas ainda sem data sao descartadas ao gerar.
    onChange(ordenarLinhas([...linhas.filter((l) => l.data), ...novas]));
    setRecMensagem(`${novas.length} data(s) adicionada(s). Remova abaixo as que não acontecerão (ex.: feriados).`);
  };

  return (
    <fieldset className="form-section">
      <legend>Horários ({linhas.length})</legend>
      <div className="grid" style={{ gap: 10 }}>
        {linhas.map((l) => {
          const dt = l.data ? parseDataApi(`${l.data}T12:00:00`) : null;
          return (
            <div key={l.chave} className="horario-row">
              <label>
                Data {dt && <span className="hint-text">({DIAS_SEMANA_CURTO[dt.getDay()]})</span>}
                <input type="date" className="field" required value={l.data} onChange={(e) => atualizarLinha(l.chave, { data: e.target.value })} />
              </label>
              <label>
                Início
                <input type="time" className="field" required value={l.horaInicio} onChange={(e) => atualizarLinha(l.chave, { horaInicio: e.target.value })} />
              </label>
              <label>
                Fim
                <input type="time" className="field" required value={l.horaFim} onChange={(e) => atualizarLinha(l.chave, { horaFim: e.target.value })} />
              </label>
              <LocalSalaCampos
                idlocal={l.idlocal}
                idsala={l.idsala}
                locais={locais}
                salas={salas}
                onChange={(idlocal, idsala) => atualizarLinha(l.chave, { idlocal, idsala })}
              />
              <button
                className="btn danger horario-remover"
                type="button"
                disabled={linhas.length === 1}
                onClick={() => onChange(linhas.filter((x) => x.chave !== l.chave))}
              >
                Remover
              </button>
            </div>
          );
        })}
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" type="button" onClick={() => onChange([...linhas, novaLinhaHorario(linhas[linhas.length - 1])])}>
          + Adicionar horário
        </button>
        <button className="btn secondary" type="button" onClick={abrirRecorrencia}>
          {mostrarRecorrencia ? "Fechar repetição" : "Repetir semanalmente"}
        </button>
      </div>

      {mostrarRecorrencia && (
        <div className="recorrencia-box">
          <strong>Gerar datas semanais</strong>
          <p className="hint-text" style={{ margin: "4px 0 10px" }}>
            Ex.: NAF toda terça durante o semestre. As datas geradas entram na lista acima e podem ser removidas uma a uma.
          </p>
          <div className="chip-list">
            {DIAS_SEMANA_CURTO.map((nome, dia) => {
              const ativo = rec.dias.includes(dia);
              return (
                <label key={nome} className={`chip${ativo ? " is-selected" : ""}`}>
                  <input
                    type="checkbox"
                    checked={ativo}
                    onChange={() =>
                      setRec((r) => ({ ...r, dias: ativo ? r.dias.filter((d) => d !== dia) : [...r.dias, dia] }))
                    }
                  />
                  {nome}
                </label>
              );
            })}
          </div>
          <div className="horario-row" style={{ marginTop: 10 }}>
            <label>
              De
              <input type="date" className="field" value={rec.dataInicio} onChange={(e) => setRec((r) => ({ ...r, dataInicio: e.target.value }))} />
            </label>
            <label>
              Até
              <input type="date" className="field" value={rec.dataFim} onChange={(e) => setRec((r) => ({ ...r, dataFim: e.target.value }))} />
            </label>
            <label>
              Início
              <input type="time" className="field" value={rec.horaInicio} onChange={(e) => setRec((r) => ({ ...r, horaInicio: e.target.value }))} />
            </label>
            <label>
              Fim
              <input type="time" className="field" value={rec.horaFim} onChange={(e) => setRec((r) => ({ ...r, horaFim: e.target.value }))} />
            </label>
            <LocalSalaCampos
              idlocal={rec.idlocal}
              idsala={rec.idsala}
              locais={locais}
              salas={salas}
              onChange={(idlocal, idsala) => setRec((r) => ({ ...r, idlocal, idsala }))}
            />
          </div>
          <div className="row" style={{ marginTop: 10, alignItems: "center" }}>
            <button className="btn" type="button" onClick={gerarRecorrencia}>Gerar datas</button>
            {recMensagem && <span className="hint-text">{recMensagem}</span>}
          </div>
        </div>
      )}
    </fieldset>
  );
}
