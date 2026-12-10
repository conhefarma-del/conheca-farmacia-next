-- 304: descrição longa do evento em Markdown (editada como o `content` dos artigos).
--
-- O `excerpt` continua a ser o resumo curto: cartões, listagens,
-- meta description e JSON-LD dependem dele como texto simples. A descrição
-- completa vai para `content` e é renderizada como HTML sanitizado no corpo
-- da página do evento (negrito, parágrafos, listas, subtítulos, links).
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS content TEXT;

COMMENT ON COLUMN public.events.content IS
  'Descrição longa do evento em Markdown (corpo da página). O excerpt continua a ser o resumo curto.';
