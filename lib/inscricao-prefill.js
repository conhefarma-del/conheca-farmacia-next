/**
 * Dados de inscrição da sessão, para pré-preencher os formulários públicos
 * (página de inscrição e popup de lista de espera na página do evento).
 *
 * Só pode ser importado por código de servidor. Sem sessão devolve
 * `{ hasSession: false, prefill: null }`; o formulário começa vazio.
 */
import { createClient } from '@/lib/supabase/server'

export async function getInscricaoPrefill() {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user?.email) return { hasSession: false, prefill: null }

    const meta = user.user_metadata || {}
    const dados = meta.inscricao || {}

    return {
      hasSession: true,
      prefill: {
        nome: dados.nome || meta.full_name || meta.display_name || '',
        email: user.email,
        telefone: dados.telefone || '',
        genero: dados.genero || '',
        faixa_etaria: dados.faixa_etaria || '',
        profissao: dados.profissao || '',
        nivel_escolaridade: dados.nivel_escolaridade || '',
      },
    }
  } catch {
    return { hasSession: false, prefill: null }
  }
}
