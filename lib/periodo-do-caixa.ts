import { toCents } from "./finance/money";
import { CARTOES, INICIO_META_CARTOES, PAGAMENTOS_FEITOS, type Cartao, type PagamentoFeito } from "./meta-cartoes";
import { SALDO_DO_BANCO, type SaldoDoBanco } from "./dinheiro-na-conta";
import { FUNDOS_DA_VENDA, INICIO_DIVISAO, type FundoDaVenda } from "./divisao-das-vendas";

// Dezembro do zero (Fernanda, áudio no grupo em 06/12/2026):
// "fecha o mês de novembro, encerra tudo ... não quero que vá acumulando ... quanto a gente já
//  vendeu em dezembro ... não tinha saldo nenhum, vamos começar do zero."
// A partir de 01/12 as contas do relatório (meta dos cartões, fundos, lucro, dinheiro na conta)
// contam só as vendas de dezembro. Novembro fica fechado e aparece numa linha só.

export const DEZEMBRO_DO_ZERO = "2026-12-01";

// Única fatura conhecida de dezembro: Riachuelo de 13/12 (R$ 1.853,16). Começando do zero,
// todo o caixa de dezembro vai para ela até o vencimento. A fatura do Santander de janeiro
// ainda não foi informada.
export const CARTOES_DEZEMBRO: Cartao[] = [
  { nome: "Riachuelo (dez)", totalCents: toCents("1853.16"), parte: 1, vence: "2026-12-13", resto: true },
];

// O Claude de 04/12 foi pago com o fundo de marketing de novembro; o próximo é 04/01.
export const FUNDOS_DEZEMBRO: FundoDaVenda[] = FUNDOS_DA_VENDA.map((f) =>
  f.contas ? { ...f, contas: f.contas.map((c) => ({ ...c, vence: "2027-01-04" })) } : f
);

export interface PeriodoDoCaixa {
  inicio: string;
  cartoes: Cartao[];
  pagamentos: PagamentoFeito[];
  saldo: SaldoDoBanco;
  fundos: FundoDaVenda[];
  inicioDivisao: string;
  mesFechado: { inicio: string; fim: string; nome: string } | null;
}

export function periodoDoCaixa(dia: string): PeriodoDoCaixa {
  if (dia >= DEZEMBRO_DO_ZERO) {
    return {
      inicio: DEZEMBRO_DO_ZERO,
      cartoes: CARTOES_DEZEMBRO,
      pagamentos: [],
      saldo: { date: DEZEMBRO_DO_ZERO, cents: 0, conta: "Santander" },
      fundos: FUNDOS_DEZEMBRO,
      inicioDivisao: DEZEMBRO_DO_ZERO,
      mesFechado: { inicio: "2026-11-01", fim: "2026-11-30", nome: "Novembro" },
    };
  }
  return {
    inicio: INICIO_META_CARTOES,
    cartoes: CARTOES,
    pagamentos: PAGAMENTOS_FEITOS,
    saldo: SALDO_DO_BANCO,
    fundos: FUNDOS_DA_VENDA,
    inicioDivisao: INICIO_DIVISAO,
    mesFechado: null,
  };
}
