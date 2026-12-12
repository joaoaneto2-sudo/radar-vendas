import { toCents, type Cents } from "./finance/money";
import { valorVendido, type VendaLinha } from "./dashboard";
import { FUNDOS_DA_VENDA } from "./divisao-das-vendas";

// Alerta de compras (pedido do João em 12/12/2026): "estipulamos 30% das vendas para recompras e
// estamos extrapolando sem um racional". Cada mês compara o que foi comprado de mercadoria com o
// limite da recompra (30% do valor vendido no mesmo mês). Passou do limite = alerta vermelho.
// Expositores e outros equipamentos não entram (não são mercadoria para revender).

export interface CompraDeMercadoria {
  date: string; // AAAA-MM-DD
  fornecedor: string;
  cents: Cents;
}

export const COMPRAS_DE_MERCADORIA: CompraDeMercadoria[] = [
  { date: "2026-11-09", fornecedor: "Gazin", cents: toCents("1855.00") },
  { date: "2026-11-09", fornecedor: "Zarpelon", cents: toCents("5739.00") },
  { date: "2026-11-18", fornecedor: "MCJ (Zarpellon), nota 151381", cents: toCents("2149.50") },
  { date: "2026-11-30", fornecedor: "L Orrico (Zarpelon), nota 003002", cents: toCents("3041.50") },
  { date: "2026-12-09", fornecedor: "MCJ (Zarpellon), pedido 154468", cents: toCents("2942.00") },
];

export const PARTE_DA_RECOMPRA = FUNDOS_DA_VENDA.find((f) => f.nome === "Recompra")?.parte ?? 0.3;
const INICIO_DO_ALERTA = "2026-11";

export interface MesDeCompras {
  mes: string; // AAAA-MM
  vendidoCents: Cents;
  limiteCents: Cents;
  compradoCents: Cents;
  excessoCents: Cents;
  vezes: number; // comprado ÷ limite
  compras: CompraDeMercadoria[];
}

/** Meses (de novembro/2026 até o mês do dia) em que as compras passaram do limite da recompra. */
export function comprasForaDoLimite(
  vendas: VendaLinha[],
  dia: string,
  compras: CompraDeMercadoria[] = COMPRAS_DE_MERCADORIA,
  parte: number = PARTE_DA_RECOMPRA
): MesDeCompras[] {
  const mesDoDia = dia.slice(0, 7);
  const meses = [...new Set(compras.map((c) => c.date.slice(0, 7)))]
    .filter((m) => m >= INICIO_DO_ALERTA && m <= mesDoDia)
    .sort()
    .reverse();
  const out: MesDeCompras[] = [];
  for (const mes of meses) {
    const doMes = compras.filter((c) => c.date.slice(0, 7) === mes && c.date <= dia);
    const vendidoCents = vendas
      .filter((v) => {
        const d = String(v.sale_date).slice(0, 10);
        return v.status !== "cancelada" && v.price_tier !== "atacado" && d.slice(0, 7) === mes && d <= dia;
      })
      .reduce((t, v) => t + valorVendido(v), 0);
    const limiteCents = Math.round(vendidoCents * parte);
    const compradoCents = doMes.reduce((t, c) => t + c.cents, 0);
    if (compradoCents <= limiteCents) continue;
    out.push({
      mes,
      vendidoCents,
      limiteCents,
      compradoCents,
      excessoCents: compradoCents - limiteCents,
      vezes: limiteCents > 0 ? compradoCents / limiteCents : Infinity,
      compras: doMes,
    });
  }
  return out;
}

const NOME_DO_MES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
export const nomeDoMesMaiusculo = (mes: string) => NOME_DO_MES[Number(mes.slice(5, 7)) - 1] ?? mes;
export const vezesBR = (v: number) => (Number.isFinite(v) ? v.toFixed(1).replace(".", ",") : "muitas");

/** Bloco do relatório de texto (vai no topo, logo depois do cabeçalho). */
export function secaoDoAlertaDeCompras(meses: MesDeCompras[], reais: (c: Cents) => string, dataBR: (s: string) => string): string[] {
  if (meses.length === 0) return [];
  const pct = Math.round(PARTE_DA_RECOMPRA * 100);
  const l = [
    "🚨🚨 *ALERTA: COMPRAS FEITAS DE FORMA ERRADA E SEM CRITÉRIO* 🚨🚨",
    `*A RECOMPRA COMBINADA É ${pct}% DO QUE FOI VENDIDO. ESTAMOS PASSANDO MUITO DISSO.*`,
  ];
  for (const m of meses) {
    const quem = m.compras.map((c) => `${c.fornecedor} ${reais(c.cents)} em ${dataBR(c.date)}`).join("; ");
    l.push(
      `🔴 *${nomeDoMesMaiusculo(m.mes)}:* vendeu ${reais(m.vendidoCents)} → podia recomprar ${reais(m.limiteCents)}. ` +
        `Comprou ${reais(m.compradoCents)} (${quem}). *PASSOU ${reais(m.excessoCents)}: ${vezesBR(m.vezes)} VEZES O LIMITE.*`
    );
  }
  l.push("*NENHUMA COMPRA NOVA SEM ANTES VER QUANTO TEM NO FUNDO DE RECOMPRA.*");
  return l;
}

