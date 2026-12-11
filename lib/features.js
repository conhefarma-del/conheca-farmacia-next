/**
 * Funcionalidades ocultas temporariamente (decisão com os parceiros, 2026-08).
 *
 * Os dados e as rotas mantêm-se intactos — apenas os pontos de entrada
 * (menus, footer, homepage, sitemap, pesquisa) deixam de apresentar as
 * secções. Reativar = mudar o valor para true; os componentes leem isto.
 *
 * Onde é lido:
 *  - components/layout/Header.jsx, MobileDrawer.jsx, Footer.jsx
 *  - components/home/ToolsShowcase.jsx
 *  - app/sitemap.js
 *  - lib/api/search.js (queries) e components/pages/PesquisaPageClient.jsx
 */
export const FEATURES = {
  // Artigos Científicos (inclui /cientificos/autores e perfis)
  cientificos: false,
  // Protocolos Clínicos
  protocolos: false,
  // Competições / Quiz competitivo entre escolas (inclui Desafio de Amigos
  // /competicao/amigos e as rotas admin /admin/competicoes e /admin/schools).
  // Oculto durante o launch; rotas, dados e server actions ficam intactos.
  competicao: false,
  // Localizador de Medicamentos na conta (host localizador.*): guardados,
  // reservas, a caixa «Guardados» do hub, a linha temporal de actividade e
  // as portas de saída para o Localizador. O produto ainda não é público.
  // Rotas e dados (favoritos, reservas, tokens) ficam intactos — só os
  // pontos de entrada desaparecem. Reativar = true.
  localizador: false,
}

export const featureEnabled = (key) => FEATURES[key] === true
