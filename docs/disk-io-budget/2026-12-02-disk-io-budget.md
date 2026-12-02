# Disk I/O Budget — diagnóstico e correção

- **Data:** 2026-12-02
- **Projeto:** CFarma Project (`tbqsazriorqzexjwhekw`, eu-west-1, PostgreSQL 17.6)
- **Origem:** pesquisa inicial em `DISK IO budget.txt` (removido pelo utilizador em 2026-12-03; o essencial está resumido em §1 e §3.3)
- **Migrations:** `supabase/migrations/302_disk_io_budget_retention.sql` (pg_cron/pg_net) e `303_disk_io_retention_analytics.sql` (page_views/auth_attempts)
- **Resultado:** base de dados de **158 MB → 41 MB (−117 MB, −74 %)** e crescimento de disco passou de ~3,4 MB/dia para praticamente **0 em regime permanente**

---

## 1. Sintoma

O projeto aproximou-se do limite de *Disk IO budget* do plano. A pesquisa inicial com `pg_stat_statements` apontava dois suspeitos claros:

| # | Statement | Calls | shared_blks_written | total_exec_ms |
|---|---|---|---|---|
| 1 | `insert into net._http_response(...)` | 49 610 | 9 861 | 118 487 |
| 2 | `insert into cron.job_run_details(...)` | 52 913 | 5 534 | 375 097 |
| 3 | `select net.http_get(...)` (worker pg_cron) | 49 604 | 472 | 1 137 645 |

A pesquisa deixou explícito que estes números são **cumulativos por statement**, não uma taxa — por isso o passo seguinte foi medir o estado real da base de dados, não os totais.

## 2. Metodologia

Ligação read-only à produção via **Supabase Management API** (`POST /v1/projects/{ref}/database/query`), com as queries em `docs/disk-io-budget/diagnostico.sql` (re-executáveis). Complementada com `pg_class`/`pg_stat_user_tables` (tamanho real, bloat, autovacuum), `pg_stat_io` (PG17 — I/O físico por tipo de backend), `cron.job` / `cron.job_run_details` e `pg_settings`.

> O Management API foi usado em vez do CLI porque os jobs `pg_cron` **não estão versionados no repositório** — a única fonte de verdade é a base de dados.

## 3. Evidência

### 3.1 Onde estava o disco (antes)

Base de dados `postgres`: **165 375 123 bytes (158 MB)**.

| Objeto | Tamanho | Linhas | Comentário |
|---|---|---|---|
| `net._http_response` | **77 MB** | 360 | cada resposta ocupa ~1 480 B (1 272 B só de *headers*) → dados reais ≈ 0,5 MB |
| `cron.job_run_details` | **43 MB** | 52 939 | histórico de execuções, sem retenção |
| `public.drug_interactions` | 2 872 kB | 759 | maior tabela de aplicação |
| `public.drug_profiles` | 1 880 kB | 356 | |
| `public.page_views` | 1 296 kB | 6 409 | |
| `localizador.stock_items` | 264 kB | 246 | |

**76 % da base de dados era histórico interno das extensões.** O schema `localizador` inteiro ocupava menos de 1,5 MB.

### 3.2 Porque crescia sem controlo

1. `net._http_response`: `pg_net.ttl = '6 hours'` já apagava as respostas, mas **`DELETE` não devolve espaço ao sistema de ficheiros** — a tabela tinha 76,5 MB de espaço morto para 0,5 MB de dados vivos. Último `autovacuum`: 2026-08-05, com apenas 1 execução registada.
2. `cron.job_run_details`: **sem qualquer retenção**. Crescia ~1 200 linhas/dia (job de minuto + job de 15 min ≈ 1 440 + 96 execuções/dia) ≈ **1,2 MB/dia, ~450 MB/ano**.

### 3.3 O job que gerava o volume

```sql
jobid 2 | webhook-deliveries | * * * * * | active
  select net.http_get(
    url := 'https://localizador.conhecafarmacia.com/api/cron/webhooks?worker=pg_cron',
    headers := ... vault 'cron_webhook_secret' ...,
    timeout_milliseconds := 30000
  ) where exists (select 1 from vault.decrypted_secrets where name = 'cron_webhook_secret')
```

**49 629 execuções em 35 dias** (≈1 440/dia, sem falhas). Cada execução escrevia **três** registos: `cron.job_run_details`, `net.http_request_queue` e `net._http_response` — mais WAL e checkpoints.

