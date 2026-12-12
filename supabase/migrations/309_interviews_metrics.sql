-- ============================================================================
-- 309_interviews_metrics.sql — métricas das entrevistas
--
-- A tabela interviews (152) só tinha view_count. O painel precisa das mesmas
-- métricas dos Artigos: partilhas, tempo de leitura e audições (áudio).
--
-- Os contadores começam a 0. O carregamento no painel tolera a migration não
-- aplicada: a consulta devolve lista vazia em vez de rebentar.
-- ============================================================================

ALTER TABLE public.interviews
  ADD COLUMN IF NOT EXISTS share_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_reading_time INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS listen_count INTEGER DEFAULT 0;

COMMENT ON COLUMN public.interviews.share_count IS 'Nº de partilhas (botões sociais).';
COMMENT ON COLUMN public.interviews.total_reading_time IS 'Soma dos segundos de leitura registados.';
COMMENT ON COLUMN public.interviews.listen_count IS 'Nº de vezes que o áudio foi ouvido.';

-- Índice para a tabela de métricas do painel (top por vistas).
CREATE INDEX IF NOT EXISTS idx_interviews_published_views
  ON public.interviews (view_count DESC)
  WHERE status = 'published';