// ---------- Quadro azul: quantos dias de venda pagam os cartões (pedido do João em 12/12/2026) ----------
// Parcelas das compras no cartão que ainda vão vencer. A 1ª parcela das compras de 09/11 entrou na
// fatura Santander de 02/12 (decisão de 16/11), então faltam 5. A Riachuelo de 13/12 fica fora:
// já está coberta pelo que foi guardado em dezembro. A nota 003002 (L Orrico) foi "dinheiro à vista",
// não é cartão.

export interface ParcelaDeCartao {
  vence: string;
  cents: Cents;
  compra: string;
}

const parcelas = (compra: string, valor: string, datas: string[]): ParcelaDeCartao[] =>
  datas.map((vence) => ({ vence, cents: toCents(valor), compra }));

const DIA_02 = ["2027-01-02", "2027-02-02", "2027-03-02", "2027-04-02", "2027-05-02"];

export const PARCELAS_DOS_CARTOES: ParcelaDeCartao[] = [
  ...parcelas("Zarpelon 09/11 (Santander)", "956.50", DIA_02),
  ...parcelas("Gazin 09/11 (Santander)", "309.17", DIA_02),
  ...parcelas("BM Expositores 09/11 (Mastercard)", "199.33", DIA_02),
  ...parcelas("MCJ nota 151381 (Santander)", "358.25", ["2026-12-18", "2027-01-18", "2027-02-18", "2027-03-18", "2027-04-18", "2027-05-18"]),
  ...parcelas("MCJ pedido 154468 (cartão a confirmar)", "490.33", ["2027-01-08", "2027-02-07", "2027-03-09", "2027-04-08", "2027-05-08", "2027-06-07"]),
];

export interface DiasParaPagarOsCartoes {
  faltaPagarCents: Cents;
  parcelas: number;
  ultimaParcela: string | null;
  mediaPorDiaCents: Cents; // média por dia trabalhado (dia com venda) no mês
  diasComVenda: number;
  guardaPorDiaCents: Cents; // 30% da média (o que vai para a recompra)
  diasSoComRecompra: number | null; // dias de venda guardando só os 30%
  diasComTudo: number | null; // dias de venda se todo o vendido fosse para os cartões
}

export function diasParaPagarOsCartoes(
  vendas: VendaLinha[],
  dia: string,
  lista: ParcelaDeCartao[] = PARCELAS_DOS_CARTOES,
  parte: number = PARTE_DA_RECOMPRA
): DiasParaPagarOsCartoes {
  const futuras = lista.filter((p) => p.vence >= dia);
  const faltaPagarCents = futuras.reduce((t, p) => t + p.cents, 0);
  const mes = dia.slice(0, 7);
  const doMes = vendas.filter((v) => {
    const d = String(v.sale_date).slice(0, 10);
    return v.status !== "cancelada" && v.price_tier !== "atacado" && d.slice(0, 7) === mes && d <= dia;
  });
  const diasComVenda = new Set(doMes.map((v) => String(v.sale_date).slice(0, 10))).size;
  const vendido = doMes.reduce((t, v) => t + valorVendido(v), 0);
  const mediaPorDiaCents = diasComVenda > 0 ? Math.round(vendido / diasComVenda) : 0;
  const guardaPorDiaCents = Math.round(mediaPorDiaCents * parte);
  return {
    faltaPagarCents,
    parcelas: futuras.length,
    ultimaParcela: futuras.map((p) => p.vence).sort().pop() ?? null,
    mediaPorDiaCents,
    diasComVenda,
    guardaPorDiaCents,
    diasSoComRecompra: guardaPorDiaCents > 0 ? Math.ceil(faltaPagarCents / guardaPorDiaCents) : null,
    diasComTudo: mediaPorDiaCents > 0 ? Math.ceil(faltaPagarCents / mediaPorDiaCents) : null,
  };
}

export function secaoDosDiasParaPagar(d: DiasParaPagarOsCartoes, reais: (c: Cents) => string, dataBR: (s: string) => string): string[] {
  if (d.faltaPagarCents <= 0) return [];
  const pct = Math.round(PARTE_DA_RECOMPRA * 100);
  const l = [
    "🔵 *QUANTOS DIAS DE VENDA PARA PAGAR OS CARTÕES*",
    `• Falta pagar nos cartões: *${reais(d.faltaPagarCents)}* (${d.parcelas} parcelas, até ${d.ultimaParcela ? dataBR(d.ultimaParcela) : "-"})`,
  ];
  if (d.mediaPorDiaCents <= 0) {
    l.push("• Ainda não tem venda no mês para calcular a média por dia.");
    return l;
  }
  l.push(`• Meta do dia (média por dia com venda): ${reais(d.mediaPorDiaCents)} em ${d.diasComVenda} dia${d.diasComVenda === 1 ? "" : "s"}`);
  l.push(`• Guardando ${pct}% (recompra) por dia: ${reais(d.guardaPorDiaCents)} → *${d.diasSoComRecompra} dias de venda*`);
  l.push(`• Se todo o vendido fosse para os cartões: *${d.diasComTudo} dias de venda*`);
  return l;
}
