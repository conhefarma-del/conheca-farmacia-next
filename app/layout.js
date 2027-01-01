import { Suspense } from 'react'
import { headers } from 'next/headers'
import localFont from 'next/font/local'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import ThemeProvider from '@/components/providers/ThemeProvider'
import PageViewTracker from '@/components/content/PageViewTracker'
import '@bklit/ui/styles.css'
import '@/styles/globals.css'
// Chassi das páginas de conta — o mesmo ficheiro que o Localizador importa,
// para a conta ter uma só cara nos três hosts.
import '@/styles/conta.css'

// Fontes self-hosted (public/fonts). Antes vinham via next/font/google, o
// que fazia o build depender de um fetch a fonts.googleapis.com e falhava
// quando a rede do CI/ambiente bloqueava o pedido. Os mesmos ficheiros
// servem também o PDF do comprovativo (lib/pdf/buildPdf.js).
const inter = localFont({
  src: [
    { path: '../public/fonts/inter-latin-400-normal.woff', weight: '400', style: 'normal' },
    { path: '../public/fonts/inter-latin-500-normal.woff', weight: '500', style: 'normal' },
    { path: '../public/fonts/inter-latin-600-normal.woff', weight: '600', style: 'normal' },
    { path: '../public/fonts/inter-latin-700-normal.woff', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-inter',
  fallback: ['ui-sans-serif', 'system-ui', 'sans-serif'],
})

const fraunces = localFont({
  src: [
    { path: '../public/fonts/fraunces-latin-400-normal.woff', weight: '400', style: 'normal' },
    { path: '../public/fonts/fraunces-latin-600-normal.woff', weight: '600', style: 'normal' },
    { path: '../public/fonts/fraunces-latin-700-normal.woff', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-fraunces',
  fallback: ['Georgia', 'serif'],
})

export const metadata = {
  metadataBase: new URL('https://conhecafarmacia.com'),
  title: {
    default: 'Conheça Farmácia — Artigos, eventos e lives sobre saúde',
    template: '%s | Conheça Farmácia',
  },
  description:
    'Artigos, eventos e lives sobre saúde, farmácia e bem-estar em Angola. Conteúdo validado por profissionais de saúde, com inscrição online e newsletter gratuita.',
  openGraph: {
    title: 'Conheça Farmácia — Artigos, eventos e lives sobre saúde',
    description:
      'Artigos, eventos e lives sobre saúde, farmácia e bem-estar em Angola. Conteúdo validado por profissionais de saúde, com inscrição online e newsletter gratuita.',
    url: 'https://conhecafarmacia.com',
    siteName: 'Conheça Farmácia',
    locale: 'pt_PT',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Conheça Farmácia — Artigos, eventos e lives sobre saúde',
    description:
      'Artigos, eventos e lives sobre saúde, farmácia e bem-estar em Angola. Conteúdo validado por profissionais de saúde, com inscrição online e newsletter gratuita.',
  },
  icons: {
    icon: '/icon.png',
    apple: '/apple-icon.png',
  },
}

export default async function RootLayout({ children }) {
  const headersList = await headers()
  const lang = headersList.get('x-lang') || 'pt'
  // CSP nonce set by proxy.js on every request. Applied to the anti-
  // FOUC inline script so vercel.json's strict script-src (no
  // 'unsafe-inline') lets it through. Falls back to undefined on
  // routes the proxy does not match (which is fine — those routes
  // do not have CSP headers either).
  const nonce = headersList.get('x-csp-nonce') || undefined

  return (
    <html lang={lang} suppressHydrationWarning className={`${inter.variable} ${fraunces.variable}`}>
      <head>
        {/* Anti-FOUC: set dark class before hydration. The CSP nonce
            lets this inline script run under our strict Content-Security-
            Policy (proxy.js uses 'nonce-${nonce}' instead of
            'unsafe-inline' in script-src). Without the nonce, the CSP
            would block this script. O suppressHydrationWarning evita
            mismatch em dev (Turbopack) onde o proxy não corre. */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var c=document.cookie.split('; ').find(function(x){return x.indexOf('cf-theme=')===0});var t=c?c.slice(9):localStorage.getItem('theme');var s=matchMedia('(prefers-color-scheme:dark)').matches;var d=t==='dark'||(t!=='light'&&s);if(d)document.documentElement.classList.add('dark')}catch(e){}})()`,
          }}
        />
      </head>
      <body className={inter.className}>
        <ThemeProvider>
          <Suspense fallback={null}>
            <PageViewTracker />
          </Suspense>
          {children}
          <Analytics />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  )
}
