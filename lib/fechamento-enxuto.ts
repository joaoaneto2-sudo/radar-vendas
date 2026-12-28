// Pedido da Fernanda em 28/12/2026 (áudio no grupo): no fechamento do dia, só vendas, dias
// trabalhados, fiado / a receber e caixa. Tudo que é conta a pagar (cartões, faturas, saldo do
// Santander, conta do Claude) sai do texto e da arte, porque os valores estavam desatualizados.
// O alerta de compras acima dos 30% também sai: o João respondeu no grupo em 28/12/2026 às 16h28
// "Pode fazer do jeito que ela disse".
export const SEM_CONTAS_A_PAGAR_DESDE = "2026-12-28";

export const semContasAPagar = (dia: string): boolean => dia >= SEM_CONTAS_A_PAGAR_DESDE;
