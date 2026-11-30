import { describe, expect, it } from "vitest";
import { divisaoDasVendas, contasDosFundos } from "../../lib/divisao-das-vendas";
import { montarRelatorioDoDia } from "../../lib/relatorio-do-dia";

const venda = (sale_date: string, sale_value: string, extra = {}) => ({ sale_date, sale_value, price_tier: "varejo", status: "ativa", ...extra });
const vendas = [
  venda("2026-11-05", "6000"),
  venda("2026-11-20", "4000"),
  venda("2026-11-21", "900", { status: "cancelada" }),
  venda("2026-11-22", "5000", { price_tier: "atacado" }),
];
const comissoes = [{ date: "2026-11-14", cents: 42000 }];

describe("divisão do que foi vendido", () => {
  const d = divisaoDasVendas(vendas, "2026-11-30", comissoes);
  const [recompra, transporte, embalagens, marketing] = d.fundos;

  it("separa cada fundo pela porcentagem do vendido", () => {
    expect(d.vendidoCents).toBe(1000000);
    expect(recompra.separadoCents).toBe(300000);
    expect(transporte.separadoCents).toBe(50000);
    expect(embalagens.separadoCents).toBe(50000);
    expect(marketing.separadoCents).toBe(50000);
  });
  it("o Claude sai do marketing em 04/12", () => {
    expect(marketing.proximaConta).toMatchObject({ nome: "Claude", cents: 55000, faltaCents: 5000 });
    const depois = divisaoDasVendas(vendas, "2026-12-05", comissoes).fundos[3];
    expect(depois.pagoCents).toBe(55000);
    expect(depois.saldoCents).toBe(-5000);
  });
  it("lucro = vendido − fundos − comissões, metade de cada sócio", () => {
    expect(d.lucroCents).toBe(1000000 - 450000 - 42000);
    expect(d.metadeCents).toBe(254000);
  });
  it("a conta do Claude entra no dinheiro na conta", () => {
    expect(contasDosFundos()).toEqual([{ nome: "Claude (fundo marketing)", totalCents: 55000, parte: 0, vence: "2026-12-04" }]);
  });
  it("aparece no relatório a partir de 30/11", () => {
    const texto = montarRelatorioDoDia({ pagamentos: [], saldo: null, dia: "2026-11-30", vendas, aReceber: [], meta: { hoje: "2026-11-30", partes: [], despesas: [], vendas, entradas: [] } });
    expect(texto).toContain("🧮 *Para onde vai o que foi vendido*");
    expect(texto).toMatch(/Recompra 30%: R\$\s3\.000,00/);
    expect(texto).toMatch(/paga Claude R\$\s550,00 em 04\/12: faltam R\$\s50,00/);
    expect(texto).toMatch(/\*Lucro:\* R\$\s5\.500,00 · metade de cada sócio: R\$\s2\.750,00/);
  });
});
