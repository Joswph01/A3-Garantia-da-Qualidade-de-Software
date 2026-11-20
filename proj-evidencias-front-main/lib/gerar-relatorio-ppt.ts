import PptxGenJS from "pptxgenjs";
import barraRodape from "../app/assets/ppt-modelo/barra-rodape.png";
import barraTopo from "../app/assets/ppt-modelo/barra-topo.png";
import capaPadrao from "../app/assets/ppt-modelo/capa-padrao.png";
import logoHeader from "../app/assets/ppt-modelo/logo-header-branco.png";
import { ItemCadastro, Ocorrencia, parseEventCard, resumoOcorrencias } from "./eventos";
import { getMediaType, resolveMediaFetchUrl } from "./media-url";
import {
  CapaRelatorio,
  RELATORIO_COLUNAS_ATIVIDADE,
  RELATORIO_ELABORADO_POR_PADRAO,
  RELATORIO_NAO_INFORMADO,
  RELATORIO_TITULO,
  RegistroAtividade
} from "./relatorio-institucional-spec";

const PW = 1440;
const PH = 810;
const SW = 13.33;
const SH = 7.5;

const FONT_BOLD = "Agrandir-Bold";
const FONT_REGULAR = "Agrandir-Regular";
const FONT_FALLBACK_BOLD = "Arial";
const FONT_FALLBACK_REGULAR = "Arial";
const COLOR_TITULO = "281310";
const COLOR_TEXTO = "000000";
const COLOR_BORDA = "B4B4B4";

const sx = (v: number) => (v / PW) * SW;
const sy = (v: number) => (v / PH) * SH;
const fs = (v: number) => Math.round(v * (SH / PH) * 72);

const SLOT_FOTO_UNICA = { x: 395.3, y: 136, w: 649.4, h: 617.3 };
const SLOT_FOTO_PAR_ESQ = { x: 24.61, y: 136, w: 695, h: 654 };
const SLOT_FOTO_PAR_DIR = { x: 720.39, y: 136, w: 695, h: 654 };
const SLOT_CAPA_INTEIRA = { x: 0, y: 0, w: PW, h: PH };

export type EventoRelatorioPpt = {
  id: number;
  nome: string;
  data: string;
  qtdparticipantes: number;
  cargahoraria?: number | null;
  card?: string;
  /** Nomes das areas separados por virgula. */
  area_nome?: string;
  areas?: ItemCadastro[];
  ocorrencias?: Ocorrencia[];
  relatorioqualitativo?: string;
};

export type GerarRelatorioPptInput = {
  eventos: EventoRelatorioPpt[];
  dataInicial: string;
  dataFinal: string;
};

type LoadedImage = { data: string; w: number; h: number };
type ImageBox = { x: number; y: number; w: number; h: number };
type SlotRect = { x: number; y: number; w: number; h: number };

const measureDataUrl = (dataUrl: string): Promise<{ w: number; h: number }> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("Imagem inválida"));
    img.src = dataUrl;
  });

const carregarImagemAsset = async (src: string): Promise<LoadedImage | null> => {
  try {
    const res = await fetch(src, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await blobToDataUrl(await res.blob());
    const { w, h } = await measureDataUrl(data);
    return { data, w, h };
  } catch {
    return null;
  }
};

const slotToBox = (slot: SlotRect): ImageBox => ({
  x: sx(slot.x),
  y: sy(slot.y),
  w: sx(slot.w),
  h: sy(slot.h)
});

const fitInBox = (box: ImageBox, imgW: number, imgH: number): ImageBox => {
  const aspect = imgW / imgH;
  const boxAspect = box.w / box.h;
  if (aspect > boxAspect) {
    const w = box.w;
    const h = w / aspect;
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
  }
  const h = box.h;
  const w = h * aspect;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
};

const addImageFitInSlot = (slide: PptxGenJS.Slide, img: LoadedImage, slot: SlotRect) => {
  const box = fitInBox(slotToBox(slot), img.w, img.h);
  slide.addImage({ data: img.data, x: box.x, y: box.y, w: box.w, h: box.h });
};

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Falha ao converter imagem para PowerPoint."));
    reader.readAsDataURL(blob);
  });

