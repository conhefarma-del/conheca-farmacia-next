# Gráficos bklit no dashboard do admin

**Estado (11 Dez 2026):** a migração `308_admin_dashboard_daily.sql` está aplicada em
produção. O CLI da bklit **não instala** neste ambiente (ver §5.4), por isso os
gráficos foram escritos no projecto, em `components/admin/charts/`:
`Sparkline.jsx`, `ActivityAreaChart.jsx`, `CategoryBarChart.jsx` e
`DashboardKpis.jsx`. O resto do documento mantém-se como referência do que a
bklit oferece e do tema a seguir.

**Âmbito original:** análise e plano, sem alterar código.

**Fonte:** https://bklit.com/docs/components (23 componentes), com leitura detalhada de
`installation`, `theming`, `area-chart`, `bar-chart`, `pie-chart`, `sparkline`,
`heatmap-chart`, `gauge-chart`, `ring-chart` e `funnel-chart`.

**Objectivo:** trocar os dois gráficos de Chart.js do dashboard por gráficos
melhores, sem perder a linguagem visual do Conheça Farmácia — cartão de papel,
régua fina, verde da marca, sem efeitos decorativos.

---

## 1. O que existe hoje

| Peça | Ficheiro | Tecnologia | O que mostra |
| --- | --- | --- | --- |
| 7 cartões de número | `components/admin/StatsGrid.jsx` | Server Component + `admin.css` | Artigos, eventos, lives, admins, categorias, total, feedback |
| Timeline | `components/admin/ActivityTimeline.jsx` | Server Component | `audit_logs` (10 últimos) |
| Distribuição por categoria | `components/admin/CategoryChart.jsx` | Chart.js | Barras horizontais com 6 cores soltas |
| Atividade do site | `components/admin/ActivityChart.jsx` | Chart.js | 2 barras (visitas, inscrições) + 5 filtros de período |
| Cabeçalho + layout | `app/[lang]/admin/(protected)/dashboard/page.js` | Server Component | Busca 5 conjuntos de dados em paralelo |

Problemas actuais que o bklit resolve:

1. O gráfico de atividade tem **2 barras** para períodos diferentes. Não há série temporal: "semana" é um número, não 7 pontos.
2. As cores do `ActivityChart` são **azul e laranja do Chart.js**, fora da paleta da marca (`#3b82f6` / `#f97316`).
3. Cada filtro de período faz **duas Server Actions** e redesenha tudo via `chart.update()`.
4. Não há tooltip, legenda nem eixo legível no `CategoryChart`.

---

## 2. Dados reais disponíveis

| Dado | Tabela / coluna | Já usado | Chega para |
| --- | --- | --- | --- |
| Visitas | `page_views` (`created_at`, `page_path`, `referrer`, `session_id`) | Só `count` | Série temporal, origem, caminho |
| Inscrições | `inscricoes` (`created_at`, `status`, `evento_id`) | Só `count` | Série, funil, ocupação |
| Capacidade | `events.capacity` (RPC `set_event_capacity`, migração 297) | Não | Gauge de ocupação |
| Lista de espera | `inscricoes` status de espera (migrações 306/307) | Não | Gauge e ring |
| Conteúdos | `articles`, `events`, `lives` (`category`, `status`) | Sim | Barra / donut por categoria |
| Auditoria | `audit_logs` (`action`, `table_name`, `created_at`) | Sim (timeline) | Heatmap de actividade |
| Quiz | tentativas (`mode`, `source`, acerto) | Sim (`QuizStatsPage`) | Radar |

**O que falta e tem de ser criado (não existe hoje):**

- Nenhuma função devolve **séries por dia**. O PostgREST não faz `GROUP BY`, por isso é preciso uma RPC (`page_views_daily`, `inscricoes_daily`) ou agrupar em JS sobre `select('created_at')`.
- Nenhuma função devolve **origem de tráfego**. `referrer` existe; guardar só o *host*, nunca o caminho nem a query (a query pode levar email — ver MED-08 em `PageViewTracker.jsx`).
- Nenhuma função devolve **ocupação por evento** (capacidade vs confirmadas). `set_event_capacity` já expõe `count`; falta a leitura agregada.
- **Arranque do formulário** (funil) não é medido. O funil começa com 3 degraus; o 4.º (`pendente_pagamento`) só existe depois do trabalho AppyPay.

