import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  CONTACTO,
  acoes,
  assuntoEmail,
  blocoEvento,
  botao,
  escapeHtml,
  nota,
  paragrafo,
  renderEmail,
  saudacao,
  type EventoEmail,
} from "../_shared/email-template.ts";

const SITE_URL = "https://conhecafarmacia.com";

type Lang = 'pt' | 'en';
function isLang(x: unknown): x is Lang { return x === 'pt' || x === 'en' }

// SEC (vistoria o-sentinela 2026-08-11): segredo partilhado com o servidor
// Next.js (Server Actions em lib/actions/inscription.js enviam este header).
// Sem ele, qualquer pessoa com a anon key (pública) podia enviar emails de
// confirmação ilimitados em nome da marca.
const INTERNAL_KEY = Deno.env.get("EDGE_INTERNAL_KEY");

// Defesa em profundidade — mesmo que o segredo vaze, limita o dano:
// máx. 3 emails/hora por destinatário (in-memory, por worker).
const RECIPIENT_RATE_MAX = 3;
const RECIPIENT_RATE_WINDOW_MS = 3600_000;
const recipientRate = new Map<string, { count: number; resetAt: number }>();

function checkRecipientRate(email: string): boolean {
  const now = Date.now();
  const entry = recipientRate.get(email);
  if (!entry || entry.resetAt < now) {
    recipientRate.set(email, { count: 1, resetAt: now + RECIPIENT_RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RECIPIENT_RATE_MAX) return false;
  entry.count += 1;
  return true;
}

/**
 * Email de inscrição confirmada — moldura partilhada em `_shared/email-template.ts`.
 * `unsubscribeUrl` só aparece quando o destinatário tem subscrição activa na
 * newsletter (mantém o comportamento anterior).
 */
function templateInscricao(
  nome: string,
  evento: EventoEmail,
  lang: Lang,
  unsubscribeUrl: string,
  pdfUrl?: string,
): string {
  const en = lang === "en";
  const eventoUrl = evento.slug
    ? `${SITE_URL}/${en ? "en/events" : "pt/eventos"}/${evento.slug}`
    : `${SITE_URL}/${en ? "en/events" : "pt/eventos"}`;

  const botoes = [
    pdfUrl ? botao(en ? "Download receipt (PDF)" : "Descarregar comprovativo (PDF)", pdfUrl) : "",
    botao(en ? "View event" : "Página do evento", eventoUrl, pdfUrl ? "secundario" : "primario"),
  ].filter(Boolean).join(" ");

  const body =
    saudacao(nome, lang) +
    paragrafo(
      en
        ? `Your registration for <strong style="color:#04211A;">${escapeHtml(evento.title)}</strong> is confirmed. Your place is reserved.`
        : `A sua inscrição no <strong style="color:#04211A;">${escapeHtml(evento.title)}</strong> está confirmada. O seu lugar ficou reservado.`,
    ) +
    blocoEvento(evento, lang) +
    acoes(botoes) +
    nota(
      pdfUrl
        ? (en
          ? "Keep the receipt — it is the document we ask for at the entrance. You can download it again from your account, under <em>Profile · Events</em>."
          : "Guarde o comprovativo — é o documento que apresentamos à entrada. Pode voltar a descarregá-lo na sua conta, em <em>Perfil · Eventos</em>.")
        : (en
          ? "Keep this email — it is your confirmation for the event."
          : "Guarde este email — é a sua confirmação para o evento."),
    );

  return renderEmail({
    selo: en ? "Registration confirmed" : "Inscrição confirmada",
    evento,
    body,
    lang,
    motivo: en
      ? `You received this email because you registered for ${evento.title}.`
      : `Recebeu este email porque se inscreveu no ${evento.title}.`,
    unsubscribeUrl,
  });
}


const ALLOWED_ORIGINS = [
  "https://conheca-farmacia-next.vercel.app",
  "https://conhecafarmacia.com",
  "http://localhost:3000",
];

function getCorsHeaders(requestOrigin: string | null): Record<string, string> {
  const origin = ALLOWED_ORIGINS.includes(requestOrigin || "")
    ? requestOrigin!
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  // SEC (vistoria o-sentinela 2026-08-11): exige o segredo partilhado.
  if (!INTERNAL_KEY || req.headers.get("x-internal-key") !== INTERNAL_KEY) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  try {
    const { email, nome, evento_slug, inscription_id, share_code, lang: rawLang } = await req.json();
    const lang: Lang = isLang(rawLang) ? rawLang : 'pt';

    if (!email || !nome || !evento_slug) {
      return new Response(
        JSON.stringify({ error: "Campos obrigatórios: email, nome, evento_slug" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Validação de input
    const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    const SLUG_REGEX = /^[a-zA-Z0-9\-_]+$/;

    if (typeof nome !== "string" || nome.length < 3 || nome.length > 255) {
      return new Response(JSON.stringify({ error: "Nome inválido" }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
    }
    if (typeof email !== "string" || !EMAIL_REGEX.test(email) || email.length > 254) {
      return new Response(JSON.stringify({ error: "Email inválido" }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
    }
    if (typeof evento_slug !== "string" || !SLUG_REGEX.test(evento_slug)) {
      return new Response(JSON.stringify({ error: "Slug inválido" }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
    }

    // Link opcional de download do comprovativo PDF (id + share_code).
    // Ambos têm de vir juntos e com formato válido — senão o link é
    // simplesmente omitido do email (o PDF continua acessível pela página
    // de sucesso e pelo admin). SHARE_CODE_RE = hex 32 (16 bytes, migração 253).
    // inscription_id aceita string OU número (normalizado) — callers antigos
    // podem enviar int8 como número; em qualquer falha de formato o link é
    // omitido, nunca quebra o envio do email.
    const SHARE_CODE_RE = /^[0-9a-f]{32}$/i;
    const ID_RE = /^\d{1,18}$/;
    const idStr = typeof inscription_id === "number" ? String(inscription_id) : inscription_id;
    let pdfUrl: string | undefined;
    if (
      typeof idStr === "string" && ID_RE.test(idStr) &&
      typeof share_code === "string" && SHARE_CODE_RE.test(share_code)
    ) {
      pdfUrl = `${SITE_URL}/api/comprovativo/${idStr}/pdf?code=${share_code}&lang=${lang}`;
    }

    // Defesa em profundidade: limite por destinatário (3/hora)
    if (!checkRecipientRate(email.toLowerCase().trim())) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } });
    }

    // Look up event name from BD
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: event } = await supabase
      .from("events")
      .select("title, slug, date, time, location")
      .eq("slug", evento_slug)
      .single();

    const eventoEmail: EventoEmail = {
      title: event?.title || evento_slug,
      slug: evento_slug,
      date: event?.date || null,
      time: event?.time || null,
      location: event?.location || null,
    };

    // Look up subscriber unsubscribe token
    const { data: subscriber } = await supabase
      .from("newsletter")
      .select("unsubscribe_token")
      .eq("email", email.toLowerCase().trim())
      .eq("status", "active")
      .single();

    const unsubscribeUrl = subscriber?.unsubscribe_token
      ? `${SITE_URL}/${lang}/unsubscribe?token=${subscriber.unsubscribe_token}`
      : `${SITE_URL}/${lang}/unsubscribe`;

    // Template bilingue: PT (default) / EN conforme `lang` recebido no body.
    const htmlContent = templateInscricao(nome, eventoEmail, lang, unsubscribeUrl, pdfUrl);

    // Subject com acentos: Brevo trata UTF-8 nos headers sem os codificar
    // como "=?utf-8?Q?..." (ao contrário do antigo stack denomailer/Amazon
    // SES, que produzia headers raw visíveis em Zoho). Helper envia subject
    // tal-qual em JSON; o gateway SMTP da Brevo aplica o encoding MIME
    // (RFC 2047) correctamente.
    const subject = assuntoEmail(
      lang === 'en' ? 'Registration Confirmation' : 'Confirmação de Inscrição',
      eventoEmail.title,
    );

    // Cabeçalhos antispam (RFC 8058) — Brevo propaga-os no payload JSON
    // e o gateway SMTP da Brevo adiciona-os ao header MIME final.
    const listUnsubscribeMailto = `mailto:${CONTACTO}?subject=unsubscribe&body=Por%20favor%2C%20remova-me%20da%20lista.`;
    const listUnsubscribeHeaders: Record<string, string> = {
      "List-Unsubscribe": `<${listUnsubscribeMailto}>, <${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };

    // Envio via Brevo API v3 (helper partilhado em _shared/brevo.ts).
    // Erros propagam com `code` semântico mapeado para i18n no client.
    const { sendViaBrevo } = await import("../_shared/brevo.ts");
    await sendViaBrevo({
      to: { email, name: nome },
      sender: "inscricao@conhecafarmacia.com",
      subject,
      htmlContent,
      replyTo: CONTACTO,
      headers: listUnsubscribeHeaders,
      tags: ["inscription", lang],
    });

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error) {
    const e = error as Error;
    console.error("send-inscription-email error:", e.message, e.stack);
    return new Response(
      JSON.stringify({ error: "Erro interno do servidor" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
