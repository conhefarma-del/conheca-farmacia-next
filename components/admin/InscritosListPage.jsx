'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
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
import ComprovativoModal from '@/components/admin/ComprovativoModal'
import CertificadoParticipacao from '@/components/admin/CertificadoParticipacao'
import { MobileCards, MobileCard, MobileCardHead, MobileStats, MobileMenu } from '@/components/admin/AdminMobileList'

/** Pill de «lista de espera» — distinta do amarelo de menor e do cinza de cancelada. */
const BADGE_ESPERA = {
  display: 'inline-block',
  padding: '1px 8px',
  borderRadius: 10,
  background: '#eef2ff',
  color: '#3730a3',
  border: '1px solid #c7d2fe',
  fontSize: 11,
  fontWeight: 700,
  lineHeight: '16px',
  whiteSpace: 'nowrap',
}

/** Posição na fila — neutro, para não competir com o pill «Lista de espera». */
const BADGE_POSICAO = {
  display: 'inline-block',
  minWidth: 24,
  padding: '1px 6px',
  borderRadius: 10,
  background: '#f1f5f9',
  color: '#475569',
  border: '1px solid #cbd5e1',
  fontSize: 11,
  fontWeight: 700,
  lineHeight: '16px',
  textAlign: 'center',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
}

/** Resposta ao pedido de confirmação — separada de «compareceu». */
const PRESENCA_LABEL = {
  pendente: 'Pendente',
  confirmou: 'Confirmou',
  nao_vai: 'Não vai',
}

