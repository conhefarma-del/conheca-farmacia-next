// Relatório de inscrições em A4, desenhado para satori (JSX → SVG → PNG → PDF).
//
// Regras do satori respeitadas:
//   - todos os contentores com vários filhos têm display: 'flex';
//   - sem CSS grid, sem pseudo-elementos, sem <br>;
//   - imagens chegam como data URL.

const W = 794
const H = 1123
const PAD = 44

const C = {
  greenDark: '#00493a',
  green: '#0a844f',
  orange: '#ff6c23',
  ink: '#0f2a24',
  text: '#374151',
  muted: '#6b7280',
  border: '#e2e8e6',
  panel: '#f4f8f6',
  track: '#e6efec',
  white: '#ffffff',
}

const numberFmt = new Intl.NumberFormat('pt-PT')

const ESTADO_LABEL = {
  confirmada: 'Confirmadas',
  lista_espera: 'Lista de espera',
  cancelada: 'Canceladas',
}

function pct(value, total) {
  if (!total) return 0
  return Math.round((value / total) * 1000) / 10
}

export function buildRelatorioPages(dados, meta) {
  const pages = []

  // ----- Página 1: resumo + evolução diária + funil -----
  pages.push({ tipo: 'resumo', dados, meta })

  // ----- Páginas seguintes: distribuições em 2 colunas -----
  const definicoes = [
    ['Por evento', dados.eventos, true],
    ['Género', dados.genero],
    ['Nível académico', dados.nivel],
    ['Profissão', dados.profissao],
    ['Faixa etária', dados.faixa],
    ['Como nos conheceu', dados.origem],
    ['Município (top 10)', dados.municipio],
  ]

  const cartoes = definicoes
    .map(([titulo, itens]) => ({
      titulo,
      itens: (Array.isArray(itens) ? itens : [])
        .map((i) => ({ label: String(i?.label ?? 'Sem categoria'), value: Number(i?.value) || 0 }))
        .filter((i) => i.value > 0)
        .sort((a, b) => b.value - a.value),
    }))
    .filter((c) => c.itens.length > 0)

  if (cartoes.length > 0) {
    const MAX_H = 900
    let colunas = { esquerda: [], direita: [], hEsq: 0, hDir: 0 }

    for (const cartao of cartoes) {
      const altura = 58 + cartao.itens.length * 26
      const cabe = Math.min(colunas.hEsq, colunas.hDir) + altura <= MAX_H
      if (!cabe && (colunas.esquerda.length > 0 || colunas.direita.length > 0)) {
        pages.push({ tipo: 'cartoes', colunas: [colunas.esquerda, colunas.direita], meta })
        colunas = { esquerda: [], direita: [], hEsq: 0, hDir: 0 }
      }
      if (colunas.hEsq <= colunas.hDir) {
        colunas.esquerda.push(cartao)
        colunas.hEsq += altura
      } else {
        colunas.direita.push(cartao)
        colunas.hDir += altura
      }
    }
    if (colunas.esquerda.length > 0 || colunas.direita.length > 0) {
      pages.push({ tipo: 'cartoes', colunas: [colunas.esquerda, colunas.direita], meta })
    }
  }

  return pages
}

function Cabecalho({ meta, indice, total }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: C.greenDark,
        borderRadius: 14,
        padding: '18px 24px',
        marginBottom: 22,
        width: W - PAD * 2,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
        {meta.logoDataUrl ? (
          <img
            src={meta.logoDataUrl}
            width={132}
            height={44}
            style={{ objectFit: 'contain', marginRight: 16 }}
          />
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 19, fontWeight: 700, color: C.white, letterSpacing: '-0.02em' }}>
            Análise de inscrições
          </div>
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.72)', marginTop: 3 }}>
            {`${meta.eventoLabel}${meta.estadoLabel ? ` · ${meta.estadoLabel}` : ''}`}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.16em', color: '#7fe3c4' }}>
          RELATÓRIO
        </div>
        <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.72)', marginTop: 3 }}>
          {`Página ${indice} de ${total}`}
        </div>
      </div>
    </div>
  )
}

