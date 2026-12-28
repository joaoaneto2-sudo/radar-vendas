import { comprasForaDoLimite, nomeDoMesMaiusculo, vezesBR, diasParaPagarOsCartoes } from "./compras-de-mercadoria";
import { formatCentsBRL, toCents, type Cents } from "./finance/money";
import { periodoDoCaixa } from "./periodo-do-caixa";
import { addDaysISO } from "./finance/dates";
import { valorVendido, type VendaLinha } from "./dashboard";
import { mesDe, nomeDoMes } from "./meta-mensal";
import { SEM_DIA_FIXO_DESDE } from "./finance/dias-de-trabalho";
import { contasDosFundos, divisaoDasVendas } from "./divisao-das-vendas";
import { semContasAPagar } from "./fechamento-enxuto";
import { dinheiroNaConta, SALDO_DO_BANCO, type ParcelaAReceber } from "./dinheiro-na-conta";
import { metaDosCartoes, CARTOES, INICIO_META_CARTOES, PAGAMENTOS_FEITOS, type ComissaoPaga } from "./meta-cartoes";

// Dados da arte que vai junto com o relatório do dia no grupo (função pura, sem banco).

const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const reaisArte = (c: Cents) => formatCentsBRL(c).replace(/ /g, " ");
/** "R$ 5.664" sem centavos, para títulos e rótulos de gráfico. */
export const reaisCurtos = (c: Cents) => reaisArte(Math.round(c / 100) * 100).replace(/,00$/, "");
const dataBR = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export interface BarraDoDia {
  dia: number;
  cents: Cents;
  folga: boolean; // domingo ou segunda
}

export interface LinhaDoCartaoNaArte {
  nome: string;
  vence: string;
  total: string;
  parte: string;
  guardado: string;
  fracao: number;
  previsao: string;
  previsaoOk: boolean;
}

export interface PontoDoCaixa {
  rotulo: string; // "hoje", "13/11"
  noVencimentoCents: Cents; // caixa às 20h, antes de pagar
  depoisCents: Cents | null; // depois de pagar (null em "hoje")
  paga: string | null; // "Riachuelo R$ 2.290,68"
}

export interface DadosDaArte {
  titulo: string;
  hojeValor: string;
  hojeVendas: number;
  mesNome: string;
  mesValor: string;
  mesVendas: number;
  media: string;
  diasComVenda: number;
  porDia: BarraDoDia[];
  cartoes: LinhaDoCartaoNaArte[];
  caixa: PontoDoCaixa[];
  dinheiro: DinheiroNaArte | null;
  semDiaFixo: boolean; // desde 30/11/2026 a Fernanda não tem dia fixo
  alertaCompras: AlertaDeComprasNaArte[]; // quadro vermelho: compras acima dos 30% da recompra
  diasCartoes: DiasCartoesNaArte | null; // quadro azul: dias de venda para pagar os cartões
  enxuto: boolean; // sem contas a pagar (Fernanda, 28/12/2026)
  receber: ReceberNaArte | null;
  fundos: CaixaNaArte | null;
}

export interface ReceberNaArte {
  fiado: string;
  fiadoClientes: number;
  atrasado: string;
  proximos7: string;
}

export interface CaixaNaArte {
  desde: string;
  itens: { nome: string; valor: string }[]; // vendido, cada fundo, comissões
  lucro: string;
}

/** Parcela prevista com os dados do fiado (a rota da arte manda; nos testes antigos não vem). */
export type ParcelaDaArte = ParcelaAReceber & { payment_method?: string | null; client_name?: string | null };

export interface DiasCartoesNaArte {
  falta: string;
  ate: string;
  media: string;
  guardaPorDia: string;
  diasSoComRecompra: number;
  diasComTudo: number;
}

export interface AlertaDeComprasNaArte {
  mes: string; // "NOVEMBRO"
  vendido: string;
  limite: string;
  comprado: string;
  excesso: string;
  vezes: string;
}