export default function InscritosListPage({
  lang,
  inscricoes,
  eventos,
  currentUserRole,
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
  const [comprovativoId, setComprovativoId] = useState(null)
  const [certificado, setCertificado] = useState(null)
  const [certificadoLoading, setCertificadoLoading] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const [cancelandoId, setCancelandoId] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState(null)
  // Seleção manual para reenviar o pedido de confirmação só a quem o admin
  // escolher, como no modo manual da newsletter.
  const [selecionadas, setSelecionadas] = useState(new Set())
  const [enviandoSelecionadas, setEnviandoSelecionadas] = useState(false)

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const inicio = total === 0 ? 0 : (page - 1) * pageSize + 1
  const fim = Math.min(page * pageSize, total)
  // Posição na fila só faz sentido com um evento escolhido e sem busca:
  // sem evento a ordem mistura filas, e com busca a numeração é a do
  // subconjunto encontrado, não a da fila real.
  const mostrarPosicao = filtroEstado === 'lista_espera' && Boolean(filtroEvento) && !busca

  // Filtros e paginação vivem na URL — o servidor só envia 25 linhas.
  function navegar(next = {}) {
    // A seleção é da página visível: sem isto, ids de outra página ficavam
    // marcados sem aparecer na tabela.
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

  // Estado local optimístico: sobrepõe o valor da prop inscricoes[i].compareceu
  const [localCompareceu, setLocalCompareceu] = useState({})

  // Valor "real" de compareceu: local override se existir, senão a prop original
  const getCompareceu = (inscricao) => {
    if (inscricao.id in localCompareceu) return localCompareceu[inscricao.id]
    return !!inscricao.compareceu
  }

  // Mesmo padrão para o RSVP: o select responde antes do servidor confirmar.
  const [localPresenca, setLocalPresenca] = useState({})
  const [presencaLoadingId, setPresencaLoadingId] = useState(null)

  const getPresenca = (inscricao) => {
    if (inscricao.id in localPresenca) return localPresenca[inscricao.id]
    return inscricao.presenca_estado || 'pendente'
  }

  const inscricaoSel = inscricoes.find((i) => i.id === comprovativoId)
  const eventoSel = eventos.find((e) => e.id === inscricaoSel?.evento_id)
  const eventoFiltro = eventos.find((e) => e.id === filtroEvento)

  const certInscricao = certificado
    ? inscricoes.find((i) => i.id === certificado.id)
    : null
  const certCompareceu = certInscricao ? getCompareceu(certInscricao) : false
  const certEvento = eventos.find((e) => e.id === certInscricao?.evento_id)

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
    const total = resumo?.confirmadas ?? 0
    if (total === 0) {
      setErro('Não há inscrições confirmadas neste evento.')
      return
    }

    const confirmar = window.confirm(
      `Enviar o pedido de confirmação de presença a ${total} ${total === 1 ? 'inscrito' : 'inscritos'}?`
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
    confirmadasNaPagina.length > 0 &&
    confirmadasNaPagina.every((i) => selecionadas.has(i.id))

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
   * Marca a resposta do inscrito no painel. «Não vai» passa pelo cancelamento
   * na RPC e liberta a vaga, por isso pede confirmação antes de enviar.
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

    // Optimistic update: atualiza local instantaneamente
    setLocalCompareceu((prev) => ({ ...prev, [id]: novoValor }))

    // Server action em background
    marcarCompareceu(id, novoValor)
      .then((result) => {
        if (!result.success) {
          // Reverte optimistic update em caso de erro
          setLocalCompareceu((prev) => ({ ...prev, [id]: !novoValor }))
          setErro(result.error || 'Erro ao atualizar participação.')
        } else {
          // Refresh para sincronizar props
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

  return (
    <div className="admin-inscritos">
      <div className="admin-page-header">
        <h1 className="admin-page-title">Inscritos</h1>
        <p className="admin-page-subtitle">
          {total} {total === 1 ? 'inscrição registada' : 'inscrições registadas'}
        </p>
      </div>

      {/* Filtros */}
      <div
        className="admin-list-filters"
        style={{
          display: 'flex',
          gap: 12,
          marginBottom: 20,
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <select
          value={filtroEvento}
          onChange={(e) => navegar({ evento: e.target.value, page: 1 })}
          className="admin-input"
          style={{ maxWidth: 300 }}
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
        <select
          value={filtroEstado}
          onChange={(e) => navegar({ estado: e.target.value, page: 1 })}
          className="admin-input"
          style={{ maxWidth: 220 }}
          aria-label="Filtrar por estado"
        >
          <option value="">Todos os estados</option>
          <option value="confirmada">Confirmadas</option>
          <option value="lista_espera">Lista de espera</option>
          <option value="cancelada">Canceladas</option>
        </select>
        <form
          onSubmit={(e) => { e.preventDefault(); navegar({ q: termo, page: 1 }) }}
          style={{ display: 'flex', gap: 8 }}
        >
          <input
            type="search"
            placeholder="Buscar por nome ou email"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            className="admin-input"
            style={{ maxWidth: 300 }}
          />
          <button type="submit" className="admin-btn admin-btn-secondary">Filtrar</button>
        </form>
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
          className="admin-btn admin-btn-secondary"
          disabled={
            !filtroEvento ||
            filtroEstado === 'lista_espera' ||
            (resumo?.lista_espera ?? 0) === 0
          }
          title={
            !filtroEvento
              ? 'Escolha primeiro um evento'
              : (resumo?.lista_espera ?? 0) === 0
                ? 'Este evento não tem ninguém em lista de espera'
                : filtroEstado === 'lista_espera'
                  ? 'Já está a ver a lista de espera'
                  : 'Ordenar este evento por ordem de chegada à lista de espera'
          }
          onClick={() => navegar({ estado: 'lista_espera', page: 1 })}
        >
          {filtroEstado === 'lista_espera'
            ? 'A ver lista de espera'
            : `Ver lista de espera${filtroEvento && resumo ? ` (${resumo.lista_espera})` : ''}`}
        </button>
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
          {enviando ? 'A enviar…' : 'Pedir confirmação de presença'}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          disabled={selecionadas.size === 0 || enviandoSelecionadas}
          title={
            selecionadas.size > 0
              ? 'Enviar o pedido de confirmação só às inscrições selecionadas'
              : 'Selecione primeiro os inscritos na tabela'
          }
          onClick={enviarAosSelecionados}
        >
          {enviandoSelecionadas
            ? 'A enviar…'
            : `Pedir confirmação aos selecionados (${selecionadas.size})`}
        </button>
      </div>

      {erro && (
        <div
          className="admin-error-message"
          style={{ display: 'block', marginBottom: 16 }}
        >
          {erro}
        </div>
      )}

      {aviso && (
        <div
          className="admin-success-message"
          style={{ display: 'block', marginBottom: 16 }}
        >
          {aviso}
        </div>
      )}

      {/* Resumo do evento escolhido: o botão acima só faz sentido com estes
          números à vista (quem recebe, quem está à espera, vagas livres). */}
      {filtroEvento && resumo && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 16,
            fontSize: 13,
            color: 'var(--admin-text-muted)',
          }}
        >
          <span>{resumo.confirmadas} inscrições confirmadas</span>
          <span aria-hidden="true">·</span>
          <span>{resumo.lista_espera} em lista de espera</span>
          <span aria-hidden="true">·</span>
          <span>{resumo.canceladas} canceladas</span>
          {typeof eventoFiltro?.capacity === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {Math.max(0, eventoFiltro.capacity - resumo.confirmadas)} lugares livres
              </span>
            </>
          )}
          {resumo.rsvp_enviados > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{resumo.rsvp_enviados} já receberam o pedido</span>
            </>
          )}
          {/* As respostas aparecem assim que existam — o admin também pode
              marcá-las à mão, sem ter enviado o pedido por email. */}
          {(resumo.rsvp_enviados > 0 ||
            resumo.presencas_confirmadas + resumo.presencas_nao_vai > 0) && (
            <>
              <span aria-hidden="true">·</span>
              <span>{resumo.presencas_confirmadas} confirmaram presença</span>
              <span aria-hidden="true">·</span>
              <span>{resumo.presencas_nao_vai} não vão</span>
            </>
          )}
        </div>
      )}

      {filtroEstado === 'lista_espera' && !filtroEvento && (
        <p style={{ marginBottom: 16, fontSize: 13, color: '#6b7280' }}>
          Escolha um evento para ver a posição de cada pessoa na fila.
        </p>
      )}

      {/* Tabela */}
      <div className="admin-table-wrapper admin-desktop-only">
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input
                  type="checkbox"
                  checked={todasSelecionadas}
                  disabled={confirmadasNaPagina.length === 0}
                  onChange={(e) => alternarTodasSelecionadas(e.target.checked)}
                  aria-label="Selecionar todos os confirmados desta página"
                  title="Selecionar todos os confirmados desta página"
                  style={{ cursor: 'pointer' }}
                />
              </th>
              <th>Nome</th>
              <th>Email</th>
              <th>Evento</th>
              <th>Data inscrição</th>
              <th>Compareceu</th>
              <th>Presença</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {inscricoes.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: '#888' }}>
                  Nenhuma inscrição encontrada.
                </td>
              </tr>
            )}
            {inscricoes.map((i, index) => {
              const compareceu = getCompareceu(i)
              const isPending = loadingId === i.id
              const posicao = (page - 1) * pageSize + index + 1

              return (
                <tr key={i.id}>
                  <td style={{ textAlign: 'center' }}>
                    {i.status === 'confirmada' ? (
                      <input
                        type="checkbox"
                        checked={selecionadas.has(i.id)}
                        onChange={(e) => alternarSelecionada(i.id, e.target.checked)}
                        aria-label={`Selecionar ${i.nome} para o pedido de confirmação`}
                        style={{ cursor: 'pointer' }}
                      />
                    ) : (
                      <span
                        title="Só as inscrições confirmadas podem receber o pedido"
                        style={{ color: '#9ca3af' }}
                      >
                        —
                      </span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {mostrarPosicao && (
                        <span style={BADGE_POSICAO} title={`Posição ${posicao} na lista de espera`}>
                          {posicao}º
                        </span>
                      )}
                      {i.nome}
                      {i.status === 'lista_espera' && (
                        <span style={BADGE_ESPERA} title="À espera de uma vaga">
                          Lista de espera
                        </span>
                      )}
                      {i.status === 'cancelada' && (
                        <span
                          title="Inscrição cancelada"
                          style={{
                            display: 'inline-block',
                            padding: '1px 8px',
                            borderRadius: 10,
                            background: '#f3f4f6',
                            color: '#4b5563',
                            border: '1px solid #d1d5db',
                            fontSize: 11,
                            fontWeight: 700,
                            lineHeight: '16px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Cancelada
                        </span>
                      )}
                      {i.menor_consentimento && (
                        <span
                          title="Inscrição de menor de 18 anos com consentimento do responsável legal"
                          style={{
                            display: 'inline-block',
                            padding: '1px 8px',
                            borderRadius: 10,
                            background: '#fff3cd',
                            color: '#856404',
                            border: '1px solid #ffc107',
                            fontSize: 11,
                            fontWeight: 700,
                            lineHeight: '16px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          Menor
                        </span>
                      )}
                    </div>
                  </td>
                  <td>{i.email}</td>
                  <td>{i.evento?.title || i.evento_slug || '—'}</td>
                  <td>
                    {i.created_at
                      ? new Date(i.created_at).toLocaleDateString('pt-PT')
                      : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'inline-flex', gap: 4 }}>
                      {/* Pill: Não */}
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => onToggleCompareceu(i.id, false)}
                        style={{
                          padding: '4px 14px',
                          borderRadius: 6,
                          border: '1px solid #f5c6cb',
                          background: !compareceu ? '#f8d7da' : 'transparent',
                          color: !compareceu ? '#721c24' : '#888',
                          fontWeight: !compareceu ? 700 : 400,
                          fontSize: 13,
                          cursor: isPending ? 'not-allowed' : 'pointer',
                          opacity: isPending ? 0.6 : 1,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Não
                      </button>
                      {/* Pill: Sim */}
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => onToggleCompareceu(i.id, true)}
                        style={{
                          padding: '4px 14px',
                          borderRadius: 6,
                          border: '1px solid #c3e6cb',
                          background: compareceu ? '#d4edda' : 'transparent',
                          color: compareceu ? '#155724' : '#888',
                          fontWeight: compareceu ? 700 : 400,
                          fontSize: 13,
                          cursor: isPending ? 'not-allowed' : 'pointer',
                          opacity: isPending ? 0.6 : 1,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        Sim
                      </button>
                    </div>
                  </td>
                  <td>
                    {i.status === 'confirmada' ? (
                      <select
                        className="admin-input"
                        style={{ fontSize: 13, padding: '4px 8px', maxWidth: 130 }}
                        value={getPresenca(i)}
                        disabled={presencaLoadingId === i.id}
                        aria-label={`Presença de ${i.nome}`}
                        title="Resposta ao pedido de confirmação (separado de compareceu)"
                        onChange={(e) => alterarPresenca(i, e.target.value)}
                      >
                        <option value="pendente">Pendente</option>
                        <option value="confirmou">Confirmou</option>
                        <option value="nao_vai">Não vai</option>
                      </select>
                    ) : (
                      <span
                        style={{ color: 'var(--admin-text-muted, #9ca3af)' }}
                        title={
                          i.status === 'lista_espera'
                            ? 'Na lista de espera — ainda sem vaga para confirmar'
                            : 'Inscrição cancelada'
                        }
                      >
                        —
                      </span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary"
                        style={{ fontSize: 13, padding: '4px 10px' }}
                        onClick={() => setComprovativoId(i.id)}
                      >
                        Ver comprovativo
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-primary"
                        style={{
                          fontSize: 13,
                          padding: '4px 10px',
                          opacity: compareceu ? 1 : 0.4,
                        }}
                        disabled={!compareceu}
                        title={
                          compareceu
                            ? ''
                            : 'Selecione "Sim" primeiro'
                        }
                        onClick={() => compareceu && abrirCertificado(i.id)}
                      >
                        {certificadoLoading === i.id ? 'A emitir…' : 'Gerar certificado'}
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary"
                        style={{ fontSize: 13, padding: '4px 10px', color: '#b91c1c' }}
                        disabled={cancelandoId === i.id || i.status === 'cancelada'}
                        onClick={() => cancelarInscricao(i.id)}
                      >
                        {cancelandoId === i.id ? 'A cancelar…' : 'Cancelar'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {inscricoes.length === 0 && (
        <p className="admin-table-empty admin-mobile-only">Nenhuma inscrição encontrada.</p>
      )}

      {/* Telemóvel: ficha por inscrito — nome, evento e presença primeiro;
          certificado e cancelamento atrás do menu «…». */}
      {inscricoes.length > 0 && (
        <MobileCards label="Lista de inscritos">
          {inscricoes.map((i, index) => {
            const compareceu = getCompareceu(i)
            const isPending = loadingId === i.id
            const posicao = (page - 1) * pageSize + index + 1

            return (
              <MobileCard key={i.id}>
                <MobileCardHead
                  title={mostrarPosicao ? `${posicao}º ${i.nome}` : i.nome}
                  meta={i.email}
                  status={
                    <>
                      {i.status === 'lista_espera' && (
                        <span style={BADGE_ESPERA} title="À espera de uma vaga">
                          Lista de espera
                        </span>
                      )}
                      {i.status === 'cancelada' && (
                        <span className="admin-badge admin-badge-archived">Cancelada</span>
                      )}
                      {i.menor_consentimento && (
                        <span className="admin-badge admin-badge-warning">Menor</span>
                      )}
                    </>
                  }
                />

                <MobileStats
                  items={[
                    { label: 'Evento', value: i.evento?.title || i.evento_slug || '—' },
                    {
                      label: 'Inscrição',
                      value: i.created_at
                        ? new Date(i.created_at).toLocaleDateString('pt-PT')
                        : '—',
                    },
                    {
                      label: 'Presença',
                      value:
                        i.status === 'confirmada'
                          ? PRESENCA_LABEL[getPresenca(i)] || 'Pendente'
                          : '—',
                    },
                  ]}
                />

                <div style={{ display: 'flex', gap: 6, marginTop: 11 }}>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onToggleCompareceu(i.id, false)}
                    className={`admin-mbtn${!compareceu ? ' admin-mbtn-primary' : ''}`}
                  >
                    Não veio
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onToggleCompareceu(i.id, true)}
                    className={`admin-mbtn${compareceu ? ' admin-mbtn-primary' : ''}`}
                  >
                    Compareceu
                  </button>
                </div>

                {i.status === 'confirmada' && (
                  <div style={{ marginTop: 8 }}>
                    <label
                      htmlFor={`presenca-${i.id}`}
                      style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4 }}
                    >
                      Presença
                    </label>
                    <select
                      id={`presenca-${i.id}`}
                      className="admin-input"
                      style={{ width: '100%', fontSize: 13, padding: '6px 8px' }}
                      value={getPresenca(i)}
                      disabled={presencaLoadingId === i.id}
                      onChange={(e) => alterarPresenca(i, e.target.value)}
                    >
                      <option value="pendente">Pendente</option>
                      <option value="confirmou">Confirmou</option>
                      <option value="nao_vai">Não vai</option>
                    </select>
                  </div>
                )}

                <div className="admin-mcard-actions">
                  {i.status === 'confirmada' && (
                    <label className="admin-mbtn">
                      <input
                        type="checkbox"
                        checked={selecionadas.has(i.id)}
                        onChange={(e) => alternarSelecionada(i.id, e.target.checked)}
                      />
                      Incluir no envio
                    </label>
                  )}
                  <button
                    type="button"
                    className="admin-mbtn admin-mbtn-primary"
                    onClick={() => setComprovativoId(i.id)}
                  >
                    Ver comprovativo
                  </button>
                  <MobileMenu>
                    <button
                      type="button"
                      disabled={!compareceu || certificadoLoading === i.id}
                      onClick={() => compareceu && abrirCertificado(i.id)}
                    >
                      {certificadoLoading === i.id ? 'A emitir…' : 'Gerar certificado'}
                    </button>
                    <button
                      type="button"
                      className="admin-mmenu-danger"
                      disabled={cancelandoId === i.id || i.status === 'cancelada'}
                      onClick={() => cancelarInscricao(i.id)}
                    >
                      {cancelandoId === i.id ? 'A cancelar…' : 'Cancelar inscrição'}
                    </button>
                  </MobileMenu>
                </div>
              </MobileCard>
            )
          })}
        </MobileCards>
      )}

      {/* Modais */}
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

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          marginTop: 16,
        }}
      >
        <span style={{ fontSize: 13, color: '#6b7280' }}>
          {inicio}–{fim} de {total}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            disabled={page <= 1}
            onClick={() => navegar({ page: page - 1 })}
          >
            Anterior
          </button>
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            disabled={page >= totalPages}
            onClick={() => navegar({ page: page + 1 })}
          >
            Próxima
          </button>
        </div>
      </div>

      <style>{`
        .admin-inscritos .admin-table th,
        .admin-inscritos .admin-table td {
          padding: 10px 12px;
          text-align: left;
          border-bottom: 1px solid var(--admin-border, #e5e7eb);
        }
        .admin-inscritos .admin-table th {
          font-weight: 600;
          font-size: 13px;
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .admin-inscritos .admin-table td {
          font-size: 14px;
        }
        .admin-inscritos .admin-input {
          border: 1px solid var(--admin-border, #d1d5db);
          border-radius: 6px;
          padding: 8px 12px;
          font-size: 14px;
          background: var(--admin-input-bg, #fff);
          color: var(--admin-text, #111);
        }
        .admin-inscritos .admin-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  )
}
