# Alra Deals — Agent Pipeline End‑to‑End Test Report

> Verification + documentation of the automated deal pipeline described in
> [`backend.md`](../backend.md). Tests executed **2026‑06‑03 → 2026‑06‑04 (UTC)** against
> Supabase project `xtcyjewlrdecesnvzdnp` by triggering the live deployed Edge Functions
> exactly the way `pg_cron` does (`net.http_post` with the Vault `pipeline_cron_secret`).
>
> **Result: 7 / 7 tests PASS.** One real design nuance (non‑atomic product→deal sync
> producing transient orphan products on a sync failure) was found, documented, and shown
> to be self‑healing and non‑duplicating. No pipeline logic was changed. The system was
> restored to its exact original operational state.

---

## 1. Pipeline under test

The pipeline runs entirely inside Supabase as **Deno Edge Functions** scheduled by
**`pg_cron` + `pg_net`**. The strict, guarded workflow (from `_shared/pipeline.ts`):

```
acquire lock ─► SCRAPE (validate non-empty) ─► ANALYZE (validate / dedupe)
            ─► SYNC (idempotent upsert) ─► update ai_agents ─► release lock (finally)
```

| Component | File | Role |
|---|---|---|
| Orchestrator (cron) | `supabase/functions/pipeline-orchestrator/index.ts` | `verify_jwt = off`; auth via service key **or** Vault `pipeline_cron_secret` (`verify_cron_secret` RPC). Calls `runPipeline({trigger:'cron'})`. |
| Manual trigger (admin) | `supabase/functions/run-pipeline/index.ts` | `verify_jwt = on`; additionally requires `users.role = 'admin'`. Calls `runPipeline({trigger:'manual'})`. |
| Core workflow | `supabase/functions/_shared/pipeline.ts` | Lock, stage orchestration, guards, `agent_runs`/`agent_logs`, `ai_agents` updates. |
| Scrape connectors | `_shared/connectors/*` | `simulated` (active), `amazon_paapi`/`walmart_io`/`custom_api` (stubs that throw a clear "not configured" error). |
| Analysis | `_shared/analysis.ts` | Score 0–100, classify, validate, compute `fingerprint`/`url_hash`, in‑batch dedupe. |
| Sync | `_shared/sync.ts` | Batched idempotent upserts: merchants → products (`onConflict fingerprint`) → deals (`onConflict source,external_id`). |
| Retry | `_shared/retry.ts` | `withRetry` exponential backoff + per‑attempt timeout. |
| Logging | `_shared/logging.ts` | `startRun`/`finishRun` → `agent_runs`; `log` → `agent_logs` (with `run_id` + `context`). |

Deployed functions (both `ACTIVE`): `pipeline-orchestrator` (v2, `verify_jwt=false`),
`run-pipeline` (v1, `verify_jwt=true`).

### Pipeline source namespace

The active source is the single seeded row in `deal_sources`:

| name | slug | source_type | enabled | priority | config |
|---|---|---|---|---|---|
| Simulated Source | `simulated` | `simulated` | `true` | 10 | `{ "max_items": 12, "categories": ["Tech","Fashion","Gaming","Home","Software","Travel"] }` |

Deals/products written by the pipeline carry **`source = 'simulated'`**. All count and
idempotency assertions below are scoped to `source = 'simulated'`. A separate process seeds
`source = 'demo'` rows (≈530) concurrently — those were never touched or relied upon.

> **Important behavioral note — day‑stable seed.** The simulated connector seeds its RNG
> from `today's UTC date + slug` (`connectors/simulated.ts`). Therefore:
> - **Within one UTC day**, re‑runs produce the *same* `external_id`s ⇒ idempotent (no new rows).
> - **Across UTC days**, a fresh batch with *new* `external_id`s is generated ⇒ ~12 new deals/day accumulate (by design — fresh daily deals).
>
> The test window crossed midnight UTC (23:57 Jun‑3 → 00:02 Jun‑4), so the `simulated` deal
> count legitimately grew from **11 (Jun‑3 batch)** to **23 (11 + 12 Jun‑4 batch)**. This is
> expected, not a regression; idempotency was verified *within* each day.

---

## 2. How to run / trigger the pipeline

### 2.1 Cron path (production, daily) — and the recommended test path

`pg_cron` job `alra-daily-pipeline` (`jobid 1`, schedule `0 6 * * *` UTC, active) runs:

