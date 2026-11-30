import { describe, expect, it } from "vitest";
import { diasDeVendaAte, metaDosCartoes } from "../../lib/meta-cartoes";
import { montarRelatorioDoDia } from "../../lib/relatorio-do-dia";

const venda = (sale_date: string, sale_value: string, extra = {}) => ({
  sale_date, sale_value, price_tier: "varejo", status: "ativa", ...extra,
});

// Igual ao Radar em 11/11/2026: R$ 5.664,00 vendidos desde 01/11.
const vendas = [
  venda("2026-10-31", "900"),
  venda("2026-11-03", "3553"),
  venda("2026-11-11", "2111"),
  venda("2026-11-10", "800", { status: "cancelada" }),
  venda("2026-11-05", "7000", { price_tier: "atacado" }),
  venda("2026-11-12", "999"),
];

describe("meta dos cartões", () => {
  const m = metaDosCartoes(vendas, "2026-11-11");
  const [riachuelo, santander] = m.cartoes;

  it("acumula só varejo ativo desde 01/11 até o dia", () => {
    expect(m.acumuladoCents).toBe(566400);
    expect(m.vendas).toBe(2);
  });

  it("plano principal: Riachuelo 10%, conta a venda do dia 13 até as 20h", () => {
    expect(riachuelo.guardadoCents).toBe(56640);
    expect(riachuelo.faltaGuardarCents).toBe(172428);
    expect(riachuelo.precisaVenderCents).toBe(1724280);
    expect(riachuelo.diasDeVenda).toBe(2); // 12 e 13/11
    expect(riachuelo.precisaPorDiaCents).toBe(862140);
  });

  it("plano principal: Santander 90% até as 20h de 02/12", () => {
    expect(santander.guardadoCents).toBe(509760);
    expect(santander.faltaGuardarCents).toBe(790240);
    expect(santander.precisaVenderCents).toBe(878045);
    expect(santander.diasDeVenda).toBe(15); // 12-14, 17-21, 24-28/11, 01 e 02/12
    expect(santander.precisaPorDiaCents).toBe(58537);
  });

  it("sugestão: pagar a Riachuelo inteira com o caixa e vender o resto até 02/12", () => {
    expect(m.sugestao).not.toBeNull();
    expect(m.sugestao!.primeiroCoberto).toBe(true);
    expect(m.sugestao!.sobraDepoisDoPrimeiroCents).toBe(337332);
    expect(m.sugestao!.precisaVenderCents).toBe(962668); // 2.290,68 + 13.000 - 5.664
    expect(m.sugestao!.diasDeVenda).toBe(15);
    expect(m.sugestao!.precisaPorDiaCents).toBe(64178);
  });

  it("previsão pela média diária até o vencimento", () => {
    expect(m.diasTrabalhados).toBe(2); // só os dias com venda: 03 e 11/11
    expect(m.mediaPorDiaCents).toBe(283200);
    expect(riachuelo.previsaoGuardadoCents).toBe(113280); // 10% de (5.664 + 2 x 2.832)
    expect(riachuelo.previsaoSaldoCents).toBe(-115788);
    expect(santander.previsaoGuardadoCents).toBe(4332960); // 90% de (5.664 + 15 x 2.832)
    expect(santander.previsaoSaldoCents).toBe(3032960);
    expect(m.sugestao!.previsaoSaldoCents).toBe(3285332);
  });

  it("Riachuelo de dezembro: 10% das vendas a partir de 14/11, vence 13/12", () => {
    const dez = m.cartoes.find((c) => c.nome === "Riachuelo (dez)")!;
    expect(dez.nome).toBe("Riachuelo (dez)");
    expect(dez.totalCents).toBe(185316);
    expect(dez.guardadoCents).toBe(0); // ainda não houve venda depois de 13/11
    // de 14/11 a 13/12, terça a sábado: 14, 17-21, 24-28/11, 01-05, 08-12/12 = 21
    expect(dez.diasDeVenda).toBe(21);
    const depois = metaDosCartoes([...vendas, venda("2026-11-18", "1000")], "2026-11-18").cartoes.find((c) => c.nome === "Riachuelo (dez)")!;
    expect(depois.guardadoCents).toBe(10000);
  });

  it("a sugestão some depois que a Riachuelo vence", () => {
    expect(metaDosCartoes(vendas, "2026-11-14").sugestao).toBeNull();
  });

  it("dias de venda contam o vencimento", () => {
    expect(diasDeVendaAte("2026-11-13", "2026-11-13")).toBe(0);
    expect(diasDeVendaAte("2026-11-11", "2026-11-13")).toBe(2);
  });

  it("aparece no relatório do dia", () => {
    const texto = montarRelatorioDoDia({ pagamentos: [],
      dia: "2026-11-11",
      vendas,
      aReceber: [],
      meta: { hoje: "2026-11-11", partes: [], despesas: [], vendas, entradas: [] },
    });
    expect(texto).toContain("*Riachuelo* · R$ 2.290,68 · vence 13/11 até as 20h · 10% de cada venda");
    expect(texto).toContain("• Meta: vender R$ 17.242,80 · R$ 8.621,40 por dia nos 2 dias de venda");
    expect(texto).toContain("*Santander* · R$ 13.000,00 · vence 02/12 até as 20h · 90% de cada venda");
    expect(texto).toContain("• Meta: vender R$ 8.780,45 · R$ 585,37 por dia nos 15 dias de venda");
    expect(texto).toContain("• Dias com venda desde 01/11: 2 · média de R$ 2.832,00 por dia");
    expect(texto).toContain("• Pela média, até 13/11 às 20h: R$ 1.132,80 guardados · faltam R$ 1.157,88 ⚠️");
    expect(texto).toContain("• Faltam 2 dias de venda até 13/11 e 15 dias de venda até 02/12");
    expect(texto).toContain("não trabalhamos domingo nem segunda");
    expect(texto).toContain("💡 *Sugestão para não pagar juros*");
    expect(texto).toContain("• Pagar a Riachuelo inteira com o caixa (sobram R$ 3.373,32)");
    expect(texto).toContain("• Meta: vender R$ 9.626,68 até 02/12 · R$ 641,78 por dia nos 15 dias de venda");
  });

  it("projeção do caixa com os dados reais de 11/11 (5 dias com venda, média R$ 1.132,80)", () => {
    const reais = [
      venda("2026-11-04", "99"), venda("2026-11-05", "778"), venda("2026-11-06", "986"),
      venda("2026-11-07", "1690"), venda("2026-11-11", "2111"),
    ];
    const p = metaDosCartoes(reais, "2026-11-11").projecaoDoCaixa;
    expect(p.map((x) => x.nome)).toEqual(["Riachuelo", "Santander", "Claude (fundo de marketing)", "Riachuelo (dez)"]);
    expect(p[0]).toMatchObject({ diasDeVenda: 2, noVencimentoCents: 792960, depoisDePagarCents: 563892 });
    expect(p[1]).toMatchObject({ diasDeVenda: 13, noVencimentoCents: 2036532, depoisDePagarCents: 736532 });
    expect(p[2]).toMatchObject({ nome: "Claude (fundo de marketing)", diasDeVenda: 2 });
    expect(p[3]).toMatchObject({ diasDeVenda: 6, depoisDePagarCents: 1402456 });
    const texto = montarRelatorioDoDia({ pagamentos: [], dia: "2026-11-11", vendas: reais, aReceber: [], meta: { hoje: "2026-11-11", partes: [], despesas: [], vendas: reais, entradas: [] } });
    expect(texto).toContain("📊 *Projeção do caixa* (pagando tudo em dia, vendendo R$ 1.132,80 por dia)");
    expect(texto).toContain("• 02/12 às 20h: R$ 20.365,32 (+R$ 14.726,40 em 13 dias) · paga Santander R$ 13.000,00 → fica R$ 7.365,32");
  });
});
