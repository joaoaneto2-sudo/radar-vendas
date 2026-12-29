import { describe, expect, it } from "vitest";
import { montarRelatorioDoDia } from "../../lib/relatorio-do-dia";
import { dadosDaArte } from "../../lib/arte-do-relatorio";

// Fernanda, 28/12/2026: o fechamento do dia só com vendas, dias trabalhados, fiado e caixa.
const vendas = [
  { sale_date: "2026-12-02", sale_value: "1000.00", price_tier: "varejo", status: "ativa", payment_method: "Pix à vista", client_name: "Cliente Teste A" },
  { sale_date: "2026-12-22", sale_value: "500.00", price_tier: "varejo", status: "ativa", payment_method: "Fiado", client_name: "Cliente Teste B" },
];
const aReceber = [
  { due_date: "2026-12-20", amount: "80.00", client_name: "Cliente Teste C", payment_method: "Crédito parcelado", sale_date: "2026-11-20" },
  { due_date: "2027-01-02", amount: "200.00", client_name: "Cliente Teste B", payment_method: "Fiado", sale_date: "2026-12-22" },
  { due_date: "2027-01-20", amount: "300.00", client_name: "Cliente Teste B", payment_method: "Fiado", sale_date: "2026-12-22" },
];
const rel = (dia: string) => montarRelatorioDoDia({ dia, vendas, aReceber, meta: { hoje: dia, partes: [], despesas: [], vendas, entradas: [] } });

describe("fechamento sem contas a pagar", () => {
  it("texto: sai tudo de cartão, fatura e saldo do banco", () => {
    const t = rel("2026-12-28");
    for (const fora of ["Meta dos cartões", "PAGAR OS CARTÕES", "Riachuelo", "Santander", "Claude", "Dinheiro na conta"]) {
      expect(t).not.toContain(fora);
    }
  });

  it("texto: ficam vendas, dias trabalhados, fiado, a receber, fundos e lucro", () => {
    const t = rel("2026-12-28");
    expect(t).toMatch(/Dezembro até hoje:\* R\$\s1\.500,00 em 2 vendas/);
    expect(t).toContain("(2 dias de trabalho)");
    expect(t).toContain("*Dias trabalhados:* 2");
    expect(t).toMatch(/\*Média por dia:\* R\$\s750,00/);
    expect(t).toMatch(/faltam 2 parcelas, a próxima de R\$\s200,00 em 02\/01 e a última em 20\/01/);
    expect(t).toMatch(/Em aberto: R\$\s500,00 \(1 cliente\)/);
    expect(t).toContain("💰 *A receber*");
    expect(t).toMatch(/Recompra 30%: R\$\s450,00/);
    expect(t).toMatch(/\*Lucro:\* R\$\s825,00/);
  });

  it("fechamentos de antes de 28/12 continuam como eram", () => {
    expect(rel("2026-12-27")).toContain("Meta dos cartões");
  });

  it("sai também o alerta de compras acima dos 30%, no texto e na arte", () => {
    expect(rel("2026-12-27")).toContain("COMPRAS FEITAS DE FORMA ERRADA");
    expect(rel("2026-12-28")).not.toContain("COMPRAS FEITAS DE FORMA ERRADA");
    expect(dadosDaArte(vendas, "2026-12-27", [], aReceber).alertaCompras.length).toBeGreaterThan(0);
    expect(dadosDaArte(vendas, "2026-12-28", [], aReceber).alertaCompras).toEqual([]);
  });

  it("arte: troca cartões por a receber e fundos", () => {
    const d = dadosDaArte(vendas, "2026-12-28", [], aReceber);
    expect([d.diasCartoes, d.dinheiro, d.caixa]).toEqual([null, null, []]);
    expect(d.receber?.fiado).toMatch(/500,00/);
    expect(d.receber?.fiadoClientes).toBe(1);
    expect(d.receber?.atrasado).toMatch(/80,00/);
    expect(d.receber?.proximos7).toMatch(/200,00/);
    expect(d.fundos?.lucro).toMatch(/825,00/);
    const antes = dadosDaArte(vendas, "2026-12-27", [], aReceber);
    expect([antes.enxuto, antes.receber, antes.fundos]).toEqual([false, null, null]);
  });
});
