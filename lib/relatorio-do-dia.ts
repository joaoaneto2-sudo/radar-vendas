import { formatCentsBRL, toCents, type Cents } from "./finance/money";
import { addDaysISO } from "./finance/dates";
import { valorBrutoDoAtacado, valorVendido, type VendaLinha } from "./dashboard";
import { mesDe, nomeDoMes, type DadosDaMeta } from "./meta-mensal";
import { SEM_DIA_FIXO_DESDE, frequenciaDeTrabalho, diasPrevistosPelaFrequencia } from "./finance/dias-de-trabalho";
import { dinheiroNaConta, secaoDoDinheiro, type SaldoDoBanco } from "./dinheiro-na-conta";
import { periodoDoCaixa } from "./periodo-do-caixa";
import { semContasAPagar } from "./fechamento-enxuto";
import { secaoDasPerguntas } from "./perguntas-do-estoque";
import { comprasForaDoLimite, secaoDoAlertaDeCompras, diasParaPagarOsCartoes, secaoDosDiasParaPagar } from "./compras-de-mercadoria";
import { FUNDOS_DA_VENDA, divisaoDasVendas, secaoDaDivisao, contasDosFundos } from "./divisao-das-vendas";
import { metaDosCartoes, comissoesDasDespesas, CARTOES, INICIO_META_CARTOES, PAGAMENTOS_FEITOS, type ComissaoPaga, type PagamentoFeito } from "./meta-cartoes";

// Relatório do fim do dia que o Roberto posta no grupo do WhatsApp.
// Função pura: recebe os dados já lidos do banco e devolve o texto pronto.

export interface VendaDoRelatorio extends VendaLinha {
  cost?: number | string | null;
  client_id?: number | null;
  supplier?: string | null;
  product_name?: string | null; // nome da peça cadastrada, quando a venda está ligada a uma
}

// ---------- TOP FIVE (peças e fornecedores) ----------

const semAcentoMin = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// Textos que não dizem qual peça ou qual fornecedor: ficam fora do ranking.
const GENERICOS = new Set(["", "peca", "pecas", "varios", "varias", "diversos", "diversas", "-", "sem"]);

/** Chave para juntar grafias diferentes: "MILLANO", "Milano", "Millano " e "Bia Belluti"/"Bia Belutti". */
function chaveDoNome(t: string): string {
  return semAcentoMin(t).replace(/[^a-z0-9 ]/g, "").replace(/(.)\1+/g, "$1").trim();
}

/** "1 brinco pizza dourado" vira "brinco pizza dourado"; "7 peças" vira "peças" (genérico). */
function nomeDaPeca(v: VendaDoRelatorio): string {
  const bruto = (v.product_name || v.product_type || "").trim();
  return bruto.replace(/^\d+\s*(x\s*)?/i, "").trim();
}

function capitalizar(t: string): string {
  const limpo = t.replace(/\s+/g, " ").trim();
  if (limpo === limpo.toUpperCase() && limpo.length > 3) {
    return limpo.toLowerCase().replace(/(^|\s)\S/g, (l) => l.toUpperCase());
  }
  return limpo.charAt(0).toUpperCase() + limpo.slice(1);
}

export interface ItemDoRanking {
  nome: string;
  vendas: number;
  cents: Cents;
}

