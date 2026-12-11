# Conta a partir da inscrição num evento

**Projecto:** `conheca-farmacia-NEXT`
**Data:** 2026-12-11
**Âmbito:** recomendação de conta a quem abre o formulário de inscrição sem sessão e regresso à inscrição depois de criar a conta.

---

## 1. Resumo

| Tema | Decisão |
|---|---|
| Onde aparece | `/pt/inscricao` e `/en/register`, quando há evento e as inscrições estão abertas |
| A quem aparece | Só a visitantes **sem sessão** — quem já entrou não vê nada |
| Formato | Modal centrado (folha em baixo no telemóvel), `role="dialog"`, fecho com Escape, fundo, X ou «Continuar sem conta» |
| Frequência | Uma vez por sessão do browser (`sessionStorage`, chave `cf_nudge_inscricao_<eventoId>`) |
| Bloqueia a inscrição? | Não. Fecha-se e o formulário continua utilizável |
| Link principal | `/{lang}/registo?next=<página de inscrição com eventoId>` |
| Depois de criar conta | Volta ao formulário do evento, com sessão e dados pré-preenchidos |
| Sem conta | A nota final explica que pode criar a conta mais tarde com o mesmo email e fica com o comprovativo |
| Texto | PT/EN em `public/i18n/*.json`, chaves `inscricao.nudge_*`; ícones `lucide-react` (sem emoji) |

---

## 2. Modal

**Ficheiro:** `components/pages/InscricaoContaNudge.jsx` (Client Component).

- Cabeçalho com ícone `UserPlus` num quadrado `bg-brand-accent/10` e título curto.
- Três vantagens, cada uma com ícone lucide: `CalendarCheck2` (gerir inscrições: confirmar presença, cancelar, sair da lista de espera), `FileCheck2` (bilhete e comprovativo PDF guardados na conta), `Bookmark` (guardados, anotações e progresso em qualquer dispositivo).
- CTA primário «Criar conta» (`ArrowRight`) e secundário «Continuar sem conta».
- Nota final: criar a conta depois, com o mesmo email da inscrição, dá acesso ao comprovativo.
- Durante a abertura, bloqueia o scroll do `body` e repõe-no ao fechar; leva `data-pdf-hide` para não entrar em impressões.

**Quem o acende:** `components/pages/InscricaoPageClient.jsx`

```js
// 800 ms depois de montar, só sem sessão e com evento
useEffect(() => {
  if (hasSession || !eventoId) return
  const key = `cf_nudge_inscricao_${eventoId}`
  try { if (sessionStorage.getItem(key)) return } catch {}
  const timer = setTimeout(() => setShowAccountNudge(true), 800)
  return () => clearTimeout(timer)
}, [hasSession, eventoId])
```

O modal só é renderizado no ramo do formulário — não aparece nas inscrições fechadas, sem evento, nem no ecrã de sucesso.

**Sessão:** as páginas do servidor calculam `hasSession` no mesmo bloco que monta o `prefill` (`user?.email` presente) e passam-na como prop em `app/[lang]/(public)/inscricao/page.js` e `app/[lang]/(public)/register/page.js`.

---

## 3. Volta à inscrição

```
/pt/inscricao?eventoId=…            (sem sessão)
        │  «Criar conta»
        ▼
/{lang}/registo?next=%2Fpt%2Finscricao%3FeventoId%3D…
        │  em www, o proxy.js desvia (308, search preservado)
        ▼
conta.conhecafarmacia.com/registar?next=…
        │  conta criada
        ├─ confirmação de email desligada → redirecciona já (data.session)
        └─ email de confirmação          → /auth/confirm?next=…
                                           (exchangeCodeForSession)
        ▼
/pt/inscricao?eventoId=…            (com sessão, formulário pré-preenchido)
```

- **Validação:** o `next` passa sempre por `safeNext()` (`lib/account-next.js`), que só aceita caminhos relativos e hosts `*.conhecafarmacia.com` — sem open redirect.
- **Página do site:** `app/[lang]/(public)/registo/page.js` passou a ler `next`, a mandar quem já tem sessão directamente para lá e a usar `confirmPath="/auth/confirm"` apenas quando há `next`. Sem `next`, o fluxo antigo (`/{lang}/conta-criada`) fica inalterado.
- **Formulário:** `components/auth/RegistoForm.jsx` inclui o `next` no `emailRedirectTo` (o cookie `cf-next` do Google só dura 10 minutos, insuficiente para uma confirmação por email) e, quando o `signUp` já devolve sessão, redirecciona no cliente sem esperar por email.
- **Google:** mantém o mecanismo existente — cookie `cf-next` + `/auth/confirm`, que lê o cookie quando não há `next` no URL.
- **Em www**, `/pt/registo` continua a ser desviado pelo `proxy.js` para `conta.*/registar`; essa página já aceitava `next`, por isso o fluxo principal não dependia de código novo — o que faltava era o `?next=` sobreviver ao email de confirmação.

---

## 4. Como testar

1. Janela anónima → `/pt/inscricao?eventoId=<id>`: o modal aparece ~1 s depois; fechar e recarregar não o traz de volta na mesma sessão.
2. «Criar conta» → termina em `conta.conhecafarmacia.com/registar?next=…`.
3. Criar conta e confirmar: deve aterrar em `/pt/inscricao?eventoId=<id>`, com nome/email/telefone pré-preenchidos e sem novo modal.
4. Repetir com Google (deve usar o cookie) e, se a confirmação de email estiver ligada, pelo link do email.
5. Voltar como visitante e escolher «Continuar sem conta»: inscrever-se normalmente e verificar o comprovativo.

---

## 5. Limites conhecidos

- O modal não volta a aparecer na mesma sessão; quem abrir noutra janela vê-o outra vez. Não há cookie persistente de propósito — não se insiste com quem já disse que não.
- O link de retorno depende de o `/auth/confirm` estar na allow list de redirects do Supabase com os hosts usados (`www` e `conta`). Os redirects com query string já são usados no projecto (competição), pelo que o wildcard existente cobre este caso.
- Quem cria a conta com um email **diferente** do da inscrição fica com conta mas a inscrição antiga não é ligada automaticamente — o texto do modal diz explicitamente «com o mesmo email».
