import { reaisCurtos, type DadosDaArte } from "./arte-do-relatorio";

// Desenho da arte do fechamento (1080x1350), na paleta da Fernanda Brilhante (a mesma do Radar):
// champanhe, couro, dourado, rosé e sálvia. Feito para o satori (next/og): tudo em flex.

export const PALETA = {
  fundo: "#fdf6ed",
  cartao: "#fffcf8",
  suave: "#f8efe3",
  borda: "#ecdfcb",
  bordaForte: "#dcc7a8",
  tinta: "#33190d",
  tintaSuave: "#715a48",
  tintaFraca: "#9b846f",
  couro: "#5a2f17",
  couroForte: "#3a1a0b",
  ouro: "#a9772a",
  ouroVivo: "#e8b253",
  ouroSuave: "#f8ecc8",
  rose: "#f8e6e2",
  salvia: "#55703f",
  salviaSuave: "#e7eedf",
  alerta: "#b04a3a",
  alertaSuave: "#f8e4df",
};
const P = PALETA;

const SERIF = "Instrument Serif";
const SANS = "Instrument Sans";

function Rotulo({ children, cor }: { children: string; cor?: string }) {
  return <div style={{ display: "flex", fontFamily: SANS, fontWeight: 700, fontSize: 19, letterSpacing: 3, color: cor ?? P.ouro }}>{children}</div>;
}

function Bloco({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", background: P.cartao, border: `1px solid ${P.borda}`, borderRadius: 22, padding: "16px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
        <Rotulo>{titulo}</Rotulo>
        {nota ? <div style={{ display: "flex", fontFamily: SANS, fontSize: 18, color: P.tintaFraca }}>{nota}</div> : <div style={{ display: "flex" }} />}
      </div>
      {children}
    </div>
  );
}

