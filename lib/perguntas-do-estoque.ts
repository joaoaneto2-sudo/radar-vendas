// Perguntas para a Fernanda no fim do relatório (pedido do João em 08/12/2026):
// o que falta saber para acertar o estoque e as peças disponíveis para venda.
// Saem do relatório quando esta lista ficar vazia ou depois de ATE.

export const PERGUNTAS_DO_ESTOQUE = {
  desde: "2026-12-08",
  ate: "2026-12-31",
  perguntas: [
    "Sobre os R$ 12 mil de compras que você disse que não colocou no estoque: de quais fornecedores, quantas peças e quanto custou cada compra? Se tiver nota ou print, manda aqui.",
    "A Aliança com Moissanite (Catharina Degan) ainda está com você? Se estiver, manda uma foto dela.",
    "Tem 8 peças que você marcou como \"tem\", mas o Radar mostra com quantidade zero: colar longo esmaltado (CO-017), anel com cristal bruto (AN-010), anel esmaltado branco (AN-011), brinco com cristal bruto (BR-005), bracelete em pedras (PU-005), anel folha orgânica e 2 anéis duplos. Elas estão mesmo com você?",
    "Tem alguma peça fora da loja (com cliente no consignado, separada para alguém ou emprestada)? Quais, e até quando?",
  ],
};

export function secaoDasPerguntas(dia: string, p = PERGUNTAS_DO_ESTOQUE): string[] {
  if (dia < p.desde || dia > p.ate || p.perguntas.length === 0) return [];
  return [
    "❓ *Perguntas para a Fernanda (estoque)*",
    "_Para acertar o estoque e as peças disponíveis para venda. Pode responder aqui no grupo, por texto ou áudio._",
    ...p.perguntas.map((q, i) => `${i + 1}. ${q}`),
  ];
}
