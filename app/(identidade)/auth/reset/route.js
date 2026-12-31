import { completeAuthLink } from '@/lib/account-complete'

export const dynamic = 'force-dynamic'

/**
 * Destino do link de reposição de senha.
 *
 * Links novos (`token_hash`) abrem uma página com botão e só verificam no
 * POST; links antigos (`code`) trocam o código no GET. Depois de verificar,
 * a pessoa define a nova senha em `/perfil/seguranca`.
 */
const PAGE = {
  title: 'Repor a palavra-passe',
  description: 'Clica no botão para continuares e definires a nova palavra-passe da tua conta.',
  buttonLabel: 'Continuar para definir a palavra-passe',
}

export async function GET(request) {
  return completeAuthLink(request, '/perfil/seguranca', PAGE)
}

export async function POST(request) {
  return completeAuthLink(request, '/perfil/seguranca', PAGE)
}
