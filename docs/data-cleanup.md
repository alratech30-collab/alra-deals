# Catalog data cleanup — real backend only

Executed **2026-06-03** on Supabase project `xtcyjewlrdecesnvzdnp`.

## What was removed

| Source | Deals (before) | Products (before) | Decision |
|--------|----------------|---------------------|----------|
| `demo` | 530 | 530 | Deleted — `scripts/seedDemoProducts.ts` / removed `npm run seed:demo` |
| `simulated` | 23 | 23 | Deleted — pipeline fake connector output |
| `NULL` (legacy seed) | 22 | 22 | Deleted — Picsum URLs + titles matching deprecated `src/data/deals.json` |

**Join rows cleaned** (scoped to removed deals only):

- `analytics_events`: 5
- `saved_deals`: 6
- `viewed_deals`: 10

**Totals deleted:** 575 deals, 575 products.

**After cleanup:** 0 deals, 0 products, 0 orphan products. No `users`, `merchants`, `ai_agents`, `agent_runs`, `agent_logs`, or `deal_sources` config rows were deleted (except state change below).

## `deal_sources` state

| Slug | Name | Type | Enabled |
|------|------|------|---------|
| `simulated` | Simulated Source | `simulated` | **false** |
| `amazon-template` | Amazon PA-API (template) | `amazon_paapi` | **false** (credentials empty; duplicate slug safe via `ON CONFLICT DO NOTHING`) |

No enabled sources → pipeline scrape returns empty → analysis/sync skipped (by design).

## Static mock JSON

Removed unused files under `src/data/` (`deals.json`, `merchants.json`, etc.). The app reads live Supabase via `src/lib/api.ts` only.

## How to populate real data

1. **Admin → Sources** (`/admin/sources`): enable a source (or add Amazon/Walmart/custom), set `credentials` JSON (API keys), tune `config` (`max_items`, categories).
2. **Admin → Agents**: click **Run now** (`triggerPipeline` → `run-pipeline` Edge Function), or wait for daily `pg_cron`.
3. **Manual deals**: Admin → Deals → create (inserts `products` + `deals` without pipeline).

Stubs (`amazon_paapi`, `walmart_io`) throw a clear error until credentials are valid; failed sources are logged in `agent_logs` without stopping other enabled sources.

## Verification queries

```sql
SELECT source, count(*) FROM deals GROUP BY source;   -- expect empty
SELECT slug, enabled FROM deal_sources ORDER BY priority;
SELECT count(*) FROM products p
WHERE NOT EXISTS (SELECT 1 FROM deals d WHERE d.product_id = p.id);  -- 0
```

## Code changes

- `package.json`: removed `seed:demo` script
- `backend.md`: notes on no demo seed + disabled simulated
- `SourcesPage.tsx`: copy/stats reflect “no enabled connector” when empty

Preserve admin: `alfredmukasa@gmail.com` remains `role=admin`.
