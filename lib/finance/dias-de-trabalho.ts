import { addDaysISO } from "./dates";

// A Fernanda não tem dia nem horário fixo (João, 30/11/2026): "dias de venda = dias trabalhados".
// Até 29/11 o Radar contava, para frente, só terça a sábado. A partir de 30/11:
//  - para trás, dia trabalhado = dia com venda lançada (como já era);
//  - para frente, os dias de venda que faltam são estimados pela FREQUÊNCIA com que ela trabalhou
//    (dias com venda ÷ dias corridos desde o início da conta).

export const SEM_DIA_FIXO_DESDE = "2026-11-30";

/** Dias corridos depois de `de` até `ate` (inclusive). */
export function diasCorridos(de: string, ate: string): number {
  let n = 0;
  for (let d = addDaysISO(de, 1); d <= ate; d = addDaysISO(d, 1)) n += 1;
  return n;
}

/** Fração de dias trabalhados: dias com venda ÷ dias corridos de `inicio` até `dia` (inclusive). */
export function frequenciaDeTrabalho(diasTrabalhados: number, inicio: string, dia: string): number {
  const corridos = diasCorridos(addDaysISO(inicio, -1), dia);
  return corridos > 0 ? Math.min(1, diasTrabalhados / corridos) : 0;
}

/** Dias de venda previstos depois de `de` até `ate`, pela frequência. */
export function diasPrevistosPelaFrequencia(de: string, ate: string, frequencia: number): number {
  return Math.round(diasCorridos(de, ate) * frequencia);
}
