// send-event-email — emails de presença e lista de espera.
//
// Contrato (chamado só pelo servidor Next, em `lib/email-evento.js`):
//
//   POST /functions/v1/send-event-email
//   x-internal-key: EDGE_INTERNAL_KEY
//   { kind: "rsvp_request" | "waitlist_promoted",
//     destinatarios: [{ id: string, token?: string }] }   // máx. 25
//
//   → 200 { sent_ids: string[], failed: number }
//
// Regras:
//   - O payload não leva emails: nome, email e dados do evento são lidos da
//     BD com service role. Um id desconhecido ou cancelado é ignorado.
//   - O token do link é gerado no Next (`lib/rsvp-token.js`) e chega aqui
//     pronto; a função não assina nada e não inventa links.
//   - Os links do email vão para a página com o token, SEM `?r=sim|nao`:
//     clientes de email pré-carregam GETs e uma acção destrutiva num GET
//     cancelaria inscrições sozinha. A resposta é sempre um POST na página.
//   - Um destinatário que falhe não impede os restantes. Nunca lança por
//     falha de envio: devolve-o em `failed`.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendViaBrevo } from "../_shared/brevo.ts";
import { hashEmail } from "../_shared/hash.ts";

const SITE_URL = "https://conhecafarmacia.com";
const INTERNAL_KEY = Deno.env.get("EDGE_INTERNAL_KEY");
const MAX_DESTINATARIOS = 25;

