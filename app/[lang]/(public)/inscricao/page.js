import { loadTranslations, t, SUPPORTED_LANGS, DEFAULT_LANG } from '@/lib/i18n'
import { getEventBySlug, getEventInscriptionCount } from '@/lib/api/events'
import { getTranslationByEntityId } from '@/lib/api/translations'
import { createClient } from '@/lib/supabase/server'
import InscricaoPageClient from '@/components/pages/InscricaoPageClient'

export const dynamic = 'force-dynamic'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function generateMetadata({ params, searchParams }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG
  const translations = loadTranslations(safeLang)
  const tFn = (key) => t(translations, key)

  return {
    title: `${tFn('inscricao.title')} | Conheça Farmácia`,
    description: tFn('inscricao.subtitle'),
    robots: { index: false, follow: true },
    alternates: { languages: { pt: '/pt/inscricao', en: '/en/register' } },
  }
}

export default async function InscricaoPage({ params, searchParams }) {
  const { lang } = await params
  const { eventoId, evento } = await searchParams
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG

  let event = null

  // Preferencial: ?eventoId=<UUID> (estável PT/EN, link canónico)
  if (eventoId && typeof eventoId === 'string' && UUID_REGEX.test(eventoId)) {
    try {
      const supabase = await createClient()
      const { data } = await supabase
        .from('events')
        .select('id, slug, title, date, time, location, capacity, is_archived, status, registration_enabled')
        .eq('id', eventoId)
        .eq('status', 'published')
        .eq('is_archived', false)
        .single()
      event = data
    } catch {}
  }

  // Fallback legacy: ?evento=<slug> (PT canónico, retro-compat com bookmarks antigos)
  if (!event && evento) {
    try {
      event = await getEventBySlug(evento, 'pt')
    } catch {}
  }

  // Inscrições fechadas no admin: mostrar o aviso à entrada em vez de um
  // formulário que o servidor recusa com `registration_closed`. O ramo do
  // `?evento=<slug>` já traz o campo normalizado por getEventBySlug.
  const registrationClosed =
    event != null &&
    (event.registration_enabled === false || event.registrationEnabled === false)

  // Resolve translated title for EN — UUID-stable via event_translations.
  // PT mantém o `event.title` directo.
  let translatedTitle = null
  if (event && safeLang === 'en') {
    try {
      const tr = await getTranslationByEntityId('event', event.id, 'en')
      translatedTitle = tr?.title || null
    } catch {}
  }
  const eventTitle = translatedTitle || event?.title || null

  let initialCount = 0
  if (event) {
    try {
      initialCount = await getEventInscriptionCount(event.id)
    } catch {}
  }

  // Quem tem sessão recebe o formulário pré-preenchido com os dados que
  // guardou na conta (`user_metadata.inscricao`). Visitantes entram vazios.
  let prefill = null
  let hasSession = false
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user?.email) {
      hasSession = true
      const meta = user.user_metadata || {}
      const dados = meta.inscricao || {}
      prefill = {
        nome: dados.nome || meta.full_name || meta.display_name || '',
        email: user.email,
        telefone: dados.telefone || '',
        genero: dados.genero || '',
        faixa_etaria: dados.faixa_etaria || '',
        profissao: dados.profissao || '',
        nivel_escolaridade: dados.nivel_escolaridade || '',
      }
    }
  } catch {}

  return (
    <InscricaoPageClient
      lang={safeLang}
      eventoId={event?.id || null}
      eventoSlug={event?.slug || null}
      eventTitle={eventTitle}
      eventDate={event?.date || null}
      eventTime={event?.time || null}
      eventLocation={event?.location || null}
      capacity={event?.capacity || null}
      initialInscriptionCount={initialCount}
      registrationClosed={registrationClosed}
      hasSession={hasSession}
      prefill={prefill}
    />
  )
}