---

## 3. Veredicto sobre os 23 componentes

### 3.1 Aplicar agora (8)

| Componente | Onde entra | Porquê |
| --- | --- | --- |
| **Sparkline** | Dentro dos cartões de número | Uma linha por cartão, 14 dias, 28 px de altura. Melhor rácio valor/esforço de toda a lista. |
| **Area Chart** | Substitui o `ActivityChart` | Passa de "2 barras" a "visitas ao longo do tempo". É o gráfico que o dashboard devia ter desde o início. |
| **Bar Chart** | Substitui o `CategoryChart` | Mesma informação (barras horizontais), com eixo legível, tooltip e cor por série. |
| **Pie (donut)** | Origem do tráfego | Parte-de-um-todo é o que o donut faz bem. Liberta as categorias para a barra. |
| **Gauge** | Ocupação de vagas por evento | `confirmadas / capacity`. É o gráfico do padrão "reservar antes de cobrar". |
| **Ring Chart** | Metas do mês | 3 anéis: publicações, inscrições, lives. Um gráfico para três metas. |
| **Heatmap** | Calendário de actividade | Publicações e inscrições por dia, estilo contribuições. Mostra ritmo, não totais. |
| **Funnel** | Funil de inscrição | Visita → submetida → confirmada. Liga o dashboard ao trabalho de pagamentos. |

### 3.2 Aplicar depois (4)

| Componente | Quando | Pré-requisito |
| --- | --- | --- |
| **Composed Chart** | Fase 2 | Precisa das duas séries diárias prontas. Junta visitas (área) e inscrições (barras) num só eixo. |
| **Radar** | Fase 2 | Quiz por fonte (`flashcard`, `pharmacology`, `interaction`, `protocol`, `mixed`). `QuizStatsPage` já tem os dados em lista. |
| **Radial (24 h)** | Fase 3 | Agrupar `page_views` por hora do dia. Só compensa com volume alto. |
| **Choropleth** | Só se houver geo | `page_views` não guarda país nem província. Sem isso, o mapa fica inventado. |

### 3.3 Não aplicar (11)

| Componente | Motivo |
| --- | --- |
| Line Chart | Redundante: o Area Chart usa a mesma API e já traz o preenchimento. |
| Box Plot | Amostras pequenas (poucos eventos). As caixas não dizem nada. |
| Candlestick | Não há OHLC. Nem preços por dia. |
| Profit/Loss Line | Só faz sentido com receita paga; hoje não há cobranças. |
| Waterfall | O total de conteúdos decompõe-se mal em ganhos/perdas. |
| Sankey | Não há fluxo de nós. Seria decorativo. |
| Sunburst | Hierarquia categoria→subcategoria não existe nos dados. |
| Scatter | Sem par de variáveis contínuas por registo. |
| Live Line | Exigiria streaming/realtime. Custo alto, valor baixo no admin. |
| Particle Line | Efeito WebGL. Contradiz o papel sóbrio do admin. |
| Gantt | Não há planeamento com dependências. O calendário de eventos já resolve. |

---

## 4. Como aplicar cada um dos 8

Todos entram como Client Components em `components/admin/charts/` e são
renderizados a partir do Server Component da página (uma Server Component pode
renderizar uma Client Component; os dados são só números e datas).

### 4.1 Sparkline — dentro dos cartões de número

- **API:** `AreaSparkline` (`data`, `dataKey`, `height`, `color`, `animate`, `endDot`).
- **Dados:** `getDailyCounts('page_views', 14)` e `getDailyCounts('inscricoes', 14)`.
- **Design:** `height={28}`, `color="var(--admin-primary)"`, `strokeWidth={1.5}`, sem `endDot`. Fica por baixo do número, alinhado à esquerda, na coluna 1 do cartão.
- **Nota:** `StatsGrid` continua Server Component. Só o sparkline é client.

