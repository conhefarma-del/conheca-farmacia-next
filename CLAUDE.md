# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Development Commands

```bash
# Dev server (http://localhost:3000)
npm run dev

# Production build (runs ISR guard first — see scripts/check-isr-dynamic-usage.mjs)
npm run build

# Start production server
npm run start

# Lint
npm run lint

# Format code
npm run format

# Vercel deploy (preview)
npx vercel

# Vercel deploy (production)
npx vercel --prod
```

`npm run build` runs `node scripts/check-isr-dynamic-usage.mjs && next build`. The ISR guard blocks any ISR page whose `generateMetadata` calls `cookies()` / `headers()` / `createClient()` (causes 500 `DYNAMIC_SERVER_USAGE` in production). Use `createAnonClient()` for public reads, or `export const dynamic = 'force-dynamic'`. Escape hatch: comment `isr-guard: allow <motivo>` in the first 10 lines of the page.

## Project Architecture

### Core Technologies

- **Framework**: Next.js 16.2.x (App Router, Turbopack)
- **React**: 19.2.4
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`) + CSS files in `styles/`
- **Backend**: Supabase (PostgreSQL, Auth, RLS, Edge Functions, Storage)
- **SSR**: `@supabase/ssr` for server-side rendering
- **Deploy**: Vercel
- **i18n**: Dynamic `[lang]` route segment (PT/EN) — labels + URL slugs (two layers, see below)
- **Fonts**: `next/font/local` from `public/fonts/*.woff` (Inter + Fraunces, self-hosted). CSS vars `--font-inter` / `--font-fraunces` (ver `app/layout.js` e `styles/globals.css`). **NÃO** usar `<link>` Google Fonts nem `next/font/google` (o build apanhava `fonts.googleapis.com` e falhava em CI). `@fontsource/*` continua em `package.json` mas o layout importa os `.woff` locais.
- **Motion/UI**: `framer-motion`, `gsap`, `lucide-react`
- **Content/PDF**: `marked` + `isomorphic-dompurify` + `sanitize-html`; `pdf-lib` + `@resvg/resvg-js` + `satori` + `qrcode` (comprovativo de inscrição PDF e certificado). `@resvg/resvg-js` está em `serverExternalPackages` no `next.config.mjs`.
- **Email**: Brevo API v3 via `supabase/functions/_shared/brevo.ts` (**denomailer/SES/Resend deprecated** 2026-06-18) — helper partilhado, error codes semânticos (`brevo_auth_error|brevo_bad_request|brevo_rate_limit|brevo_unavailable`), idempotency via `X-Request-Id`, retry 1× em 5xx, timeout 10s, telemetria `code + emailHash + requestId` sem PII. Headers RFC 8058 (`List-Unsubscribe` + `List-Unsubscribe-Post`) obrigatórios. From per tipo: `newsletter@/info@/inscricao@conhecafarmacia.com` (sender.name UTF-8 hardcoded "Conheça Farmácia"), Reply-To `contato@`. Env: `BREVO_API_KEY` (Secret). Edge Functions: `send-newsletter-email`, `send-inscription-email`, `send-event-email`, `send-cancellation-email`, `validate-inscription` (partilham `_shared/brevo.ts`, `email-template.ts`, `hash.ts`; exigem `EDGE_INTERNAL_KEY`).

### Hosts / Deploy Topology (proxy.js)

O mesmo projecto serve três hosts no domínio `conhecafarmacia.com`:

- **www / apex** — site de conteúdos (`/{lang}/...`) e `/{lang}/admin`
- **conta.conhecafarmacia.com** — área de conta (`/entrar`, `/registar`, `/recuperar`, `/auth/*`, `/perfil/*`) servida pelo route group `app/(identidade)`. Env: `NEXT_PUBLIC_ACCOUNT_ORIGIN`, `NEXT_PUBLIC_LOCALIZER_ORIGIN`, `NEXT_PUBLIC_COOKIE_DOMAIN`.
- **equipa.conhecafarmacia.com** — porta de entrada da equipa (`app/equipa`). Em www, `/equipa` redirecciona para lá; no host `equipa.*`, `/` reescreve para `/equipa`.

Em `localhost`/previews não há subdomínios: as rotas de conta são servidas localmente. O `proxy.js`:
1. **Host routing** — `equipa.*` e `conta.*` só servem as suas secções; o resto redirecciona 308 para www. Aliases de conta (`/registo`, `/esqueci-palavra-passe`, …) → rotas canónicas.
2. **Legacy redirects** — `/{lang}/entrar`, `/{lang}/registo`, `/{lang}/esqueci-palavra-passe`, `/{lang}/repor-palavra-passe`, `/{lang}/conta-criada` → conta.*. `/{lang}/register` NÃO é desviado (é a inscrição EN num evento).
3. **i18n slug canonicalisation** — `LANG_SECTION_SLUGS` redirecciona 308 um slug no idioma errado para o canónico (`/pt/medicines` → `/pt/medicamentos`). Evita 4 URLs por secção.
4. **Root redirect** `/` → `/pt`.
5. **CSP com nonce por pedido** (fonte única — `next.config.mjs` e `vercel.json` não definem CSP; headers do `next.config.mjs` cobrem frame/type/referrer/permissions/HSTS/COOP). O nonce vai no header `x-csp-nonce` e é aplicado ao script anti-FOUC em `app/layout.js`.
6. **Session refresh** via `createServerClient` + `getUser()` em `try/catch` (Supabase offline não derruba o site).
7. **Admin protection**:
   - `/{lang}/admin` (login): sessão + `admin_users.role in ADMIN_ROLES` → redirect `dashboard` se `aal2`, senão `/{lang}/admin/2fa`.
   - `/{lang}/admin/*`: sem sessão ou sem role de admin → redirect para `/{lang}/admin`.
8. **x-lang header** injetado para o root layout.

`lib/admin-roles.js` (`ADMIN_ROLES = ['admin', 'superadmin']`, módulo puro) é partilhado pelo proxy, servidor e cliente.

### Directory Structure
- Sempre restrinja buscas e comandos glob a subdirectórios específicos. Nunca use padrões genéricos como '**/*' na raiz do projecto.

