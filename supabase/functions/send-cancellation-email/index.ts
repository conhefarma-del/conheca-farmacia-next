import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendViaBrevo } from "../_shared/brevo.ts";
import {
  CONTACTO,
  acoes,
  assuntoEmail,
  blocoEvento,
  botao,
  paragrafo,
  renderEmail,
  saudacao,
  type EventoEmail,
  type Lang,
} from "../_shared/email-template.ts";

const SITE_URL = "https://conhecafarmacia.com";
const INTERNAL_KEY = Deno.env.get("EDGE_INTERNAL_KEY");

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin || SITE_URL,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-internal-key",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Inscrição cancelada — PT/EN, moldura partilhada. */
function template(nome: string, evento: EventoEmail, lang: Lang): string {
  const en = lang === "en";
  const eventosUrl = `${SITE_URL}/${en ? "en/events" : "pt/eventos"}`;

  const body =
    saudacao(nome, lang) +
    paragrafo(
      en
        ? "Your registration for the event below has been <strong>cancelled</strong> and your place has been released."
        : "A sua inscrição no evento abaixo foi <strong>cancelada</strong> e a vaga foi libertada.",
    ) +
    blocoEvento(evento, lang) +
    paragrafo(
      en
        ? "If you did not request this cancellation, reply to this email or contact us — we will check what happened and restore your place if there are still seats available."
        : "Se não pediu este cancelamento, responda a este email ou fale connosco — verificamos o que aconteceu e repomos o seu lugar se ainda houver vagas.",
    ) +
    acoes(botao(en ? "See other events" : "Ver outros eventos", eventosUrl, "secundario"));

  return renderEmail({
    selo: en ? "Registration cancelled" : "Inscrição cancelada",
    evento,
    body,
    lang,
    motivo: en
      ? "You received this email because your registration for this event was cancelled."
      : "Recebeu este email porque a sua inscrição neste evento foi cancelada.",
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  const headers = { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) };

  try {
    if (!INTERNAL_KEY || req.headers.get("x-internal-key") !== INTERNAL_KEY) {
      return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers });
    }

    const body = await req.json().catch(() => ({}));
    const inscriptionId = String(body.inscription_id || "");
    const lang = body.lang === "en" ? "en" : "pt";

    if (!/^\d{1,18}$/.test(inscriptionId)) {
      return new Response(JSON.stringify({ error: "invalid_input" }), { status: 400, headers });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: row, error } = await supabase
      .from("inscricoes")
      .select("nome, email, status, created_at, evento:events(title, slug, date, time, location)")
      .eq("id", inscriptionId)
      .maybeSingle();

    if (error || !row) {
      return new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers });
    }
    if (!EMAIL_REGEX.test(row.email) || row.email.length > 254) {
      return new Response(JSON.stringify({ error: "invalid_email" }), { status: 400, headers });
    }

    const evento: EventoEmail = {
      title: row.evento?.title || "Evento",
      slug: row.evento?.slug || null,
      date: row.evento?.date || null,
      time: row.evento?.time || null,
      location: row.evento?.location || null,
    };

    await sendViaBrevo({
      to: { email: row.email, name: row.nome },
      sender: "inscricao@conhecafarmacia.com",
      subject: assuntoEmail(
        lang === "en" ? "Registration cancelled" : "Inscrição cancelada",
        evento.title,
      ),
      htmlContent: template(row.nome, evento, lang),
      replyTo: CONTACTO,
      tags: ["cancellation", lang],
    });

    return new Response(JSON.stringify({ success: true }), { status: 200, headers });
  } catch (error) {
    console.error("send-cancellation-email error:", (error as Error).message);
    return new Response(JSON.stringify({ error: "internal_error" }), { status: 500, headers });
  }
});
