// Moldura única dos emails de eventos — identidade do Seminário Sinergia Clínica.
//
// Regras que este ficheiro garante (e que os templates antigos não garantiam):
//   - tabelas de 600px com estilos inline, sem <style> no head;
//   - o cabeçalho tem SEMPRE `background-color` sólido; o padrão é só
//     enriquecimento progressivo (o Outlook Classic ignora `background-image`
//     e fica o verde, com texto legível);
//   - o texto nunca está dentro de imagens (imagens bloqueadas não apagam a
//     mensagem; o logo tem `alt`);
//   - contraste AA: corpo #4A5A53, rótulos #027A5C, secundário #54635D.
//
// API: `renderEmail({ selo, evento, body })` e os blocos `saudacao`,
// `paragrafo`, `blocoEvento`, `botao`, `acoes`, `nota`.

export type Lang = "pt" | "en";

export interface EventoEmail {
  title: string;
  slug?: string | null;
  date?: string | null;
  time?: string | null;
  location?: string | null;
}

export const SITE_URL = "https://conhecafarmacia.com";

// Contacto público dos emails de eventos. É o mesmo endereço publicado nos
// Termos e na Política de Privacidade e no cartaz — `contato@` fica só como
// default histórico da Brevo para as outras mensagens.
export const CONTACTO = "geral@conhecafarmacia.com";
export const TELEFONE = "+244 925 696 002";
export const WHATSAPP_URL = "https://wa.me/244925696002";

const LOGO_URL = `${SITE_URL}/logo/logo-principal-branco.png`;
// Recorte 1080×540 (9.8 KB) feito para o cabeçalho. Em produção tem de ser um
// URL absoluto: clientes de email não resolvem caminhos relativos.
const PADRAO_URL = `${SITE_URL}/images/sinergia_2027/padrao-email-1080x540.jpg`;

const C = {
  deep: "#062A20",
  deepAlt: "#0B4334",
  mint: "#07DCA8",
  mintInk: "#027A5C",
  soft: "#F4FBF8",
  body: "#4A5A53",
  ink: "#04211A",
  muted: "#54635D",
  line: "#E3EAE7",
  white: "#FFFFFF",
} as const;

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const TEXTOS = {
  pt: {
    evento: "O evento",
    data: "Data",
    hora: "Hora",
    local: "Local",
    ajuda: "Precisa de ajuda?",
    inscricao: "Recebeu este email porque se inscreveu no evento.",
    direitos: "© 2027 Conheça Farmácia. Todos os direitos reservados.",
  },
  en: {
    evento: "The event",
    data: "Date",
    hora: "Time",
    local: "Location",
    ajuda: "Need help?",
    inscricao: "You received this email because you registered for the event.",
    direitos: "© 2027 Conheça Farmácia. All rights reserved.",
  },
} as const;

/**
 * Assunto «prefixo - título do evento». O título vem de `events.title`, por
 * isso remove quebras de linha (header injection) e limita o tamanho. A Brevo
 * aplica o encoding MIME (RFC 2047), por isso os acentos ficam tal-qual.
 */
export function assuntoEmail(prefixo: string, titulo: string | null | undefined): string {
  const limpar = (valor: unknown) =>
    String(valor ?? "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  const base = [limpar(prefixo), limpar(titulo)].filter(Boolean).join(" - ");
  return base.length <= 90 ? base : `${base.slice(0, 89).trimEnd()}…`;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** `YYYY-MM-DD` → «5 de fevereiro de 2027» / "5 February 2027". */
export function dataLegivel(date: string | null | undefined, lang: Lang = "pt"): string {
  if (!date) return "";
  const match = String(date).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(date);
  const [, ano, mes, dia] = match;
  try {
    return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "pt-PT", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia))));
  } catch {
    return String(date);
  }
}

/** "08:30:00" → "08:30". */
export function horaLegivel(time: string | null | undefined): string {
  const valor = String(time || "").trim();
  return /^\d{2}:\d{2}/.test(valor) ? valor.slice(0, 5) : valor;
}

/**
 * Título com a última palavra em menta — a assinatura do cartaz
 * («Sinergia **Clínica**»). Um título de uma só palavra fica todo branco.
 */