```
├── app/
│   ├── layout.js                    # Root layout (html, body, localFont, ThemeProvider, globals.css + conta.css, Analytics, SpeedInsights, anti-FOUC script com nonce)
│   ├── page.js                      # Root redirect → /pt
│   ├── not-found.jsx                # Global 404
│   ├── robots.js / sitemap.js       # Dynamic robots.txt / sitemap.xml
│   ├── equipa/page.js               # Portal da equipa (host equipa.*)
│   ├── validar/page.js              # Validação de bilhete (QR)
│   ├── certificado/[token]/page.js  # Certificado de participação (token)
│   ├── (identidade)/                # Área de conta (host conta.*, sem [lang])
│   │   ├── (auth)/entrar|registar|recuperar/page.js
│   │   ├── auth/confirm|reset/route.js
│   │   └── perfil/{page,atividade,eventos,preferencias,privacidade,seguranca}/page.js
│   │       └── privacidade/exportar/route.js
│   ├── api/
│   │   ├── admin/inscricoes/export/route.js
│   │   ├── comprovativo/[id]/pdf/route.js
│   │   ├── cron/comparador-fontes/route.js
│   │   ├── events/[id]/capacity/route.js
│   │   └── revalidate/route.js      # Revalidação ISR por tag (REVALIDATE_SECRET)
│   ├── [lang]/
│   │   ├── layout.js                # LangProvider (translations de public/i18n)
│   │   ├── (conta)/perfil/{page,definicoes}/page.js   # Hub e definições do estudante
│   │   ├── (public)/                # Páginas públicas (Header/Footer)
│   │   │   ├── layout.js            # Client — AnimatedChrome (dynamic), drawer + utility bar state
│   │   │   ├── page.js              # Homepage
│   │   │   ├── artigos/[slug] | articles/[slug]     # Artigos (PT/EN mirrors)
│   │   │   ├── eventos/[slug] | events/[slug]       # Eventos (lives fundidas em eventos — migração 159; /lives redirecciona)
│   │   │   ├── medicamentos | medicines             # Listagem de medicamentos
│   │   │   ├── medicamento/[slug] | medicine/[slug] # Ficha do medicamento (farmacologia, metabolismo, relacionados)
│   │   │   ├── interacoes | interactions            # Interacções medicamentosas
│   │   │   ├── comparador | compare                 # Comparador de fármacos
│   │   │   ├── alvos/[slug]                         # Alvos terapêuticos
│   │   │   ├── guias/[slug] | guides/[slug]         # Guias de estudo (universidade/disciplina/curso)
│   │   │   ├── protocolos/[slug] | protocols/[slug] # Protocolos clínicos + quiz
│   │   │   ├── cientificos/[slug], cientificos/autores/[slug]  # Artigos científicos
│   │   │   ├── entrevistas/[slug], entrevistas/entrevistados/[slug]  # Entrevistas + perfis
│   │   │   ├── classes/[slug]                       # Turmas / classes
│   │   │   ├── quiz/[slug], praticar, flashcards/[slug], competicao/[code], competicao/amigos/*, guardados, anotacoes
│   │   │   ├── pesquisa | search, sobre | about, faq
│   │   │   ├── termos | terms, politica-privacidade | privacy-policy
│   │   │   ├── inscricao | register                 # Inscrição em evento
│   │   │   ├── confirmar-presenca, unsubscribe
│   │   │   └── conta-criada, entrar, registo, esqueci-palavra-passe, repor-palavra-passe (legacy → conta.*)
│   │   └── admin/                   # Admin (fora do layout público)
│   │       ├── page.js              # Login
│   │       ├── 2fa/page.js          # Desafio/enrollment TOTP
│   │       └── (protected)/         # Layout Server: getAdminSession + aal2 + AdminSidebarWrapper
│   │           ├── layout.js
│   │           ├── dashboard, artigos, eventos, newsletter, traducoes, definicoes
│   │           ├── alvos, alvos/drug-links
│   │           ├── cientificos (+ categorias), entrevistas (+ categorias), classes
│   │           ├── comparador, competicoes, conteudo-legal/{faq,politica-privacidade,termos}
│   │           ├── equipa, feedback, flashcards (+ decks/cards), guias, inscritos
│   │           ├── interacoes (+ dimensoes/farmacos/pares), media, organizacoes
│   │           ├── protocolos, quiz, schools, utilizadores
│   │           └── (formulários de fármacos vivem em components/admin: DrugForm, DrugAdminTable, etc.)
│
├── components/
│   ├── layout/                      # Header, Footer, UtilityBar, MobileDrawer, AnimatedChrome,
│   │                                #   GlassNavPill, AdminSidebar, AdminTopBar
│   ├── admin/                       # Admin-only (~100 ficheiros): ListPages, forms, AuthGuard,
│   │                                #   BilingualTabs, ConfirmModal, ImageUpload, MarkdownEditor,
│   │                                #   MediaLibraryModal, TwoFactor*, Drug/Interação/Comparador/Quiz/Flashcards/
│   │                                #   Guides/Protocols/Scientific/Interviews/Competition admin pages,
│   │                                #   AdminTable, AdminPagination, AdminPanels, KPIs, charts/
│   ├── account/                     # AccountShell, HubClient, SegurancaClient, PreferenciasPanel,
│   │                                #   AvatarEditor, InscriptionDetailsForm, EventPresenceActions, skeletons
│   ├── auth/                        # Componentes de autenticação da conta
│   ├── comparador/                  # ComparadorPageClient, ComparisonCards, TargetExplorer, Sources*
│   ├── guias/                       # Guide*Card, GuideSidebar
│   ├── interacoes/                  # InteracoesFaq, TargetLinks
│   ├── protocolos/                  # ProtocolCard, ProtocolQuiz, ProtocolSidebar, ProtocolStep
│   ├── medicamento/                 # PharmacologySection, MetabolismSection, RelatedDrugsSection
│   ├── faq/, privacy/, feedback/    # Páginas/componentes de suporte
│   ├── content/                     # ArticleContent, ViewCountTracker, WaitlistModal, CapacityBar,
│   │                                #   InterviewAudioPlayer, EventOrganizations, ShareSection, PageViewTracker...
│   ├── home/                        # HeroShowcase, HeroAnimated, FeaturedArticles/Events,
│   │                                #   StatsSection, ToolsShowcase
│   ├── pages/                       # Page-level composite clients (Artigos, Eventos, Quiz, Flashcards,
│   │                                #   Competicao, Entrevistas, Cientificos, Notas, Guardados, Pesquisa...)
│   ├── providers/                   # ThemeProvider, LangProvider
│   ├── i18n/                        # TranslationFallbackBanner
│   └── ui/                          # ArticleCard, EventCard, HeroSection, NewsletterSection/Form,
│                                    #   LanguageSwitcher, ThemeToggle, SaveButton/NotesDrawer, Breadcrumb,
│                                    #   FilterButtons, TemporalFilter, CompetitionLeaderboard, ScientificBanner
│
├── lib/
│   ├── supabase/
│   │   ├── server.js                # createClient() (Server Components, cookies)
│   │   ├── server-anon.js           # createAnonClient() — leituras públicas sem cookies (ISR-safe)
│   │   ├── client.js                # createBrowserClient()
│   │   ├── middleware.js            # Cliente do proxy
│   │   └── admin.js                 # createAdminClient() (Service Role) — nunca em Client Component
│   ├── api/                         # Fetchers públicos: analytics, articles, events, flashcards,
│   │                                #   inscription, interviews, lives, normalize, openalex, organizations,
│   │                                #   quiz, related-scientific, scientific-articles, search, translations
│   ├── actions/                     # Server Actions: account, alvos, auth, classes, comparador,
│   │                                #   competition, content, dashboard, equipa, feedback, flashcards,
│   │                                #   guides, inscricoes-rsvp, inscription, interacoes, legalContent,
│   │                                #   lists, medicamentos, newsletter, organizations, profile, protocolos,
│   │                                #   quiz, saved, scientific, settings, translation, utilizadores
│   ├── comparador/, quiz/, flashcards/, targets/, pdf/   # Lógica pura + testes (*.test.js)
│   ├── utils/                       # audio-embed, event-type, reference-links, slugify
│   ├── admin-guard.js               # getAdminSession() (sessão + role)
│   ├── admin-roles.js               # ADMIN_ROLES ['admin','superadmin'] — módulo puro
│   ├── account-urls.js, account-*.js, cookie-domain.js   # URLs/origens da conta e domínio de cookie
│   ├── i18n.js                      # Server-side i18n (loadTranslations, t, SUPPORTED_LANGS)
│   ├── i18n-routes.js               # PT↔EN URL slug mapping
│   ├── contexts.js                  # LangContext
│   ├── seo.js, security.js, sanitize.js, images.js, citation.js, csv.js, rsvp-token.js, validar.js, qr...
│   └── ...
│
├── hooks/                           # useAuth, useIdleTimeout, useAdminSessionTimeout, useTheme,
│                                    #   useCapacityPolling, useAnonymousSession
├── styles/                          # globals.css, conta.css, comparador.css, admin/admin.css
├── public/                          # Static assets: i18n/{pt,en}.json, fonts/*.woff, logos
├── supabase/                        # Migrations (0001…0316+) + Edge Functions (_shared/brevo.ts)
├── scripts/                         # check-isr-dynamic-usage.mjs (roda no build), preview-pdf, geradores
├── tests/                           # Testes Node (sample, supabase-connection, api/)
├── proxy.js                         # Hosts (www/conta/equipa), CSP nonce, auth, redirects, admin protection
├── next.config.mjs                  # Headers de segurança (sem CSP), redirects /lives → /eventos, serverExternalPackages
├── vercel.json                      # Security headers (sem CSP)
└── CLAUDE-Next.md                   # Lições aprendidas (Next.js específico, Lições 1–61+)
```