```sql
select net.http_post(
  url := 'https://xtcyjewlrdecesnvzdnp.supabase.co/functions/v1/pipeline-orchestrator',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'pipeline_cron_secret')
  ),
  body := '{}'::jsonb,
  timeout_milliseconds := 300000
);
```

To trigger a run identically to cron, execute exactly that SQL (returns a `net` `request_id`).
`net.http_post` is **asynchronous** — it queues the request and returns immediately. Poll the
result with:

```sql
select status_code, content::text from net._http_response where id = <request_id>;
```

A successful response body looks like:

```json
{ "pipelineRunId": "…", "status": "success", "scraped": 12, "analyzed": 12,
  "synced": { "merchantsCreated": 0, "productsUpserted": 12, "dealsUpserted": 12 },
  "message": "Pipeline completed successfully." }
```

### 2.2 Admin "Run now" (`run-pipeline`)

```
POST https://xtcyjewlrdecesnvzdnp.supabase.co/functions/v1/run-pipeline
Authorization: Bearer <admin-user-JWT>
```

Validates the JWT, checks `users.role = 'admin'`, then runs the **same** `runPipeline` logic
with `trigger:'manual'`. From the frontend: `supabase.functions.invoke('run-pipeline')`
(`AgentsPage` "Run now"). Returns the same JSON shape (HTTP 500 when `status = 'failed'`).

### 2.3 Manual (psql / SQL editor)

Use the same SQL as §2.1, or invoke the function URL directly with a `Bearer` token that is
either the service‑role key or the `pipeline_cron_secret`.

---

## 3. Test matrix

| # | Test | Method | Expected | Actual | Result |
|---|---|---|---|---|---|
| 1 | Happy path | Trigger via cron SQL | New `pipeline_run_id`; `pipeline/scrape/analyze/sync` all `success`; logs linked by `run_id`; `ai_agents` updated | Run `fff73798…`: all 4 stages `success` (12→11→11); 5 logs linked; Discovery +12 / Analysis +11 / Verification +11, `last_run` bumped, Verification `success_rate=100` | **PASS** |
| 2 | Idempotency (same day) | Trigger again | `simulated` deal/product counts unchanged | Run `ffd937a9…`: synced 11 again, counts stayed **11 → 11** | **PASS** |
| 3 | Single‑run lock | Acquire lock manually, then trigger; test TTL | 1st acquire `true`, 2nd `false`; triggered run `skipped` (`lock_held`), foreign lock not released; expired lock re‑acquirable; release clears | acquire `true` / re‑acquire `false`; run `c4144668…` `skipped` reason `lock_held`, only `pipeline` row, lock still held (=1); after forcing expiry re‑acquire `true`; release → 0 locks | **PASS** |
| 4 | Empty‑scrape guard | Disable all sources, trigger, restore | Stops at scrape (skipped), no analyze/sync, no writes; sources restored | Run `f7ab5494…`: `scrape success (0/0)` + `pipeline skipped (empty_scrape)`, **no** analyze/sync rows, counts unchanged; source re‑enabled | **PASS** |
| 5 | Analyze→Sync failure path | Code review + isolated sync‑failure injection (trigger scoped to `source='simulated'`) | Analyze failure blocks sync; sync failure retries w/ backoff, records error, no duplicates | Run `a826b89e…`: scrape+analyze `success`, **sync `failed`** (`deal upsert failed: TEST…`, duration 6.6 s ≈ 3 retries), pipeline `failed` w/ error; **deals stayed 11** (no dupes). Found orphan‑product nuance (§5) — self‑healed by next run | **PASS** |
| 6 | Error handling / observability | Add temp unconfigured `amazon_paapi` source, trigger, delete | Source failure logged w/ error+context; no silent catch; run stays resilient | Run `6c79bdec…`: `scrape success`, `items_failed=1`; `error` log `…is not configured…` with `context.source`; simulated still synced 12; pipeline `success` | **PASS** |
| 7 | Build | `npm run build` (PowerShell, root) | Exit 0 | `tsc -b && vite build` → **exit 0**, built in 789 ms (only a non‑fatal chunk‑size warning) | **PASS** |

All `pipeline_run_id`s above are real and queryable in `agent_runs`.

---

## 4. Evidence (key query outputs)

### Test 1 — Happy path (`fff73798-0bd9-4426-b0d6-3881d28f9af0`)

Stage rows (`select stage,status,items_in,items_out,items_failed,duration_ms,metadata from agent_runs where pipeline_run_id=…`):