export function ArteDoFechamento({ d, logo, couro }: { d: DadosDaArte; logo: string | null; couro: string | null }) {
  const maxDia = Math.max(1, ...d.porDia.map((b) => b.cents));
  const maxCaixa = Math.max(1, ...d.caixa.map((c) => c.noVencimentoCents));
  const temAlerta = (d.alertaCompras ?? []).length > 0;
  const temAzul = !!d.diasCartoes;
  const ALT_DIA = d.enxuto ? 90 : temAlerta || temAzul ? (temAlerta && temAzul ? 40 : 70) : 135;
  const ALT_CAIXA = d.dinheiro ? (temAlerta || temAzul ? 30 : 70) : 140;

  const claro = { fundo: P.cartao, cor: P.couro, nota: P.tintaSuave };
  const hoje = { r: "HOJE", v: d.hojeValor, n: `${d.hojeVendas} venda${d.hojeVendas === 1 ? "" : "s"}`, fundo: P.couro, cor: P.ouroSuave, nota: P.ouroVivo };
  const doMes = { r: d.mesNome.toUpperCase(), v: d.mesValor, n: `${d.mesVendas} vendas no mês`, ...claro };
  // No fechamento enxuto, dias trabalhados e média por dia ganham quadros próprios (João, 29/12/2026).
  const linhasDeNumeros = d.enxuto
    ? [
        [hoje, doMes],
        [
          { r: "DIAS TRABALHADOS", v: String(d.diasComVenda), n: `dias com venda em ${d.mesNome.toLowerCase()}`, ...claro },
          { r: "MÉDIA POR DIA", v: d.media, n: "por dia trabalhado", ...claro },
        ],
      ]
    : [[hoje, doMes, { r: "MÉDIA POR DIA", v: d.media, n: `${d.diasComVenda} dias com venda`, ...claro }]];

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: P.fundo, color: P.tinta, fontFamily: SANS }}>
      {/* faixa de couro com a logo */}
      <div style={{ display: "flex", position: "relative", height: 170, width: "100%" }}>
        {couro ? <img src={couro} width={1080} height={170} style={{ position: "absolute", top: 0, left: 0, objectFit: "cover" }} /> : null}
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: 1080, height: 170, background: "rgba(58,26,11,0.78)" }} />
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: 1080, height: 170, padding: "0 60px", alignItems: "center", justifyContent: "space-between" }}>
          {logo ? <img src={logo} width={290} height={79} /> : <div style={{ display: "flex" }} />}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <Rotulo cor={P.ouroVivo}>FECHAMENTO DO DIA</Rotulo>
            <div style={{ display: "flex", fontFamily: SERIF, fontSize: 50, color: P.ouroSuave, marginTop: 4 }}>{d.titulo}</div>
          </div>
        </div>
      </div>
      <div style={{ display: "flex", height: 4, width: "100%", background: P.ouroVivo }} />

      <div style={{ display: "flex", flexDirection: "column", padding: temAlerta || temAzul ? "16px 52px 0" : "22px 52px 0", gap: temAlerta || temAzul ? 10 : 14 }}>
        {/* ALERTA: compras acima dos 30% da recompra (quadro vermelho sólido, letras brancas maiúsculas) */}
        {temAlerta ? (
          <div style={{ display: "flex", flexDirection: "column", background: "#c4161c", borderRadius: 16, padding: "10px 22px", color: "#ffffff", textTransform: "uppercase" }}>
            <div style={{ display: "flex", fontSize: 27, fontWeight: 700, letterSpacing: 1 }}>ALERTA: COMPRAS ERRADAS E SEM CRITÉRIO</div>
            {d.alertaCompras.map((a) => (
              <div key={a.mes} style={{ display: "flex", fontSize: 17, fontWeight: 700, marginTop: 3 }}>
                {`${a.mes}: VENDEU ${a.vendido} · LIMITE 30% ${a.limite} · COMPROU ${a.comprado} · ${a.vezes}X O LIMITE`}
              </div>
            ))}
          </div>
        ) : null}

        {/* quadro azul: quantos dias de venda pagam os cartões */}
        {d.diasCartoes ? (
          <div style={{ display: "flex", flexDirection: "column", background: "#1d4ed8", borderRadius: 16, padding: "10px 22px", color: "#ffffff" }}>
            <div style={{ display: "flex", fontSize: 23, fontWeight: 700, letterSpacing: 1 }}>{`FALTA PAGAR NOS CARTÕES: ${d.diasCartoes.falta} · ${d.diasCartoes.diasSoComRecompra} DIAS DE VENDA`}</div>
            <div style={{ display: "flex", fontSize: 17, fontWeight: 700, marginTop: 3 }}>
              {`Meta do dia ${d.diasCartoes.media} (média) · 30% guardado: ${d.diasCartoes.guardaPorDia}/dia · com todo o vendido: ${d.diasCartoes.diasComTudo} dias`}
            </div>
          </div>
        ) : null}

        {/* números do dia */}
        {linhasDeNumeros.map((linha, i) => (
        <div key={i} style={{ display: "flex", gap: 16 }}>
          {linha.map((k) => (
            <div key={k.r} style={{ display: "flex", flexDirection: "column", flex: 1, background: k.fundo, border: `1px solid ${P.borda}`, borderRadius: 22, padding: "14px 22px" }}>
              <Rotulo cor={k.fundo === P.couro ? P.ouroVivo : P.ouro}>{k.r}</Rotulo>
              <div style={{ display: "flex", fontFamily: SERIF, fontSize: 46, color: k.cor, marginTop: 2 }}>{k.v}</div>
              <div style={{ display: "flex", fontSize: 19, color: k.nota }}>{k.n}</div>
            </div>
          ))}
        </div>
        ))}

        {/* gráfico: vendas por dia */}
        <Bloco titulo={`VENDAS POR DIA · ${d.mesNome.toUpperCase()}`} nota={d.semDiaFixo ? "dias sem venda em rosé" : "domingo e segunda em rosé"}>
          <div style={{ display: "flex", alignItems: "flex-end", height: ALT_DIA + 44, gap: 4 }}>
            {d.porDia.map((b) => {
              const h = b.cents > 0 ? Math.max(6, Math.round((b.cents / maxDia) * ALT_DIA)) : 3;
              return (
                <div key={b.dia} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", flex: 1, height: ALT_DIA + 44 }}>
                  {b.cents > 0 && (d.porDia.length <= 16 || b.cents === maxDia || b === d.porDia[d.porDia.length - 1]) ? (
                    <div style={{ display: "flex", fontSize: 14, color: P.couro, marginBottom: 4 }}>{reaisCurtos(b.cents).replace("R$ ", "")}</div>
                  ) : null}
                  <div style={{ display: "flex", width: "78%", height: h, borderRadius: 6, background: b.cents > 0 ? P.ouro : b.folga ? P.rose : P.bordaForte }} />
                  <div style={{ display: "flex", fontSize: 14, color: b.folga ? P.alerta : P.tintaFraca, marginTop: 6 }}>{String(b.dia)}</div>
                </div>
              );
            })}
          </div>
        </Bloco>

        {/* tabela: meta dos cartões */}
        {!d.enxuto ? (
        <Bloco titulo="META DOS CARTÕES" nota="pela média, no vencimento às 20h">
          <div style={{ display: "flex", padding: "6px 0", borderBottom: `1px solid ${P.borda}`, fontSize: 17, fontWeight: 700, color: P.tintaFraca, letterSpacing: 1 }}>
            <div style={{ display: "flex", width: 230 }}>CARTÃO</div>
            <div style={{ display: "flex", width: 110 }}>VENCE</div>
            <div style={{ display: "flex", width: 160 }}>FATURA</div>
            <div style={{ display: "flex", width: 210 }}>GUARDADO</div>
            <div style={{ display: "flex", flex: 1, justifyContent: "flex-end" }}>PELA MÉDIA</div>
          </div>
          {d.cartoes.map((c) => (
            <div key={c.nome} style={{ display: "flex", alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${P.borda}`, fontSize: 22 }}>
              <div style={{ display: "flex", flexDirection: "column", width: 230 }}>
                <div style={{ display: "flex", fontFamily: SERIF, fontSize: 28, color: P.couro }}>{c.nome}</div>
                <div style={{ display: "flex", fontSize: 16, color: P.tintaFraca }}>{`${c.parte} de cada venda`}</div>
              </div>
              <div style={{ display: "flex", width: 110 }}>{c.vence}</div>
              <div style={{ display: "flex", width: 160 }}>{c.total}</div>
              <div style={{ display: "flex", flexDirection: "column", width: 210 }}>
                <div style={{ display: "flex" }}>{c.guardado}</div>
                <div style={{ display: "flex", width: 180, height: 8, borderRadius: 4, background: P.suave, marginTop: 6 }}>
                  <div style={{ display: "flex", width: Math.max(4, Math.round(180 * c.fracao)), height: 8, borderRadius: 4, background: P.ouro }} />
                </div>
              </div>
              <div style={{ display: "flex", flex: 1, justifyContent: "flex-end" }}>
                <div style={{ display: "flex", padding: "6px 12px", borderRadius: 12, fontSize: 19, background: c.previsaoOk ? P.salviaSuave : P.alertaSuave, color: c.previsaoOk ? P.salvia : P.alerta }}>
                  {c.previsao}
                </div>
              </div>
            </div>
          ))}
        </Bloco>
        ) : null}

        {/* a receber: fiado, atrasado e próximos dias (fechamento sem contas a pagar) */}
        {d.receber ? (
          <Bloco titulo="A RECEBER" nota="parcelas e fiado ainda não pagos">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              {[
                { r: `fiado (${d.receber.fiadoClientes} cliente${d.receber.fiadoClientes === 1 ? "" : "s"})`, v: d.receber.fiado, cor: P.couro },
                { r: "atrasado (total)", v: d.receber.atrasado, cor: P.alerta },
                { r: "próximos 7 dias", v: d.receber.proximos7, cor: P.salvia },
              ].map((x) => (
                <div key={x.r} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  <div style={{ display: "flex", fontSize: 19, color: P.tintaSuave }}>{x.r}</div>
                  <div style={{ display: "flex", fontFamily: SERIF, fontSize: 42, color: x.cor }}>{x.v}</div>
                </div>
              ))}
            </div>
          </Bloco>
        ) : null}

        {/* caixa: para onde vai o que foi vendido */}
        {d.fundos ? (
          <Bloco titulo="CAIXA E FUNDOS RESERVADOS" nota={`do que foi vendido desde ${d.fundos.desde}`}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {d.fundos.itens.map((x) => (
                <div key={x.nome} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: `1px solid ${P.borda}`, fontSize: 24 }}>
                  <div style={{ display: "flex", color: P.tintaSuave }}>{x.nome}</div>
                  <div style={{ display: "flex", color: P.couro, fontWeight: 700 }}>{x.valor}</div>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, padding: "8px 18px", borderRadius: 14, background: P.salviaSuave, color: P.salvia }}>
                <div style={{ display: "flex", fontSize: 24, fontWeight: 700 }}>Lucro</div>
                <div style={{ display: "flex", fontFamily: SERIF, fontSize: 42 }}>{d.fundos.lucro}</div>
              </div>
            </div>
          </Bloco>
        ) : null}

        {/* gráfico: projeção do caixa */}
        {d.caixa.length > 0 ? (
          <Bloco titulo="PROJEÇÃO DO CAIXA" nota="dourado: caixa às 20h · couro: depois de pagar">
            <div style={{ display: "flex", alignItems: "flex-end", height: ALT_CAIXA + 84, gap: 18 }}>
              {d.caixa.map((c) => (
                <div key={c.rotulo} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: ALT_CAIXA + 30 }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <div style={{ display: "flex", fontSize: 15, color: P.ouro, marginBottom: 4 }}>{reaisCurtos(c.noVencimentoCents).replace("R$ ", "")}</div>
                      <div style={{ display: "flex", width: 46, height: Math.max(4, Math.round((c.noVencimentoCents / maxCaixa) * ALT_CAIXA)), borderRadius: 6, background: P.ouro }} />
                    </div>
                    {c.depoisCents !== null ? (
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <div style={{ display: "flex", fontSize: 15, color: c.depoisCents >= 0 ? P.couro : P.alerta, marginBottom: 4 }}>
                          {reaisCurtos(Math.abs(c.depoisCents)).replace("R$ ", c.depoisCents >= 0 ? "" : "-")}
                        </div>
                        <div style={{ display: "flex", width: 46, height: Math.max(4, Math.round((Math.max(c.depoisCents, 0) / maxCaixa) * ALT_CAIXA)), borderRadius: 6, background: c.depoisCents >= 0 ? P.couro : P.alerta }} />
                      </div>
                    ) : null}
                  </div>
                  <div style={{ display: "flex", fontFamily: SERIF, fontSize: 24, color: P.couro, marginTop: 6 }}>{c.rotulo}</div>
                  <div style={{ display: "flex", fontSize: 15, color: P.tintaFraca, height: 20 }}>{c.paga ? `paga ${c.paga.split(" R$")[0]}` : "caixa atual"}</div>
                </div>
              ))}
            </div>
          </Bloco>
        ) : null}

        {/* dinheiro que cai de verdade na conta até o próximo vencimento */}
        {d.dinheiro ? (
          <Bloco titulo={`DINHEIRO NA CONTA ${d.dinheiro.conta.toUpperCase()}`} nota={`o que cai de verdade até ${d.dinheiro.vence}`}>
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
              {[
                { r: "saldo hoje", v: d.dinheiro.saldo, cor: d.dinheiro.saldoNegativo ? P.alerta : P.tinta },
                { r: `entra até ${d.dinheiro.vence}`, v: `+ ${d.dinheiro.entra}`, cor: P.salvia },
                { r: `fatura ${d.dinheiro.nome}`, v: `− ${d.dinheiro.fatura}`, cor: P.couro },
              ].map((x) => (
                <div key={x.r} style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", fontSize: 16, color: P.tintaFraca }}>{x.r}</div>
                  <div style={{ display: "flex", fontFamily: SERIF, fontSize: 34, color: x.cor }}>{x.v}</div>
                </div>
              ))}
              <div style={{ display: "flex", padding: "8px 16px", borderRadius: 14, background: d.dinheiro.ok ? P.salviaSuave : P.alertaSuave, color: d.dinheiro.ok ? P.salvia : P.alerta, fontSize: 24, fontWeight: 700 }}>
                {d.dinheiro.resultado}
              </div>
            </div>
            {d.dinheiro.porDiaAVista ? (
              <div style={{ display: "flex", marginTop: 8, fontSize: 18, color: P.tintaSuave }}>
                {`Para pagar em dia: ${d.dinheiro.porDiaAVista} por dia à vista nos ${d.dinheiro.dias} dias de venda · parcelado só cai em 30 dias`}
              </div>
            ) : null}
          </Bloco>
        ) : null}
      </div>

      <div style={{ display: "flex", marginTop: "auto", padding: "0 52px 22px", justifyContent: "space-between", fontSize: 16, color: P.tintaFraca }}>
        <div style={{ display: "flex" }}>{d.semDiaFixo ? "Média por dia trabalhado (dia com venda) · sem dia fixo · caixa = valor vendido" : "Média por dia com venda · domingo e segunda não contam · caixa = valor vendido"}</div>
        <div style={{ display: "flex", color: P.ouro, letterSpacing: 2 }}>RADAR DE VENDAS</div>
      </div>
    </div>
  );
}