### Data Flow

1. **Server Components**: Fetch directly from Supabase via `lib/supabase/server.js` (or `server-anon.js` for public/ISR-safe reads)
2. **Server Actions**: Mutations via `lib/actions/` (create, update, delete, RSVP, quizzes, etc.)
3. **Client Components**: Use `createBrowserClient()` for real-time features
4. **Proxy**: Host routing, i18n canonicalisation, CSP nonce, session refresh, admin protection
5. **i18n — UI labels**: Server-side via `lib/i18n.js` + `public/i18n/*.json`
6. **i18n — URL slugs**: PT/EN mirrored directories. See `lib/i18n-routes.js` and `i18n Strategy` below

### Key Patterns

- **Server vs Client**: `'use server'` for actions, `'use client'` for interactive components
- **i18n (labels)**: `const dict = await getDictionary(lang)` in Server Components, `useLang()`/`useContext(LangContext)` in Client Components
- **i18n (URL)**: Use `getSectionHref(lang, 'artigos')` for static sections; `getLocalizedPath(pathname, newLang)` for dynamic pathnames. NEVER hardcode `/${lang}/artigos` — it won't reach the EN mirror
- **Dark Mode**: `html.dark` class, CSS variables, `ThemeProvider` in root layout, `cf-theme` cookie + localStorage
- **Admin**: Protected in 3 layers — proxy (session + role), `admin/(protected)/layout.js` (Server: `getAdminSession` + `aal2`), `AuthGuard` (client idle timeout 30 min)
- **Security Headers**: `next.config.mjs` + `vercel.json` for non-CSP headers; **CSP only in `proxy.js`** (per-request nonce). Never define CSP in `next.config.mjs`/`vercel.json` — it would override the nonce.
- **Public layout state**: Utility bar + header stacking state lives in `app/[lang]/(public)/layout.js` (Client). `AnimatedChrome` (utility bar + header + drawer, with framer-motion) is loaded via `next/dynamic`.
- **Supabase SSR clients**: 4 clients — `server.js` (Server Components, RSC cookies via `cookies()`), `server-anon.js` (`createAnonClient()` — public reads without cookies, safe for ISR), `client.js` (Browser), `middleware.js` (Proxy session refresh). `createAdminClient()` in `admin.js` (Service Role) — **never import in Client Component**
- **Fonts**: `next/font/local` from `public/fonts` in `app/layout.js` (`--font-inter`, `--font-fraunces`)
- **i18n route duplicates**: `PT_TO_EN` in `lib/i18n-routes.js` now includes `guias↔guides`, `protocolos↔protocols`, `interacoes↔interactions`, `medicamentos↔medicines`, `medicamento↔medicine`, `comparar↔compare`, `classes`, `termos↔terms`, `politica-privacidade↔privacy-policy`, `inscricao↔register`, `sobre↔about`, `pesquisa↔search`, `eventos↔events`, `artigos↔articles`. `lives` redirects to `eventos`/`events` (Next redirects, migration 159).

