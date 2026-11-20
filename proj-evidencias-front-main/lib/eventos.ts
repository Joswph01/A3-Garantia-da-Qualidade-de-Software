/** Tipos e utilitarios de eventos compartilhados entre telas, calendario e relatorio PPT. */

export type ItemCadastro = {
  id: number;
  nome: string;
};

/** Um horario do evento (datas no formato da API: "YYYY-MM-DD HH:mm:ss"). */
export type Ocorrencia = {
  id?: number;
  inicio: string;
  fim: string | null;
  idlocal: number | null;
  idsala: number | null;
  local?: string;
  sala?: string;
};

export type ProfessorEvento = {
  id?: number;
  nome: string;
  idusuario: number | null;
};

export type Evento = {
  id: number;
  nome: string;
  /** Inicio da primeira ocorrencia. */
  data: string;
  qtdparticipantes: number;
  card?: string;
  idusuario: number;
  publicoalvo?: string;
  cargahoraria?: number | null;
  qtdprofessores?: number;
  relatorioqualitativo?: string;
  idprojetoextensao?: number | null;
  projeto_nome?: string;
  areas?: ItemCadastro[];
  /** Nomes das areas separados por virgula. */
  area_nome?: string;
  professores?: ProfessorEvento[];
  ocorrencias?: Ocorrencia[];
};

export const DIAS_SEMANA_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const DIAS_SEMANA_PLURAL = ["domingos", "segundas", "terças", "quartas", "quintas", "sextas", "sábados"];

/** ISO ou "YYYY-MM-DD HH:mm:ss" vindo da API. */
export const parseDataApi = (data?: string | null): Date | null => {
  if (!data) return null;
  const dt = new Date(data.replace(" ", "T"));
  return Number.isNaN(dt.getTime()) ? null : dt;
};

const pad = (valor: number) => String(valor).padStart(2, "0");

export const formatarData = (dt: Date) => `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;

export const formatarHora = (dt: Date) => `${pad(dt.getHours())}:${pad(dt.getMinutes())}`;

/** "YYYY-MM-DD" no fuso local. */
export const dataIso = (dt: Date) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;

const juntarComE = (itens: string[]) =>
  itens.length <= 1 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;

const faixaHorario = (oc: Ocorrencia): string => {
  const ini = parseDataApi(oc.inicio);
  const fim = parseDataApi(oc.fim);
  if (!ini) return "";
  return fim ? `${formatarHora(ini)}–${formatarHora(fim)}` : formatarHora(ini);
};

export const ordenarOcorrencias = (ocorrencias: Ocorrencia[] = []) =>
  [...ocorrencias].sort((a, b) => (parseDataApi(a.inicio)?.getTime() ?? 0) - (parseDataApi(b.inicio)?.getTime() ?? 0));

export const descreverOcorrencia = (oc: Ocorrencia): string => {
  const ini = parseDataApi(oc.inicio);
  if (!ini) return "";
  const lugar = [oc.local, oc.sala ? `Sala ${oc.sala}` : ""].filter(Boolean).join(" / ");
  return `${DIAS_SEMANA_CURTO[ini.getDay()]} ${formatarData(ini)} ${faixaHorario(oc)}${lugar ? ` - ${lugar}` : ""}`;
};

/**
 * Resumo legivel dos horarios. Ate 3 datas: lista todas.
 * Mais que isso: "terças e quintas, 19:00–21:00 — de 03/03/2026 a 30/06/2026 (18 encontros)".
 */
export const resumoOcorrencias = (ocorrencias: Ocorrencia[] = []): string => {
  const lista = ordenarOcorrencias(ocorrencias).filter((oc) => parseDataApi(oc.inicio));
  if (lista.length === 0) return "";
  if (lista.length <= 3) {
    return lista
      .map((oc) => `${formatarData(parseDataApi(oc.inicio)!)} ${faixaHorario(oc)}`)
      .join("; ");
  }

  const dias = [...new Set(lista.map((oc) => parseDataApi(oc.inicio)!.getDay()))].sort();
  const faixas = new Set(lista.map(faixaHorario));
  const partes: string[] = [];
  if (dias.length <= 3) partes.push(juntarComE(dias.map((d) => DIAS_SEMANA_PLURAL[d])));
  if (faixas.size === 1) partes.push([...faixas][0]);

  const primeira = formatarData(parseDataApi(lista[0].inicio)!);
  const ultima = formatarData(parseDataApi(lista[lista.length - 1].inicio)!);
  const periodo = `de ${primeira} a ${ultima} (${lista.length} encontros)`;
  return partes.length > 0 ? `${partes.join(", ")} — ${periodo}` : periodo;
};

/** Soma das horas de todos os horarios com hora de fim. */
export const somaHorasOcorrencias = (ocorrencias: Array<Pick<Ocorrencia, "inicio" | "fim">>): number => {
  const ms = ocorrencias.reduce((total, oc) => {
    const ini = parseDataApi(oc.inicio);
    const fim = parseDataApi(oc.fim);
    if (!ini || !fim || fim <= ini) return total;
    return total + (fim.getTime() - ini.getTime());
  }, 0);
  return Math.round((ms / 3_600_000) * 100) / 100;
};

/**
 * Datas ("YYYY-MM-DD") entre inicio e fim (inclusive) que caem nos dias da semana informados (0 = domingo).
 */
export const gerarDatasRecorrentes = (dataInicio: string, dataFim: string, diasSemana: number[], limite = 500): string[] => {
  const ini = parseDataApi(`${dataInicio}T12:00:00`);
  const fim = parseDataApi(`${dataFim}T12:00:00`);
  if (!ini || !fim || fim < ini || diasSemana.length === 0) return [];
  const datas: string[] = [];
  for (const dia = new Date(ini); dia <= fim && datas.length < limite; dia.setDate(dia.getDate() + 1)) {
    if (diasSemana.includes(dia.getDay())) datas.push(dataIso(dia));
  }
  return datas;
};

export type EventCardData = {
  midias: string[];
  capa: string;
};

export const parseEventCard = (card?: string): EventCardData => {
  if (!card) return { midias: [], capa: "" };
  try {
    const parsed = JSON.parse(card) as unknown;
    if (Array.isArray(parsed)) {
      return { midias: parsed.filter((item): item is string => typeof item === "string"), capa: "" };
    }
    if (parsed && typeof parsed === "object") {
      const data = parsed as { midias?: unknown; capa?: unknown };
      const midias = Array.isArray(data.midias)
        ? data.midias.filter((item): item is string => typeof item === "string")
        : [];
      const capa = typeof data.capa === "string" && midias.includes(data.capa) ? data.capa : "";
      return { midias, capa };
    }
  } catch {
    return { midias: [], capa: "" };
  }
  return { midias: [], capa: "" };
};