### 4.2 Area Chart — visitas ao longo do tempo

- **API:** `AreaChart` + `Area` + `Grid` + `XAxis` + `ChartTooltip`.
- **Dados:** RPC `page_views_daily(p_days)` → `[{ date, views }]`.
- **Props recomendadas:** `animationDuration={600}` (o default 1100 é lento para um dashboard), `<Grid horizontal />`, `<Area dataKey="views" fill="var(--chart-1)" fillOpacity={0.18} strokeWidth={2} />`, `<XAxis numTicks={5} />`, `<ChartTooltip />`.
- **Design:** área com preenchimento baixo e linha de 2 px. Nada de gradiente forte: no papel, o gradiente pesa.

### 4.3 Bar Chart — distribuição por categoria

- **API:** `BarChart` com `orientation="horizontal"`.
- **Dados:** `getCategoryDistribution()` (já existe).
- **Props:** `xDataKey="category"`, `<Bar dataKey="count" lineCap={4} />`, `<BarYAxis />`, `<BarXAxis />`, `<ChartTooltip showCrosshair={false} />`, `margin={{ left: 96 }}` para os nomes.
- **Design:** `lineCap={4}` repete o `borderRadius: 4` que as barras já têm hoje. Cor única (`--chart-1`) em vez de 6 cores soltas; a cor deixa de competir com o número.

### 4.4 Donut — origem do tráfego

- **API:** `PieChart` + `PieSlice` + `PieCenter` (+ `Legend` se couber).
- **Dados:** agrupar `page_views.referrer` por host, com balde "Directo" e balde "Interno" (o próprio domínio). Máximo 5 fatias, o resto em "Outros".
- **Props:** `innerRadius={64}`, `padAngle={0.02}`, `PieCenter defaultLabel="Visitas" valueDisplay="percent"`.
- **Design:** sem `showGlow`, sem `PieTicks`. O número ao centro faz o papel do rótulo; a legenda fica em lista com pontos de 8 px.

### 4.5 Gauge — ocupação de vagas

- **API:** `Gauge` com `orientation="arc"`, `arcStyle="solid"`.
- **Dados:** por evento: `capacity`, `confirmadas`, `espera`. `value = confirmadas / capacity * 100`, `centerValue = confirmadas`.
- **Props:** `zones=[{from:0,to:70,color:'var(--chart-1)'},{from:70,to:90,color:'#f59e0b'},{from:90,to:100,color:'#ef4444'}]`, `zoneDisplay="band"`, `suffix=""`, `defaultLabel="Confirmadas"`.
- **Design:** sem `needle`, sem `glow`, sem `ruler`. Um só elemento gráfico por evento; a lista de eventos fica ao lado, em texto.
- **Regra:** eventos sem `capacity` não entram. Nunca mostrar "0%" para "sem limite".

### 4.6 Ring Chart — metas do mês

- **API:** `RingChart` + `Ring` + `RingCenter`.
- **Dados:** mês corrente vs meta: publicações (artigos+eventos+lives), inscrições, lives. `RingData = { label, value, maxValue, color }`.
- **Props:** `size={220}`, `strokeWidth={10}`, `ringGap={6}`, `RingCenter defaultLabel="Meta do mês"`.
- **Design:** `RingGrid` desligado (risca o papel), `showGlow={false}`, cores `--chart-1` / `--chart-2` / `--chart-3`.

### 4.7 Heatmap — calendário de actividade

- **API:** `HeatmapChart` + `HeatmapCells` + `HeatmapYAxis` + `HeatmapTooltip` + `HeatmapLegend`.
- **Dados:** publicações por dia (de `audit_logs`, `action='CREATE'`) e inscrições por dia. `HeatmapBin = { bin, count, date }`.
- **Props:** `weekStartDay={1}` (segunda-feira, convenção PT), `gap={3}`, `HeatmapLegend lessLabel="Menos" moreLabel="Mais"`.
- **Design:** `--chart-scale-01` = `--admin-border`, `--chart-scale-05` = `--admin-primary`. Cinco níveis, sem padrões (`levelStyles` vazio).

