'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Save, X } from 'lucide-react'
import ImageUpload from '@/components/admin/ImageUpload'
import HostEditor from '@/components/admin/HostEditor'
import MarkdownEditor from '@/components/admin/MarkdownEditor'
import { createEvent, updateEvent } from '@/lib/actions/content'

const CATEGORIES = [
  { value: 'workshop', label: 'Workshop' },
  { value: 'palestra', label: 'Palestra' },
  { value: 'congresso', label: 'Congresso' },
  { value: 'seminario', label: 'Seminário' },
  { value: 'outro', label: 'Outro' },
  { value: 'live', label: 'Live' },
  { value: 'webinar', label: 'Webinar' },
]

const TYPES = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'online', label: 'Online' },
  { value: 'hibrido', label: 'Híbrido' },
]

function generateSlug(title) {
  return title.toLowerCase()
    .replace(/[àáâäãå]/g, 'a').replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i').replace(/[òóôöõ]/g, 'o')
    .replace(/[ùúûü]/g, 'u').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const ORGANIZATION_KINDS = [
  { value: 'patrocinador', label: 'Patrocinadores' },
  { value: 'parceiro', label: 'Parceiros' },
  { value: 'apoio_institucional', label: 'Apoios Institucionais' },
]

export default function EventForm({ mode = 'create', initialData = null, lang = 'pt', inscriptionCount = 0, organizationOptions = [], organizationTiers = [] }) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [title, setTitle] = useState(initialData?.title || '')
  const [slug, setSlug] = useState(initialData?.slug || '')
  const [slugEdited, setSlugEdited] = useState(!!initialData?.slug)
  const [category, setCategory] = useState(initialData?.category || '')
  const [status, setStatus] = useState(initialData?.status || 'draft')
  const [featuredLangs, setFeaturedLangs] = useState(initialData?.featured_langs || [])
  // Destaque no Hero da homepage (migration 313) — separado de featured_langs.
  const [heroFeaturedLangs, setHeroFeaturedLangs] = useState(initialData?.hero_featured_langs || [])
  const [heroOrder, setHeroOrder] = useState(initialData?.hero_order ?? '')
  const [excerpt, setExcerpt] = useState(initialData?.excerpt || '')
  // Descrição longa em Markdown (corpo da página do evento) — migração 304.
  const [content, setContent] = useState(initialData?.content || '')
  const [date, setDate] = useState(initialData?.date || '')
  const [time, setTime] = useState(initialData?.time || '')
  const [endTime, setEndTime] = useState(initialData?.end_time || '')
  const [location, setLocation] = useState(initialData?.location || '')
  const [locationMapsUrl, setLocationMapsUrl] = useState(initialData?.location_maps_url || '')
  const [locationMapsEmbedUrl, setLocationMapsEmbedUrl] = useState(initialData?.location_maps_embed_url || '')
  const [type, setType] = useState(initialData?.type || '')
  const [capacity, setCapacity] = useState(initialData?.capacity ?? '')
  const [semLimite, setSemLimite] = useState(initialData ? initialData.capacity == null : false)
  const [registrationLink, setRegistrationLink] = useState(initialData?.registration_link || '')
  // Campos de evento online (fundidos das lives — migração 159)
  const [platform, setPlatform] = useState(initialData?.platform || '')
  const [accessLink, setAccessLink] = useState(initialData?.access_link || '')
  const [meetingId, setMeetingId] = useState(initialData?.meeting_id || '')
  const [password, setPassword] = useState(initialData?.password || '')
  const [materials, setMaterials] = useState(initialData?.materials || '')
  const [topic, setTopic] = useState(initialData?.topic || '')
  const [registrationEnabled, setRegistrationEnabled] = useState(initialData?.registration_enabled !== false)
  const [imageUrl, setImageUrl] = useState(initialData?.image_url || '')
  const [hosts, setHosts] = useState(initialData?.hosts || [])
  const [organizationIds, setOrganizationIds] = useState(initialData?.organization_ids || [])

  // Campos de template de certificado
  const [certificadoCor, setCertificadoCor] = useState(initialData?.certificado_cor || '#00493A')
  const [certificadoTexto, setCertificadoTexto] = useState(
    initialData?.certificado_texto || 'Certificamos que o participante concluiu com aproveitamento.'
  )
  const [certificadoLogoUrl, setCertificadoLogoUrl] = useState(initialData?.certificado_logo_url || '')
  const [certificadoCargaHoraria, setCertificadoCargaHoraria] = useState(initialData?.certificado_carga_horaria || '')
  const [assinante1Nome, setAssinante1Nome] = useState(initialData?.certificado_assinante_1_nome || 'Conheça Farmácia')
  const [assinante1Cargo, setAssinante1Cargo] = useState(initialData?.certificado_assinante_1_cargo || 'Conheça Farmácia')
  const [assinante2Nome, setAssinante2Nome] = useState(initialData?.certificado_assinante_2_nome || '')
  const [assinante2Cargo, setAssinante2Cargo] = useState(initialData?.certificado_assinante_2_cargo || 'Ordem dos Farmacêuticos')

  const handleTitleChange = useCallback((value) => {
    setTitle(value)
    if (!slugEdited) setSlug(generateSlug(value))
  }, [slugEdited])

  const handleSlugChange = useCallback((value) => {
    setSlug(value)
    setSlugEdited(true)
  }, [])

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault()
    setError('')

    const capacidadeNum = semLimite ? null : Number(capacity)
    const reduzirAbaixo =
      mode === 'edit' &&
      !semLimite &&
      capacity !== '' &&
      Number.isInteger(capacidadeNum) &&
      capacidadeNum < inscriptionCount

    if (reduzirAbaixo) {
      const confirmou = window.confirm(
        `Há ${inscriptionCount} inscritos. Reduzir para ${capacidadeNum} fecha o evento e mantém todas as inscrições. Continuar?`
      )
      if (!confirmou) return
    }

    setSaving(true)

    const categoryLabel = CATEGORIES.find(c => c.value === category)?.label || category

    const formData = {
      title, slug, category, category_label: categoryLabel, status, featured_langs: featuredLangs,
      hero_featured_langs: heroFeaturedLangs, hero_order: heroOrder,
      excerpt, content, date, time, end_time: endTime, location, location_maps_url: locationMapsUrl,
      location_maps_embed_url: locationMapsEmbedUrl, type, capacity: semLimite ? '' : capacity,
      expected_updated_at: initialData?.updated_at || null,
      registration_link: registrationLink, image_url: imageUrl, hosts,
      organization_ids: organizationIds,
      // Campos de evento online
      platform, access_link: accessLink, meeting_id: meetingId, password,
      materials, topic, registration_enabled: registrationEnabled,
      // Campos de certificado
      certificado_cor: certificadoCor,
      certificado_texto: certificadoTexto,
      certificado_logo_url: certificadoLogoUrl || null,
      certificado_carga_horaria: certificadoCargaHoraria || null,
      certificado_assinante_1_nome: assinante1Nome,
      certificado_assinante_1_cargo: assinante1Cargo,
      certificado_assinante_2_nome: assinante2Nome || null,
      certificado_assinante_2_cargo: assinante2Cargo || null,
    }

    try {
      const result = mode === 'edit' && initialData?.id
        ? await updateEvent(initialData.id, formData, {
            forceCapacity: reduzirAbaixo,
            expectedUpdatedAt: initialData?.updated_at || null,
          })
        : await createEvent(formData)

      if (result.success) {
        router.push(`/${lang}/admin/eventos`)
      } else {
        setError(result.error)
      }
    } catch {
      setError('Erro ao salvar evento.')
    } finally {
      setSaving(false)
    }
  }, [title, slug, category, status, featuredLangs, heroFeaturedLangs, heroOrder, excerpt, content, date, time, endTime,
    location, locationMapsUrl, locationMapsEmbedUrl, type, capacity, semLimite, inscriptionCount, registrationLink,
    platform, accessLink, meetingId, password, materials, topic, registrationEnabled,
    imageUrl, hosts, organizationIds,
    certificadoCor, certificadoTexto, certificadoLogoUrl, certificadoCargaHoraria,
    assinante1Nome, assinante1Cargo, assinante2Nome, assinante2Cargo,
    mode, initialData, router, lang])

  return (
    <form onSubmit={handleSubmit} className="admin-card admin-form">
      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label>Título</label>
          <input type="text" value={title} onChange={(e) => handleTitleChange(e.target.value)}
            required className="admin-input" placeholder="Título do evento" />
        </div>
        <div className="admin-form-group">
          <label>Slug</label>
          <input type="text" value={slug} onChange={(e) => handleSlugChange(e.target.value)}
            required className="admin-input" placeholder="nome-do-evento" />
        </div>
        <div className="admin-form-group">
          <label>Categoria</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} required className="admin-input">
            <option value="">Selecione...</option>
            {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div className="admin-form-group">
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} required className="admin-input">
            <option value="draft">Rascunho</option>
            <option value="published">Publicado</option>
          </select>
        </div>
      </div>

      <div className="admin-form-group">
        <label className="admin-checkbox-label">
          <span style={{ marginRight: '0.5rem', fontWeight: 500 }}>Destacar na página principal:</span>
        </label>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={featuredLangs.includes('pt')}
              onChange={(e) => {
                const next = new Set(featuredLangs)
                if (e.target.checked) next.add('pt')
                else next.delete('pt')
                setFeaturedLangs([...next])
              }}
            />
            <span>PT</span>
          </label>
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={featuredLangs.includes('en')}
              onChange={(e) => {
                const next = new Set(featuredLangs)
                if (e.target.checked) next.add('en')
                else next.delete('en')
                setFeaturedLangs([...next])
              }}
            />
            <span>EN</span>
          </label>
        </div>
      </div>

      <div className="admin-form-group">
        <label className="admin-checkbox-label">
          <span style={{ marginRight: '0.5rem', fontWeight: 500 }}>Destaque no Hero (topo da página inicial):</span>
        </label>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={heroFeaturedLangs.includes('pt')}
              onChange={(e) => {
                const next = new Set(heroFeaturedLangs)
                if (e.target.checked) next.add('pt')
                else next.delete('pt')
                setHeroFeaturedLangs([...next])
              }}
            />
            <span>PT</span>
          </label>
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={heroFeaturedLangs.includes('en')}
              onChange={(e) => {
                const next = new Set(heroFeaturedLangs)
                if (e.target.checked) next.add('en')
                else next.delete('en')
                setHeroFeaturedLangs([...next])
              }}
            />
            <span>EN</span>
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span>Ordem no Hero:</span>
            <input
              type="number"
              value={heroOrder}
              onChange={(e) => setHeroOrder(e.target.value)}
              className="admin-input"
              style={{ width: 90 }}
              step={1}
              placeholder="—"
            />
          </label>
        </div>
        <small className="admin-field-hint" style={{ display: 'block', marginTop: 4, color: 'var(--admin-text-muted)', fontSize: 12 }}>
          O evento aparece no carrossel do topo da homepage (1.º slide) até ao dia seguinte à data do evento. Ordem numérica: menor aparece primeiro (vazio = fim). Sem eventos no Hero, a homepage mostra o Hero normal.
        </small>
      </div>

      <div className="admin-form-group">
        <label>Resumo/Excerto</label>
        <textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)}
          className="admin-textarea" style={{ minHeight: 100 }} placeholder="Breve resumo do evento" />
        <small className="admin-field-hint" style={{ display: 'block', marginTop: 4, color: 'var(--admin-text-muted)', fontSize: 12 }}>
          Texto curto e sem formatação — é o que aparece nos cartões, na listagem e na descrição para a pesquisa (Google).
        </small>
      </div>

      <div className="admin-form-group">
        <label>Descrição do evento</label>
        <MarkdownEditor
          value={content}
          onChange={setContent}
          placeholder={'Descrição completa do evento.\n\nDeixe uma linha em branco para separar parágrafos. Use **negrito**, *itálico*, ## subtítulos, listas com - e links com [texto](https://...).'}
        />
        <small className="admin-field-hint" style={{ display: 'block', marginTop: 4, color: 'var(--admin-text-muted)', fontSize: 12 }}>
          Corpo da página do evento, com formatação. Se ficar vazio, a página mostra o Resumo/Excerto.
        </small>
      </div>

      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label>Data</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            required className="admin-input" />
        </div>
        <div className="admin-form-group">
          <label>Hora de Início</label>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)}
            required className="admin-input" />
        </div>
        <div className="admin-form-group">
          <label>Hora de Fim</label>
          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)}
            className="admin-input" />
        </div>
        <div className="admin-form-group">
          <label>Local</label>
          <input type="text" value={location} onChange={(e) => setLocation(e.target.value)}
            className="admin-input" placeholder="Local do evento" />
        </div>
      </div>

      <div className="admin-form-group">
        <label>Link Google Maps (opcional)</label>
        <input type="url" value={locationMapsUrl} onChange={(e) => setLocationMapsUrl(e.target.value)}
          className="admin-input" placeholder="https://maps.app.goo.gl/... ou https://www.google.com/maps?q=..." />
        <small className="admin-field-hint" style={{ display: 'block', marginTop: 4, color: 'var(--admin-text-muted)', fontSize: 12 }}>
          Coloque aqui o link do Google Maps com a localização exata — os inscritos poderão abri-lo a partir da página do evento.
        </small>
      </div>

      <div className="admin-form-group">
        <label>Mapa embutido Google Maps (opcional)</label>
        <input type="url" value={locationMapsEmbedUrl} onChange={(e) => setLocationMapsEmbedUrl(e.target.value)}
          className="admin-input" placeholder="https://www.google.com/maps/embed?pb=..." />
        <small className="admin-field-hint" style={{ display: 'block', marginTop: 4, color: 'var(--admin-text-muted)', fontSize: 12 }}>
          Opcional — mostra um mapa interativo na página do evento. No Google Maps: <b>Partilhar → Incorporar um mapa</b> e copie o <code>src</code> do iframe (começa por <code>https://www.google.com/maps/embed?pb=...</code>).
        </small>
        {locationMapsEmbedUrl && (
          (() => {
            const isValidEmbed = /^https?:\/\/(www\.)?google\.(com|\w+)\/maps\/embed[^\s]*$/i.test(locationMapsEmbedUrl)
            return isValidEmbed ? (
              <div className="event-map-embed" style={{ marginTop: 12, maxWidth: 560 }}>
                <iframe
                  src={locationMapsEmbedUrl}
                  title="Pré-visualização do mapa"
                  width="100%"
                  height="240"
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <p className="admin-field-hint" style={{ marginTop: 8, color: '#b45309', fontSize: 12 }}>
                ⚠ O URL não parece um embed válido do Google Maps. Use <b>Partilhar → Incorporar um mapa</b> e copie o endereço que começa por <code>https://www.google.com/maps/embed?pb=...</code>
              </p>
            )
          })()
        )}
      </div>

      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label>Tipo</label>
          <select value={type} onChange={(e) => setType(e.target.value)} required className="admin-input">
            <option value="">Selecione...</option>
            {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="admin-form-group">
          <label>Capacidade</label>
          <input
            type="number"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            className="admin-input"
            placeholder="100"
            min={1}
            step={1}
            disabled={semLimite}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={semLimite}
              onChange={(e) => setSemLimite(e.target.checked)}
            />
            Sem limite de vagas
          </label>
          {mode === 'edit' && (
            <span style={{ display: 'block', marginTop: 6, fontSize: 12, color: '#6b7280' }}>
              {inscriptionCount} inscritos ·{' '}
              {semLimite
                ? 'vagas ilimitadas'
                : capacity !== ''
                  ? `${Math.max(Number(capacity) - inscriptionCount, 0)} vagas`
                  : 'sem capacidade definida'}
            </span>
          )}
          {mode === 'edit' && !semLimite && capacity !== '' && Number(capacity) < inscriptionCount && (
            <span style={{ display: 'block', marginTop: 6, fontSize: 12, color: '#b45309' }}>
              A capacidade é inferior ao número de inscritos. Ao guardar, o evento fica fechado.
            </span>
          )}
        </div>
        <div className="admin-form-group">
          <label>Link de Inscrição</label>
          <input type="url" value={registrationLink} onChange={(e) => setRegistrationLink(e.target.value)}
            className="admin-input" placeholder="https://..." />
        </div>
      </div>

      {/* Inscrições ativas */}
      <div className="admin-form-group" style={{ marginTop: 8 }}>
        <label className="admin-checkbox-label">
          <input
            type="checkbox"
            checked={registrationEnabled}
            onChange={(e) => setRegistrationEnabled(e.target.checked)}
          />
          <span>Inscrições ativas — mostrar botão "Inscrever-me" e vagas neste evento</span>
        </label>
        <small className="admin-field-hint" style={{ display: 'block', marginTop: 4, color: 'var(--admin-text-muted)', fontSize: 12 }}>
          Desliga para eventos sem inscrição (ex.: lives/webinars com acesso direto pelo link).
        </small>
      </div>

      {/* Evento online — campos da antiga secção Lives */}
      {type === 'online' && (
        <div style={{ marginTop: 24, marginBottom: 8, borderTop: '1px solid var(--admin-border)', paddingTop: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--admin-text)' }}>
            Acesso à transmissão (evento online)
          </h3>
          <div className="admin-form-grid">
            <div className="admin-form-group">
              <label>Plataforma</label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="admin-input">
                <option value="">Selecione...</option>
                <option value="Zoom">Zoom</option>
                <option value="Google Meet">Google Meet</option>
                <option value="YouTube">YouTube</option>
                <option value="Outra">Outra</option>
              </select>
            </div>
            <div className="admin-form-group">
              <label>Link de acesso</label>
              <input type="url" value={accessLink} onChange={(e) => setAccessLink(e.target.value)}
                className="admin-input" placeholder="https://..." />
            </div>
            <div className="admin-form-group">
              <label>ID da reunião (opcional)</label>
              <input type="text" value={meetingId} onChange={(e) => setMeetingId(e.target.value)}
                className="admin-input" placeholder="123 456 789" />
            </div>
            <div className="admin-form-group">
              <label>Palavra-passe (opcional)</label>
              <input type="text" value={password} onChange={(e) => setPassword(e.target.value)}
                className="admin-input" />
            </div>
          </div>
          <div className="admin-form-group">
            <label>Tópico (opcional)</label>
            <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)}
              className="admin-input" placeholder="Tema da transmissão" />
          </div>
          <div className="admin-form-group">
            <label>Materiais (opcional)</label>
            <textarea value={materials} onChange={(e) => setMaterials(e.target.value)}
              className="admin-textarea" style={{ minHeight: 70 }}
              placeholder="Links ou notas para os participantes" />
          </div>
        </div>
      )}

      <ImageUpload value={imageUrl} onChange={setImageUrl} bucket="event-images" folder="events" label="Imagem" />

      <HostEditor hosts={hosts} onChange={setHosts} />

      {/* ===== Patrocinadores, Parceiros e Apoios Institucionais ===== */}
      <div className="admin-form-group" style={{ marginTop: 24 }}>
        <label>Patrocinadores, Parceiros e Apoios Institucionais</label>
        <p className="admin-field-hint" style={{ margin: '0 0 12px', color: 'var(--admin-text-muted)', fontSize: 12 }}>
          Escolha as organizações que aparecem na página deste evento. Os dados de cada organização são geridos em{' '}
          <a href={`/${lang}/admin/organizacoes`} style={{ textDecoration: 'underline' }}>Organizações</a>{' '}
          e podem ser reutilizados em vários eventos.
        </p>
        {organizationOptions.length === 0 ? (
          <p className="admin-field-hint" style={{ color: 'var(--admin-text-muted)', fontSize: 13 }}>
            Ainda não há organizações criadas. Crie em <a href={`/${lang}/admin/organizacoes/new`} style={{ textDecoration: 'underline' }}>Organizações → Nova organização</a>.
          </p>
        ) : (
          ORGANIZATION_KINDS.map((kind) => {
            const options = organizationOptions.filter((org) => org.kind === kind.value)
            if (options.length === 0) return null
            return (
              <div key={kind.value} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--admin-text-muted)', marginBottom: 6 }}>
                  {kind.label}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {options.map((org) => {
                    const tier = organizationTiers.find((tier) => tier.id === org.tier_id)
                    const checked = organizationIds.includes(org.id)
                    return (
                      <label key={org.id} className="admin-checkbox-label">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setOrganizationIds((prev) => e.target.checked
                              ? [...prev, org.id]
                              : prev.filter((id) => id !== org.id))
                          }}
                        />
                        <span>
                          {org.name}
                          {tier ? <span style={{ color: 'var(--admin-text-muted)', marginLeft: 8, fontSize: 12 }}>{tier.name_pt}</span> : null}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* ===== Certificado de Participação ===== */}
      <div style={{ marginTop: 32, marginBottom: 16, borderTop: '1px solid var(--admin-border)', paddingTop: 24 }}>
        <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: 'var(--admin-text)' }}>
          Certificado de Participação
        </h3>
        <p style={{ fontSize: 13, color: 'var(--admin-text-muted)', marginBottom: 16 }}>
          Personalize o template do certificado para este evento.
        </p>

        <div className="admin-form-grid">
          <div className="admin-form-group">
            <label>Cor do certificado (hex)</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="color"
                value={certificadoCor}
                onChange={(e) => setCertificadoCor(e.target.value)}
                style={{ width: 40, height: 40, padding: 2, border: '1px solid var(--admin-border)', borderRadius: 6, cursor: 'pointer' }}
              />
              <input
                type="text"
                value={certificadoCor}
                onChange={(e) => setCertificadoCor(e.target.value)}
                className="admin-input"
                style={{ maxWidth: 120, fontFamily: 'monospace' }}
                placeholder="#00493A"
              />
            </div>
          </div>

          <div className="admin-form-group">
            <label>Logo URL (opcional)</label>
            <input
              type="url"
              value={certificadoLogoUrl}
              onChange={(e) => setCertificadoLogoUrl(e.target.value)}
              className="admin-input"
              placeholder="https://..."
            />
          </div>

          <div className="admin-form-group">
            <label>Carga horária (opcional)</label>
            <input
              type="text"
              value={certificadoCargaHoraria}
              onChange={(e) => setCertificadoCargaHoraria(e.target.value)}
              className="admin-input"
              placeholder="ex: 8 horas"
            />
          </div>
        </div>

        <div className="admin-form-group">
          <label>Texto do certificado</label>
          <textarea
            value={certificadoTexto}
            onChange={(e) => setCertificadoTexto(e.target.value)}
            className="admin-textarea"
            style={{ minHeight: 80 }}
            placeholder="Certificamos que o participante concluiu com aproveitamento."
          />
        </div>

        <div className="admin-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="admin-form-group">
            <label>Assinante 1 — Nome</label>
            <input
              type="text"
              value={assinante1Nome}
              onChange={(e) => setAssinante1Nome(e.target.value)}
              className="admin-input"
            />
          </div>
          <div className="admin-form-group">
            <label>Assinante 1 — Cargo</label>
            <input
              type="text"
              value={assinante1Cargo}
              onChange={(e) => setAssinante1Cargo(e.target.value)}
              className="admin-input"
            />
          </div>
          <div className="admin-form-group">
            <label>Assinante 2 — Nome (opcional)</label>
            <input
              type="text"
              value={assinante2Nome}
              onChange={(e) => setAssinante2Nome(e.target.value)}
              className="admin-input"
              placeholder="Deixe vazio para 1 assinante"
            />
          </div>
          <div className="admin-form-group">
            <label>Assinante 2 — Cargo (opcional)</label>
            <input
              type="text"
              value={assinante2Cargo}
              onChange={(e) => setAssinante2Cargo(e.target.value)}
              className="admin-input"
            />
          </div>
        </div>
      </div>

      {error && <div className="admin-error-message" style={{ display: 'block' }}>{error}</div>}

      <div className="admin-form-actions">
        <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
          <Save size={16} />
          {saving ? 'A guardar...' : mode === 'edit' ? 'Atualizar Evento' : 'Salvar Evento'}
        </button>
        <a href={`/${lang}/admin/eventos`} className="admin-btn admin-btn-secondary">
          <X size={16} /> Cancelar
        </a>
      </div>
    </form>
  )
}