export function tituloComAcento(titulo: string): string {
  const seguro = escapeHtml(titulo).trim();
  if (!seguro) return "Conheça Farmácia";
  const posicao = seguro.lastIndexOf(" ");
  if (posicao <= 0) return seguro;
  return `${seguro.slice(0, posicao)} <span style="color:${C.mint}">${seguro.slice(posicao + 1)}</span>`;
}

export function saudacao(nome: string, lang: Lang = "pt"): string {
  const seguro = escapeHtml(nome).trim();
  const prefixo = lang === "en" ? "Hello" : "Olá";
  return `<p style="margin:0 0 14px;font-family:${FONT};font-size:16px;line-height:1.5;font-weight:600;color:${C.ink};">${prefixo}, ${seguro}.</p>`;
}

export function paragrafo(html: string, ultimo = false): string {
  return `<p style="margin:0 0 ${ultimo ? "26" : "18"}px;font-family:${FONT};font-size:15px;line-height:1.65;color:${C.body};">${html}</p>`;
}

/** Botão. `primario` verde sólido; `secundario` contorno. */
export function botao(texto: string, href: string, tipo: "primario" | "secundario" = "primario"): string {
  const base = `display:inline-block;font-family:${FONT};font-size:14px;font-weight:700;text-decoration:none;border-radius:4px;`;
  const estilo =
    tipo === "secundario"
      ? `${base}background-color:transparent;color:${C.deep};border:1.5px solid ${C.deep};padding:12.5px 24px;`
      : `${base}background-color:${C.deep};color:${C.white};padding:14px 26px;`;
  return `<a href="${escapeHtml(href)}" style="${estilo}">${escapeHtml(texto)}</a>`;
}

/** Linha de acções (um ou dois botões). */
export function acoes(html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:2px 0 26px;"><tr><td>${html}</td></tr></table>`;
}

/** Nota final, separada por uma linha fina. */
export function nota(html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px;border-top:1px solid ${C.line};"><tr><td style="padding-top:18px;font-family:${FONT};font-size:12.5px;line-height:1.65;color:${C.muted};">${html}</td></tr></table>`;
}

