import { describe, it, expect } from "vitest";
import { diasTrabalhados, doMes, nomeDoMes } from "../../lib/dias-trabalhados";

describe("dias trabalhados", () => {
  it("conta dias distintos com venda, ignora cancelada e tira atacado do valor", () => {
    const r = diasTrabalhados([
      { sale_date: "2026-12-20", sale_value: "1460.00" },
      { sale_date: "2026-12-20T03:00:00.000Z", sale_value: 510 },
      { sale_date: "2026-12-21", sale_value: 300 },
      { sale_date: "2026-12-22", sale_value: 999, status: "cancelada" },
      { sale_date: "2026-12-21", sale_value: 1000, price_tier: "atacado" },
    ]);
    expect(r.dias).toBe(2);
    expect(r.vendidoCents).toBe(227000);
    expect(r.mediaPorDiaCents).toBe(113500);
  });
  it("sem vendas dá zero", () => {
    expect(diasTrabalhados([])).toEqual({ dias: 0, vendidoCents: 0, mediaPorDiaCents: 0 });
  });
  it("filtra o mês e dá o nome", () => {
    expect(doMes([{ sale_date: "2026-11-30" }, { sale_date: "2026-12-01" }], "2026-12")).toHaveLength(1);
    expect(nomeDoMes("2026-12")).toBe("dezembro");
  });
});
