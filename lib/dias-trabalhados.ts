// Dia trabalhado = dia com pelo menos uma venda lançada (a Fernanda não tem dia fixo).
// Vendas canceladas não contam. Pedido da Fernanda em 22/12/2026: mostrar na página inicial.

export interface VendaDoDia {
  sale_date: string | null | undefined;
  sale_value?: number | string | null;
  status?: string | null;
  price_tier?: string | null;
}

export interface DiasTrabalhados {
  dias: number;
  vendidoCents: number; // varejo e consignado (atacado fica de fora, como no faturamento)
  mediaPorDiaCents: number;
}

export function diasTrabalhados(vendas: VendaDoDia[]): DiasTrabalhados {
  const dias = new Set<string>();
  let vendidoCents = 0;
  for (const v of vendas) {
    if (v.status === "cancelada" || !v.sale_date) continue;
    dias.add(String(v.sale_date).slice(0, 10));
    if (v.price_tier !== "atacado") vendidoCents += Math.round((Number(v.sale_value) || 0) * 100);
  }
  return { dias: dias.size, vendidoCents, mediaPorDiaCents: dias.size ? Math.round(vendidoCents / dias.size) : 0 };
}

// Sem filtro de data, a página mostra os dias do mês corrente (AAAA-MM).
export function doMes<T extends VendaDoDia>(vendas: T[], mes: string): T[] {
  return vendas.filter((v) => String(v.sale_date ?? "").slice(0, 7) === mes);
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function nomeDoMes(mes: string): string {
  return MESES[Number(mes.slice(5, 7)) - 1] ?? mes;
}