const carregarImagemUrl = async (url: string): Promise<LoadedImage | null> => {
  if (getMediaType(url) !== "image") return null;
  try {
    const res = await fetch(resolveMediaFetchUrl(url), { cache: "no-store", mode: "cors" });
    if (!res.ok) return null;
    const data = await blobToDataUrl(await res.blob());
    const { w, h } = await measureDataUrl(data);
    return { data, w, h };
  } catch {
    return null;
  }
};

const valorOuNaoInformado = (value?: string | null): string => {
  const t = (value ?? "").trim();
  return t || RELATORIO_NAO_INFORMADO;
};

const mesNome = (value: string): string => {
  if (!value) return RELATORIO_NAO_INFORMADO;
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });
};

const anoSemestre = (value: string): string => {
  if (!value) return RELATORIO_NAO_INFORMADO;
  const d = new Date(`${value}T12:00:00`);
  const semestre = d.getMonth() < 6 ? "1" : "2";
  return `${d.getFullYear()}/${semestre}º Semestre`;
};

const formatarDataEvento = (value: string): string => {
  if (!value) return RELATORIO_NAO_INFORMADO;
  return new Date(value).toLocaleDateString("pt-BR");
};

const formatarCargaHoraria = (value?: number | null): string => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return RELATORIO_NAO_INFORMADO;
  const n = Number(value);
  return Number.isInteger(n) ? `${n}h` : `${n.toLocaleString("pt-BR")}h`;
};