| stage | status | in | out | failed | dur(ms) | metadata |
|---|---|---|---|---|---|---|
| pipeline | success | 12 | 11 | 0 | 1494 | `{scraped:12, analyzed:11, synced:{merchantsCreated:0,productsUpserted:11,dealsUpserted:11}}` |
| scrape | success | 1 | 12 | 0 | 247 | `{}` |
| analyze | success | 12 | 11 | 0 | 6 | `{dropped:0, dedupedFrom:12}` |
| sync | success | 11 | 11 | 0 | 209 | `{merchantsCreated:0, productsUpserted:11, dealsUpserted:11}` |

Logs (all linked via `run_id`): `info "Pipeline started (cron)."` → `success "Scraped 12 item(s) from \"Simulated Source\"."` (`context {count:12,source:simulated}`) → `success "Analyzed 11 valid deal(s); dropped 0."` → `success "Synced 11 deal(s), 11 product(s), 0 new merchant(s)."` → `success "Pipeline completed successfully."`

`ai_agents` before → after: Discovery `1344 → 1356` (+12), Analysis `1247 → 1258` (+11),
Verification `1115 → 1126` (+11); all `status=active`, `last_run` updated, lock released (0 held).

> Note: scrape emits 12 raw items; `dedupeBatch` collapses one same‑day fingerprint collision, so 11 are analyzed/synced — `pipeline.items_out` reflects the 11 deduped, which is correct.

### Test 2 — Idempotency, same UTC day (`ffd937a9-adf7-446a-8ada-d829c388564a`)

Before / after `select count(*) … where source='simulated'`:

| | deals_sim | products_sim |
|---|---|---|
| before | 11 | 11 |
| after  | **11** | **11** |

Response synced 11 again, but **no new rows** — upsert on `(source,external_id)` / `fingerprint` is idempotent. (Reconfirmed on the Jun‑4 batch: a repeat run held counts at **23 / 23**.)

### Test 3 — Single‑run lock

```sql
select public.acquire_pipeline_lock('deal_pipeline',1800);  -- => true   (first)
select public.acquire_pipeline_lock('deal_pipeline',1800);  -- => false  (held)
-- lock row: locked_by='service', expires_at = locked_at + 30 min, still_valid=true
```

Triggered while held → run `c4144668…` returned `status:"skipped"`,
`message:"Another pipeline run is already in progress."`. `agent_runs` for that run contained
**only** a `pipeline` row `status=skipped metadata={reason:"lock_held"}`; log
`warning "Pipeline already running; this invocation was skipped."`. The foreign lock was
**still held (count=1)** afterward — the skip path returns *before* the `finally` release, so
it never releases a lock it doesn't own (correct).

TTL: `update agent_locks set expires_at = now()-'1s'` then
`acquire_pipeline_lock('deal_pipeline',1800)` → **`true`** (stale lock auto‑deleted on acquire).
`release_pipeline_lock('deal_pipeline')` → **0 rows** remaining.

### Test 4 — Empty‑scrape guard (`f7ab5494-597a-45bf-bea4-65c1627bc12e`)

With `enabled=false` on the only source, response `status:"skipped"`,
`message:"No deals were scraped."`. Stage rows:

| stage | status | in | out | metadata |
|---|---|---|---|---|
| pipeline | skipped | 0 | 0 | `{reason:"empty_scrape", scrapeFailures:0}` |
| scrape | success | 0 | 0 | `{}` |

**No `analyze`/`sync` rows.** `deals_sim`/`products_sim` unchanged (11 / 11) — no writes.
Source then restored to `enabled=true` (verified single row, slug `simulated`, priority 10).

### Test 5 — Sync failure with retry/backoff (`a826b89e-1e63-4b25-b5b6-bcaed1726484`)

Injection (fully isolated — only matches the pipeline's own rows, so concurrent `demo`
seeding is unaffected; **dropped immediately after the test**):

```sql
create function public._test_block_sim_deals() returns trigger language plpgsql as $$
  begin raise exception 'TEST: simulated sync failure injection'; end; $$;
create trigger ztest_block_sim_deals before insert or update on public.deals
  for each row when (new.source = 'simulated') execute function public._test_block_sim_deals();
```

Result:

| stage | status | in | out | dur(ms) | error |
|---|---|---|---|---|---|
| pipeline | failed | 0 | 0 | 7740 | `Sync stage failed: deal upsert failed: TEST: simulated sync failure injection` |
| scrape | success | 1 | 12 | 122 | – |
| analyze | success | 12 | 12 | 4 | – |
| sync | **failed** | 12 | 0 | **6626** | `deal upsert failed: TEST: simulated sync failure injection` |

