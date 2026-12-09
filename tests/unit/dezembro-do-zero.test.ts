import { describe, expect, it } from "vitest";
import { montarRelatorioDoDia } from "../../lib/relatorio-do-dia";
import { periodoDoCaixa } from "../../lib/periodo-do-caixa";

const venda = (sale_date: string, sale_value: string) => ({ sale_date, sale_value, price_tier: "varejo", status: "ativa" });
const vendas = [venda("2026-11-10", "10000"), venda("2026-12-03", "2000"), venda("2026-12-05", "300")];
const despesas = [
  { expense_date: "2026-11-12", amount: "500.00", category: "comissao_funcionarias", avulsa: true },
  { expense_date: "2026-12-05", amount: "30.00", category: "comissao_funcionarias", avulsa: true },
];

describe("dezembro começa do zero (Fernanda, 06/12)", () => {
  it("antes de 01/12 continua o período de novembro", () => {
    expect(periodoDoCaixa("2026-11-30").inicio).toBe("2026-11-01");
    expect(periodoDoCaixa("2026-12-01").inicio).toBe("2026-12-01");
  });

  const texto = montarRelatorioDoDia({
    dia: "2026-12-08",
    vendas,
    aReceber: [],
    meta: { hoje: "2026-12-08", partes: [], despesas, vendas, entradas: [] },
  });

  it("meta dos cartões só com dezembro, sem os pagamentos de novembro", () => {
    expect(texto).toMatch(/Vendas desde 01\/12: R\$\s2\.300,00 \(2 vendas\)/);
    expect(texto).toMatch(/Comissões pagas às funcionárias desde 01\/12: −R\$\s30,00/);
    expect(texto).not.toContain("Pago em 13/11");
    expect(texto).not.toContain("*Santander* · R$");
    expect(texto).toContain("*Riachuelo (dez)*");
  });
  it("novembro fechado numa linha", () => {
    expect(texto).toMatch(/Novembro fechado:\* vendido R\$\s10\.000,00 \(1 vendas\) · lucro R\$\s5\.000,00/);
  });
  it("fundos de dezembro; Claude de 04/12 já foi pago por novembro", () => {
    expect(texto).toContain("(desde 01/12)");
    expect(texto).toMatch(/Recompra 30%: R\$\s690,00/);
    expect(texto).toMatch(/paga Claude R\$\s550,00 em 04\/01/);
    expect(texto).not.toContain("pagou Claude");
  });
  it("dinheiro na conta parte do zero em 01/12", () => {
    expect(texto).toMatch(/Saldo informado em 01\/12: R\$\s0,00/);
  });
});

describe("perguntas do estoque no fim do relatório", () => {
  const rel = (dia: string) => montarRelatorioDoDia({ dia, vendas, aReceber: [], meta: { hoje: dia, partes: [], despesas, vendas, entradas: [] } });
  it("aparecem de 08/12 em diante, antes do rodapé", () => {
    const t = rel("2026-12-08");
    expect(t).toContain("❓ *Perguntas para a Fernanda (estoque)*");
    expect(t).toMatch(/\n5\. Tem alguma peça fora da loja/);
    expect(t.indexOf("❓")).toBeLessThan(t.indexOf("_Enviado automaticamente"));
  });
  it("não aparecem antes", () => {
    expect(rel("2026-12-07")).not.toContain("❓");
  });
});
