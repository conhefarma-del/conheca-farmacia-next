import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeNext } from '@/lib/account-next'

/**
 * Fecha uma ligação de e-mail (confirmação, reposição, troca de e-mail).
 *
 * Dois formatos de link:
 *
 *  - `token_hash` + `type` (formato novo dos templates): o Supabase manda o
 *    hash do token num parâmetro. A verificação é feita aqui com
 *    `verifyOtp`, sem depender do cookie PKCE do browser onde o pedido foi
 *    feito. Assim o link funciona noutro browser, telemóvel ou quando o
 *    e-mail é aberto numa app que não é a mesma onde se pediu.
 *
 *  - `code` (formato antigo, links já enviados e retorno do Google): troca o
 *    código PKCE por sessão no servidor. Só funciona no mesmo browser que
 *    iniciou o pedido; fica como compatibilidade.
 *
 * Os links `token_hash` abrem primeiro uma página com um botão (POST). Os
 * pré-visualizadores de links e os scanners de e-mail fazem GET: sem o
 * clique da pessoa, o token não é gasto antes de ela abrir a ligação.
 *
 * O destino (`next`) vem validado por `safeNext()`: este parâmetro atravessa
 * domínios e sem allow list era um open redirect.
 */

const OTP_TYPES = new Set([
  'signup',
  'email',
  'recovery',
  'email_change',
  'magiclink',
  'invite',
  'reauthentication',
])

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    if (char === '&') return '&amp;'
    if (char === '<') return '&lt;'
    if (char === '>') return '&gt;'
    if (char === '"') return '&quot;'
    return '&#39;'
  })
}

function redirectInvalid(url) {
  return NextResponse.redirect(new URL('/entrar?motivo=LINK_INVALIDO', url.origin))
}

function cookieNextFrom(request) {
  const rawCookie = request.cookies.get('cf-next')?.value
  if (!rawCookie) return null
  try {
    return decodeURIComponent(rawCookie)
  } catch {
    return null
  }
}

function continuePage({ action, title, description, buttonLabel, tokenHash, type, next }) {
  const html = `<!doctype html>
<html lang="pt">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>${escapeHtml(title)} — Conheça Farmácia</title>
</head>
<body style="margin:0;padding:0;background:#f9f9f9;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#002a32;">
  <main style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;">
    <section style="width:100%;max-width:420px;background:#ffffff;border:1px solid #dddddd;border-radius:16px;padding:34px 28px;text-align:center;box-sizing:border-box;">
      <img src="/logo/logo-principal-verde.png" alt="Conheça Farmácia" width="140" style="height:auto;margin:0 auto 22px;display:block;">
      <h1 style="margin:0 0 10px;font-size:24px;line-height:1.2;color:#002a32;">${escapeHtml(title)}</h1>
      <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:rgba(0,42,50,.7);">${escapeHtml(description)}</p>
      <form method="POST" action="${escapeHtml(action)}" style="margin:0;">
        <input type="hidden" name="token_hash" value="${escapeHtml(tokenHash)}">
        <input type="hidden" name="type" value="${escapeHtml(type)}">
        <input type="hidden" name="next" value="${escapeHtml(next)}">
        <button type="submit" style="width:100%;border:0;border-radius:12px;background:#0a844f;color:#ffffff;font-size:15px;font-weight:600;padding:13px 18px;cursor:pointer;font-family:inherit;">${escapeHtml(buttonLabel)}</button>
      </form>
      <p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:rgba(0,42,50,.45);">Conheça Farmácia — uma conta para o site e para o Localizador.</p>
    </section>
  </main>
</body>
</html>`

  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

/**
 * @param {Request} request
 * @param {string} fallbackNext  destino quando o link não traz `next`
 * @param {{ title: string, description: string, buttonLabel: string }} page
 *        textos da página intermédia dos links `token_hash`
 */
export async function completeAuthLink(request, fallbackNext, page) {
  const url = new URL(request.url)
  const method = request.method.toUpperCase()

  let form = null
  if (method === 'POST') {
    try {
      form = await request.formData()
    } catch {
      form = null
    }
  }

  const param = (name) => {
    const fromForm = form?.get(name)
    if (typeof fromForm === 'string' && fromForm) return fromForm
    return url.searchParams.get(name)
  }

  const tokenHash = param('token_hash')
  const otpType = param('type')
  const code = url.searchParams.get('code')
  const errorDescription =
    url.searchParams.get('error_description') || url.searchParams.get('error')

  const next = safeNext(
    param('next') || cookieNextFrom(request),
    fallbackNext,
  )

  if (errorDescription) {
    return redirectInvalid(url)
  }

  // Formato novo: token_hash + type. GET mostra a página; POST verifica.
  if (tokenHash) {
    if (!otpType || !OTP_TYPES.has(otpType)) {
      return redirectInvalid(url)
    }

    if (method !== 'POST') {
      return continuePage({
        action: url.pathname,
        title: page.title,
        description: page.description,
        buttonLabel: page.buttonLabel,
        tokenHash,
        type: otpType,
        next,
      })
    }

    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    })

    if (error) {
      console.error('[auth] token_hash verification failed', {
        type: otpType,
        code: error.code,
        status: error.status,
      })
      return redirectInvalid(url)
    }

    const response = NextResponse.redirect(new URL(next, url.origin), 303)
    response.cookies.delete('cf-next')
    return response
  }

  // Formato antigo (PKCE) e retorno do Google: troca o código no servidor.
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      console.error('[auth] code exchange failed', {
        code: error.code,
        status: error.status,
      })
      return redirectInvalid(url)
    }

    const response = NextResponse.redirect(new URL(next, url.origin), 303)
    response.cookies.delete('cf-next')
    return response
  }

  return redirectInvalid(url)
}