### 4.8 Funnel — funil de inscrição

- **API:** `FunnelChart` (`data`, `color`, `layers`, `showPercentage`).
- **Dados:** `page_views` em `/pt/inscricao` + `/en/register` (por período), `inscricoes` submetidas, `inscricoes` com `status='confirmada'`.
- **Props:** `layers={2}` (3 halos é ruído no papel), `edges="straight"`, `gap={6}`, `formatValue` com `Intl.NumberFormat('pt-PT')`.
- **Nota:** com o pagamento AppyPay entra um 4.º degrau (`pendente`). Deixar o componente preparado para 4.

---

## 5. Instalação

O projecto já tem `components.json` (estilo `base-nova`, `tsx: false`, alias
`@/lib/utils`) e Tailwind v4. O bklit instala-se pelo CLI do shadcn.

### 5.1 Registar o namespace

```json
{
  "registries": {
    "@bklit": "https://ui.bklit.com/r/{name}.json"
  }
}
```

Acrescentar ao `components.json` existente (o campo `registries` está vazio).

### 5.2 Instalar

```bash
npx shadcn@latest add @bklit/sparkline
npx shadcn@latest add @bklit/area-chart @bklit/bar-chart @bklit/pie-chart
npx shadcn@latest add @bklit/gauge-chart @bklit/ring-chart
npx shadcn@latest add @bklit/heatmap-chart @bklit/funnel-chart
```

Cada comando instala a fonte mais as dependências de registo
(`@bklit/chart-context`, `chart-series`, `grid`, `x-axis`, `chart-tooltip`,
`shimmering-text`, `utils`) e escreve em `components/charts/`.

### 5.3 Dependências npm

| Componente | Pacotes |
| --- | --- |
| Area, Bar, Line | `@visx/curve`, `@visx/gradient`, `@visx/shape`, `@visx/responsive`, `motion` |
| Pie | `@number-flow/react`, `d3-shape`, `motion` |
| Heatmap | escala sequencial (usa as vars `--chart-scale-*`) |
| Guias / Ring / Funnel | `motion` (springs) |

Também entram `clsx` e `tailwind-merge` porque `@/lib/utils` (`cn`) não existe
no projecto e é criado pelo CLI.

### 5.4 Três riscos concretos (confirmados a 11 Dez 2026)

**O CLI não passa neste npm.** O npm 11.17 recusa a flag `--allow-scripts` que o
shadcn CLI acrescenta sozinho a qualquer `npm install` do projecto, e o shadcn
não tem opção para a remover. Tentei `shadcn@latest` e `shadcn@4.23.0`. Para
instalar a bklit é preciso baixar o npm (ou usar pnpm), ou copiar o registo à
mão e converter o `.tsx`.

1. **Projecto é JS, o bklit é TSX.** O registo declara ficheiros `*.tsx`
   (`src/charts/area-chart.tsx` → `components/charts/area-chart.tsx`). Com
   `"tsx": false`, o CLI pode converter para JSX; se não converter, o Next
   passa a ter ficheiros TS num projecto sem `typescript` e o `next build`
   pára. **Verificar a extensão dos ficheiros logo após o primeiro `add`.**
   Se forem `.tsx`: instalar `typescript` como devDependency **ou** converter
   (remover tipos, `type` imports e `interface`).
2. **`shadcn init` não pode ser corrido.** O `components.json` já existe, mas
   o init reescreve `styles/globals.css` (14 000 linhas de design system
   próprio). Usar só `add`. Fazer commit antes, e `git diff` depois, para
   confirmar que o CLI só acrescentou as suas variáveis.
3. **Volume.** O area-chart instala ~12 ficheiros. Somados os 8 gráficos, são
   muitos ficheiros em `components/charts/`. Instalar **um de cada vez**, na
   ordem do §7, e apagar os que não se usarem.

---

## 6. Manter o design do Conheça Farmácia