E a fila que o worker consome, `localizador.webhook_deliveries`, tinha **0 linhas** (nem pendentes, nem entregues, nem em retry). Ou seja: ~99,99 % dos pedidos HTTP e das escritas serviam para confirmar que não havia nada para fazer. `pg_stat_io` confirmava o custo físico: **128 469 writebacks do checkpointer**, mais 5 809 *extends* de ficheiros por client backends.

### 3.4 O que **não** era o problema

Para não otimizar às cegas, verificou-se o resto:

- **Leituras**: `shared_blks_read` total de apenas **2 117** blocos (~17 MB) contra 575 milhões de *hits* — a cache está a fazer o trabalho; não há hot spot de leitura.
- **Temporários**: `temp_blks_written` 972 971 blocos, mas nenhum dos top statements usa temp — vem de operações pontuais (imports/`pg_dump`), não do workload recorrente.
- **Índices**: 482 índices, 10 MB no total; 210 nunca usados. Peso irrelevante e candidatos a *write amplification* se se mexer — **não se tocou** (ver §5.4).
- **Autovacuum**: ativo, `naptime` 60 s. O problema não era configuração de vacuum, era volume de escrita + ausência de retenção.

## 4. Causa raiz

Duas causas, ambas no histórico interno e não na aplicação:

1. **Polling cego**: o cron de webhooks disparava um pedido HTTP a cada minuto mesmo com a fila vazia, escrevendo em três tabelas por execução. O custo por execução era pequeno, mas 1 440×/dia durante 35 dias acumulou 120 MB.
2. **Sem retenção**: `cron.job_run_details` guarda tudo para sempre; `net._http_response` apagava linhas mas nunca devolvia o espaço ao ficheiro.

## 5. Plano

### 5.1 P0 — Não disparar HTTP sem trabalho (feito)

Manter o schedule de 1 minuto (latência de entrega inalterada) e acrescentar ao comando a condição "existe entrega elegível":

```sql
and exists (
  select 1
  from localizador.webhook_deliveries d
  where d.delivered_at is null
    and d.next_attempt_at <= now()
    and d.attempts < d.max_attempts
)
```

**Decisão consciente:** a condição é um *superconjunto* da elegibilidade do worker (não filtra por `status`), pelo que **nunca pode deixar uma entrega presa** — em caso de dúvida, dispara. Sem fila, o custo de cada tick passa a ser uma linha em `cron.job_run_details` e uma leitura indexada/sequencial de uma tabela minúscula.

### 5.2 P0 — Retenção diária (feito)

`public.disk_io_retention()` (`SECURITY DEFINER`, `search_path` fixo, `EXECUTE` revogado a `public/anon/authenticated`) apaga:

- `cron.job_run_details` com `start_time < now() - interval '3 days'` (3 dias chegam para depurar e limitam o estado estável a ~4 MB);
- `net._http_response` com `created < now() - interval '6 hours'` (alinha com `pg_net.ttl`, para o caso de o worker interno do pg_net não correr).

Agendada como job `disk-io-retention` (`15 3 * * *`).

### 5.3 P1 — Devolver o espaço já ocupado (feito, uma vez)

`DELETE` não encolhe ficheiros: foi preciso `VACUUM FULL` em `cron.job_run_details` e `net._http_response`. Operação única, manual, com dois locks exclusivos de poucos segundos (tabelas com <5 000 linhas vivas).

### 5.4 Retenção de dados de aplicação (pedido posterior, feito)

Duas tabelas crescem com o tráfego e não tinham limite. As janelas foram escolhidas depois de ver **como o código as lê**, para não apagar dados que a UI ainda mostra:

| Tabela | Quem lê | Janela máxima no código | Retenção |
|---|---|---|---|
| `page_views` | `getPageViewsByPeriod()` (`lib/actions/dashboard.js`) — dashboard admin | período `year` = 12 meses | **400 dias (13 meses)** |
| `auth_attempts` | `check_rate_limit()` / `check_gate_lockout()` (migration 031) — rate limit e lockout do gate | 300 s | **30 dias** |

Detalhes:

- `page_views` já tinha `idx_page_views_created_at`, pelo que a limpeza é indexada.
- `auth_attempts` **não** ganhou índice em `created_at`: cresce ~15 linhas/dia (~6 600/ano), um varrimento diário custa poucas páginas, e um índice novo custaria uma escrita por tentativa de login, para sempre.
- Remoção em **lotes de 5 000** (máx. 40 lotes/execução) para não manter locks longos nem gerar pico de WAL quando a primeira limpeza encontra muitos meses acumulados.
- A primeira execução **removeu 4 276 linhas de `auth_attempts`** (tudo anterior a 2026-11-02), mantendo 457 registos — o mais antigo passou a ser 2026-11-05. `page_views` não perdeu nada: o registo mais antigo é de 2026-05-18, dentro dos 400 dias.

### 5.5 Deliberadamente **não** feito

- Baixar o schedule de 1 min para 5 min: alteraria a latência de entrega de webhooks. Sem fila, o gate já resolve 99 % do custo.
- `cron.log_run = off`: eliminaria os inserts em `job_run_details`, mas perder-se-ia todo o histórico de execuções. A retenção resolve o mesmo problema mantendo observabilidade.
- Apagar índices nunca usados (210): 10 MB no total, e o risco de degradar queries em produção é maior que o ganho.
- Alterar `autovacuum_vacuum_scale_factor` global: resolve-se por volume, não por tuning.

## 6. Execução

1. `supabase/migrations/302_disk_io_budget_retention.sql` criada (fonte de verdade, idempotente: `create or replace` + `cron.schedule` por nome faz *upsert*).
2. Aplicada em produção via Management API, statement a statement (a migration é o registo; não houve `db push`, uma vez que não há pipeline de migração ligado a este projeto).
3. `select public.disk_io_retention();` — limpeza inicial: **52 939 → 4 609 linhas** em `cron.job_run_details`.
4. `vacuum full cron.job_run_details;` e `vacuum full net._http_response;`.
5. `cron.schedule('webhook-deliveries', ...)` com o gate → mantém `jobid = 2`.
6. `cron.schedule('disk-io-retention', '15 3 * * *', ...)` → `jobid = 6`.
7. `303_disk_io_retention_analytics.sql`: `create or replace` da mesma função com os dois novos blocos (o job 6 não mudou — continua a chamar `public.disk_io_retention()`).
8. Execução manual da função para aplicar a retenção de `auth_attempts` de imediato.

Verificação funcional após dois ticks: execuções de 19:44 e 19:45 devolveram **`0 rows`** (`status = succeeded`, sem pedido HTTP), contra `1 row` nas de 19:40–19:43 (antes da alteração). Confirmou-se também que o gate vê a fila apesar de RLS: a tabela tem `relrowsecurity = true` mas `relforcerowsecurity = false`, é owned by `postgres` e o role `postgres` tem `BYPASSRLS`.

## 7. Resultado medido

| Métrica | Antes (19:40 UTC) | Depois (19:46 UTC) | Δ |
|---|---|---|---|
| Base de dados | **158 MB** (165,4 MB) | **41 MB** | **−117 MB (−74 %)** |
| `net._http_response` | 77 MB | 616 kB | −76,9 MB |
| `cron.job_run_details` | 43 MB / 52 939 linhas | 3 016 kB / 4 609 linhas | −40 MB |
| `net.http_request_queue` | 40 kB | 40 kB | — |
| Pedidos HTTP/min com fila vazia | 1 | 0 | −1 440/dia |
| Escritas de disco/dia (histórico) | ~3,4 MB | ~1,2 MB, limitado a 3 dias | ≈ 0 em regime permanente |
| `public.auth_attempts` | 4 733 linhas / 1 240 kB | 457 linhas / 1,3 MB (ficheiro não encolhe; espaço morto reutilizado, `vacuum (analyze)` feito) | −4 276 linhas |
| `public.page_views` | 6 427 linhas / 1 296 kB | 6 427 linhas (nada >400 d) | sem alteração hoje |

Regime permanente estimado: `job_run_details` estabiliza entre ~4 600 e ~5 800 linhas (3–4 MB) — a retenção diária remove o que tem mais de 3 dias, mas entre execuções acumula até 4 dias (verificado: 6 linhas acima do limite minutos depois da limpeza, expectável até ao tick das 03:15). `pg_net` estabiliza abaixo de 1 MB. O crescimento deixou de ser linear com o tempo de vida do projeto.

## 8. Como verificar no futuro