- **Retry + backoff confirmed**: sync took ~6.6 s = 4 attempts with `withRetry({retries:3, baseDelayMs:800})` backoff (≈0.8 + 1.6 + 3.2 s).
- **No duplicates / no bad deal writes**: `deals_sim` stayed **11**.
- **No silent failure**: the exact error text is persisted in `agent_runs.error` for both `sync` and `pipeline`, and surfaced in the HTTP response.

After dropping the trigger, a normal run (`5058d565…`) succeeded and **self‑healed** the
partial state: `deals_sim 23, products_sim 23, orphan_products 0`.

**Code‑path references**

- Analyze failure blocks sync — `_shared/pipeline.ts:193‑221`: the analyze stage is wrapped in `try/catch`; on throw it does `finishRun(analyzeRun,{status:'failed',…})`, marks the Analysis agent `error`, and **re‑throws**. Because `SYNC` (`pipeline.ts:244+`) is strictly *after* the analyze block, a throw skips it entirely → outer `catch` (`pipeline.ts:290‑301`) finishes `pipeline` as `failed`. Writes happen **only** in sync, so nothing is persisted.
- "No valid deals" guard — `pipeline.ts:224‑242`: if `analyzed.length === 0`, pipeline finishes `skipped` (`reason:no_valid_deals`) and returns before sync.
- Sync retry/backoff & no‑duplicate — `pipeline.ts:248‑252` wraps `upsertDeals` in `withRetry({retries:3, baseDelayMs:800, timeoutMs:30000})`; `_shared/retry.ts:26‑45` implements exponential backoff + per‑attempt timeout. Idempotency comes from `_shared/sync.ts:94` (`upsert products onConflict 'fingerprint'`) and `:131` (`upsert deals onConflict 'source,external_id'`), so a retry re‑applies the same upsert without creating duplicates.

### Test 6 — Per‑source failure observability (`6c79bdec-fd98-486b-9eff-fe1e09a1b512`)

Temp source `test-amazon-unconfigured` (`amazon_paapi`, no credentials, priority 999) added
alongside the simulated source, then deleted. Scrape stage: `status=success, items_in=2,
items_out=12, items_failed=1`. Logs for the run:

- `error` — `Source "TEST Amazon Unconfigured" failed: Amazon PA-API source … is not configured: set access_key, secret_key and partner_tag in the source credentials.` `context = {source:"test-amazon-unconfigured"}`
- `success` — `Scraped 12 item(s) from "Simulated Source".` `context = {count:12, source:"simulated"}`

One source failing is recorded (error text + context) but does **not** abort the run — the
healthy source still scrapes/analyzes/syncs and the pipeline completes `success`. Temp source
deleted afterward (`deal_sources` back to its single original row).

---

## 5. Guard / lock / idempotency findings + bug note

- **Single‑run guard** (`agent_locks` + `acquire/release_pipeline_lock`): correct. Overlapping invocations are `skipped` (not duplicated); the skip path does not release a lock it doesn't hold; expired locks are reclaimed on the next acquire (TTL = 1800 s).
- **Empty‑scrape guard**: correct. Pipeline stops at scrape with no analyze/sync and no DB writes.
- **Idempotency**: correct *within a UTC day* (re‑runs add zero rows). Across days, new `external_id`s intentionally create a fresh batch (≈12/day). Both products (`fingerprint`) and deals (`source,external_id`) upsert without duplicates.
- **Failure recording**: correct and explicit — every failure path writes `agent_runs.error` and an `error`/`warning` `agent_logs` entry with `context`. No silent catches were observed in code or behavior.

### Finding (design nuance, not a code change): non‑atomic product→deal sync

`upsertDeals` (`_shared/sync.ts`) upserts **products first, then deals**, in two separate
statements with no surrounding transaction. When the deal upsert fails (Test 5), the product
upsert has **already committed**, leaving products with no corresponding deal (12 transient
"orphan" products were observed). Consequences:

- It is **not a duplication bug** — products are keyed by `fingerprint`, so re‑runs don't multiply them.
- It is **self‑healing** — the next successful run re‑upserts the same products (no‑op) and creates the missing deals. Verified: after the healed run, `orphan_products = 0`.
- User‑facing `deals` were never left partial or duplicated (count stayed correct throughout).