/** Top N do mês por valor vendido (varejo e atacado, só vendas ativas). Empate: mais vendas, depois nome. */
export function topDoMes(
  vendas: VendaDoRelatorio[],
  mes: string,
  ateODia: string,
  nomeDe: (v: VendaDoRelatorio) => string,
  n = 5
): ItemDoRanking[] {
  const grupos = new Map<string, { nomes: Map<string, number>; vendas: number; cents: Cents }>();
  for (const v of vendas) {
    const d = String(v.sale_date).slice(0, 10);
    if (!ativa(v) || mesDe(d) !== mes || d > ateODia) continue;
    const nome = nomeDe(v);
    const chave = chaveDoNome(nome);
    if (GENERICOS.has(chave) || GENERICOS.has(semAcentoMin(nome))) continue;
    const g = grupos.get(chave) ?? { nomes: new Map(), vendas: 0, cents: 0 };
    g.nomes.set(nome.trim(), (g.nomes.get(nome.trim()) ?? 0) + 1);
    g.vendas += 1;
    g.cents += v.sale_value === null || v.sale_value === "" || v.sale_value === undefined ? 0 : toCents(v.sale_value);
    grupos.set(chave, g);
  }
  return [...grupos.values()]
    .map((g) => {
      // Mostra a grafia mais usada.
      const nome = [...g.nomes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
      return { nome: capitalizar(nome), vendas: g.vendas, cents: g.cents };
    })
    .sort((a, b) => b.cents - a.cents || b.vendas - a.vendas || a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, n);
}

// ---------- Ritmo do mês (meta diária) ----------

/** Meta de vendas por dia de trabalho (varejo), em centavos. Combinada com o João em 07/11/2026. */
export const META_DIARIA_CENTS = 100000;

/** Dias normais de trabalho no salão: terça (2) a sábado (6). */
const DIAS_DE_TRABALHO = new Set([2, 3, 4, 5, 6]);

const diaDaSemanaNum = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();

export interface Ritmo {
  hojeCents: Cents;
  diasTrabalhados: number; // até hoje: terça a sábado + domingo/segunda que tiveram venda
  diasRestantes: number; // depois de hoje até o fim do mês (só terça a sábado)
  vendidoCents: Cents;
  vendas: number;
  mediaPorDiaCents: Cents;
  ticketMedioCents: Cents;
  metaAteHojeCents: Cents;
  metaDoMesCents: Cents;
  tendenciaCents: Cents; // média por dia x dias de trabalho do mês
  precisaPorDiaCents: Cents; // para bater a meta do mês nos dias que faltam
}

export function ritmoDoMesDiario(vendas: VendaDoRelatorio[], dia: string): Ritmo {
  const mes = mesDe(dia);
  const varejo = vendas.filter(
    (v) => ativa(v) && v.price_tier !== "atacado" && mesDe(String(v.sale_date)) === mes && String(v.sale_date).slice(0, 10) <= dia
  );
  const diasComVenda = new Set(varejo.map((v) => String(v.sale_date).slice(0, 10)));

  // Dia trabalhado = dia com venda lançada (João, 12/11/2026: folga sem venda não conta).
  const diasTrabalhados = diasComVenda.size;
  let diasRestantes = 0;
  let fimDoMes = dia;
  for (let d = addDaysISO(dia, 1); mesDe(d) === mes; d = addDaysISO(d, 1)) {
    fimDoMes = d;
    if (DIAS_DE_TRABALHO.has(diaDaSemanaNum(d))) diasRestantes += 1;
  }
  // Sem dia fixo (desde 30/11/2026): os dias que faltam saem da frequência de trabalho do mês.
  if (dia >= SEM_DIA_FIXO_DESDE) {
    diasRestantes = diasPrevistosPelaFrequencia(dia, fimDoMes, frequenciaDeTrabalho(diasTrabalhados, `${dia.slice(0, 7)}-01`, dia));
  }

  const vendidoCents = varejo.reduce((t, v) => t + valorVendido(v), 0);
  const hojeCents = varejo.filter((v) => String(v.sale_date).slice(0, 10) === dia).reduce((t, v) => t + valorVendido(v), 0);
  const mediaPorDiaCents = diasTrabalhados > 0 ? Math.round(vendidoCents / diasTrabalhados) : 0;
  const diasDoMes = diasTrabalhados + diasRestantes;
  const metaDoMesCents = META_DIARIA_CENTS * diasDoMes;
  const falta = Math.max(0, metaDoMesCents - vendidoCents);
  return {
    hojeCents,
    diasTrabalhados,
    diasRestantes,
    vendidoCents,
    vendas: varejo.length,
    mediaPorDiaCents,
    ticketMedioCents: varejo.length > 0 ? Math.round(vendidoCents / varejo.length) : 0,
    metaAteHojeCents: META_DIARIA_CENTS * diasTrabalhados,
    metaDoMesCents,
    tendenciaCents: mediaPorDiaCents * diasDoMes,
    precisaPorDiaCents: diasRestantes > 0 ? Math.ceil(falta / diasRestantes) : falta,
  };
}

function secaoDoRitmo(vendas: VendaDoRelatorio[], dia: string): string[] {
  const r = ritmoDoMesDiario(vendas, dia);
  const reaisR = (c: Cents) => formatCentsBRL(c).replace(/ /g, " ");
  const linhas = ["📈 *Ritmo do mês*"];
  if (dia >= SEM_DIA_FIXO_DESDE) {
    linhas.push(r.hojeCents > 0 ? `• Hoje: ${reaisR(r.hojeCents)}` : "• Hoje: nenhuma venda lançada (não conta como dia trabalhado)");
  } else {
    const trabalhaHoje = DIAS_DE_TRABALHO.has(diaDaSemanaNum(dia)) || r.hojeCents > 0;
    linhas.push(trabalhaHoje ? `• Hoje: ${reaisR(r.hojeCents)}` : "• Hoje: dia de folga, sem vendas");
  }
  linhas.push(`• Média por dia: ${reaisR(r.mediaPorDiaCents)} (${r.diasTrabalhados} dia${r.diasTrabalhados === 1 ? "" : "s"} de trabalho)`);
  linhas.push(`• Ticket médio: ${reaisR(r.ticketMedioCents)} (${r.vendas} venda${r.vendas === 1 ? "" : "s"})`);
  linhas.push(
    dia >= SEM_DIA_FIXO_DESDE
      ? "_Dia trabalhado = dia com venda lançada. Sem dia fixo: para frente, conta a frequência com que a Fernanda tem trabalhado._"
      : "_Dia trabalhado = dia com venda lançada. Para frente, contam terça a sábado._"
  );
  return linhas;
}

/** Meta dos cartões: plano 10%/90% e, como observação, a sugestão do caixa único para não pagar juros. */
export function secaoDosCartoes(
  vendas: VendaDoRelatorio[],
  dia: string,
  comissoes: ComissaoPaga[] = [],
  pagamentos?: PagamentoFeito[]
): string[] {
  const per = periodoDoCaixa(dia);
  const m = metaDosCartoes(vendas, dia, per.cartoes, per.inicio, comissoes, pagamentos ?? per.pagamentos);
  const reaisR = (c: Cents) => formatCentsBRL(c).replace(/\u00a0/g, " ");
  const dias = (n: number) => `${n} dia${n === 1 ? "" : "s"} de venda`;
  const linhas = [
    "💳 *Meta dos cartões*",
    `• Vendas desde ${dataBR(m.inicio)}: ${reaisR(m.vendidoCents)} (${m.vendas} venda${m.vendas === 1 ? "" : "s"})`,
    ...(m.comissoesCents > 0 ? [`• Comissões pagas às funcionárias desde ${dataBR(m.inicio)}: −${reaisR(m.comissoesCents)}`] : []),
    ...m.pagamentos.map((p) => `• Pago em ${dataBR(p.date)}: ${p.descricao} −${reaisR(p.cents)}`),
    ...(m.comissoesCents > 0 || m.pagamentosCents > 0
      ? [`• Caixa para os cartões (vendas menos comissões e pagamentos já feitos): ${reaisR(m.acumuladoCents)}`]
      : []),
    `• Dias com venda desde ${dataBR(m.inicio)}: ${m.diasTrabalhados} · média de ${reaisR(m.mediaPorDiaCents)} por dia`,
  ];
  const ultimo = m.cartoes[m.cartoes.length - 1];
  if (ultimo) {
    const falta = m.cartoes
      .filter((c) => !c.vencido)
      .map((c) => `${c.diasDeVenda} dia${c.diasDeVenda === 1 ? "" : "s"} de venda até ${dataBR(c.vence)}`)
      .join(" e ");
    if (falta) linhas.push(`• Faltam ${falta}`);
    linhas.push(
      m.frequencia !== null
        ? `_Obs.: a Fernanda não tem dia fixo: dia de venda = dia trabalhado (dia com venda lançada). Os dias que faltam são estimados pela frequência até agora: ${m.diasTrabalhados} de ${Math.round(m.diasTrabalhados / Math.max(m.frequencia, 0.0001))} dias._`
        : "_Obs.: metas, média e tendência consideram que não trabalhamos domingo nem segunda; dia sem venda (folga) não entra na média._"
    );
  }
  const previsao = (saldo: Cents) => (saldo >= 0 ? `sobram ${reaisR(saldo)} ✅` : `faltam ${reaisR(-saldo)} ⚠️`);
  for (const c of m.cartoes) {
    linhas.push(`*${c.nome}* · ${reaisR(c.totalCents)} · vence ${dataBR(c.vence)} até as 20h · ${Math.round(c.parte * 100)}% de cada venda`);
    linhas.push(`• Guardado: ${reaisR(c.guardadoCents)} (${c.totalCents > 0 ? Math.min(999, Math.round((c.guardadoCents / c.totalCents) * 100)) : 0}%)`);
    if (c.vencido && c.pagoCents > 0) {
      linhas.push(`• Pago ${reaisR(c.pagoCents)} em ${dataBR(c.pagoEm ?? c.vence)} ✅`);
    } else if (c.quitado) {
      linhas.push("• Fatura coberta ✅");
    } else if (c.vencido) {
      linhas.push(`• Venceu faltando ${reaisR(c.faltaGuardarCents)} 🔴`);
    } else {
      linhas.push(`• Falta guardar: ${reaisR(c.faltaGuardarCents)}`);
      linhas.push(
        c.diasDeVenda > 0
          ? `• Meta: vender ${reaisR(c.precisaVenderCents)} · ${reaisR(c.precisaPorDiaCents)} por dia ${c.diasDeVenda === 1 ? "no" : "nos"} ${dias(c.diasDeVenda)}`
          : `• Meta: vender ${reaisR(c.precisaVenderCents)} até as 20h de hoje ⚠️`
      );
      linhas.push(
        `• Pela média, até ${dataBR(c.vence)} às 20h: ${reaisR(c.previsaoGuardadoCents)} guardados · ${previsao(c.previsaoSaldoCents)}`
      );
    }
  }
  const s = m.sugestao;
  if (s) {
    linhas.push("");
    linhas.push("💡 *Sugestão para não pagar juros*");
    linhas.push(
      s.primeiroCoberto
        ? `• Pagar a ${s.primeiro} inteira com o caixa (sobram ${reaisR(s.sobraDepoisDoPrimeiroCents)}) e juntar a sobra com as vendas para pagar a ${s.ultimo} inteira em ${dataBR(s.ultimoVence)}.`
        : `• Faltam ${reaisR(s.faltaPrimeiroCents)} no caixa para pagar a ${s.primeiro} inteira; depois, juntar a sobra com as vendas para pagar a ${s.ultimo} em ${dataBR(s.ultimoVence)}.`
    );
    linhas.push(
      s.precisaVenderCents > 0
        ? `• Meta: vender ${reaisR(s.precisaVenderCents)} até ${dataBR(s.ultimoVence)} · ${reaisR(s.precisaPorDiaCents)} por dia ${s.diasDeVenda === 1 ? "no" : "nos"} ${dias(s.diasDeVenda)}`
        : "• O caixa já cobre as duas faturas ✅"
    );
    linhas.push(
      `• Pela média, até ${dataBR(s.ultimoVence)} às 20h: caixa de ${reaisR(s.previsaoNoVencimentoCents)} · ${previsao(s.previsaoSaldoCents)}`
    );
  }
  if (m.projecaoDoCaixa.length > 0) {
    linhas.push("");
    linhas.push(`📊 *Projeção do caixa* (pagando tudo em dia, vendendo ${reaisR(m.mediaPorDiaCents)} por dia)`);
    linhas.push(`• Hoje: ${reaisR(m.projecaoDoCaixa[0].noVencimentoCents - m.projecaoDoCaixa[0].entraCents)}`);
    for (const p of m.projecaoDoCaixa) {
      linhas.push(
        `• ${dataBR(p.vence)} às 20h: ${reaisR(p.noVencimentoCents)} (+${reaisR(p.entraCents)} em ${p.diasDeVenda} dia${p.diasDeVenda === 1 ? "" : "s"}) · paga ${p.nome} ${reaisR(p.totalCents)} → ` +
          (p.depoisDePagarCents >= 0 ? `fica ${reaisR(p.depoisDePagarCents)}` : `faltariam ${reaisR(-p.depoisDePagarCents)} ⚠️`)
      );
    }
    linhas.push("_Caixa = valor vendido; venda no crédito parcelado ainda não é dinheiro na mão._");
  }
  return linhas;
}

const MEDALHAS = ["🥇", "🥈", "🥉", "4.", "5."];

function blocoDoRanking(titulo: string, meses: { mes: string; ate: string }[], vendas: VendaDoRelatorio[], nomeDe: (v: VendaDoRelatorio) => string): string[] {
  const linhas = [`🏆 *TOP FIVE · ${titulo}*`];
  for (const { mes, ate } of meses) {
    const nome = nomeDoMes(mes);
    linhas.push(`*${nome.charAt(0).toUpperCase() + nome.slice(1)}*`);
    const top = topDoMes(vendas, mes, ate, nomeDe);
    if (top.length === 0) linhas.push("• sem vendas com esse dado");
    top.forEach((t, i) =>
      linhas.push(`${MEDALHAS[i]} ${t.nome} · ${t.vendas} venda${t.vendas === 1 ? "" : "s"} · ${formatCentsBRL(t.cents).replace(/ /g, " ")}`)
    );
  }
  return linhas;
}

function secaoTopFive(vendas: VendaDoRelatorio[], dia: string): string[] {
  const mes = mesDe(dia);
  const mes1 = mesDe(addDaysISO(`${mes}-01`, -1));
  const mes2 = mesDe(addDaysISO(`${mes1}-01`, -1));
  const meses = [
    { mes, ate: dia },
    { mes: mes1, ate: "9999-12-31" },
    { mes: mes2, ate: "9999-12-31" },
  ];
  return [
    ...blocoDoRanking("Peças", meses, vendas, nomeDaPeca),
    "",
    ...blocoDoRanking("Fornecedores", meses, vendas, (v) => (v.supplier || "").trim()),
  ];
}

export interface ClienteDoRelatorio {
  id: number;
  full_name: string;
  phone?: string | null;
  birthday?: string | null; // AAAA-MM-DD
  city?: string | null;
}

export interface ParcelaDoRelatorio {
  due_date: string;
  amount: number | string;
  client_name?: string | null;
  payment_method?: string | null; // "Fiado" entra também no controle do fiado
  sale_date?: string | null; // AAAA-MM-DD da venda (para o controle do fiado)
}

/** Controle das vendas no fiado: o que cada cliente ainda deve, da venda mais antiga para a mais nova. */
export function secaoDoFiado(aReceber: ParcelaDoRelatorio[], dia: string, reais: (c: Cents) => string, dataBR: (d: string) => string): string[] {
  const abertas = aReceber
    .filter((p) => p.payment_method === "Fiado")
    .map((p) => ({ ...p, due_date: String(p.due_date).slice(0, 10), cents: toCents(p.amount) }));
  const linhas = ["📒 *Fiado (vendas para pagar depois)*"];
  if (abertas.length === 0) {
    linhas.push("Nenhuma venda no fiado em aberto.");
    return linhas;
  }
  const porCliente = new Map<string, { cents: Cents; venda: string; parcelas: { due: string; cents: Cents }[] }>();
  for (const p of abertas) {
    const nome = p.client_name || "Sem nome";
    const venda = String(p.sale_date || p.due_date).slice(0, 10);
    const atual = porCliente.get(nome);
    if (!atual) porCliente.set(nome, { cents: p.cents, venda, parcelas: [{ due: p.due_date, cents: p.cents }] });
    else {
      atual.cents += p.cents;
      if (venda < atual.venda) atual.venda = venda;
      atual.parcelas.push({ due: p.due_date, cents: p.cents });
    }
  }
  const total = abertas.reduce((t, p) => t + p.cents, 0);
  linhas.push(`Em aberto: ${reais(total)} (${porCliente.size} cliente${porCliente.size === 1 ? "" : "s"})`);
  const clientes = [...porCliente.entries()].sort((a, b) => a[1].venda.localeCompare(b[1].venda));
  for (const [nome, c] of clientes.slice(0, 10)) {
    const ps = [...c.parcelas].sort((a, b) => a.due.localeCompare(b.due));
    const proxima = ps[0];
    const atraso = proxima.due < dia ? " 🔴 atrasado" : "";
    // Fiado em parcelas: o total não vence todo na primeira data, então mostra quantas são e a próxima.
    const combinado =
      ps.length === 1
        ? `combinado ${dataBR(proxima.due)}`
        : `faltam ${ps.length} parcelas, a próxima de ${reais(proxima.cents)} em ${dataBR(proxima.due)} e a última em ${dataBR(ps[ps.length - 1].due)}`;
    linhas.push(`• ${nome}: ${reais(c.cents)} (comprou ${dataBR(c.venda)}, ${combinado})${atraso}`);
  }
  if (clientes.length > 10) linhas.push(`• e mais ${clientes.length - 10}`);
  return linhas;
}

export interface DadosDoRelatorio {
  dia: string; // AAAA-MM-DD do relatório
  vendas: VendaDoRelatorio[]; // todas as vendas (o relatório filtra dia e mês)
  aReceber: ParcelaDoRelatorio[]; // parcelas previstas (ainda não recebidas), sem atacado
  meta: DadosDaMeta; // mesmos dados da tela Visão geral
  pagamentos?: PagamentoFeito[]; // faturas já pagas com o caixa (padrão: PAGAMENTOS_FEITOS)
  saldo?: SaldoDoBanco | null; // saldo do banco (padrão: SALDO_DO_BANCO); null = não mostrar
  clientes?: ClienteDoRelatorio[]; // cadastro de clientes (sem isso, a seção de clientes não aparece)
  geradoEm?: string; // ISO: quando o relatório foi montado
  ultimaVendaLida?: { postadaEm: string; cliente: string | null } | null; // última mensagem de venda que o Roberto lançou
}

/** "2026-11-07T19:53:16Z" vira "07/11 às 16:53" (horário de Recife, UTC-3). */
export function dataHoraRecife(iso: string): string {
  const d = new Date(new Date(iso).getTime() - 3 * 3600 * 1000).toISOString();
  return `${d.slice(8, 10)}/${d.slice(5, 7)} às ${d.slice(11, 16)}`;
}

const MAX_NOMES = 10;

function listaDeNomes(nomes: string[]): string {
  if (nomes.length <= MAX_NOMES) return nomes.join(", ");
  return `${nomes.slice(0, MAX_NOMES).join(", ")} e mais ${nomes.length - MAX_NOMES}`;
}

/** Quem comprou num mês: o cadastro, quando a venda está ligada a um; senão, o nome escrito na venda. */
function compradoresDoMes(vendas: VendaDoRelatorio[], mes: string, ateODia: string): number {
  const quem = new Set<string>();
  for (const v of vendas) {
    const d = String(v.sale_date).slice(0, 10);
    if (!ativa(v) || mesDe(d) !== mes || d > ateODia) continue;
    if (v.client_id) quem.add(`id:${v.client_id}`);
    else if (v.client_name) quem.add(`nome:${v.client_name.trim().toLowerCase()}`);
  }
  return quem.size;
}

function secaoDeClientes(clientes: ClienteDoRelatorio[], vendas: VendaDoRelatorio[], dia: string): string[] {
  const linhas: string[] = [];
  const mes = mesDe(dia);
  const mes1 = mesDe(addDaysISO(`${mes}-01`, -1));
  const mes2 = mesDe(addDaysISO(`${mes1}-01`, -1));
  const rotulo = (m: string) => nomeDoMes(m);

  linhas.push(`👥 *Clientes:* ${clientes.length} cadastrado${clientes.length === 1 ? "" : "s"}`);
  linhas.push(
    `🛒 Compraram: ${rotulo(mes)} ${compradoresDoMes(vendas, mes, dia)} · ` +
      `${rotulo(mes1)} ${compradoresDoMes(vendas, mes1, "9999-12-31")} · ` +
      `${rotulo(mes2)} ${compradoresDoMes(vendas, mes2, "9999-12-31")}`
  );

  // Cadastro incompleto: sem telefone ou sem aniversário (os dois que o relatório e as campanhas usam).
  const incompletos = clientes
    .map((c) => {
      const falta: string[] = [];
      if (!c.phone || String(c.phone).replace(/\D/g, "").length < 10) falta.push("telefone");
      if (!c.birthday) falta.push("aniversário");
      return { nome: c.full_name, falta };
    })
    .filter((c) => c.falta.length > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  if (incompletos.length > 0) {
    linhas.push(`📝 Cadastro a completar: ${incompletos.length}`);
    const semOsDois = incompletos.filter((c) => c.falta.length === 2).map((c) => c.nome);
    const semTelefone = incompletos.filter((c) => c.falta.length === 1 && c.falta[0] === "telefone").map((c) => c.nome);
    const semAniversario = incompletos.filter((c) => c.falta.length === 1 && c.falta[0] === "aniversário").map((c) => c.nome);
    if (semOsDois.length) linhas.push(`• Sem telefone e aniversário: ${listaDeNomes(semOsDois)}`);
    if (semTelefone.length) linhas.push(`• Sem telefone: ${listaDeNomes(semTelefone)}`);
    if (semAniversario.length) linhas.push(`• Sem aniversário: ${listaDeNomes(semAniversario)}`);
  } else {
    linhas.push("📝 Todos os cadastros estão completos.");
  }

  // Aniversariantes: hoje, nos próximos 7 dias e no mês.
  const mmdd = (d: string) => d.slice(5, 10);
  const comAniversario = clientes
    .filter((c) => c.birthday && /^\d{4}-\d{2}-\d{2}/.test(String(c.birthday)))
    .map((c) => ({ nome: c.full_name, md: mmdd(String(c.birthday)) }));
  const proximos7 = new Set(Array.from({ length: 7 }, (_, i) => mmdd(addDaysISO(dia, i + 1))));
  const hoje = comAniversario.filter((c) => c.md === mmdd(dia)).map((c) => c.nome);
  const semana = comAniversario
    .filter((c) => proximos7.has(c.md))
    .sort((a, b) => a.md.localeCompare(b.md))
    .map((c) => `${c.nome} (${c.md.slice(3, 5)}/${c.md.slice(0, 2)})`);
  const doMes = comAniversario
    .filter((c) => c.md.slice(0, 2) === mmdd(dia).slice(0, 2))
    .sort((a, b) => a.md.localeCompare(b.md))
    .map((c) => `${c.nome} (${c.md.slice(3, 5)})`);
  linhas.push("🎂 *Aniversariantes*");
  linhas.push(`• Hoje: ${hoje.length ? listaDeNomes(hoje) : "ninguém"}`);
  linhas.push(`• Próximos 7 dias: ${semana.length ? listaDeNomes(semana) : "ninguém"}`);
  linhas.push(`• No mês: ${doMes.length ? listaDeNomes(doMes) : "ninguém"}`);
  return linhas;
}

const reais = (c: Cents) => formatCentsBRL(c).replace(/ /g, " ");
const ativa = (v: VendaLinha) => v.status !== "cancelada";
const dataBR = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function diaDaSemana(d: string): string {
  return DIAS[new Date(`${d}T12:00:00Z`).getUTCDay()];
}

export function montarRelatorioDoDia(dados: DadosDoRelatorio): string {
  const { dia } = dados;
  const mes = mesDe(dia);
  const enxuto = semContasAPagar(dia);
  const linhas: string[] = [];
  linhas.push(`📊 *RELATÓRIO DO DIA* · ${diaDaSemana(dia)}, ${dataBR(dia)}`);
  if (dados.geradoEm) linhas.push(`🕒 Dados até ${dataHoraRecife(dados.geradoEm)}`);
  if (dados.ultimaVendaLida) {
    const quem = dados.ultimaVendaLida.cliente ? ` (${dados.ultimaVendaLida.cliente})` : "";
    linhas.push(`✅ Última venda do grupo lida: ${dataHoraRecife(dados.ultimaVendaLida.postadaEm)}${quem}`);
    linhas.push("_Se alguma venda postada até esse horário não aparece aqui, avise._");
  }
  linhas.push("");

  // --- Alerta de compras acima dos 30% da recompra (pedido do João em 12/12/2026)
  const alerta = enxuto ? [] : secaoDoAlertaDeCompras(comprasForaDoLimite(dados.vendas, dia), reais, dataBR);
  if (alerta.length > 0) {
    linhas.push(...alerta);
    linhas.push("");
  }
  const diasCartoes = enxuto ? [] : secaoDosDiasParaPagar(diasParaPagarOsCartoes(dados.vendas, dia), reais, dataBR);
  if (diasCartoes.length > 0) {
    linhas.push(...diasCartoes);
    linhas.push("");
  }

  // --- Hoje
  const comissoes = comissoesDasDespesas(dados.meta.despesas);
  const comissaoHoje = comissoes.filter((c) => c.date === dia).reduce((t, c) => t + c.cents, 0);
  const doDia = dados.vendas.filter((v) => ativa(v) && String(v.sale_date).slice(0, 10) === dia);
  const varejoHoje = doDia.filter((v) => v.price_tier !== "atacado");
  const atacadoHoje = doDia.filter((v) => v.price_tier === "atacado");
  const totalHoje = varejoHoje.reduce((t, v) => t + valorVendido(v), 0);
  if (doDia.length === 0) {
    linhas.push("🛍️ *Hoje:* nenhuma venda lançada.");
  } else {
    linhas.push(`🛍️ *Hoje:* ${varejoHoje.length} venda${varejoHoje.length === 1 ? "" : "s"} · *${reais(totalHoje)}*`);
    for (const v of varejoHoje) {
      linhas.push(`• ${v.client_name || "Sem nome"}: ${reais(valorVendido(v))} (${v.payment_method || "pagamento não informado"})`);
    }
    if (atacadoHoje.length > 0) {
      const bruto = atacadoHoje.reduce((t, v) => t + valorBrutoDoAtacado(v), 0);
      linhas.push(`• Atacado: ${atacadoHoje.length} pedido${atacadoHoje.length === 1 ? "" : "s"} · ${reais(bruto)} (pago ao fabricante)`);
    }
  }
  if (comissaoHoje > 0) {
    linhas.push(`💸 Comissão paga às funcionárias hoje: −${reais(comissaoHoje)}`);
    linhas.push(`• Vendido menos comissão: *${reais(totalHoje - comissaoHoje)}*`);
  }
  linhas.push("");

  // --- Mês até hoje
  const doMes = dados.vendas.filter(
    (v) => ativa(v) && mesDe(String(v.sale_date)) === mes && String(v.sale_date).slice(0, 10) <= dia
  );
  const varejoMes = doMes.filter((v) => v.price_tier !== "atacado");
  const vendidoMes = varejoMes.reduce((t, v) => t + valorVendido(v), 0);
  const atacadoMes = doMes.reduce((t, v) => t + valorBrutoDoAtacado(v), 0);
  const nome = nomeDoMes(mes);
  linhas.push(`📅 *${nome.charAt(0).toUpperCase() + nome.slice(1)} até hoje:* ${reais(vendidoMes)} em ${varejoMes.length} venda${varejoMes.length === 1 ? "" : "s"}`);
  if (atacadoMes > 0) linhas.push(`• Atacado no mês: ${reais(atacadoMes)}`);
  // Dias trabalhados e média logo no começo (João, 29/12/2026).
  if (enxuto) {
    const ritmo = ritmoDoMesDiario(dados.vendas, dia);
    linhas.push(`🗓️ *Dias trabalhados:* ${ritmo.diasTrabalhados}`);
    linhas.push(`📊 *Média por dia:* ${reais(ritmo.mediaPorDiaCents)}`);
  }

  linhas.push("");

  // --- Meta dos cartões
  if (!enxuto) {
    linhas.push(...secaoDosCartoes(dados.vendas, dia, comissoes, dados.pagamentos));
    linhas.push("");
  }

  // --- Para onde vai o que foi vendido (fundos e lucro), a partir de 30/11/2026
  const per = periodoDoCaixa(dia);
  if (dia >= "2026-11-30") {
    if (per.mesFechado) {
      const f = divisaoDasVendas(dados.vendas, per.mesFechado.fim, comissoes, FUNDOS_DA_VENDA, per.mesFechado.inicio);
      linhas.push(`✅ *${per.mesFechado.nome} fechado:* vendido ${reais(f.vendidoCents)} (${f.vendas} vendas) · lucro ${reais(f.lucroCents)}. De 01/12 em diante, tudo começa do zero.`);
      linhas.push("");
    }
    linhas.push(...secaoDaDivisao(divisaoDasVendas(dados.vendas, dia, comissoes, per.fundos, per.inicioDivisao), reais, dataBR, !enxuto));
    linhas.push("");
  }

  // --- Dinheiro na conta (o que cai de verdade)
  if (dados.saldo !== null && !enxuto) {
    const mm = metaDosCartoes(dados.vendas, dia, per.cartoes, per.inicio, comissoes, dados.pagamentos ?? per.pagamentos);
    const media = mm.mediaPorDiaCents;
    const din = dinheiroNaConta({
      dia,
      saldo: dados.saldo ?? per.saldo,
      vendas: dados.vendas,
      parcelas: dados.aReceber,
      comissoes,
      cartoes: [...per.cartoes, ...contasDosFundos(per.fundos)],
      mediaPorDiaCents: media,
      inicio: per.inicio,
      frequencia: mm.frequencia,
    });
    if (dados.saldo || dia >= din.saldo.date) {
      linhas.push(...secaoDoDinheiro(din, reais, dataBR));
      linhas.push("");
    }
  }

  // --- Ritmo do mês
  linhas.push(...secaoDoRitmo(dados.vendas, dia));
  linhas.push("");

  // --- A receber
  const previstas = dados.aReceber.map((p) => ({ ...p, due_date: String(p.due_date).slice(0, 10), cents: toCents(p.amount) }));
  const atrasadas = previstas.filter((p) => p.due_date < dia);
  const amanha = addDaysISO(dia, 1);
  const em7 = addDaysISO(dia, 7);
  const proximas = previstas.filter((p) => p.due_date >= dia && p.due_date <= em7);
  const soma = (l: { cents: Cents }[]) => l.reduce((t, p) => t + p.cents, 0);
  linhas.push("💰 *A receber*");
  if (atrasadas.length > 0) {
    linhas.push(`🔴 Atrasado: ${reais(soma(atrasadas))} (${atrasadas.length} parcela${atrasadas.length === 1 ? "" : "s"})`);
    for (const p of atrasadas.sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 5)) {
      linhas.push(`• ${p.client_name || "Sem nome"}: ${reais(p.cents)} (venceu ${dataBR(p.due_date)})`);
    }
    if (atrasadas.length > 5) linhas.push(`• e mais ${atrasadas.length - 5}`);
  }
  if (proximas.length > 0) {
    linhas.push(`🟡 Próximos 7 dias: ${reais(soma(proximas))}`);
    for (const p of proximas.sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 5)) {
      const quando = p.due_date === dia ? "hoje" : p.due_date === amanha ? "amanhã" : dataBR(p.due_date);
      linhas.push(`• ${p.client_name || "Sem nome"}: ${reais(p.cents)} (${quando})`);
    }
    if (proximas.length > 5) linhas.push(`• e mais ${proximas.length - 5}`);
  }
  if (atrasadas.length === 0 && proximas.length === 0) linhas.push("Nada vencido nem vencendo nos próximos 7 dias.");

  // --- Fiado (pedido da Fernanda em 22/12)
  linhas.push("");
  linhas.push(...secaoDoFiado(dados.aReceber, dia, reais, dataBR));

  // --- Pendências de cadastro
  const semCusto = varejoMes.filter((v) => v.cost === null || v.cost === undefined || v.cost === "").length;
  if (semCusto > 0) {
    linhas.push("");
    linhas.push(`⚠️ ${semCusto} venda${semCusto === 1 ? "" : "s"} do mês sem custo no Radar: completar para ver o lucro.`);
  }

  linhas.push("");
  linhas.push(...secaoTopFive(dados.vendas, dia));

  if (dados.clientes) {
    linhas.push("");
    linhas.push(...secaoDeClientes(dados.clientes, dados.vendas, dia));
  }

  const perguntas = secaoDasPerguntas(dia);
  if (perguntas.length > 0) {
    linhas.push("");
    linhas.push(...perguntas);
  }

  linhas.push("");
  linhas.push("_Enviado automaticamente pelo Radar de Vendas._");
  return linhas.join("\n");
}