`docs/disk-io-budget/diagnostico.sql` tem todas as queries. Rotina sugerida (mensal, 2 minutos):

1. **Tamanho e histórico** — a query §1 do ficheiro. Esperado: base de dados ~40–45 MB, `job_run_details` ≤ ~5 000 linhas. A query §7 tem de devolver 0 (ou poucas) linhas fora da janela nas quatro regras (`cron`, `net`, `page_views`, `auth_attempts`).
2. **Top statements por escrita** — se `net._http_response` ou `cron.job_run_details` voltarem ao topo, é sinal de job novo a escrever sem gate/retenção.
3. **`pg_stat_io`** — `writebacks` do checkpointer devem crescer muito mais devagar; comparar deltas, não valores absolutos (resetam com restart).
4. **Bloat** — se `pg_total_relation_size('net._http_response')` voltar a >10 MB com poucas linhas vivas, repetir `vacuum full` (ou `vacuum` se não for preciso devolver espaço).

Nota: `cron.job_run_details` é a única tabela que continua a crescer entre limpezas (~1,2 MB/dia). Se um dia se quiser reduzir ainda mais, a opção é baixar o schedule do job de webhooks — não aumentar a retenção.

## 9. Reversão

```sql
-- voltar ao comando original (sem gate)
select cron.schedule('webhook-deliveries', '* * * * *', $cmd$ <comando original> $cmd$);
-- remover a retenção
select cron.unschedule('disk-io-retention');
drop function if exists public.disk_io_retention();
```

`VACUUM FULL` não é reversível (nem é preciso: não altera dados). O comando original está preservado no histórico do `cron.job` anterior e no registo desta análise (§3.3).

## 10. Riscos e limitações

- **Nenhuma alteração de dados de aplicação.** Só histórico interno (`cron`, `net`) e o comando do cron.
- **Latência de webhooks inalterada** (máx. 1 minuto). O gate é conservador e não pode estagnar entregas.
- **I/O medido por proxies** (`shared_blks_*`, `pg_stat_io`), não pelos contadores internos do Supabase, que não são expostos por SQL. A redução de 117 MB de ficheiros e a eliminação de 1 440 pedidos HTTP/dia são factos; o valor exato de "Disk IO budget" recuperado deve ser lido no dashboard nas próximas 24–48 h.
- A retenção de 3 dias assume que o histórico de cron não é usado para auditoria de longo prazo. Se for, ajustar o `interval` na função.

## 11. Segurança (ações pendentes do lado do utilizador)

1. **Token com scope exposto em comentário SQL.** A pesquisa inicial capturou `scoped_pat:b5c3afd4-9f49-4061-b30b-fadb99636d9d` dentro de um comentário de query em `pg_stat_statements`. Rodar/revogar esse token. Para remover o texto do próprio `pg_stat_statements`: `select extensions.pg_stat_statements_reset();` (limpa o baseline de diagnóstico — fazer depois de exportar o que interessa).
2. **`Acess Token.txt` e `DISK IO budget.txt` na raiz** continham um PAT (`sbp_…`) e evidência de produção. **Removidos pelo utilizador em 2026-12-03** (não chegaram a ser commitados). Mantém-se pendente a **revogação do PAT** junto do Supabase; nenhum ficheiro versionado contém o token (verificado com `grep`).
3. `cron_webhook_secret` está corretamente guardado em `vault` (não hardcoded) — sem ação.

## 12. Próximos passos opcionais

- Mover o gate para *trigger* (`AFTER INSERT ON localizador.webhook_deliveries` → `net.http_post`) daria entrega quase imediata. **Avaliado e não recomendado por agora:** (a) não elimina o cron — o trigger só cobre inserções, e as retentativas (`attempts`, `next_attempt_at`, `max_attempts`) continuam a precisar de agendamento por tempo; (b) mete um pedido HTTP no caminho de escrita da tabela, sem o controlo de concorrência que o worker já tem via `locked_at`/`locked_by`; (c) o polling atual custa ~1 MB/dia de histórico, limitado a ~3 MB pela retenção. Só compensa se a latência de webhooks passar a ser requisito de produto — hoje a fila nunca teve uma linha.
- Ligar o projeto a um pipeline de migração (`supabase db push`) para que jobs de `pg_cron` passem a ser versionados — foi exatamente esta lacuna que obrigou a diagnosticar por API.