**No fix applied** (the task is verification‑only and the behavior is safe/self‑healing).
*Optional hardening for the future:* wrap the products+deals upserts of a sync batch in a
single DB transaction (e.g. an RPC) so a deal failure rolls back the product writes too, or
write deals before/with products. Logged here as a follow‑up, not a regression.

No other bugs were found. No pipeline logic was modified during testing.

---

## 6. How to operate / monitor

**Where to look**

| Table | What it tells you |
|---|---|
| `agent_runs` | One row per stage per run. Filter by `pipeline_run_id`. Watch `status` (`running/success/failed/skipped`), `items_in/out/failed`, `duration_ms`, `error`, `metadata`. |
| `agent_logs` | Structured human‑readable trail. Join `run_id → agent_runs.id`. `log_level` ∈ `info/success/warning/error`; `context` holds source/counts. |
| `ai_agents` | Rollups per agent type (`Discovery/Analysis/Verification`): `status`, `last_run`, `processed_count`, `success_rate`. |
| `deal_sources` | Connector config + `last_run_at` / `last_status` per source. |
| `agent_locks` | Should be **empty** between runs; a lingering row past `expires_at` indicates a crashed run (auto‑reclaimed on next acquire). |
| `cron.job` / `cron.job_run_details` | The daily schedule and its execution history. |
| `net._http_response` | Raw HTTP response from a `net.http_post` trigger (status code + body). |

**Read a full run by `pipeline_run_id`**

```sql
-- stage breakdown
select stage, status, items_in, items_out, items_failed, duration_ms, error, metadata
from agent_runs where pipeline_run_id = '<uuid>' order by started_at;

-- logs for that run
select l.created_at, r.stage, l.log_level, l.message, l.context
from agent_logs l join agent_runs r on r.id = l.run_id
where r.pipeline_run_id = '<uuid>' order by l.created_at;
```

**Most recent runs**

```sql
select pipeline_run_id, max(status) as status, min(started_at) as started, count(*) as stages
from agent_runs group by pipeline_run_id order by started desc limit 10;
```

**Health checks**

```sql
select count(*) as locks_held from agent_locks;                         -- expect 0 at rest
select slug, enabled, last_status, last_run_at from deal_sources;       -- expect simulated enabled
select source, count(*) from deals  group by source;                    -- pipeline rows = source 'simulated'
```

A run is healthy when all four stages are `success` (or the pipeline is a deliberate
`skipped` with `reason ∈ {lock_held, empty_scrape, no_valid_deals}`), `agent_locks` is empty,
and the latest `agent_logs` end with `"Pipeline completed successfully."`.

---

## 7. Test run IDs (reference)

| Run | `pipeline_run_id` | Outcome |
|---|---|---|
| Happy path (T1) | `fff73798-0bd9-4426-b0d6-3881d28f9af0` | success |
| Idempotency (T2) | `ffd937a9-adf7-446a-8ada-d829c388564a` | success (no new rows) |
| Lock skip (T3) | `c4144668-49be-4800-94c1-7e4f1d07444f` | skipped (`lock_held`) |
| Empty scrape (T4) | `f7ab5494-597a-45bf-bea4-65c1627bc12e` | skipped (`empty_scrape`) |
| Sync failure (T5) | `a826b89e-1e63-4b25-b5b6-bcaed1726484` | failed (sync) |
| Heal run | `5058d565-ebca-4a3f-b88d-da73919ffcc8` | success (orphans → 0) |
| Idempotency Jun‑4 | `abd4a8a1-3166-4df6-b0c7-d9de0c290e77` | success (23/23) |
| Source failure (T6) | `6c79bdec-fd98-486b-9eff-fe1e09a1b512` | success (`items_failed=1`) |

---

## 8. Cleanup / restoration

Restored to original operational state and verified:

- `deal_sources`: 1 row, `Simulated Source` (`simulated`), `enabled=true`, priority 10 (test source deleted; toggled source re‑enabled).
- `agent_locks`: 0 rows (no held locks).
- Test injection objects removed: trigger `ztest_block_sim_deals` and function `_test_block_sim_deals` — both confirmed absent (`leftover_fn=0, leftover_trg=0`).
- No leftover test config (`leftover_sources=0`).
- `npm run build` → exit 0.

Pipeline‑created `simulated` deals/runs from normal runs were left in place (allowed): the
`simulated` namespace holds 23 deals / 23 products (Jun‑3 + Jun‑4 daily batches), consistent
and orphan‑free. The `demo` namespace was never touched.
