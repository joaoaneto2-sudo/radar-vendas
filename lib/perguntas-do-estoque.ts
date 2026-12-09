// Perguntas para a Fernanda no fim do relatório (pedido do João em 08/12/2026):
// o que falta saber para acertar o estoque e as peças disponíveis para venda.
// Saem do relatório quando esta lista ficar vazia ou depois de ATE.

export const PERGUNTAS_DO_ESTOQUE = {
  desde: "2026-12-08",
  ate: "2026-12-31",
  perguntas: [
    "Você disse que comprou mais do que tinha declarado: de quais fornecedores, quantas peças e quanto custou cada compra? Se tiver nota ou print, manda aqui.",
    "As peças das compras de 19/11 e 30/11 ainda não passaram pela validação: pode marcar no app de Validação de Estoque com V (tem) ou X (não tem)?",
    "A Aliança com Moissanite (Catharina Degan) ainda está com você? Se estiver, manda uma foto dela.",
    "Tem 11 peças que você marcou como \"tem\", mas o Radar mostra como vendidas. Elas estão com você ou foram vendidas?",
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