const ID_REGEX = /^(\d{1,18}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const TOKEN_REGEX = /^[A-Za-z0-9_.-]{16,512}$/;
const SHARE_CODE_REGEX = /^[0-9a-f]{32}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Kind = "rsvp_request" | "waitlist_promoted";

interface Destinatario {
  id: string;
  token?: string;
}

interface Evento {
  title: string;
  slug: string | null;
  date: string | null;
  time: string | null;
  location: string | null;
}

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin || SITE_URL,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-internal-key",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function igualSeguro(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** `YYYY-MM-DD` → «quinta-feira, 12 de dezembro de 2026». */
function dataLegivel(date: string | null): string {
  if (!date) return "";
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("pt-PT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function horaLegivel(time: string | null): string {
  if (!time) return "";
  return time.slice(0, 5);
}

function blocoEvento(evento: Evento, rodape?: string): string {
  const data = dataLegivel(evento.date);
  const hora = horaLegivel(evento.time);
  return `
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9f9f9;border-left:4px solid #00493a;margin-bottom:24px;">
              <tr>
                <td style="padding:20px;">
                  <p style="margin:0 0 12px 0;font-weight:700;color:#00493a;font-size:14px;text-transform:uppercase;letter-spacing:0.5px;">Evento</p>
                  <p style="margin:0 0 12px 0;font-weight:600;font-size:16px;color:#333333;">${escapeHtml(evento.title)}</p>
                  ${data ? `<p style="margin:0 0 6px 0;font-size:14px;color:#666666;">Data: <strong>${escapeHtml(data)}</strong></p>` : ""}
                  ${hora ? `<p style="margin:0 0 6px 0;font-size:14px;color:#666666;">Hora: <strong>${escapeHtml(hora)}</strong></p>` : ""}
                  ${evento.location ? `<p style="margin:0;font-size:14px;color:#666666;">Local: <strong>${escapeHtml(evento.location)}</strong></p>` : ""}
                  ${rodape ? `<p style="margin:12px 0 0 0;font-size:13px;color:#777777;">${rodape}</p>` : ""}
                </td>
              </tr>
            </table>`;
}

function moldura(tituloPagina: string, corpo: string): string {
  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(tituloPagina)} - Conheça Farmácia</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;">
  <tr>
    <td align="center" style="padding:40px 20px;">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.1);overflow:hidden;">
        <tr>
          <td style="background:linear-gradient(135deg,#00493a 0%,#0a844f 100%);padding:40px 20px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:28px;font-weight:700;letter-spacing:-0.5px;">Conheça Farmácia</h1>
            <p style="margin:8px 0 0 0;color:rgba(255,255,255,0.9);font-size:14px;font-weight:300;">Excelência no Cuidado Farmacêutico</p>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 30px;">
${corpo}
          </td>
        </tr>
        <tr>
          <td style="background-color:#f9f9f9;padding:24px 30px;border-top:1px solid #e0e0e0;text-align:center;">
            <p style="margin:0 0 12px 0;font-size:13px;color:#999999;"><strong style="color:#333333;">Conheça Farmácia</strong></p>
            <p style="margin:0 0 16px 0;font-size:12px;color:#999999;">Conhecimento que conecta. Formação que transforma. Saúde que evolui.</p>
            <p style="margin:0;font-size:12px;color:#999999;">
              <a href="mailto:contato@conhecafarmacia.com" style="color:#0a844f;text-decoration:none;">contato@conhecafarmacia.com</a>
              ·
              <a href="https://wa.me/244925696002" style="color:#0a844f;text-decoration:none;">+244 925 696 002</a>
            </p>
            <p style="margin:16px 0 0 0;font-size:11px;color:#bbbbbb;">© 2026 Conheça Farmácia. Todos os direitos reservados.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function templateRsvp(nome: string, evento: Evento, link: string): string {
  const corpo = `
            <p style="margin:0 0 20px 0;font-size:16px;color:#333333;font-weight:600;">Olá <strong>${escapeHtml(nome)}</strong>,</p>
            <p style="margin:0 0 24px 0;font-size:15px;color:#555555;line-height:1.6;">
              Falta pouco para o evento e precisamos de saber com quem contar. Confirme a sua presença:
            </p>
${blocoEvento(evento)}
            <table width="100%" cellpadding="0" cellspacing="0" style="margin:32px 0;">
              <tr>
                <td align="center">
                  <a href="${escapeHtml(link)}" style="display:inline-block;background-color:#00493a;color:#ffffff;padding:14px 32px;text-decoration:none;border-radius:6px;font-size:15px;font-weight:600;">Confirmar presença</a>
                </td>
              </tr>
            </table>
            <p style="margin:0 0 24px 0;font-size:14px;color:#666666;line-height:1.6;">
              Na página pode responder <strong>«Sim, vou»</strong> ou <strong>«Não posso»</strong>.
              Se não responder, o seu lugar fica reservado — mas quem avisa que não pode
              liberta a vaga para a lista de espera.
            </p>
            <p style="margin:24px 0 0 0;font-size:13px;color:#888888;line-height:1.6;border-top:1px solid #e0e0e0;padding-top:20px;">
              Se o botão não abrir, copie este endereço para o navegador:<br>
              <span style="word-break:break-all;color:#00493a;">${escapeHtml(link)}</span>
            </p>`;
  return moldura("Confirme a sua presença", corpo);
}

function templatePromovido(
  nome: string,
  evento: Evento,
  comprovativoUrl: string | null,
  eventoUrl: string | null,
): string {
  const botoes = [
    comprovativoUrl
      ? `<a href="${escapeHtml(comprovativoUrl)}" style="display:inline-block;background-color:#00493a;color:#ffffff;padding:14px 32px;text-decoration:none;border-radius:6px;font-size:15px;font-weight:600;margin:0 6px 10px 6px;">Ver comprovativo</a>`
      : "",
    eventoUrl
      ? `<a href="${escapeHtml(eventoUrl)}" style="display:inline-block;background-color:transparent;color:#00493a;border:2px solid #00493a;padding:12px 30px;text-decoration:none;border-radius:6px;font-size:15px;font-weight:600;margin:0 6px 10px 6px;">Ver evento</a>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  const corpo = `
            <p style="margin:0 0 20px 0;font-size:16px;color:#333333;font-weight:600;">Olá <strong>${escapeHtml(nome)}</strong>,</p>
            <p style="margin:0 0 24px 0;font-size:15px;color:#555555;line-height:1.6;">
              Abriu uma vaga no evento abaixo e, por estar em lista de espera, o seu lugar
              ficou <strong>confirmado</strong>. Não precisa de fazer nada.
            </p>
${blocoEvento(evento, "A sua inscrição passou de lista de espera para confirmada.")}
            ${
              botoes
                ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:32px 0;">
              <tr><td align="center">${botoes}</td></tr>
            </table>`
                : ""
            }
            <p style="margin:24px 0 0 0;font-size:14px;color:#666666;line-height:1.6;">
              Se entretanto já não puder comparecer, responda a este email ou fale connosco
              para libertarmos a vaga a quem está à espera.
            </p>`;
  return moldura("A sua vaga está confirmada", corpo);
}

function linkConfirmacao(token: string): string {
  return `${SITE_URL}/pt/confirmar-presenca?t=${encodeURIComponent(token)}`;
}

serve(async (req: Request) => {
  const headers = { "Content-Type": "application/json", ...corsHeaders(req.headers.get("origin")) };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers });
  }

  if (!igualSeguro(req.headers.get("x-internal-key"), INTERNAL_KEY ?? null)) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const kind = body.kind as Kind;
    if (kind !== "rsvp_request" && kind !== "waitlist_promoted") {
      return new Response(JSON.stringify({ error: "invalid_kind" }), { status: 400, headers });
    }

    const brutos = Array.isArray(body.destinatarios) ? body.destinatarios : [];
    if (brutos.length === 0 || brutos.length > MAX_DESTINATARIOS) {
      return new Response(JSON.stringify({ error: "invalid_destinatarios" }), { status: 400, headers });
    }

    const vistos = new Set<string>();
    const destinatarios: Destinatario[] = [];
    for (const item of brutos) {
      const id = String(item?.id ?? "");
      if (!ID_REGEX.test(id) || vistos.has(id)) continue;
      const token = typeof item?.token === "string" && TOKEN_REGEX.test(item.token)
        ? item.token
        : undefined;
      if (kind === "rsvp_request" && !token) continue;
      vistos.add(id);
      destinatarios.push({ id, token });
    }

    if (destinatarios.length === 0) {
      return new Response(JSON.stringify({ error: "no_valid_destinatarios" }), { status: 400, headers });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: rows, error } = await supabase
      .from("inscricoes")
      .select("id, nome, email, status, share_code, evento:events(title, slug, date, time, location)")
      .in("id", destinatarios.map((d) => d.id));

    if (error) {
      console.error("[send-event-email] query error", error.code);
      return new Response(JSON.stringify({ error: "db_error" }), { status: 500, headers });
    }

    const porId = new Map<string, any>();
    for (const row of rows || []) porId.set(String(row.id), row);

    const sentIds: string[] = [];
    let failed = 0;

    for (const destinatario of destinatarios) {
      const row = porId.get(destinatario.id);
      if (!row) {
        failed += 1;
        continue;
      }

      // Só inscrições confirmadas recebem estes emails. Uma linha que mudou
      // de estado entre o pedido e o envio é ignorada (não é erro).
      if (row.status !== "confirmada") continue;

      if (typeof row.email !== "string" || !EMAIL_REGEX.test(row.email) || row.email.length > 254) {
        failed += 1;
        continue;
      }

      const evento: Evento = {
        title: row.evento?.title || "Evento",
        slug: row.evento?.slug || null,
        date: row.evento?.date || null,
        time: row.evento?.time || null,
        location: row.evento?.location || null,
      };

      const eventoUrl = evento.slug ? `${SITE_URL}/pt/eventos/${evento.slug}` : null;
      const comprovativoUrl =
        typeof row.share_code === "string" && SHARE_CODE_REGEX.test(row.share_code)
          ? `${SITE_URL}/api/comprovativo/${destinatario.id}/pdf?code=${row.share_code}&lang=pt`
          : null;

      const htmlContent =
        kind === "rsvp_request"
          ? templateRsvp(row.nome, evento, linkConfirmacao(destinatario.token!))
          : templatePromovido(row.nome, evento, comprovativoUrl, eventoUrl);

      const subject =
        kind === "rsvp_request"
          ? "Confirme a sua presenca - Conheca Farmacia"
          : "Abriu uma vaga - a sua presenca esta confirmada";

      try {
        await sendViaBrevo({
          to: { email: row.email, name: row.nome || row.email },
          sender: "inscricao@conhecafarmacia.com",
          subject,
          htmlContent,
          replyTo: "contato@conhecafarmacia.com",
          tags: kind === "rsvp_request" ? ["rsvp_request"] : ["waitlist_promoted"],
        });
        sentIds.push(destinatario.id);
      } catch (err) {
        failed += 1;
        // Sem PII: só o id, o código do Brevo e o hash do email.
        console.error("[send-event-email] envio falhou", {
          kind,
          id: destinatario.id,
          emailHash: hashEmail(row.email),
          reason: (err as Error)?.message?.slice(0, 200) || "unknown",
        });
      }
    }

    return new Response(JSON.stringify({ sent_ids: sentIds, failed }), { status: 200, headers });
  } catch (error) {
    console.error("[send-event-email] erro inesperado", (error as Error)?.message?.slice(0, 300));
    return new Response(JSON.stringify({ error: "internal_error" }), { status: 500, headers });
  }
});
