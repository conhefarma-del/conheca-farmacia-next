'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileCheck2, Ticket, Mail, X } from 'lucide-react'
import {
  marcarCompareceu,
  cancelarInscricaoAdmin,
  emitirCertificado,
} from '@/lib/actions/content'
import {
  pedirConfirmacaoPresenca,
  pedirConfirmacaoPresencaSelecionados,
  definirPresencaAdmin,
} from '@/lib/actions/inscricoes-rsvp'
import { getInscricaoDetalhe } from '@/lib/actions/lists'
import ComprovativoModal from '@/components/admin/ComprovativoModal'
import CertificadoParticipacao from '@/components/admin/CertificadoParticipacao'
import InscricaoDetalheModal from '@/components/admin/InscricaoDetalheModal'
import AdminPagination from '@/components/admin/AdminPagination'
import RowMenu from '@/components/admin/RowMenu'
import KpiCards, { KPI_ICONS } from '@/components/admin/KpiCards'
import {
  Sheet,
  SheetHead,
  SheetSearch,
  SheetTabs,
  SheetBar,
  SheetEmpty,
  SheetFoot,
  StatusDot,
} from '@/components/admin/AdminTable'

/**
 * InscritosListPage — Client Component
 *
 * Padrão único de tabela (docs/PLANO_TABELAS_ADMIN.md):
 * uma caixa com pesquisa, separadores, barra de presenças e ação em lote.
 * Filtros e página vivem na URL — o servidor só envia a página atual.
 */

const PRESENCA_LABEL = {
  pendente: 'Pendente',
  confirmou: 'Confirmou',
  nao_vai: 'Não vai',
}

const PRESENCA_TONE = {
  pendente: 'draft',
  confirmou: 'ok',
  nao_vai: 'off',
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('pt-PT')
}

/** Estado da inscrição em ponto + palavra. */
function estadoBadge(status) {
  if (status === 'confirmada') return null
  if (status === 'lista_espera') return { tom: 'espera', label: 'Lista de espera' }
  if (status === 'cancelada') return { tom: 'cancelada', label: 'Cancelada' }
  return null
}

