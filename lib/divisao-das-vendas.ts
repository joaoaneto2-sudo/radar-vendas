import { toCents, type Cents } from "./finance/money";
import { valorVendido, type VendaLinha } from "./dashboard";
import type { ComissaoPaga } from "./meta-cartoes";

// Divisão de cada venda nos fundos e no lucro (João, 30/11/2026):
// "Transporte 5%, recompra 30%, embalagens 5%, marketing 5%; o Claude (R$ 550, dia 04/12) sai do
//  marketing; quanto do que foi vendido fica para cada fundo e, depois de tirar tudo, fica o lucro."
// Conta sobre o VALOR VENDIDO (varejo, sem atacado e sem canceladas). As comissões das funcionárias
// também saem antes do lucro. Ainda sem a taxa da maquininha.

export interface ContaDoFundo {
  nome: string;
  cents: Cents;
  vence: string; // AAAA-MM-DD
}

export interface FundoDaVenda {
  nome: string;
  parte: number; // fração de cada venda
  contas?: ContaDoFundo[]; // contas pagas com o dinheiro deste fundo
}

export const INICIO_DIVISAO = "2026-11-01";

export const FUNDOS_DA_VENDA: FundoDaVenda[] = [
  { nome: "Recompra", parte: 0.3 },
  { nome: "Transporte", parte: 0.05 },
  { nome: "Embalagens", parte: 0.05 },
  { nome: "Marketing", parte: 0.05, contas: [{ nome: "Claude", cents: toCents("550.00"), vence: "2026-12-04" }] },
];

export interface FundoSeparado {
  nome: string;
  parte: number;
  separadoCents: Cents;
  contas: (ContaDoFundo & { paga: boolean })[];
  pagoCents: Cents; // contas já vencidas até o dia
  saldoCents: Cents; // separado menos o já pago
  proximaConta: (ContaDoFundo & { faltaCents: Cents }) | null; // a próxima conta e quanto falta juntar
}

export interface DivisaoDasVendas {
  inicio: string;
  vendidoCents: Cents;
  vendas: number;
  fundos: FundoSeparado[];
  fundosCents: Cents;
  comissoesCents: Cents;
  lucroCents: Cents; // vendido menos fundos menos comissões
  metadeCents: Cents; // parte de cada sócio (50/50)
}

export function divisaoDasVendas(
  vendas: VendaLinha[],
  dia: string,
  comissoes: ComissaoPaga[] = [],
  fundos: FundoDaVenda[] = FUNDOS_DA_VENDA,
  inicio: string = INICIO_DIVISAO
): DivisaoDasVendas {
  const contam = vendas.filter((v) => {
    const d = String(v.sale_date).slice(0, 10);
    return v.status !== "cancelada" && v.price_tier !== "atacado" && d >= inicio && d <= dia;
  });
  const vendidoCents = contam.reduce((t, v) => t + valorVendido(v), 0);
  const separados = fundos.map((f) => {
    const separadoCents = Math.round(vendidoCents * f.parte);
    const contas = (f.contas ?? []).map((c) => ({ ...c, paga: c.vence < dia }));
    const pagoCents = contas.filter((c) => c.paga).reduce((t, c) => t + c.cents, 0);
    const saldoCents = separadoCents - pagoCents;
    const prox = contas.filter((c) => !c.paga).sort((a, b) => a.vence.localeCompare(b.vence))[0];
    return {
      nome: f.nome,
      parte: f.parte,
      separadoCents,
      contas,
      pagoCents,
      saldoCents,
      proximaConta: prox ? { ...prox, faltaCents: Math.max(0, prox.cents - saldoCents) } : null,
    };
  });
  const fundosCents = separados.reduce((t, f) => t + f.separadoCents, 0);
  const comissoesCents = comissoes.filter((c) => c.date >= inicio && c.date <= dia).reduce((t, c) => t + c.cents, 0);
  const lucroCents = vendidoCents - fundosCents - comissoesCents;
  return {
    inicio,
    vendidoCents,
    vendas: contam.length,
    fundos: separados,
    fundosCents,
    comissoesCents,
    lucroCents,
    metadeCents: Math.round(lucroCents / 2),
  };
}

/** Linhas do relatório do dia. */
export function secaoDaDivisao(
  d: DivisaoDasVendas,
  reais: (c: Cents) => string,
  dataBR: (s: string) => string,
  mostrarContas = true
): string[] {
  const l = [
    `🧮 *Para onde vai o que foi vendido* (desde ${dataBR(d.inicio)})`,
    `• Vendido: ${reais(d.vendidoCents)} (${d.vendas} venda${d.vendas === 1 ? "" : "s"})`,
  ];
  for (const f of d.fundos) {
    l.push(`• ${f.nome} ${Math.round(f.parte * 100)}%: ${reais(f.separadoCents)}`);
    if (!mostrarContas) continue;
    for (const c of f.contas) {
      if (c.paga) l.push(`  pagou ${c.nome} ${reais(c.cents)} em ${dataBR(c.vence)} → sobram ${reais(f.saldoCents)}`);
    }
    if (f.proximaConta) {
      const p = f.proximaConta;
      l.push(
        p.faltaCents > 0
          ? `  paga ${p.nome} ${reais(p.cents)} em ${dataBR(p.vence)}: faltam ${reais(p.faltaCents)} ⚠️`
          : `  paga ${p.nome} ${reais(p.cents)} em ${dataBR(p.vence)}: já separado ✅`
      );
    }
  }
  if (d.comissoesCents > 0) l.push(`• Comissões das funcionárias: ${reais(d.comissoesCents)}`);
  l.push(`• *Lucro:* ${reais(d.lucroCents)}`);
  l.push("_Fundos tirados do valor vendido; ainda sem a taxa da maquininha._");
  return l;
}

/** Contas pagas pelos fundos, no formato das faturas, para o "Dinheiro na conta" descontar na data. */
export function contasDosFundos(fundos: FundoDaVenda[] = FUNDOS_DA_VENDA) {
  return fundos.flatMap((f) =>
    (f.contas ?? []).map((c) => ({ nome: `${c.nome} (fundo ${f.nome.toLowerCase()})`, totalCents: c.cents, parte: 0, vence: c.vence }))
  );
}
