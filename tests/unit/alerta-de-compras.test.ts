import { describe, it, expect } from "vitest";
import { comprasForaDoLimite, secaoDoAlertaDeCompras, diasParaPagarOsCartoes, PARCELAS_DOS_CARTOES } from "../../lib/compras-de-mercadoria";
import { formatCentsBRL } from "../../lib/finance/money";

const venda = (sale_date: string, sale_value: number) => ({ sale_date, sale_value, status: "ativa", price_tier: "varejo" });
const reais = (c: number) => formatCentsBRL(c);
const dataBR = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

describe("alerta de compras acima dos 30%", () => {
  const vendas = [venda("2026-11-10", 11519), venda("2026-12-02", 2332)];

  it("novembro: comprou R$ 12.785 com limite de R$ 3.455,70", () => {
    const [dez, nov] = comprasForaDoLimite(vendas, "2026-12-12");
    expect(nov.mes).toBe("2026-11");
    expect(nov.compradoCents).toBe(1278500);
    expect(nov.limiteCents).toBe(345570);
    expect(nov.excessoCents).toBe(932930);
    expect(dez.compradoCents).toBe(294200);
    expect(dez.limiteCents).toBe(69960);
  });

  it("antes da compra de 09/12 dezembro não entra no alerta", () => {
    const meses = comprasForaDoLimite(vendas, "2026-12-08");
    expect(meses.map((m) => m.mes)).toEqual(["2026-11"]);
  });

  it("sem excesso não tem alerta", () => {
    const compras = [{ date: "2026-11-05", fornecedor: "X", cents: 100000 }];
    expect(comprasForaDoLimite([venda("2026-11-05", 10000)], "2026-11-30", compras)).toEqual([]);
    expect(secaoDoAlertaDeCompras([], reais, dataBR)).toEqual([]);
  });

  it("texto em maiúsculas com o alerta", () => {
    const t = secaoDoAlertaDeCompras(comprasForaDoLimite(vendas, "2026-12-12"), reais, dataBR).join("\n");
    expect(t).toContain("ALERTA: COMPRAS FEITAS DE FORMA ERRADA E SEM CRITÉRIO");
    expect(t).toContain("NOVEMBRO");
    expect(t).toContain("3,7 VEZES");
  });
});

describe("dias de venda para pagar os cartões", () => {
  it("soma só as parcelas que ainda vão vencer e divide pela média", () => {
    const d = diasParaPagarOsCartoes([venda("2026-12-02", 1000), venda("2026-12-03", 3000)], "2026-12-12");
    const total = PARCELAS_DOS_CARTOES.reduce((t, p) => t + p.cents, 0);
    expect(d.faltaPagarCents).toBe(total);
    expect(d.mediaPorDiaCents).toBe(200000);
    expect(d.guardaPorDiaCents).toBe(60000);
    expect(d.diasSoComRecompra).toBe(Math.ceil(total / 60000));
    expect(d.diasComTudo).toBe(Math.ceil(total / 200000));
  });

  it("parcela vencida sai da conta", () => {
    const d = diasParaPagarOsCartoes([], "2026-12-19");
    expect(d.parcelas).toBe(PARCELAS_DOS_CARTOES.length - 1);
    expect(d.diasSoComRecompra).toBeNull();
  });
});
