# Bilhete / comprovativo — Sinergia Clínica 2027

Modelo para análise. Nada foi ligado ao gerador de PDF.

## Ficheiros

| Ficheiro | O quê |
|---|---|
| `bilhete-200x80-verde.html` · `.png` | **Modelo principal** — fundo verde do cartaz, padrão, título sans bold com «Clínica» em menta, caixas de data. |
| `bilhete-200x80-claro.html` · `.png` | Alternativa clara — canhoto verde + corpo branco, título em Fraunces. |
| `qr-validar.png` | QR real de `conhecafarmacia.com/validar?ref=000097`, gerado com o `qrcode` do projeto. |

## Dimensão

- **200 × 80 mm** (2,5:1) — bilhete horizontal clássico.
- Modelo a **1500 × 600 px** (190 dpi). `@page { size: 200mm 80mm; margin: 0 }`.
- Para o PDF atual (`lib/pdf/buildPdf.js`): bastaria trocar a página para `567 × 227 pt`
  (200 × 80 mm) e o canvas Satori para 1500 × 600 — o resto do pipeline (satori → resvg → pdf-lib) mantém-se.

## Conteúdo (mapeado ao gerador)

| Campo do modelo | Origem atual |
|---|---|
| `000097` | `String(ins.id).padStart(6, '0')` |
| `Sinergia Clínica` | `events.title` (com tradução EN) |
| `05 FEV 2027` | `events.date` |
| `08:00` | `events.time` |
| `Universidade UCAN, Edifício Michael L. Kennedy` | `events.location` |
| `Ana Manuel Domingos` / email | `inscricoes.nome` / `inscricoes.email` |
| `Emitido a 10 dez 2026 · 14:32` | `inscricoes.created_at` |
| QR | `https://conhecafarmacia.com/validar?ref=<ref6>` |

O cartaz diz «Auditório Michael Kennedy · UCAN, Largo das Escolas»; o bilhete usa a morada da BD,
que é a fonte do PDF. Se a morada do cartaz for a correta, é a BD que tem de mudar.

## Identidade

Verdes `#062A20` / `#0B4334`, menta `#07DCA8` (só em acentos: «Clínica», rótulos do canhoto),
branco no texto, papel `#FFFFFF` na alternativa clara. Inter 400–700 (título 700/82 px no modelo
verde; Fraunces 600 na alternativa). Padrão `public/images/sinergia_2027/padrao-email-1080x540.jpg`.

## Notas para implementação futura

- Satori não suporta pseudo-elementos nem recorte: o picotado é uma borda tracejada, como no
  comprovativo atual — não há meias-luas recortadas.
- Manter o QR em tile branco (leitura em impressão).
- Os campos continuam traduzíveis (PT/EN); o modelo mostra PT.
