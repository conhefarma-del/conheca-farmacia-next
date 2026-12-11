// send-event-email — emails de presença e lista de espera.
//
// Contrato (chamado só pelo servidor Next, em `lib/email-evento.js`):
//
//   POST /functions/v1/send-event-email
//   x-internal-key: EDGE_INTERNAL_KEY
//   { kind: "rsvp_request" | "waitlist_promoted" | "waitlist_joined",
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
import {
  CONTACTO,
  acoes,
  assuntoEmail,
  blocoEvento,
  botao,
  nota,
  paragrafo,
  renderEmail,
  saudacao,
} from "../_shared/email-template.ts";

const SITE_URL = "https://conhecafarmacia.com";
const INTERNAL_KEY = Deno.env.get("EDGE_INTERNAL_KEY");
const MAX_DESTINATARIOS = 25;

const ID_REGEX = /^(\d{1,18}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const TOKEN_REGEX = /^[A-Za-z0-9_.-]{16,512}$/;
const SHARE_CODE_REGEX = /^[0-9a-f]{32}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Kind = "rsvp_request" | "waitlist_promoted" | "waitlist_joined";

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

function igualSeguro(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Pedido de confirmação de presença. `link` já vem assinado do Next. */
function corpoRsvp(nome: string, evento: Evento, link: string): string {
  return (
    saudacao(nome, "pt") +
    paragrafo(
      "Falta pouco para o evento e precisamos de saber com quem contar. Confirme se vai poder estar presente — leva menos de dez segundos.",
    ) +
    blocoEvento(evento, "pt") +
    acoes(botao("Confirmar presença", link)) +
    paragrafo(
      'Se entretanto já não puder ir, abra a mesma página e responda <strong style="color:#04211A;">«Não posso»</strong>. A sua vaga passa para a primeira pessoa da lista de espera e o lugar não fica vazio.',
      true,
    )
  );
}

function templateRsvp(nome: string, evento: Evento, link: string): string {
  return renderEmail({
    selo: "Confirme a sua presença",
    evento,
    body: corpoRsvp(nome, evento, link),
    lang: "pt",
    motivo: `Recebeu este email porque está inscrito no ${evento.title}.`,
  });
}

function templatePromovido(
  nome: string,
  evento: Evento,
  comprovativoUrl: string | null,
  eventoUrl: string | null,
): string {
  const botoes = [
    comprovativoUrl ? botao("Ver comprovativo", comprovativoUrl) : "",
    eventoUrl ? botao("Página do evento", eventoUrl, comprovativoUrl ? "secundario" : "primario") : "",
  ].filter(Boolean).join(" ");

  const body =
    saudacao(nome, "pt") +
    paragrafo(
      "Abriu uma vaga e, por estar em lista de espera, o seu lugar ficou <strong>confirmado</strong>. Não precisa de fazer nada.",
    ) +
    blocoEvento(evento, "pt", "A sua inscrição passou de lista de espera para confirmada.") +
    (botoes ? acoes(botoes) : "") +
    nota(
      `Se entretanto já não puder comparecer, responda a este email ou diga-nos em <a href="${SITE_URL}/pt/confirmar-presenca" style="color:#027A5C;">confirmar-presenca</a> para libertarmos a vaga a quem está à espera.`,
    );

  return renderEmail({
    selo: "Vaga aberta",
    evento,
    body,
    lang: "pt",
    motivo: `Recebeu este email porque estava em lista de espera para o ${evento.title}.`,
  });
}

/** Confirmação de entrada na lista de espera. Informativo, sem acção. */
function templateNaEspera(nome: string, evento: Evento, eventoUrl: string | null): string {
  const body =
    saudacao(nome, "pt") +
    paragrafo(
      "O evento está completo, por isso o seu pedido ficou registado na <strong>lista de espera</strong>.",
    ) +
    blocoEvento(evento, "pt", "Não precisa de fazer nada agora.") +
    (eventoUrl ? acoes(botao("Página do evento", eventoUrl)) : "") +
    nota(
      "Se abrir uma vaga, o seu lugar fica confirmado automaticamente e avisamos por email. Se entretanto já não puder ir, responda a este email para sair da lista.",
    );

  return renderEmail({
    selo: "Lista de espera",
    evento,
    body,
    lang: "pt",
    motivo: `Recebeu este email porque entrou na lista de espera do ${evento.title}.`,
  });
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
    if (kind !== "rsvp_request" && kind !== "waitlist_promoted" && kind !== "waitlist_joined") {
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

      // Cada email exige o estado certo: pedido/promoção só para
      // confirmadas; confirmação da fila só para quem ainda está em espera.
      // Uma linha que mudou de estado entre o pedido e o envio é ignorada.
      const statusEsperado = kind === "waitlist_joined" ? "lista_espera" : "confirmada";
      if (row.status !== statusEsperado) continue;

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
          : kind === "waitlist_promoted"
            ? templatePromovido(row.nome, evento, comprovativoUrl, eventoUrl)
            : templateNaEspera(row.nome, evento, eventoUrl);

      const subject =
        kind === "rsvp_request"
          ? assuntoEmail("Confirme a sua presença", evento.title)
          : kind === "waitlist_promoted"
            ? assuntoEmail("Vaga aberta", evento.title)
            : assuntoEmail("Lista de espera", evento.title);

      try {
        await sendViaBrevo({
          to: { email: row.email, name: row.nome || row.email },
          sender: "inscricao@conhecafarmacia.com",
          subject,
          htmlContent,
          replyTo: CONTACTO,
          tags: [kind],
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
