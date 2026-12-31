import { completeAuthLink } from '@/lib/account-complete'

export const dynamic = 'force-dynamic'

/**
 * Destino dos links de confirmação de e-mail, troca de e-mail e do retorno do
 * Google.
 *
 * Links novos (`token_hash`) abrem uma página com botão e só verificam no
 * POST; o retorno do Google e links antigos (`code`) trocam o código no GET.
 * Sem `next` explícito, a conta abre no hub (`/perfil`).
 */
const PAGE = {
  title: 'Confirmar a conta',
  description: 'Clica no botão para confirmares a tua conta Conheça Farmácia.',
  buttonLabel: 'Confirmar a conta',
}

export async function GET(request) {
  return completeAuthLink(request, '/perfil', PAGE)
}

export async function POST(request) {
  return completeAuthLink(request, '/perfil', PAGE)
}
