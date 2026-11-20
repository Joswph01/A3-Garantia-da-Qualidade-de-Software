/**
 * Especificacao permanente — Relatorio Institucional FADERGS.
 * O modelo PDF oficial e a unica fonte de verdade.
 */

export const RELATORIO_TITULO = "Relatório Institucional";

export const RELATORIO_CAMPOS_CAPA = [
  "Áreas",
  "Elaborado por",
  "Mês",
  "Ano/Semestre"
] as const;

/** Colunas obrigatorias do registro de cada atividade — ordem fixa. */
export const RELATORIO_COLUNAS_ATIVIDADE = [
  "Nome",
  "Área",
  "Data",
  "Carga Horária",
  "Número de Participantes"
] as const;

export const RELATORIO_NAO_INFORMADO = "Não informado";
export const RELATORIO_ELABORADO_POR_PADRAO = "Professores em Jornada";

export type ColunaAtividade = (typeof RELATORIO_COLUNAS_ATIVIDADE)[number];

export type RegistroAtividade = Record<ColunaAtividade, string>;

export type CapaRelatorio = {
  areas: string;
  elaboradoPor: string;
  mes: string;
  anoSemestre: string;
};