export interface DinheiroNaArte {
  conta: string;
  saldo: string;
  saldoNegativo: boolean;
  entra: string; // parcelas + vendas à vista previstas − comissões, até o vencimento
  vence: string;
  nome: string;
  fatura: string;
  resultado: string; // "faltam R$ x" ou "sobram R$ x"
  ok: boolean;
  porDiaAVista: string | null; // venda à vista por dia para pagar em dia
  dias: number;
}

export function dadosDaArte(
  vendas: VendaLinha[],
  dia: string,
  comissoes: ComissaoPaga[] = [],
  parcelas: ParcelaDaArte[] | null = null
): DadosDaArte {
  const ativa = (v: VendaLinha) => v.status !== "cancelada" && v.price_tier !== "atacado";
  const data = (v: VendaLinha) => String(v.sale_date).slice(0, 10);
  const doDia = vendas.filter((v) => ativa(v) && data(v) === dia);
  const mes = mesDe(dia);
  const doMes = vendas.filter((v) => ativa(v) && mesDe(data(v)) === mes && data(v) <= dia);
  const per = periodoDoCaixa(dia);
  const m = metaDosCartoes(vendas, dia, per.cartoes, per.inicio, comissoes, per.pagamentos);
  const nome = nomeDoMes(mes);
  const enxuto = semContasAPagar(dia);

  const porDia: BarraDoDia[] = [];
  for (let d = `${mes}-01`; d <= dia; d = addDaysISO(d, 1)) {
    const semana = new Date(`${d}T12:00:00Z`).getUTCDay();
    porDia.push({
      dia: Number(d.slice(8, 10)),
      cents: doMes.filter((v) => data(v) === d).reduce((t, v) => t + valorVendido(v), 0),
      folga: dia >= SEM_DIA_FIXO_DESDE ? d < dia && doMes.every((v) => data(v) !== d) : semana === 0 || semana === 1,
    });
  }

  const caixa: PontoDoCaixa[] = [];
  if (!enxuto && m.projecaoDoCaixa.length > 0) {
    const p0 = m.projecaoDoCaixa[0];
    caixa.push({ rotulo: "hoje", noVencimentoCents: p0.noVencimentoCents - p0.entraCents, depoisCents: null, paga: null });
    for (const p of m.projecaoDoCaixa) {
      caixa.push({ rotulo: dataBR(p.vence), noVencimentoCents: p.noVencimentoCents, depoisCents: p.depoisDePagarCents, paga: `${p.nome} ${reaisArte(p.totalCents)}` });
    }
  }

  let dinheiro: DinheiroNaArte | null = null;
  if (!enxuto && parcelas && dia >= per.saldo.date) {
    const din = dinheiroNaConta({ dia, saldo: per.saldo, vendas, parcelas, comissoes, cartoes: [...per.cartoes, ...contasDosFundos(per.fundos)], mediaPorDiaCents: m.mediaPorDiaCents, inicio: per.inicio, frequencia: m.frequencia });
    const p = din.passos[0];
    if (p) {
      const inicio = p.noVencimentoCents - p.vendasAVistaCents - p.parcelasCents + p.comissoesCents;
      dinheiro = {
        conta: din.saldo.conta,
        saldo: reaisArte(inicio),
        saldoNegativo: inicio < 0,
        entra: reaisArte(p.parcelasCents + p.vendasAVistaCents - p.comissoesCents),
        vence: dataBR(p.vence),
        nome: p.nome,
        fatura: reaisArte(p.totalCents),
        resultado: p.depoisDePagarCents >= 0 ? `sobram ${reaisArte(p.depoisDePagarCents)}` : `faltam ${reaisArte(-p.depoisDePagarCents)}`,
        ok: p.depoisDePagarCents >= 0,
        porDiaAVista: p.precisaAVistaPorDiaCents > 0 ? reaisArte(p.precisaAVistaPorDiaCents) : null,
        dias: p.diasDeVenda,
      };
    }
  }

  const alertaCompras: AlertaDeComprasNaArte[] = (enxuto ? [] : comprasForaDoLimite(vendas, dia)).map((a) => ({
    mes: nomeDoMesMaiusculo(a.mes),
    vendido: reaisArte(a.vendidoCents),
    limite: reaisArte(a.limiteCents),
    comprado: reaisArte(a.compradoCents),
    excesso: reaisArte(a.excessoCents),
    vezes: vezesBR(a.vezes),
  }));

  const dc = diasParaPagarOsCartoes(vendas, dia);
  const diasCartoes: DiasCartoesNaArte | null =
    !enxuto && dc.faltaPagarCents > 0 && dc.diasSoComRecompra !== null && dc.diasComTudo !== null
      ? {
          falta: reaisArte(dc.faltaPagarCents),
          ate: dc.ultimaParcela ? dataBR(dc.ultimaParcela) : "",
          media: reaisArte(dc.mediaPorDiaCents),
          guardaPorDia: reaisArte(dc.guardaPorDiaCents),
          diasSoComRecompra: dc.diasSoComRecompra,
          diasComTudo: dc.diasComTudo,
        }
      : null;

  let receber: ReceberNaArte | null = null;
  let fundos: CaixaNaArte | null = null;
  if (enxuto) {
    const abertas = (parcelas ?? []).map((p) => ({ ...p, due: String(p.due_date).slice(0, 10), cents: toCents(p.amount) }));
    const soma = (l: { cents: Cents }[]) => reaisArte(l.reduce((t, p) => t + p.cents, 0));
    const fiado = abertas.filter((p) => p.payment_method === "Fiado");
    const em7 = addDaysISO(dia, 7);
    receber = {
      fiado: soma(fiado),
      fiadoClientes: new Set(fiado.map((p) => p.client_name || "Sem nome")).size,
      atrasado: soma(abertas.filter((p) => p.due < dia)),
      proximos7: soma(abertas.filter((p) => p.due >= dia && p.due <= em7)),
    };
    const dv = divisaoDasVendas(vendas, dia, comissoes, per.fundos, per.inicioDivisao);
    fundos = {
      desde: dataBR(dv.inicio),
      itens: [
        { nome: "Vendido", valor: reaisArte(dv.vendidoCents) },
        ...dv.fundos.map((f) => ({ nome: `${f.nome} ${Math.round(f.parte * 100)}%`, valor: reaisArte(f.separadoCents) })),
        ...(dv.comissoesCents > 0 ? [{ nome: "Comissões", valor: reaisArte(dv.comissoesCents) }] : []),
      ],
      lucro: reaisArte(dv.lucroCents),
    };
  }

  return {
    enxuto,
    receber,
    fundos,
    alertaCompras,
    diasCartoes,
    dinheiro,
    semDiaFixo: dia >= SEM_DIA_FIXO_DESDE,
    titulo: `${DIAS[new Date(`${dia}T12:00:00Z`).getUTCDay()]}, ${dataBR(dia)}`,
    hojeValor: reaisArte(doDia.reduce((t, v) => t + valorVendido(v), 0)),
    hojeVendas: doDia.length,
    mesNome: nome.charAt(0).toUpperCase() + nome.slice(1),
    mesValor: reaisArte(doMes.reduce((t, v) => t + valorVendido(v), 0)),
    mesVendas: doMes.length,
    media: reaisArte(m.mediaPorDiaCents),
    diasComVenda: m.diasTrabalhados,
    porDia,
    cartoes: m.cartoes
      .filter((c) => !c.vencido)
      .map((c) => ({
        nome: c.nome,
        vence: dataBR(c.vence),
        total: reaisArte(c.totalCents),
        parte: `${Math.round(c.parte * 100)}%`,
        guardado: reaisArte(c.guardadoCents),
        fracao: c.totalCents > 0 ? Math.min(c.guardadoCents / c.totalCents, 1) : 1,
        previsao: c.previsaoSaldoCents >= 0 ? `sobram ${reaisArte(c.previsaoSaldoCents)}` : `faltam ${reaisArte(-c.previsaoSaldoCents)}`,
        previsaoOk: c.previsaoSaldoCents >= 0,
      })),
    caixa,
  };
}
