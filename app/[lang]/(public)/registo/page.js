import { redirect } from 'next/navigation'
import { loadTranslations, t, SUPPORTED_LANGS, DEFAULT_LANG } from '@/lib/i18n'
import { createClient } from '@/lib/supabase/server'
import { safeNext } from '@/lib/account-next'
import RegistoClient from '@/components/auth/RegistoForm'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { lang } = await params
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG
  const translations = loadTranslations(safeLang)
  const tFn = (key) => t(translations, key)

  return {
    title: `${tFn('auth.register_title') || 'Criar Conta'} | Conheça Farmácia`,
    description: tFn('auth.register_description') || 'Cria uma conta Conheça Farmácia',
    alternates: { languages: { pt: '/pt/registo', en: '/en/register' } },
    robots: { index: false, follow: true },
  }
}

export default async function RegistoPage({ params, searchParams }) {
  const { lang } = await params
  const { next } = await searchParams
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : DEFAULT_LANG

  // `?next=` só existe quando o fluxo tem de voltar a um sítio concreto (a
  // inscrição). Sem ele mantém-se o destino antigo (`/{lang}/conta-criada`).
  const nextUrl = typeof next === 'string' ? safeNext(next, null) : null

  if (nextUrl) {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) redirect(nextUrl)
  }

  return (
    <RegistoClient
      lang={safeLang}
      nextUrl={nextUrl}
      {...(nextUrl ? { confirmPath: '/auth/confirm' } : {})}
    />
  )
}
