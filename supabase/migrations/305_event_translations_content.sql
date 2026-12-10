-- 305: descrição longa (content) na tradução EN dos eventos.
--
-- Os eventos passaram a ter `content` em Markdown (migração 304) como corpo da
-- página pública. A tradução EN precisa do mesmo campo para que /en/events
-- não mostre a descrição em português. Quando fica vazio, a versão EN usa o
-- excerpt traduzido.
ALTER TABLE public.event_translations
  ADD COLUMN IF NOT EXISTS content TEXT;

COMMENT ON COLUMN public.event_translations.content IS
  'Descrição longa do evento em inglês (Markdown). Se vazia, a versão EN usa o excerpt traduzido.';