### i18n Strategy (Two Layers)

**Layer 1 — UI labels (server-side dictionary):**
- `public/i18n/{pt,en}.json` — loaded in `app/[lang]/layout.js`
- Server: `loadTranslations(lang)` (cached) → `t(translations, 'key.path')`
- Client: `useContext(LangContext)` → `t('key.path')`
- **NEVER pass `t` as prop from Server to Client Component** — functions don't cross the RSC boundary

**Layer 2 — URL slugs (mirrored directories):**
- PT and EN have separate physical directories: `artigos↔articles`, `eventos↔events`, `sobre↔about`, `pesquisa↔search`, `inscricao↔register`, `guias↔guides`, `protocolos↔protocols`, `interacoes↔interactions`, `medicamentos↔medicines`, `medicamento↔medicine`, `comparar↔compare`, `termos↔terms`, `politica-privacidade↔privacy-policy`
- Shared (single slug): `lives` (redirected), `unsubscribe`, `classes`, `alvos`, `cientificos`, `entrevistas`, `quiz`, `flashcards`, `competicao`, `praticar`, `guardados`, `anotacoes`, `faq`, `confirmar-presenca`
- `lib/i18n-routes.js` centralises the mapping. **NEVER swap only the `lang` segment by string replacement** — `/pt/artigos/foo` must go to `/en/articles/foo`, not `/en/artigos/foo` (404). Proxy `LANG_SECTION_SLUGS` canonicalises the reverse case.

