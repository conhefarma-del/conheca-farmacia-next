'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Save, X } from 'lucide-react'
import ImageUpload from '@/components/admin/ImageUpload'
import { isValidHttpUrl } from '@/lib/security'
import { createOrganization, updateOrganization } from '@/lib/actions/organizations'

const KINDS = [
  { value: 'patrocinador', label: 'Patrocinador' },
  { value: 'parceiro', label: 'Parceiro' },
  { value: 'apoio_institucional', label: 'Apoio Institucional' },
]

export default function OrganizationForm({ mode = 'create', initialData = null, tiers = [], lang = 'pt' }) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [name, setName] = useState(initialData?.name || '')
  const [kind, setKind] = useState(initialData?.kind || 'patrocinador')
  const [tierId, setTierId] = useState(initialData?.tier_id || '')
  const [logoUrl, setLogoUrl] = useState(initialData?.logo_url || '')
  const [descriptionPt, setDescriptionPt] = useState(initialData?.description_pt || '')
  const [descriptionEn, setDescriptionEn] = useState(initialData?.description_en || '')
  const [websiteUrl, setWebsiteUrl] = useState(initialData?.website_url || '')
  const [instagramUrl, setInstagramUrl] = useState(initialData?.instagram_url || '')
  const [linkedinUrl, setLinkedinUrl] = useState(initialData?.linkedin_url || '')
  const [facebookUrl, setFacebookUrl] = useState(initialData?.facebook_url || '')

  const kindTiers = tiers.filter((tier) => tier.kind === kind)

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('O nome é obrigatório.')
      return
    }
    const linkChecks = [
      ['Website', websiteUrl],
      ['Instagram', instagramUrl],
      ['LinkedIn', linkedinUrl],
      ['Facebook', facebookUrl],
    ]
    for (const [label, value] of linkChecks) {
      const trimmed = value.trim()
      if (trimmed && !isValidHttpUrl(trimmed)) {
        setError(`${label}: introduza um link válido que comece por http:// ou https://.`)
        return
      }
    }
    setSaving(true)
    const payload = {
      name,
      kind,
      tier_id: tierId,
      logo_url: logoUrl,
      description_pt: descriptionPt,
      description_en: descriptionEn,
      website_url: websiteUrl,
      instagram_url: instagramUrl,
      linkedin_url: linkedinUrl,
      facebook_url: facebookUrl,
    }
    try {
      const result = mode === 'edit' && initialData?.id
        ? await updateOrganization(initialData.id, payload)
        : await createOrganization(payload)
      if (result.success) {
        router.push(`/${lang}/admin/organizacoes`)
      } else {
        setError(result.error || 'Erro ao guardar organização.')
      }
    } catch {
      setError('Erro ao guardar organização.')
    } finally {
      setSaving(false)
    }
  }, [name, kind, tierId, logoUrl, descriptionPt, descriptionEn, websiteUrl, instagramUrl,
    linkedinUrl, facebookUrl, mode, initialData, router, lang])

  return (
    <form onSubmit={handleSubmit} className="admin-card admin-form">
      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label>Nome</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="admin-input"
            placeholder="Nome da organização"
          />
        </div>
        <div className="admin-form-group">
          <label>Tipo</label>
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value)
              setTierId('')
            }}
            className="admin-input"
          >
            {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </div>
        <div className="admin-form-group">
          <label>Nível de destaque (opcional)</label>
          <select
            value={tierId || ''}
            onChange={(e) => setTierId(e.target.value)}
            className="admin-input"
          >
            <option value="">Sem nível</option>
            {kindTiers.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.name_pt} (posição {tier.position})
              </option>
            ))}
          </select>
          <small className="admin-field-hint" style={{ display: 'block', marginTop: 4, color: 'var(--admin-text-muted)', fontSize: 12 }}>
            Os níveis são configurados na página Organizações.
          </small>
        </div>
        <div className="admin-form-group">
          <label>Website</label>
          <input
            type="url"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            className="admin-input"
            placeholder="https://..."
          />
        </div>
      </div>

      <ImageUpload
        value={logoUrl}
        onChange={setLogoUrl}
        bucket="event-images"
        folder="organizations"
        label="Logo"
      />

      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label>Descrição (PT)</label>
          <textarea
            value={descriptionPt}
            onChange={(e) => setDescriptionPt(e.target.value)}
            className="admin-textarea"
            style={{ minHeight: 110 }}
            placeholder="O que faz a organização, desde quando, porque apoia o evento..."
          />
        </div>
        <div className="admin-form-group">
          <label>Descrição (EN)</label>
          <textarea
            value={descriptionEn}
            onChange={(e) => setDescriptionEn(e.target.value)}
            className="admin-textarea"
            style={{ minHeight: 110 }}
            placeholder="English description (optional — falls back to PT)"
          />
        </div>
      </div>

      <div className="admin-form-grid">
        <div className="admin-form-group">
          <label>Instagram</label>
          <input
            type="url"
            value={instagramUrl}
            onChange={(e) => setInstagramUrl(e.target.value)}
            className="admin-input"
            placeholder="https://instagram.com/..."
          />
        </div>
        <div className="admin-form-group">
          <label>LinkedIn</label>
          <input
            type="url"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            className="admin-input"
            placeholder="https://linkedin.com/company/..."
          />
        </div>
        <div className="admin-form-group">
          <label>Facebook</label>
          <input
            type="url"
            value={facebookUrl}
            onChange={(e) => setFacebookUrl(e.target.value)}
            className="admin-input"
            placeholder="https://facebook.com/..."
          />
        </div>
      </div>

      {error && <div className="admin-error-message" style={{ display: 'block' }}>{error}</div>}

      <div className="admin-form-actions">
        <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
          <Save size={16} />
          {saving ? 'A guardar...' : mode === 'edit' ? 'Atualizar Organização' : 'Criar Organização'}
        </button>
        <a href={`/${lang}/admin/organizacoes`} className="admin-btn admin-btn-secondary">
          <X size={16} /> Cancelar
        </a>
      </div>
    </form>
  )
}