const areasTexto = (eventos: EventoRelatorioPpt[]): string => {
  const nomes = [...new Set(eventos.flatMap((e) => (e.areas ?? []).map((a) => a.nome.trim())).filter(Boolean))];
  if (nomes.length === 0) return RELATORIO_NAO_INFORMADO;
  if (nomes.length === 1) return nomes[0];
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`;
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
};

export const montarCapaRelatorio = (
  eventos: EventoRelatorioPpt[],
  dataInicial: string,
  dataFinal: string
): CapaRelatorio => ({
  areas: areasTexto(eventos),
  elaboradoPor: RELATORIO_ELABORADO_POR_PADRAO,
  mes: mesNome(dataInicial || dataFinal),
  anoSemestre: anoSemestre(dataInicial || dataFinal)
});

export const montarRegistroAtividade = (evento: EventoRelatorioPpt): RegistroAtividade => ({
  Nome: valorOuNaoInformado(evento.nome),
  Área: valorOuNaoInformado(evento.area_nome),
  Data: resumoOcorrencias(evento.ocorrencias) || formatarDataEvento(evento.data),
  "Carga Horária": formatarCargaHoraria(evento.cargahoraria),
  "Número de Participantes": String(evento.qtdparticipantes ?? RELATORIO_NAO_INFORMADO)
});

const listarImagensEvento = (evento: EventoRelatorioPpt): string[] => {
  const { midias, capa } = parseEventCard(evento.card);
  const fotos = midias.filter((url) => getMediaType(url) === "image");
  if (!capa || !fotos.includes(capa)) return fotos;
  return [capa, ...fotos.filter((url) => url !== capa)];
};

const cellBase = (text: string, bold = false, fontSize = fs(28)) => ({
  text,
  options: {
    fontFace: bold ? FONT_FALLBACK_BOLD : FONT_FALLBACK_REGULAR,
    fontSize,
    color: COLOR_TEXTO,
    align: "center" as const,
    valign: "middle" as const,
    bold,
    fill: { color: "FFFFFF" },
    border: { type: "solid" as const, color: COLOR_BORDA, pt: 1 }
  }
});

const cellLabel = (text: string): PptxGenJS.TableCell => cellBase(text, false, fs(30));

const cellValue = (text: string): PptxGenJS.TableCell => cellBase(text, false, fs(28));

type SlideAssets = {
  barraTopo: LoadedImage | null;
  barraRodape: LoadedImage | null;
  logoHeader: LoadedImage | null;
};

const addSlideModelo = (
  pptx: PptxGenJS,
  assets: SlideAssets,
  logoY = 18
): PptxGenJS.Slide => {
  const slide = pptx.addSlide();
  slide.background = { color: "FFFFFF" };

  if (assets.barraTopo) {
    slide.addImage({ data: assets.barraTopo.data, x: 0, y: 0, w: SW, h: sy(16) });
  }
  if (assets.barraRodape) {
    slide.addImage({ data: assets.barraRodape.data, x: 0, y: SH - sy(48), w: SW, h: sy(48) });
  }
  if (assets.logoHeader) {
    addImageFitInSlot(slide, assets.logoHeader, {
      x: 430,
      y: logoY,
      w: 570,
      h: logoY === 52 ? 130 : 118
    });
  }
  return slide;
};

const addCapaTitulo = (pptx: PptxGenJS, capa: LoadedImage | null) => {
  const slide = pptx.addSlide();
  slide.background = { color: "FFFFFF" };
  if (capa) addImageFitInSlot(slide, capa, SLOT_CAPA_INTEIRA);
};

const addSlideCamposCapa = (
  pptx: PptxGenJS,
  assets: SlideAssets,
  capa: CapaRelatorio
) => {
  const slide = addSlideModelo(pptx, assets, 52);
  const tableX = sx(273.82);
  const tableY = sy(254.7);
  const tableW = sx(1180.42 - 273.82);
  const tableH = sy(700.2 - 254.7);
  const cellCapa = (text: string, bold = false, size = fs(38)) => ({
    text,
    options: {
      fontFace: bold ? FONT_FALLBACK_BOLD : FONT_FALLBACK_REGULAR,
      fontSize: size,
      bold,
      color: COLOR_TEXTO,
      align: "center" as const,
      valign: "middle" as const,
      colspan: 2,
      fill: { color: "FFFFFF" },
      border: { type: "solid" as const, color: COLOR_BORDA, pt: 1 }
    }
  });

  slide.addTable(
    [
      [cellCapa("Áreas", true, fs(47))],
      [cellCapa(capa.areas, true, fs(47))],
      [cellCapa(`Elaborado por: ${capa.elaboradoPor}`)],
      [cellLabel("Mês"), cellValue(capa.mes)],
      [cellLabel("Ano/Semestre"), cellValue(capa.anoSemestre)]
    ],
    {
      x: tableX, y: tableY, w: tableW, h: tableH,
      colW: [tableW * 0.35, tableW * 0.65],
      rowH: [tableH * 0.18, tableH * 0.18, tableH * 0.2, tableH * 0.22, tableH * 0.22],
      border: { type: "solid", color: COLOR_BORDA, pt: 1 }
    }
  );
};

const addSlideRegistroAtividade = (
  pptx: PptxGenJS,
  assets: SlideAssets,
  registro: RegistroAtividade
) => {
  const slide = addSlideModelo(pptx, assets);
  const tableX = sx(62.74);
  const tableY = sy(137.5);
  const tableW = sx(1394.81 - 62.74);
  const tableH = sy(762.62 - 137.5);
  const rowH = tableH / RELATORIO_COLUNAS_ATIVIDADE.length;

  const rows = RELATORIO_COLUNAS_ATIVIDADE.map((coluna) => [
    cellLabel(coluna),
    cellValue(registro[coluna])
  ]);

  slide.addTable(rows, {
    x: tableX, y: tableY, w: tableW, h: tableH,
    colW: [tableW * 0.28, tableW * 0.72],
    rowH: RELATORIO_COLUNAS_ATIVIDADE.map(() => rowH),
    border: { type: "solid", color: COLOR_BORDA, pt: 1 }
  });
};

const addSlideRelatorioQualitativo = (pptx: PptxGenJS, assets: SlideAssets, texto: string) => {
  const slide = addSlideModelo(pptx, assets);
  const x = sx(62.74);
  const w = sx(1394.81 - 62.74);
  slide.addText("Relatório Qualitativo", {
    x, y: sy(137.5), w, h: sy(70),
    fontFace: FONT_FALLBACK_BOLD, fontSize: fs(34), bold: true, color: COLOR_TITULO,
    align: "center", valign: "middle",
    fill: { color: "FFFFFF" }, line: { color: COLOR_BORDA, width: 1 }
  });
  slide.addText(texto, {
    x, y: sy(207.5), w, h: sy(762.62 - 207.5),
    fontFace: FONT_FALLBACK_REGULAR, fontSize: fs(24), color: COLOR_TEXTO,
    align: "left", valign: "top", margin: 10, fit: "shrink",
    fill: { color: "FFFFFF" }, line: { color: COLOR_BORDA, width: 1 }
  });
};

const addSlidesFotosEvento = async (
  pptx: PptxGenJS,
  assets: SlideAssets,
  urls: string[]
) => {
  const carregadas: LoadedImage[] = [];
  for (const url of urls) {
    const img = await carregarImagemUrl(url);
    if (img) carregadas.push(img);
  }
  if (carregadas.length === 0) return;

  if (carregadas.length === 1) {
    const slide = addSlideModelo(pptx, assets);
    addImageFitInSlot(slide, carregadas[0], SLOT_FOTO_UNICA);
    return;
  }

  for (let i = 0; i < carregadas.length; i += 2) {
    const par = carregadas.slice(i, i + 2);
    const slide = addSlideModelo(pptx, assets);
    if (par.length === 1) {
      addImageFitInSlot(slide, par[0], SLOT_FOTO_UNICA);
    } else {
      addImageFitInSlot(slide, par[0], SLOT_FOTO_PAR_ESQ);
      addImageFitInSlot(slide, par[1], SLOT_FOTO_PAR_DIR);
    }
  }
};

export async function gerarRelatorioInstitucionalPpt(input: GerarRelatorioPptInput): Promise<void> {
  const capa = montarCapaRelatorio(input.eventos, input.dataInicial, input.dataFinal);
  const eventosOrdenados = [...input.eventos].sort(
    (a, b) => new Date(a.data).getTime() - new Date(b.data).getTime()
  );

  const [capaPadraoData, logoHeaderData, barraTopoData, barraRodapeData] = await Promise.all([
    carregarImagemAsset(capaPadrao.src),
    carregarImagemAsset(logoHeader.src),
    carregarImagemAsset(barraTopo.src),
    carregarImagemAsset(barraRodape.src)
  ]);

  const slideAssets: SlideAssets = {
    barraTopo: barraTopoData,
    barraRodape: barraRodapeData,
    logoHeader: logoHeaderData
  };

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "FADERGS";
  pptx.subject = RELATORIO_TITULO;
  pptx.title = RELATORIO_TITULO;
  pptx.theme = { headFontFace: FONT_FALLBACK_BOLD, bodyFontFace: FONT_FALLBACK_REGULAR };

  addCapaTitulo(pptx, capaPadraoData);
  addSlideCamposCapa(pptx, slideAssets, capa);

  for (const evento of eventosOrdenados) {
    addSlideRegistroAtividade(pptx, slideAssets, montarRegistroAtividade(evento));
    const relatorio = (evento.relatorioqualitativo ?? "").trim();
    if (relatorio) addSlideRelatorioQualitativo(pptx, slideAssets, relatorio);
    await addSlidesFotosEvento(pptx, slideAssets, listarImagensEvento(evento));
  }

  const sufixo = `${(input.dataInicial || "inicio").replaceAll("-", "")}-${(input.dataFinal || "fim").replaceAll("-", "")}`;
  await pptx.writeFile({ fileName: `relatorio-institucional-${sufixo}.pptx` });
}