function Rodape({ meta, indice, total }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: W - PAD * 2,
        marginTop: 'auto',
        paddingTop: 14,
        borderTop: `1px solid ${C.border}`,
        fontSize: 10,
        color: C.muted,
      }}
    >
      <div>{`Conheça Farmácia · gerado a ${meta.geradoEm}`}</div>
      <div>{`Página ${indice} de ${total}`}</div>
    </div>
  )
}

function Kpi({ label, value, cor, destaque }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        backgroundColor: destaque ? C.greenDark : C.panel,
        borderRadius: 12,
        padding: '14px 14px 12px',
        marginRight: 10,
      }}
    >
      <div
        style={{
          fontSize: 9.5,
          fontWeight: 700,
          letterSpacing: '0.09em',
          textTransform: 'uppercase',
          color: destaque ? 'rgba(255,255,255,0.72)' : C.muted,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 26,
          fontWeight: 700,
          color: destaque ? C.white : cor || C.greenDark,
          marginTop: 6,
          lineHeight: 1,
        }}
      >
        {numberFmt.format(value)}
      </div>
    </div>
  )
}

function CartaoDistribuicao({ cartao, total }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: C.panel,
        borderRadius: 12,
        padding: '16px 16px 12px',
        marginBottom: 14,
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: C.greenDark,
          marginBottom: 10,
          letterSpacing: '-0.01em',
        }}
      >
        {cartao.titulo}
      </div>
      {cartao.itens.map((item) => {
        const p = pct(item.value, total)
        return (
          <div
            key={item.label}
            style={{ display: 'flex', flexDirection: 'column', marginBottom: 8 }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'space-between',
                fontSize: 10.5,
                marginBottom: 3,
              }}
            >
              <div style={{ color: C.text, fontWeight: 500 }}>{item.label}</div>
              <div style={{ color: C.muted }}>{`${numberFmt.format(item.value)} · ${p}%`}</div>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                width: '100%',
                height: 7,
                backgroundColor: C.track,
                borderRadius: 4,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  width: `${Math.max(3, pct(item.value, cartao.itens[0]?.value || 1))}%`,
                  height: 7,
                  backgroundColor: C.green,
                  borderRadius: 4,
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function PaginaResumo({ page, indice, total, meta }) {
  const d = page.dados || {}
  const totalInsc = Number(d.total) || 0
  const serie = Array.isArray(d.serie) ? d.serie : []
  const maxDia = Math.max(1, ...serie.map((r) => Number(r.inscricoes) || 0))
  const primeiroDia = serie[0]?.dia || ''
  const ultimoDia = serie[serie.length - 1]?.dia || ''

  const funil = [
    { label: 'Inscrições', value: totalInsc },
    { label: 'Confirmadas', value: Number(d.confirmadas) || 0 },
    { label: 'Compareceram', value: Number(d.compareceu) || 0 },
  ]

  const taxas = [
    { label: 'Taxa de confirmação', valor: pct(Number(d.confirmadas) || 0, totalInsc) },
    { label: 'Taxa de presença', valor: pct(Number(d.compareceu) || 0, totalInsc) },
    { label: 'Taxa de cancelamento', valor: pct(Number(d.canceladas) || 0, totalInsc) },
  ]

  return (
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: C.white,
        padding: PAD,
        fontFamily: 'Inter',
        color: C.ink,
      }}
    >
      <Cabecalho meta={meta} indice={indice} total={total} />

      {/* KPIs */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          width: W - PAD * 2,
          marginRight: -10,
        }}
      >
        <Kpi label="Inscrições" value={totalInsc} destaque />
        <Kpi label="Confirmadas" value={Number(d.confirmadas) || 0} cor={C.green} />
        <Kpi label="Lista de espera" value={Number(d.lista_espera) || 0} cor={C.orange} />
        <Kpi label="Canceladas" value={Number(d.canceladas) || 0} cor="#7c3aed" />
        <Kpi label="Compareceram" value={Number(d.compareceu) || 0} cor={C.greenDark} />
      </div>

      {/* Evolução diária */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: C.panel,
          borderRadius: 12,
          padding: '16px 18px 14px',
          marginTop: 18,
          width: W - PAD * 2,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: C.greenDark }}>
            Inscrições por dia (últimos 30 dias)
          </div>
          <div style={{ fontSize: 10.5, color: C.muted }}>{`Máximo: ${maxDia}/dia`}</div>
        </div>

        {serie.length === 0 ? (
          <div style={{ fontSize: 11, color: C.muted }}>Sem dados para este período.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-end',
                width: '100%',
                height: 140,
              }}
            >
              {serie.map((r) => {
                const v = Number(r.inscricoes) || 0
                return (
                  <div
                    key={r.dia}
                    style={{
                      display: 'flex',
                      flex: 1,
                      height: 140,
                      alignItems: 'flex-end',
                      paddingRight: 4,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        width: '100%',
                        height: Math.max(3, Math.round((v / maxDia) * 136)),
                        backgroundColor: v > 0 ? C.green : '#dbe7e3',
                        borderRadius: 3,
                      }}
                    />
                  </div>
                )
              })}
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'space-between',
                fontSize: 9.5,
                color: C.muted,
                marginTop: 6,
              }}
            >
              <div>{primeiroDia}</div>
              <div>{ultimoDia}</div>
            </div>
          </div>
        )}
      </div>

      {/* Funil + taxas */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          width: W - PAD * 2,
          marginTop: 18,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1.25,
            backgroundColor: C.panel,
            borderRadius: 12,
            padding: '16px 18px',
            marginRight: 14,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: C.greenDark, marginBottom: 12 }}>
            Funil de presença
          </div>
          {funil.map((etapa, idx) => {
            const p = pct(etapa.value, totalInsc || 1)
            return (
              <div
                key={etapa.label}
                style={{ display: 'flex', flexDirection: 'column', marginBottom: idx === 2 ? 0 : 12 }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    fontSize: 11,
                    marginBottom: 4,
                  }}
                >
                  <div style={{ color: C.text, fontWeight: 600 }}>{etapa.label}</div>
                  <div style={{ color: C.muted }}>{`${numberFmt.format(etapa.value)} · ${p}%`}</div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    width: '100%',
                    height: 14,
                    backgroundColor: C.track,
                    borderRadius: 5,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      width: `${Math.max(2, p)}%`,
                      height: 14,
                      backgroundColor: idx === 0 ? C.greenDark : idx === 1 ? C.green : C.orange,
                      borderRadius: 5,
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            backgroundColor: C.panel,
            borderRadius: 12,
            padding: '16px 18px',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: C.greenDark, marginBottom: 12 }}>
            Taxas
          </div>
          {taxas.map((t) => (
            <div
              key={t.label}
              style={{
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '7px 0',
                borderBottom: `1px solid ${C.border}`,
              }}
            >
              <div style={{ fontSize: 10.5, color: C.text }}>{t.label}</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.greenDark }}>{`${t.valor}%`}</div>
            </div>
          ))}
        </div>
      </div>

      <Rodape meta={meta} indice={indice} total={total} />
    </div>
  )
}

function PaginaCartoes({ page, indice, total, meta }) {
  const [esquerda, direita] = page.colunas || [[], []]
  const totalGeral = meta.totalGeral || 0

  return (
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: C.white,
        padding: PAD,
        fontFamily: 'Inter',
        color: C.ink,
      }}
    >
      <Cabecalho meta={meta} indice={indice} total={total} />

      <div style={{ display: 'flex', flexDirection: 'row', width: W - PAD * 2 }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginRight: 14 }}>
          {esquerda.map((c) => (
            <CartaoDistribuicao key={c.titulo} cartao={c} total={totalGeral} />
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          {direita.map((c) => (
            <CartaoDistribuicao key={c.titulo} cartao={c} total={totalGeral} />
          ))}
        </div>
      </div>

      <Rodape meta={meta} indice={indice} total={total} />
    </div>
  )
}

export default function RelatorioInscricoesPage({ page, meta, indice, total }) {
  if (page.tipo === 'cartoes') {
    return <PaginaCartoes page={page} meta={meta} indice={indice} total={total} />
  }
  return <PaginaResumo page={page} meta={meta} indice={indice} total={total} />
}
