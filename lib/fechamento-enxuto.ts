// Pedido da Fernanda em 28/12/2026 (áudio no grupo): no fechamento do dia, só vendas, dias
// trabalhados, fiado / a receber e caixa. Tudo que é conta a pagar (cartões, faturas, saldo do
// Santander, conta do Claude) sai do texto e da arte, porque os valores estavam desatualizados.
// O alerta de compras acima dos 30% é pedido do João e continua.
export const SEM_CONTAS_A_PAGAR_DESDE = "2026-12-28";

export const semContasAPagar = (dia: string): boolean => dia >= SEM_CONTAS_A_PAGAR_DESDE;