/** Caixa com os dados do evento. Campos vazios não são impressos. */
export function blocoEvento(
  evento: EventoEmail,
  lang: Lang = "pt",
  rodape?: string,
): string {
  const txt = TEXTOS[lang];
  const data = dataLegivel(evento.date, lang);
  const hora = horaLegivel(evento.time);

  const linha = (label: string, valor: string) =>
    valor
      ? `<div style="font-family:${FONT};font-size:13.5px;line-height:1.7;color:${C.body};">
           <span style="color:${C.muted};font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;">${label}</span>
           &nbsp;&nbsp;<strong style="color:${C.ink};font-weight:600;">${escapeHtml(valor)}</strong>
         </div>`
      : "";

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${C.soft};border-left:3px solid ${C.mint};margin:0 0 26px;">
    <tr>
      <td style="padding:20px 22px;">
        <div style="font-family:${FONT};font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:${C.mintInk};margin-bottom:8px;">${txt.evento}</div>
        <div style="font-family:${FONT};font-size:17px;line-height:1.35;font-weight:700;color:${C.deep};margin-bottom:12px;">${escapeHtml(evento.title)}</div>
        ${linha(txt.data, data)}
        ${linha(txt.hora, hora)}
        ${linha(txt.local, evento.location || "")}
        ${rodape ? `<div style="font-family:${FONT};font-size:12.5px;line-height:1.6;color:${C.mintInk};margin-top:10px;">${rodape}</div>` : ""}
      </td>
    </tr>
  </table>`;
}

function cabecalho(selo: string, evento: EventoEmail, lang: Lang): string {
  const data = dataLegivel(evento.date, lang);
  const local = String(evento.location || "").trim();
  const sub = [data, local].filter(Boolean);

  return `
  <tr>
    <td bgcolor="${C.deep}" style="background-color:${C.deep};background-image:url('${PADRAO_URL}');background-size:cover;background-position:center;padding:28px 32px 30px;">
      <img src="${LOGO_URL}" width="132" height="45" alt="Conheça Farmácia" style="display:block;border:0;outline:none;text-decoration:none;height:45px;width:132px;">
      <div style="height:26px;line-height:26px;font-size:0;">&nbsp;</div>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="border:1px solid rgba(255,255,255,.45);padding:7px 12px;color:#ffffff;font-family:${FONT};font-size:10.5px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;">${escapeHtml(selo)}</td>
        </tr>
      </table>
      <div style="height:18px;line-height:18px;font-size:0;">&nbsp;</div>
      <div style="font-family:${FONT};font-size:30px;line-height:1.12;font-weight:800;letter-spacing:-.01em;color:#ffffff;">${tituloComAcento(evento.title)}</div>
      <div style="height:10px;line-height:10px;font-size:0;">&nbsp;</div>
      <div style="font-family:${FONT};font-size:12.5px;line-height:1.5;color:#b9d8cc;">${escapeHtml(sub.join(" · "))}</div>
    </td>
  </tr>`;
}

function rodape(
  lang: Lang,
  motivo?: string,
  unsubscribeUrl?: string | null,
): string {
  const txt = TEXTOS[lang];
  const razao = motivo ? escapeHtml(motivo) : txt.inscricao;

  return `
  <tr>
    <td bgcolor="#f4f6f5" style="background-color:#f4f6f5;border-top:1px solid ${C.line};padding:24px 32px;text-align:center;">
      <p style="margin:0 0 10px;font-family:${FONT};font-size:12px;line-height:1.6;color:${C.muted};">
        ${txt.ajuda}
        <a href="mailto:${CONTACTO}" style="color:${C.deepAlt};text-decoration:none;font-weight:600;">${CONTACTO}</a>
        &nbsp;·&nbsp;
        <a href="${WHATSAPP_URL}" style="color:${C.deepAlt};text-decoration:none;font-weight:600;">${TELEFONE}</a>
      </p>
      <p style="margin:0 0 12px;font-family:${FONT};font-size:11.5px;line-height:1.6;color:${C.muted};">
        <a href="https://www.instagram.com/conhecafarmacia" style="color:${C.deepAlt};text-decoration:none;">Instagram</a>
        &nbsp;·&nbsp;
        <a href="https://www.facebook.com/conhecafarmacia" style="color:${C.deepAlt};text-decoration:none;">Facebook</a>
        &nbsp;·&nbsp;
        <a href="https://www.linkedin.com/company/conhecafarmacia" style="color:${C.deepAlt};text-decoration:none;">LinkedIn</a>
      </p>
      <p style="margin:0 0 6px;font-family:${FONT};font-size:11px;line-height:1.6;color:${C.muted};">${razao}</p>
      ${
        unsubscribeUrl
          ? `<p style="margin:0 0 6px;font-family:${FONT};font-size:11px;line-height:1.6;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:${C.muted};">${lang === "en" ? "Unsubscribe from the newsletter" : "Cancelar subscrição da newsletter"}</a></p>`
          : ""
      }
      <p style="margin:0;font-family:${FONT};font-size:11px;line-height:1.6;color:${C.muted};">${txt.direitos}</p>
    </td>
  </tr>`;
}

export interface RenderEmailOptions {
  /** Selo do cabeçalho: «Inscrição confirmada», «Vaga aberta»… */
  selo: string;
  evento: EventoEmail;
  /** HTML do corpo, já montado com os blocos abaixo. */
  body: string;
  lang?: Lang;
  /** Porque recebeu este email (linha legal do rodapé). */
  motivo?: string;
  /** Só nos emails com ligação à newsletter. */
  unsubscribeUrl?: string | null;
}

/** Email completo: 600px, tabelas, estilos inline. */
export function renderEmail({
  selo,
  evento,
  body,
  lang = "pt",
  motivo,
  unsubscribeUrl,
}: RenderEmailOptions): string {
  return `<!DOCTYPE html>
<html lang="${lang === "en" ? "en" : "pt-PT"}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(selo)} - Conheça Farmácia</title>
</head>
<body style="margin:0;padding:0;background:#eef1ef;font-family:${FONT};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#eef1ef;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:6px;overflow:hidden;">
        ${cabecalho(selo, evento, lang)}
        <tr>
          <td style="padding:32px 32px 6px;">${body}</td>
        </tr>
        ${rodape(lang, motivo, unsubscribeUrl)}
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}