A regra é simples: o bklit traz a **geometria** (eixos, tooltip, animação); as
**cores e superfícies** vêm sempre das variáveis do admin. Nenhum componente
recebe cor hardcoded.

### 6.1 Tokens do admin (já existem)

`--admin-bg #f7f6f2` · `--admin-card-bg #fcfbf9` · `--admin-text #14231d` ·
`--admin-text-muted #6a776f` · `--admin-border #e3e1da` · `--admin-primary #00493a` ·
`--admin-accent #0a844f` · raio 16 px · filete 1 px · sombra `--shadow-soft`.

### 6.2 Mapa das variáveis bklit (bloco novo em `styles/admin/admin.css`)

```css
/* Os gráficos herdam o papel do admin. Âmbito fechado: a área de conteúdo,
   para que as páginas públicas (que também usam globals.css) não mudem. */
.admin-main-content {
  --chart-background: var(--admin-card-bg);
  --chart-foreground: var(--admin-text);
  --chart-foreground-muted: var(--admin-text-muted);
  --chart-label: var(--admin-text-muted);
  --chart-grid: var(--admin-border);
  --chart-crosshair: color-mix(in srgb, var(--admin-primary) 40%, transparent);

  /* Paleta da casa: verde, laranja, petróleo, violeta, preto-verde.
     A mesma ordem que o CategoryChart já usa hoje. */
  --chart-1: #0a844f;
  --chart-2: #ff6c23;
  --chart-3: #006171;
  --chart-4: #7c3aed;
  --chart-5: #002a32;
  --chart-line-primary: var(--chart-1);
  --chart-line-secondary: var(--chart-2);
  --chart-positive: #0a844f;
  --chart-negative: #ef4444;

  /* Tooltip: superfície inversa escura, como os toasts do portal
     (globals.css: --color-tooltip-bg). Nunca branca. */
  --chart-tooltip-background: var(--color-tooltip-bg);
  --chart-tooltip-foreground: #ffffff;
  --chart-tooltip-muted: rgba(255, 255, 255, 0.65);

  /* Escala sequencial do heatmap: do filete ao verde da marca. */
  --chart-scale-01: var(--admin-border);
  --chart-scale-02: color-mix(in srgb, var(--admin-primary) 22%, var(--admin-card-bg));
  --chart-scale-03: color-mix(in srgb, var(--admin-primary) 42%, var(--admin-card-bg));
  --chart-scale-04: color-mix(in srgb, var(--admin-primary) 68%, var(--admin-card-bg));
  --chart-scale-05: var(--admin-primary);

  /* Legenda */
  --legend: var(--admin-card-bg);
  --legend-foreground: var(--admin-text);
  --legend-muted-foreground: var(--admin-text-muted);
  --legend-track: var(--admin-border);
}
```

O tema escuro já funciona sem código novo: `--admin-*` mudam em
`html.dark`, e as variáveis acima são `var()` desses valores. Só o tooltip
precisa de excepção, porque no escuro o `--color-tooltip-bg` muda de tom:

```css
html.dark .admin-main-content {
  --chart-tooltip-background: #0f1a14;
  --chart-tooltip-foreground: #e6ebe8;
}
```

### 6.3 Mapa Tailwind v4 (bloco novo no `@theme` de `styles/globals.css`)

Só as linhas que os componentes usam como classe utilitária:

```css
@theme inline {
  --color-chart-label: var(--chart-label);
  --color-chart-tooltip-background: var(--chart-tooltip-background);
  --color-chart-tooltip-foreground: var(--chart-tooltip-foreground);
  --color-chart-tooltip-muted: var(--chart-tooltip-muted);
  --color-legend: var(--legend);
  --color-legend-foreground: var(--legend-foreground);
  --color-legend-muted: var(--legend-muted);
  --color-legend-muted-foreground: var(--legend-muted-foreground);
  --color-legend-track: var(--legend-track);
}
```

### 6.4 Regras visuais (o que mantém a originalidade)