```js
import { getSectionHref, getLocalizedPath } from '@/lib/i18n-routes'

// Static section
const href = getSectionHref(lang, 'artigos')  // /pt/artigos or /en/articles

// Dynamic pathname (LanguageSwitcher)
const next = getLocalizedPath('/pt/artigos/abc', 'en')  // /en/articles/abc
```

When adding a new PT section, create the EN mirror too (even if it re-exports PT at first). Add the entry to `PT_TO_EN` in `lib/i18n-routes.js` and to `LANG_SECTION_SLUGS` in `proxy.js`.

### Vercel Insights

`@vercel/analytics` + `@vercel/speed-insights` active in `app/layout.js` (inside `<ThemeProvider>`, after `{children}`). No extra env vars.

### Proxy (Next.js 16)

`proxy.js` (formerly `middleware.js`) handles:
1. **Host routing** (www / conta.* / equipa.*) + account aliases + legacy `/entrar` etc. redirects
2. **i18n slug canonicalisation** (`LANG_SECTION_SLUGS`) + root `/` → `/pt`
3. **CSP with per-request nonce** (header `x-csp-nonce`) + session refresh (`try/catch` so Supabase failures don't kill public routes)
4. **Admin protection**:
   - `/{lang}/admin`: authenticated + admin role → redirect to `dashboard` (aal2) or `2fa` (aal1)
   - `/{lang}/admin/*`: verify session + `admin_users.role in ADMIN_ROLES`; redirect to login if not
5. **x-lang header** for root layout

### Drawer State Pattern

The mobile drawer uses **callback lifting** — state lives in `PublicLayout` and is passed to `AnimatedChrome`:

```jsx
// app/[lang]/(public)/layout.js
const [drawerOpen, setDrawerOpen] = useState(false)
<AnimatedChrome drawerOpen={drawerOpen} onToggleDrawer={() => setDrawerOpen(o => !o)} onCloseDrawer={() => setDrawerOpen(false)} ... />
```

**NEVER** create a local `drawerOpen` state inside Header — that breaks the drawer.

### Image Upload

`ImageUpload` validates MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/gif`) and size (5MB) before upload. Uses canvas to compress (max 1200px width, quality 0.85). Upload to Supabase Storage with sanitized name (`replace(/[^a-zA-Z0-9._-]/g, '_')`).

### Auth & Security

- **Auth Guard**: `AuthGuard` wraps all protected admin routes; idle timeout 30 min (`useIdleTimeout`)
- **2FA**: TOTP in `definicoes/` + `/admin/2fa` — **enforced** (`aal2` required in `admin/(protected)/layout.js` and proxy redirect logic, 2026-06-15)
- **Admin session**: `getAdminSession()` in `lib/admin-guard.js` (session + role); `ADMIN_ROLES` in `lib/admin-roles.js`
- **RLS**: Row Level Security on all tables (admin AAL2 restrictive policies — migration 294)
- **XSS Protection**: `escapeHtml()` / DOMPurify / `sanitize-html`
- **CSP**: single source in `proxy.js` (`nonce-...` in `script-src`, no `unsafe-inline`/`unsafe-eval`). Only inline exception is the anti-FOUC script in `app/layout.js` with nonce.
- **Account subdomains**: `conta.*` and `equipa.*`; cookie domain from `lib/cookie-domain.js` (`NEXT_PUBLIC_COOKIE_DOMAIN` only in production)

### Server Action Error Pattern: Structured Codes + i18n

All Server Actions handling user input (public forms, mutations) follow this 3-layer pattern:

1. **Server Action** emits `throw new Error(JSON.stringify({ code, detail }))` via helper `throwCode(code, detail)`. **Never** `throw new Error('Mensagem genérica em PT')` — loses the semantic category.
2. **Telemetry**: before each throw, `logInscriptionError(code, ctx)` logs to Vercel logs with `code` + `emailHash` (not raw PII) + `ts`. `hashEmail()` is djb2 truncated 8-char hex.
3. **Client** does `JSON.parse(err.message)` in `catch`, maps `code` to `t('${feature}_error.codes.${code}')` with fallback `t('${feature}_error.message')`.

**Backward-compat**: keep `throw new Error('duplicate')` (legacy string) alongside `throwCode('duplicate', ...)`.

**i18n keys**: add a `${feature}_error.codes` block in `public/i18n/{pt,en}.json` with one entry per semantic code (separate from `${feature}_error.message`, the generic fallback).

**Canonical example**: `lib/actions/inscription.js` + `components/pages/InscricaoPageClient.jsx` + `public/i18n/{pt,en}.json` (`inscricao_error.codes`).

### Admin Role System (RBAC)

Simple 2-level hierarchy: `admin` (archive) + `superadmin` (archive + restore + hard delete + 2FA reset). `ADMIN_ROLES = ['admin', 'superadmin']` in `lib/admin-roles.js`. `currentUserRole` prop is passed from `page.js` (Server) to the ListPages (Client). Permissions enforced in 3 layers:

1. **Server Action** (`lib/actions/content.js`): `archive*/restore*/delete*` — superadmin only for restore + hard delete
2. **RLS Policy**: `FOR DELETE` restricted to superadmin; `FOR UPDATE` allows archive for admin
3. **UI** (`components/admin/{Artigos,Eventos,Lives}ListPage.jsx`): Archive (admin+) / Restore (superadmin only) / Eliminar (superadmin only); `<option value="archived">` filter

Canonical table (admin × operation) in `~/.openclaude/.../memory/user/admin-soft-hard-delete-restoration-matrix.md`. Migration `020b_archive_metadata.sql` added `is_archived`, `archived_at`, `archived_by` on `articles`/`events`/`lives` + audit logging.

### Database (Supabase migrations)

`supabase/migrations/` has ~304 migrations, latest `316_comparador.sql`. Highlights of recent areas: `295–307` inscrições/RSVP/waitlist/capacidade, `308–310` dashboard/entrevistas métricas/índices, `311` interacções detalhes, `312` rate limit inscrições, `313` hero featured, `314` event organizations, `315–316` comparador + seed. Never edit an applied migration; add a new numbered file.

### Email Edge Functions

`supabase/functions/`:
- `_shared/brevo.ts`, `_shared/email-template.ts`, `_shared/hash.ts`
- `send-newsletter-email`, `send-inscription-email`, `send-event-email`, `send-cancellation-email`, `validate-inscription`
- Internal calls need `EDGE_INTERNAL_KEY`; Brevo needs `BREVO_API_KEY` (Secret in Supabase).

### Environment Variables (`.env.local.example`)

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `TRANSLATION_DAILY_CHAR_LIMIT`, `ENABLE_CONTENT_I18N`, `EDGE_INTERNAL_KEY`, `REVALIDATE_SECRET`, `NEXT_PUBLIC_COOKIE_DOMAIN`, `NEXT_PUBLIC_ACCOUNT_ORIGIN`, `NEXT_PUBLIC_LOCATOR_ORIGIN`, `BREVO_API_KEY` (Edge secret).

## Lessons Learned

This file is the project entry point — it stays short and points to the details. Detailed patterns and historical bug fixes live in `CLAUDE-Next.md` and in `~/.openclaude/.../memory/` (working notes, private + team). As of 2026-09-18 (estado actualizado 2027-01-01):

- `CLAUDE-Next.md` — Next.js-specific lessons (Lições 1–61+: Supabase patterns, proxy.js, force-dynamic/ISR guard, OpenGraph, security helpers, Sentinela audit fixes, Admin Role UI, i18n full-stack, OpenRouter BYOK, rate limit RPC, CSP nonce, throwCode error mapping)
- Working notes (`memory/`): architectural decisions, Sentinela audit status, project-specific invariants (admin role matrix, email infrastructure, dev server patterns, parallel session rules, TDD/debugging workflows). Team-scoped memories live in `memory/team/` (currently empty — revalidate before using)
- **SEO audits & backlog** — `docs/security/audits/2026-06-15-seo-audit.md` (baseline Sprint 1) + `docs/security/audits/2026-06-15-seo-backlog.md` (Gaps 4, 8, 9, M2, M3 remanescentes)

When adding a new lesson, prefer memory over CLAUDE.md unless it's a project-wide invariant. Project-wide invariants (i18n URL mirrors + proxy canonicalisation, RBAC matrix, 2FA/aal2 enforcement, proxy.js auth + host routing, local fonts from `public/fonts`, Brevo email pipeline, CSP nonce only in proxy.js, ISR guard) stay in CLAUDE.md; everything else goes to memory.
