import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendViaBrevo } from "../_shared/brevo.ts";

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

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function template(nome: string, evento: string, data: string, lang: string) {
  const isEN = lang === "en";
  const eventosUrl = `${SITE_URL}/${isEN ? "en/events" : "pt/eventos"}`;

  const tagline = isEN
    ? "Excellence in Pharmaceutical Care"
    : "Excelência no Cuidado Farmacêutico";
  const intro = isEN
    ? `Your registration for the event below has been <strong>cancelled</strong> and your place has been released.`
    : `A sua inscrição no evento abaixo foi <strong>cancelada</strong> e a vaga foi libertada.`;
  const eventLabel = isEN ? "EVENT" : "EVENTO";
  const dateLabel = isEN ? "Event date" : "Data do evento";
  const help = isEN
    ? "If you did not request this cancellation, contact us immediately so we can check what happened."
    : "Se não pediu este cancelamento, contacte-nos imediatamente para verificarmos o que aconteceu.";
  const cta = isEN ? "See other events" : "Ver outros eventos";
  const contact = isEN
    ? "If you need help, talk to us:"
    : "Se precisar de ajuda, fale connosco:";
  const rights = isEN
    ? "© 2026 Conheça Farmácia. All rights reserved."
    : "© 2026 Conheça Farmácia. Todos os direitos reservados.";

  return `<!DOCTYPE html>
<html lang="${isEN ? "en" : "pt-PT"}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${isEN ? "Registration cancelled" : "Inscrição cancelada"} - Conheça Farmácia</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;">
  <tr>
    <td align="center" style="padding:40px 20px;">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.1);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#00493a 0%,#0a844f 100%);padding:40px 20px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:-0.5px;">Conheça Farmácia</h1>
            <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;font-weight:300;">${tagline}</p>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 30px;">
            <p style="margin:0 0 20px 0;font-size:16px;color:#333333;font-weight:600;">${isEN ? "Hello" : "Olá"} <strong>${escapeHtml(nome)}</strong>,</p>
            <p style="margin:0 0 24px 0;font-size:15px;color:#555555;line-height:1.6;">${intro}</p>

            <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9f9f9;border-left:4px solid #00493a;margin-bottom:24px;">
              <tr>
                <td style="padding:20px;">
                  <p style="margin:0 0 12px 0;font-weight:700;color:#00493a;font-size:14px;text-transform:uppercase;letter-spacing:0.5px;">${eventLabel}</p>
                  <p style="margin:0 0 12px 0;font-weight:600;font-size:16px;color:#333333;">${escapeHtml(evento)}</p>
                  <p style="margin:0;font-size:14px;color:#666666;">${dateLabel}: <strong>${escapeHtml(data)}</strong></p>
                </td>
              </tr>
            </table>

            <p style="margin:0 0 24px 0;font-size:15px;color:#555555;line-height:1.6;">${help}</p>

            <table width="100%" cellpadding="0" cellspacing="0" style="margin:32px 0;">
              <tr>
                <td align="center">
                  <a href="${eventosUrl}" style="display:inline-block;background-color:#00493a;color:#ffffff;padding:14px 32px;text-decoration:none;border-radius:6px;font-size:15px;font-weight:600;">${cta}</a>
                </td>
              </tr>
            </table>

            <p style="margin:32px 0 0 0;font-size:14px;color:#666666;line-height:1.6;border-top:1px solid #e0e0e0;padding-top:24px;">
              ${contact}
              <a href="mailto:contato@conhecafarmacia.com" style="color:#00493a;text-decoration:none;font-weight:600;">contato@conhecafarmacia.com</a>
              ·
              <a href="https://wa.me/244925696002" style="color:#00493a;text-decoration:none;font-weight:600;">+244 925 696 002</a>
            </p>
          </td>
        </tr>
        <tr>
          <td style="background-color:#f9f9f9;padding:24px 30px;border-top:1px solid #e0e0e0;text-align:center;">
            <p style="margin:0 0 12px 0;font-size:13px;color:#999999;"><strong style="color:#333333;">Conheça Farmácia</strong></p>
            <p style="margin:0 0 16px 0;font-size:12px;color:#999999;">${isEN ? "Knowledge that connects. Training that transforms. Health that evolves." : "Conhecimento que conecta. Formação que transforma. Saúde que evolui."}</p>
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="font-size:12px;">
                  <a href="https://www.facebook.com/conhecafarmacia" style="color:#0a844f;text-decoration:none;margin:0 12px;">Facebook</a>
                  <span style="color:#ddd;">•</span>
                  <a href="https://www.instagram.com/conhecafarmacia" style="color:#0a844f;text-decoration:none;margin:0 12px;">Instagram</a>
                  <span style="color:#ddd;">•</span>
                  <a href="https://www.linkedin.com/company/conhecafarmacia" style="color:#0a844f;text-decoration:none;margin:0 12px;">LinkedIn</a>
                </td>
              </tr>
            </table>
            <p style="margin:16px 0 0 0;font-size:11px;color:#bbb;">${rights}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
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
      .select("nome, email, status, created_at, evento:events(title, date)")
      .eq("id", inscriptionId)
      .maybeSingle();

    if (error || !row) {
      return new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers });
    }
    if (!EMAIL_REGEX.test(row.email) || row.email.length > 254) {
      return new Response(JSON.stringify({ error: "invalid_email" }), { status: 400, headers });
    }

    const dataEvento = row.evento?.date
      ? new Date(`${row.evento.date}T00:00:00`).toLocaleDateString(lang === "en" ? "en-GB" : "pt-PT", {
          day: "numeric", month: "long", year: "numeric",
        })
      : "";

    await sendViaBrevo({
      to: { email: row.email, name: row.nome },
      sender: "inscricao@conhecafarmacia.com",
      subject: lang === "en"
        ? "Registration cancelled - Conheça Farmácia"
        : "Inscrição cancelada - Conheça Farmácia",
      htmlContent: template(row.nome, row.evento?.title || "", dataEvento, lang),
      replyTo: "contato@conhecafarmacia.com",
      tags: ["cancellation", lang],
    });

    return new Response(JSON.stringify({ success: true }), { status: 200, headers });
  } catch (error) {
    console.error("send-cancellation-email error:", (error as Error).message);
    return new Response(JSON.stringify({ error: "internal_error" }), { status: 500, headers });
  }
});