1. **Papel, não vidro.** Nada de `perspective`, `BarDepth*`, `showGlow`, `DitherPattern`, `ParticleLine`.
2. **Animação curta.** `animationDuration={600}` em todos. O default de 1100 ms lê-se como "site de marketing".
3. **Uma cor por gráfico, cinco no máximo.** A barra de categorias passa de 6 cores para 1. A cor passa a significar algo (série), não decoração.
4. **Grelha mínima.** Só linhas horizontais na área; nenhuma grelha na barra. `Grid vertical` fica proibido.
5. **Tipografia.** Eixos em `--admin-text-muted`, 11–12 px, sem negrito. Números com `font-variant-numeric: tabular-nums` (já está nos cartões). Fraunces não entra em gráficos — só em títulos editoriais.
6. **Raio.** Cartões 16 px; barras com `lineCap={4}`; cantos do tooltip 8 px.
7. **Tooltip escuro e pequeno.** 12 px, sem sombra forte, sem ícones.
8. **Português.** `loadingLabel="A carregar…"`, `defaultLabel="Total"`, `lessLabel="Menos"`, `moreLabel="Mais"`, e formatação sempre `pt-PT`.
9. **Respeitar `prefers-reduced-motion`.** O bklit já o faz; não desactivar.

---

## 7. Ordem de implementação

| Passo | Trabalho | Ficheiros |
| --- | --- | --- |
| 1 | Registar `@bklit` e instalar **sparkline**; ler a extensão dos ficheiros gerados | `components.json`, `components/charts/` |
| 2 | Tokens do §6.2 e §6.3 | `styles/admin/admin.css`, `styles/globals.css` |
| 3 | RPC `page_views_daily` + `inscricoes_daily` (migração nova, `security invoker` para manter a RLS) e actions em `dashboard.js` | `supabase/migrations/`, `lib/actions/dashboard.js` |
| 4 | Area Chart a substituir o `ActivityChart`; manter os 5 filtros de período | `components/admin/charts/`, `DashboardCharts.jsx` |
| 5 | Bar Chart a substituir o `CategoryChart` | idem |
| 6 | Donut, Gauge, Ring (cards de largura própria no `admin-dashboard-grid`) | `dashboard/page.js` |
| 7 | Heatmap e Funnel | idem |
| 8 | Remover `chart.js` do `package.json`, apagar `ActivityChart.jsx` e `CategoryChart.jsx` | — |

### Ajustes obrigatórios no que já existe

- `.admin-dashboard-card { overflow: hidden }` **corta tooltips e rótulos**. Passar a `overflow: visible` (ou `clip` só no eixo X) antes do passo 4.
- `.admin-dashboard-grid` é `1fr 2fr`. Com 5 gráficos, passa a três linhas: séries (2 col), ocupação+metas (2 col), heatmap (largura toda).
- A timeline tem `max-height: 480px`. Ao lado dos gráficos novos, alinhar a altura ou reduzir.
- `.admin-chart-container { height: 300px }` deixa de ser necessário: o bklit usa `aspectRatio`. Definir `aspectRatio="2 / 1"` no cartão e altura fixa só no heatmap.

### Definição de pronto

- Nenhum ficheiro `.tsx` novo sem `typescript` declarado (ou convertido para `.jsx`).
- `npm run build` passa; `npm run lint` passa.
- Os 8 gráficos abrem em tema claro e escuro, sem cor hardcoded fora de `admin.css`.
- Nenhum pedido de polling: os dados vêm do servidor em cada navegação.
- `chart.js` fora do bundle.

---

## 8. O que não fazer

- Não correr `shadcn init` (reescreve o `globals.css`).
- Não pôr as variáveis `--chart-*` em `:root` global: as páginas públicas usam o mesmo `globals.css`.
- Não usar `Live Line` com `setInterval`. Se um dia for preciso tempo real, é Supabase Realtime, não polling.
- Não guardar `referrer` completo na base para o donut. Só o host.
- Não mostrar gauge para evento sem `capacity`.
- Não adoptar o padrão `shimmer` de loading nos cartões de papel: o admin já tem estados de "A carregar…" simples.
