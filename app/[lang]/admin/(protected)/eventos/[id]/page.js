import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Users, Download } from 'lucide-react'
import EventForm from '@/components/admin/EventForm'
import BilingualTabs from '@/components/admin/BilingualTabs'
import { getTranslationByEntityId } from '@/lib/api/translations'
import { getOrganizationOptions } from '@/lib/actions/organizations'

export default async function EditEventPage({ params }) {
  const { lang, id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/${lang}/admin`)

  const { data: event } = await supabase
    .from('events')
    // Tem de trazer TUDO o que o EventForm lê de `initialData`: o que faltar
    // aqui aparece vazio no formulário e é gravado por cima com null/default
    // no primeiro «Guardar» (era o que apagava os links do Maps, o acesso
    // online e o template do certificado).
    .select('id, slug, title, excerpt, content, category, category_label, date, time, end_time, location, location_maps_url, location_maps_embed_url, type, capacity, registration_link, registration_enabled, image_url, hosts, status, featured, featured_langs, hero_featured_langs, hero_order, platform, access_link, meeting_id, password, materials, topic, certificado_cor, certificado_texto, certificado_logo_url, certificado_carga_horaria, certificado_assinante_1_nome, certificado_assinante_1_cargo, certificado_assinante_2_nome, certificado_assinante_2_cargo, updated_at')
    .eq('id', id)
    .single()

  if (!event) redirect(`/${lang}/admin/eventos`)

  // Número de inscrições confirmadas: o formulário mostra as vagas e avisa
  // antes de reduzir a capacidade abaixo deste valor.
  const { count: inscriptionCount } = await supabase
    .from('inscricoes')
    .select('id', { count: 'exact', head: true })
    .eq('evento_id', id)
    .eq('status', 'confirmada')

  // Organizações ligadas a este evento + opções para o formulário
  const [{ data: links }, { organizations, tiers }] = await Promise.all([
    supabase.from('event_organization_links').select('organization_id').eq('event_id', id),
    getOrganizationOptions(),
  ])
  const eventWithOrganizations = {
    ...event,
    organization_ids: (links || []).map((l) => l.organization_id),
  }

  // Carrega tradução EN (pode ser null) para o BilingualTabs
  const translation = await getTranslationByEntityId('event', id, 'en')

  return (
    <>
      <div className="admin-page-header has-action">
        <div>
          <h1 className="admin-page-title">Editar Evento</h1>
          <p className="admin-page-subtitle">{event.title}</p>
        </div>
        <div className="admin-page-actions">
          <Link href={`/${lang}/admin/inscritos?evento=${id}`} className="admin-btn admin-btn-secondary">
            <Users size={16} /> Ver inscritos
          </Link>
          <a href={`/api/admin/inscricoes/export?evento=${id}`} download className="admin-btn admin-btn-secondary">
            <Download size={16} /> Exportar CSV
          </a>
        </div>
      </div>
      <EventForm
        mode="edit"
        initialData={eventWithOrganizations}
        lang={lang}
        inscriptionCount={inscriptionCount || 0}
        organizationOptions={organizations}
        organizationTiers={tiers}
      />

      <section
        className="admin-section"
        style={{
          marginTop: '48px',
          padding: '24px',
          background: 'var(--admin-card-bg, #f9fafb)',
          borderRadius: '8px',
          border: '1px solid var(--admin-border, #e5e7eb)',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Tradução EN</h2>
        <BilingualTabs
          entityType="event"
          entityId={id}
          translation={translation}
          fields={[
            { key: 'title', label: 'Title' },
            { key: 'slug', label: 'Slug' },
            { key: 'excerpt', label: 'Excerpt', type: 'textarea', rows: 2 },
            { key: 'content', label: 'Descrição (EN)', type: 'textarea', multiline: true, rows: 10 },
            { key: 'type', label: 'Type' },
            { key: 'location', label: 'Location' },
            { key: 'hosts', label: 'Hosts' },
            { key: 'category_label', label: 'Category' },
            { key: 'meta_description', label: 'Meta description', type: 'textarea', rows: 2 },
          ]}
          lang={lang}
          ptHosts={event.hosts || []}
        />
      </section>
    </>
  )
}
