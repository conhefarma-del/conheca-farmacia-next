'use client'

import { useEffect, useCallback } from 'react'

/**
 * InscricaoDetalheModal — ficha do inscrito.
 *
 * No desktop abre como painel lateral à direita. No telemóvel abre como
 * folha inferior (bottom sheet) que ocupa quase todo o ecrã. Os dados vêm da
 * Server Action `getInscricaoDetalhe` (Só admin).
 */

const GENERO_LABEL = { masculino: 'Masculino', feminino: 'Feminino' }

const PROFISSAO_LABEL = {
  enfermeiro: 'Enfermeiro(a)',
  medico: 'Médico(a)',
  farmaceutico: 'Farmacêutico(a)',
  'estudante-saude': 'Estudante (Saúde)',
  'tecnico-medio-saude': 'Técnico Médio de Saúde',
  'tecnico-radiologia': 'Técnico de Radiologia',
  'tecnico-analises-clinicas': 'Técnico de Análises Clínicas',
  'medico-dentista': 'Médico(a) Dentista',
  'biologo-analista': 'Biólogo(a) / Analista Clínico',
  psicologo: 'Psicólogo(a)',
  nutricionista: 'Nutricionista',
  fisioterapeuta: 'Fisioterapeuta',
  outro: 'Outro',
}

const ESCOLARIDADE_LABEL = {
  'tecnico-profissional': 'Técnico Profissional',
  licenciatura: 'Licenciatura',
  'pos-graduacao-mestrado': 'Pós-graduação / Mestrado',
  doutoramento: 'Doutoramento',
}

const FAIXA_LABEL = {
  'menor-18': 'Menos de 18 anos',
  '18-24': '18 – 24 anos',
  '25-34': '25 – 34 anos',
  '35-44': '35 – 44 anos',
  '45-54': '45 – 54 anos',
  '55+': '55+ anos',
}

const ORIGEM_LABEL = {
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  'amigo-indicacao': 'Recomendação de amigo',
  outro: 'Outro',
}

const ESTADO_LABEL = {
  confirmada: 'Confirmada',
  lista_espera: 'Lista de espera',
  cancelada: 'Cancelada',
}

const PRESENCA_LABEL = {
  pendente: 'Pendente',
  confirmou: 'Confirmou',
  nao_vai: 'Não vai',
}

function labelDe(mapa, valor, fallback = 'Não indicado') {
  if (!valor) return fallback
  return mapa[valor] || valor
}

function formatarData(value, comHora = false) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return comHora
    ? d.toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' })
    : d.toLocaleDateString('pt-PT')
}

export default function InscricaoDetalheModal({ inscricao, loading, erro, onClose }) {
  const handleClose = useCallback(
    (e) => {
      if (e) e.stopPropagation()
      onClose()
    },
    [onClose]
  )

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') handleClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [handleClose])

  const i = inscricao

  const linhas = i
    ? [
        ['Nome', i.nome],
        ['E-mail', i.email],
        ['Telefone', i.telefone || '—'],
        ['Município', i.municipio || '—'],
        ['Género', labelDe(GENERO_LABEL, i.genero)],
        ['Faixa etária', labelDe(FAIXA_LABEL, i.faixa_etaria)],
        ['Profissão', labelDe(PROFISSAO_LABEL, i.profissao)],
        ['Nível académico', labelDe(ESCOLARIDADE_LABEL, i.nivel_escolaridade)],
        ['Como nos conheceu', labelDe(ORIGEM_LABEL, i.origem_evento)],
        ['Menor com consentimento', i.menor_consentimento ? 'Sim' : 'Não'],
        ['Evento', i.evento?.title || i.evento_slug || '—'],
        ['Estado', labelDe(ESTADO_LABEL, i.status)],
        ['Presença', labelDe(PRESENCA_LABEL, i.presenca_estado)],
        ['Compareceu', i.compareceu ? 'Sim' : 'Não'],
        ['Inscrito em', formatarData(i.created_at, true)],
        ['Referência', `#${String(i.id).padStart(6, '0')}`],
      ]
    : []

  return (
    <div className="admin-detail-overlay" onClick={handleClose}>
      <div
        className="admin-detail-panel"
        role="dialog"
        aria-modal="true"
        aria-label={i?.nome ? `Dados de ${i.nome}` : 'Dados do inscrito'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="admin-detail-head">
          <div>
            <span className="admin-page-kicker">Ficha de inscrição</span>
            <h2 className="admin-detail-title">
              {loading ? 'A carregar…' : erro ? 'Não foi possível abrir' : i?.nome || 'Inscrito'}
            </h2>
            {i?.evento?.title ? <p className="admin-detail-sub">{i.evento.title}</p> : null}
          </div>
          <button
            type="button"
            className="admin-detail-close"
            onClick={handleClose}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        <div className="admin-detail-body">
          {loading ? (
            <p className="admin-detail-empty">A carregar dados…</p>
          ) : erro ? (
            <p className="admin-detail-empty">{erro}</p>
          ) : i ? (
            <dl className="admin-detail-list">
              {linhas.map(([label, value]) => (
                <div className="admin-detail-row" key={label}>
                  <dt>{label}</dt>
                  <dd>{value || '—'}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="admin-detail-empty">Inscrição não encontrada.</p>
          )}
        </div>

        <div className="admin-detail-foot">
          <button type="button" className="admin-btn admin-btn-secondary" onClick={handleClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}