export default function InscritosListPage({
  lang,
  inscricoes = [],
  eventos = [],
  total = 0,
  page = 1,
  pageSize = 25,
  busca = '',
  filtroEvento = '',
  filtroEstado = '',
  resumo = null,
  esperaPorEvento = {},
}) {
  const router = useRouter()

  const [termo, setTermo] = useState(busca)
  const [erro, setErro] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [comprovativoId, setComprovativoId] = useState(null)
  const [certificado, setCertificado] = useState(null)
  const [certificadoLoading, setCertificadoLoading] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const [cancelandoId, setCancelandoId] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [selecionadas, setSelecionadas] = useState(new Set())
  const [enviandoSelecionadas, setEnviandoSelecionadas] = useState(false)
  const [localCompareceu, setLocalCompareceu] = useState({})
  const [localPresenca, setLocalPresenca] = useState({})
  const [presencaLoadingId, setPresencaLoadingId] = useState(null)
  const [detalhe, setDetalhe] = useState(null)

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const inicio = total === 0 ? 0 : (page - 1) * pageSize + 1
  const fim = Math.min(page * pageSize, total)

  // Posição na fila só faz sentido com um evento escolhido e sem busca.
  const mostrarPosicao = filtroEstado === 'lista_espera' && Boolean(filtroEvento) && !busca

  const getCompareceu = (inscricao) => {
    if (inscricao.id in localCompareceu) return localCompareceu[inscricao.id]
    return !!inscricao.compareceu
  }

  const getPresenca = (inscricao) => {
    if (inscricao.id in localPresenca) return localPresenca[inscricao.id]
    return inscricao.presenca_estado || 'pendente'
  }

  const inscricaoSel = inscricoes.find((i) => i.id === comprovativoId)
  const eventoSel = eventos.find((e) => e.id === inscricaoSel?.evento_id)
  const certInscricao = certificado ? inscricoes.find((i) => i.id === certificado.id) : null
  const certCompareceu = certInscricao ? getCompareceu(certInscricao) : false
  const certEvento = eventos.find((e) => e.id === certInscricao?.evento_id)

  // Filtros e página vivem na URL.
  function navegar(next = {}) {
    setSelecionadas(new Set())
    const params = new URLSearchParams()
    const q = next.q !== undefined ? next.q : termo
    const evento = next.evento !== undefined ? next.evento : filtroEvento
    const estado = next.estado !== undefined ? next.estado : filtroEstado
    const p = next.page !== undefined ? next.page : 1
    if (q) params.set('q', q)
    if (evento) params.set('evento', evento)
    if (estado) params.set('estado', estado)
    if (p > 1) params.set('page', String(p))
    const qs = params.toString()
    router.push(`/${lang}/admin/inscritos${qs ? `?${qs}` : ''}`)
  }

  async function abrirDetalhe(id) {
    setDetalhe({ id, loading: true, data: null, erro: null })
    const res = await getInscricaoDetalhe(id)
    setDetalhe((prev) =>
      prev?.id === id
        ? { id, loading: false, data: res, erro: res ? null : 'Inscrição não encontrada.' }
        : prev
    )
  }

  async function abrirCertificado(id) {
    setErro(null)
    setCertificadoLoading(id)
    const result = await emitirCertificado(id)
    if (result.success) {
      setCertificado({ id, token: result.token })
    } else {
      setErro(result.error || 'Não foi possível emitir o certificado.')
    }
    setCertificadoLoading(null)
  }

  async function cancelarInscricao(id) {
    const motivo = window.prompt('Motivo do cancelamento (opcional):')
    if (motivo === null) return
    setErro(null)
    setCancelandoId(id)
    const result = await cancelarInscricaoAdmin(id, motivo)
    if (!result.success) {
      setErro(result.error || 'Erro ao cancelar a inscrição.')
    } else {
      router.refresh()
    }
    setCancelandoId(null)
  }

  async function enviarPedidoConfirmacao() {
    if (!filtroEvento) return
    const totalConfirmadas = resumo?.confirmadas ?? 0
    if (totalConfirmadas === 0) {
      setErro('Não há inscrições confirmadas neste evento.')
      return
    }

    const confirmar = window.confirm(
      `Enviar o pedido de confirmação de presença a ${totalConfirmadas} ${totalConfirmadas === 1 ? 'inscrito' : 'inscritos'}?`
    )
    if (!confirmar) return

    setErro(null)
    setAviso(null)
    setEnviando(true)
    const result = await pedirConfirmacaoPresenca(filtroEvento)
    if (!result?.success) {
      setErro(result?.error || 'Não foi possível enviar o pedido de confirmação.')
    } else {
      setAviso(
        `${result.sent} ${result.sent === 1 ? 'email enviado' : 'emails enviados'}` +
          (result.failed > 0 ? ` · ${result.failed} falharam` : '') +
          '.'
      )
      router.refresh()
    }
    setEnviando(false)
  }

  const confirmadasNaPagina = inscricoes.filter((i) => i.status === 'confirmada')
  const todasSelecionadas =
    confirmadasNaPagina.length > 0 && confirmadasNaPagina.every((i) => selecionadas.has(i.id))

  function alternarSelecionada(id, checked) {
    setSelecionadas((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function alternarTodasSelecionadas(checked) {
    setSelecionadas((prev) => {
      const next = new Set(prev)
      for (const i of confirmadasNaPagina) {
        if (checked) next.add(i.id)
        else next.delete(i.id)
      }
      return next
    })
  }

  async function enviarAosSelecionados() {
    const ids = [...selecionadas]
    if (ids.length === 0) return

    const confirmar = window.confirm(
      `Enviar o pedido de confirmação de presença a ${ids.length} ${
        ids.length === 1 ? 'inscrito selecionado' : 'inscritos selecionados'
      }?`
    )
    if (!confirmar) return

    setErro(null)
    setAviso(null)
    setEnviandoSelecionadas(true)
    const result = await pedirConfirmacaoPresencaSelecionados(ids)
    if (!result?.success) {
      setErro(result?.error || 'Não foi possível enviar o pedido de confirmação.')
    } else {
      setAviso(
        `${result.sent} ${result.sent === 1 ? 'email enviado' : 'emails enviados'}` +
          (result.failed > 0 ? ` · ${result.failed} falharam` : '') +
          (result.skipped > 0
            ? ` · ${result.skipped} sem vaga confirmada ou com evento já passado`
            : '') +
          '.'
      )
      setSelecionadas(new Set())
      router.refresh()
    }
    setEnviandoSelecionadas(false)
  }

  /**
   * Marca a resposta do inscrito. «Não vai» passa pelo cancelamento na RPC e
   * liberta a vaga, por isso pede confirmação antes de enviar.
   */
  async function alterarPresenca(inscricao, novoEstado) {
    const anterior = getPresenca(inscricao)
    if (novoEstado === anterior) return

    if (novoEstado === 'nao_vai') {
      const confirmar = window.confirm(
        `Marcar ${inscricao.nome} como «não vai»? A inscrição é cancelada e a vaga passa para a lista de espera.`
      )
      if (!confirmar) return
    }

    setErro(null)
    setAviso(null)
    setPresencaLoadingId(inscricao.id)
    setLocalPresenca((prev) => ({ ...prev, [inscricao.id]: novoEstado }))

    const resultado = await definirPresencaAdmin(inscricao.id, novoEstado)
    if (!resultado?.success) {
      setLocalPresenca((prev) => ({ ...prev, [inscricao.id]: anterior }))
      setErro(resultado?.error || 'Erro ao actualizar a presença.')
    } else {
      if (resultado.promovidos > 0) {
        setAviso(
          `${resultado.promovidos} ${resultado.promovidos === 1 ? 'pessoa promovida' : 'pessoas promovidas'} da lista de espera.`
        )
      }
      router.refresh()
    }
    setPresencaLoadingId(null)
  }

  function onToggleCompareceu(id, novoValor) {
    setErro(null)
    setLoadingId(id)
    setLocalCompareceu((prev) => ({ ...prev, [id]: novoValor }))

    marcarCompareceu(id, novoValor)
      .then((result) => {
        if (!result.success) {
          setLocalCompareceu((prev) => ({ ...prev, [id]: !novoValor }))
          setErro(result.error || 'Erro ao atualizar participação.')
        } else {
          router.refresh()
        }
      })
      .catch(() => {
        setLocalCompareceu((prev) => ({ ...prev, [id]: !novoValor }))
        setErro('Erro ao atualizar participação.')
      })
      .finally(() => {
        setLoadingId(null)
      })
  }

  // Separadores: o número só aparece quando há resumo do evento escolhido.
  const eventoFiltro = eventos.find((e) => e.id === filtroEvento)
  const temResumo = Boolean(filtroEvento && resumo)
  const tabs = [
    { value: '', label: 'Todas', count: total },
    { value: 'confirmada', label: 'Confirmadas', count: temResumo ? resumo.confirmadas : null },
    { value: 'lista_espera', label: 'Lista de espera', count: temResumo ? resumo.lista_espera : null },
    { value: 'cancelada', label: 'Canceladas', count: temResumo ? resumo.canceladas : null },
  ]

  // Barra de presenças sobre a lotação do evento.
  const capacidade = Number(eventoFiltro?.capacity || 0)
  const confirmou = resumo?.presencas_confirmadas ?? 0
  const naoVai = resumo?.presencas_nao_vai ?? 0
  const pendentes = Math.max(0, (resumo?.confirmadas ?? 0) - confirmou - naoVai)
  const base = capacidade > 0 ? capacidade : (resumo?.confirmadas ?? 0) + pendentes + naoVai
  const livres = Math.max(0, base - (resumo?.confirmadas ?? 0))
  const pct = (n) => (base > 0 ? `${Math.round((n / base) * 100)}%` : '0%')

  const eventoTitulo = eventoFiltro?.title

  return (
    <div className="admin-inscritos">
      <div className="admin-page-header has-action">
        <div>
          <span className="admin-page-kicker">Pessoas</span>
          <h1 className="admin-page-title">Inscritos</h1>
          <p className="admin-page-subtitle">
            {total} {total === 1 ? 'inscrição registada' : 'inscrições registadas'}
          </p>
        </div>
        <div className="admin-page-actions">
          <a
            className="admin-btn admin-btn-secondary"
            href={`/${lang}/admin/inscritos/estatisticas`}
          >
            Análise
          </a>
          <a
            className="admin-btn admin-btn-secondary"
            href={`/api/admin/inscricoes/export?${new URLSearchParams({
              ...(termo ? { q: termo } : {}),
              ...(filtroEvento ? { evento: filtroEvento } : {}),
            }).toString()}`}
          >
            Exportar CSV
          </a>
          <button
            type="button"
            className="admin-btn admin-btn-primary"
            disabled={!filtroEvento || enviando || (resumo?.confirmadas ?? 0) === 0}
            title={
              filtroEvento
                ? 'Enviar o pedido de confirmação de presença aos inscritos confirmados'
                : 'Escolha primeiro um evento'
            }
            onClick={enviarPedidoConfirmacao}
          >
            {enviando ? 'A enviar…' : 'Pedir confirmação'}
          </button>
        </div>
      </div>

      {/* Números de topo: total e, com evento escolhido, o estado das inscrições */}
      <KpiCards
        items={[
          { key: 'total', label: 'Total', value: total, icon: KPI_ICONS.people, color: 'stat-blue' },
          { key: 'confirmadas', label: 'Confirmadas', value: resumo?.confirmadas ?? 0, icon: KPI_ICONS.confirmed, color: 'stat-green', hidden: !temResumo },
          { key: 'espera', label: 'Lista de espera', value: resumo?.lista_espera ?? 0, icon: KPI_ICONS.waiting, color: 'stat-orange', hidden: !temResumo },
          { key: 'canceladas', label: 'Canceladas', value: resumo?.canceladas ?? 0, icon: KPI_ICONS.cancelled, color: 'stat-purple', hidden: !temResumo },
        ]}
      />

      {erro && <div className="admin-error-message" style={{ display: 'block', marginBottom: 16 }}>{erro}</div>}
      {aviso && <div className="admin-success-message" style={{ display: 'block', marginBottom: 16 }}>{aviso}</div>}

      <Sheet>
        <SheetHead
          title="Inscrições"
          subtitle={eventoTitulo || 'Todos os eventos'}
        >
          <SheetSearch
            value={termo}
            onChange={setTermo}
            onEnter={() => navegar({ q: termo, page: 1 })}
            placeholder="Nome, email ou evento"
            label="Pesquisar inscrições"
          />
        </SheetHead>

        <SheetTabs
          label="Filtrar inscrições por estado"
          items={tabs}
          value={filtroEstado}
          onChange={(value) => navegar({ estado: value, page: 1 })}
        />

        {temResumo && (
          <div className="admin-ins-presencas">
            <div className="admin-ins-presencas-top">
              <span><b>{confirmou}</b> confirmaram</span>
              <span className="sep">·</span>
              <span>{pendentes} pendentes</span>
              <span className="sep">·</span>
              <span>{naoVai} não vão</span>
              {capacidade > 0 && (
                <>
                  <span className="sep">·</span>
                  <span>{livres} lugares livres</span>
                  <span className="admin-ins-presencas-livres">
                    {resumo.confirmadas} / {capacidade} lugares
                  </span>
                </>
              )}
            </div>
            {base > 0 && (
              <div
                className="admin-ins-presencas-bar"
                role="img"
                aria-label={`De ${base} lugares: ${confirmou} confirmaram, ${pendentes} pendentes, ${naoVai} não vão`}
              >
                <span className="is-conf" style={{ width: pct(confirmou) }} />
                <span className="is-pend" style={{ width: pct(pendentes) }} />
                <span className="is-nao" style={{ width: pct(naoVai) }} />
              </div>
            )}
          </div>
        )}

        <SheetBar count={`${inscricoes.length} de ${total}`}>
          <label className="admin-sheet-sort">Evento
            <select
              value={filtroEvento}
              onChange={(e) => navegar({ evento: e.target.value, page: 1 })}
              aria-label="Filtrar por evento"
            >
              <option value="">Todos os eventos</option>
              {eventos.map((ev) => {
                const emEspera = esperaPorEvento[ev.id] || 0
                return (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                    {emEspera > 0 ? ` — ${emEspera} em espera` : ''}
                  </option>
                )
              })}
            </select>
          </label>
        </SheetBar>

        {inscricoes.length === 0 ? (
          <SheetEmpty>
            {filtroEstado === 'lista_espera' && !filtroEvento
              ? 'Escolha um evento para ver a posição de cada pessoa na fila.'
              : 'Nenhuma inscrição encontrada com estes filtros.'}
          </SheetEmpty>
        ) : (
          <div className="admin-sheet-scroll">
            {/* A última coluna leva «Comprovativo» + menu: precisa de largura
                própria, senão o botão sobe para cima do menu. */}
            <table className="admin-dt" style={{ '--dt-cols': '34px 2.1fr 1.4fr .85fr .85fr 152px' }}>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={todasSelecionadas}
                      disabled={confirmadasNaPagina.length === 0}
                      onChange={(e) => alternarTodasSelecionadas(e.target.checked)}
                      aria-label="Selecionar todas as confirmadas desta página"
                      title="Selecionar todas as confirmadas desta página"
                    />
                  </th>
                  <th>Inscrito</th>
                  <th>Evento</th>
                  <th>Presença</th>
                  <th>Compareceu</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {inscricoes.map((i, index) => {
                  const compareceu = getCompareceu(i)
                  const isPending = loadingId === i.id
                  const posicao = (page - 1) * pageSize + index + 1
                  const badge = estadoBadge(i.status)
                  const marcada = selecionadas.has(i.id)
                  const presenca = getPresenca(i)

                  return (
                    <tr key={i.id} className={marcada ? 'admin-dt-row-selected' : ''}>
                      <td className="admin-ins-check" data-label="Selecionar">
                        {i.status === 'confirmada' ? (
                          <input
                            type="checkbox"
                            checked={marcada}
                            onChange={(e) => alternarSelecionada(i.id, e.target.checked)}
                            aria-label={`Selecionar ${i.nome} para o pedido de confirmação`}
                          />
                        ) : null}
                      </td>

                      <td className="admin-dt-main">
                        <span className="admin-dt-title">
                          {mostrarPosicao ? `${posicao}º ` : ''}
                          <button
                            type="button"
                            className="admin-ins-name"
                            onClick={() => abrirDetalhe(i.id)}
                            title="Ver dados da inscrição"
                          >
                            {i.nome}
                          </button>
                          {(badge || i.menor_consentimento) && (
                            <span className="admin-ins-chips">
                              {badge && (
                                <span className={`admin-ins-chip admin-ins-chip-${badge.tom}`}>{badge.label}</span>
                              )}
                              {i.menor_consentimento && (
                                <span className="admin-ins-chip admin-ins-chip-menor">Menor</span>
                              )}
                            </span>
                          )}
                        </span>
                        <span className="admin-dt-meta">{i.email}</span>
                      </td>

                      <td className="admin-dt-cell" data-label="Evento">
                        {i.evento?.title || i.evento_slug || '—'}
                        <span className="admin-dt-meta">Inscrito a {formatDate(i.created_at)}</span>
                      </td>

                      <td className="admin-dt-cell" data-label="Presença">
                        {i.status === 'confirmada' ? (
                          <StatusDot tone={PRESENCA_TONE[presenca] || 'draft'}>
                            {PRESENCA_LABEL[presenca] || 'Pendente'}
                          </StatusDot>
                        ) : (
                          <span className="admin-dt-muted">—</span>
                        )}
                      </td>

                      <td className="admin-dt-cell" data-label="Compareceu">
                        {i.status === 'confirmada' ? (
                          <div className="admin-ins-seg" role="group" aria-label={`Compareceu ${i.nome}`}>
                            <button
                              type="button"
                              className={compareceu ? 'is-on' : ''}
                              aria-pressed={compareceu}
                              disabled={isPending}
                              onClick={() => onToggleCompareceu(i.id, true)}
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              className={!compareceu ? 'is-on' : ''}
                              aria-pressed={!compareceu}
                              disabled={isPending}
                              onClick={() => onToggleCompareceu(i.id, false)}
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <span className="admin-dt-muted">
                            {i.status === 'lista_espera' ? 'Sem vaga' : 'Cancelada'}
                          </span>
                        )}
                      </td>

                      <td className="admin-dt-actions">
                        <button
                          type="button"
                          className="admin-act admin-act-primary"
                          onClick={() => setComprovativoId(i.id)}
                        >
                          <Ticket />
                          Comprovativo
                        </button>
                        <RowMenu>
                          {i.status === 'confirmada' && (
                            <>
                              <button
                                type="button"
                                disabled={presencaLoadingId === i.id || presenca === 'confirmou'}
                                onClick={() => alterarPresenca(i, 'confirmou')}
                              >
                                <FileCheck2 />
                                Presença: confirmou
                              </button>
                              <button
                                type="button"
                                disabled={presencaLoadingId === i.id || presenca === 'pendente'}
                                onClick={() => alterarPresenca(i, 'pendente')}
                              >
                                <Mail />
                                Presença: pendente
                              </button>
                              <button
                                type="button"
                                disabled={presencaLoadingId === i.id || presenca === 'nao_vai'}
                                onClick={() => alterarPresenca(i, 'nao_vai')}
                              >
                                <X />
                                Presença: não vai
                              </button>
                              <button
                                type="button"
                                disabled={!compareceu || certificadoLoading === i.id}
                                onClick={() => abrirCertificado(i.id)}
                                title={compareceu ? '' : 'Marque «Sim» em Compareceu primeiro'}
                              >
                                <FileCheck2 />
                                {certificadoLoading === i.id ? 'A emitir…' : 'Gerar certificado'}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="is-danger"
                            disabled={cancelandoId === i.id || i.status === 'cancelada'}
                            onClick={() => cancelarInscricao(i.id)}
                          >
                            <X />
                            {cancelandoId === i.id ? 'A cancelar…' : 'Cancelar inscrição'}
                          </button>
                        </RowMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {selecionadas.size > 0 && (
          <div className="admin-ins-bulk" role="status">
            <span className="admin-ins-bulk-count">
              <b>{selecionadas.size}</b> {selecionadas.size === 1 ? 'selecionada' : 'selecionadas'}
            </span>
            <div className="admin-ins-bulk-actions">
              <button
                type="button"
                className="admin-btn admin-btn-primary"
                disabled={enviandoSelecionadas}
                onClick={enviarAosSelecionados}
              >
                {enviandoSelecionadas ? 'A enviar…' : 'Pedir confirmação'}
              </button>
              <button type="button" className="admin-btn" onClick={() => setSelecionadas(new Set())}>
                Limpar
              </button>
            </div>
          </div>
        )}

        <SheetFoot count={`${inicio}–${fim} de ${total}`}>
          <AdminPagination page={page} totalPages={totalPages} onPageChange={(p) => navegar({ page: p })} />
        </SheetFoot>
      </Sheet>

      {detalhe && (
        <InscricaoDetalheModal
          inscricao={detalhe.data}
          loading={detalhe.loading}
          erro={detalhe.erro}
          onClose={() => setDetalhe(null)}
        />
      )}

      {comprovativoId && inscricaoSel && (
        <ComprovativoModal
          inscricao={inscricaoSel}
          evento={eventoSel}
          onClose={() => setComprovativoId(null)}
        />
      )}

      {certificado && certInscricao && certCompareceu && (
        <CertificadoParticipacao
          inscricao={certInscricao}
          evento={certEvento}
          certificadoToken={certificado.token}
          onClose={() => setCertificado(null)}
        />
      )}
    </div>
  )
}
