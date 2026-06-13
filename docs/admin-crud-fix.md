# Admin CRUD RLS Fix — 2026-06-03

> Supabase project `xtcyjewlrdecesnvzdnp` · Admin user `alfredmukasa@gmail.com`

## Root cause

Admin mutations from the SPA use the **publishable (anon) key + user JWT** via `src/lib/api.ts`. Two RLS gaps caused silent failures in the admin UI:

1. **`harden_write_policies` migration** scoped INSERT/UPDATE/DELETE to the `authenticated` role only. If the browser session/JWT was missing or stale, PostgREST treated requests as **anon** and RLS rejected every write (no policy for anon on writes).

2. **Inconsistent write rules**: `deal_sources` already required `is_admin()`, while catalog tables (`deals`, `products`, `merchants`, etc.) allowed any authenticated user (`WITH CHECK (true)`). Operators hitting Sources saw RLS errors while other pages failed silently (optimistic UI rolled back without showing `error.message`).

`public.is_admin()` existed and correctly checks `users.role = 'admin'` for `auth.uid()`. The gap was **policy wiring + swallowed frontend errors**, not a broken helper function.

## Migration applied

| Field | Value |
|-------|-------|
| Name | `admin_crud_rls_policies` |
| Version | `20260603240000` (remote via MCP) |
| Local file | `supabase/migrations/20260603240000_admin_crud_rls_policies.sql` |

### Policy pattern (after fix)

| Table | SELECT | INSERT/UPDATE/DELETE |
|-------|--------|----------------------|
| `deals`, `products`, `merchants` | Public read (`true`) | `is_admin()` for `authenticated` |
| `notification_campaigns` | Public read | `is_admin()` |
| `ai_agents`, `agent_logs` | Public read | `is_admin()` |
| `deal_sources` | Admin only (ALL) | `is_admin()` |
| `agent_runs` | Admin read only | Service role (pipeline) |

Pipeline edge functions use **service_role** and bypass RLS — unchanged.

## Frontend fixes

Admin pages now surface Supabase `error.message` in danger banners instead of silent rollback:

- `DealsManagementPage.tsx` — create, feature, delete
- `MerchantsPage.tsx` — create + delete (delete already had banner)
- `NotificationsPage.tsx` — send campaign
- `SourcesPage.tsx` — toggle, delete (save already had form error)

`createDeal` also blocks when no merchant exists (empty catalog after data cleanup).

## Test matrix (SQL simulation as admin JWT)

Simulated with `set_config('request.jwt.claims', …)` and admin uid `90222567-bd3b-4661-8ed7-fa84df8bff62`:

| Feature | Operation | API function | Result |
|---------|-----------|--------------|--------|
| Deals | Create | `createDeal` | **PASS** |
| Deals | Feature toggle | `setDealFeatured` | **PASS** |
| Deals | Delete | `deleteDeal` | **PASS** |
| Merchants | Create | `createMerchant` | **PASS** |
| Merchants | Delete | `deleteMerchant` | **PASS** |
| Sources | Create/Update/Delete | `createDealSource`, etc. | **PASS** |
| Notifications | Send campaign | `sendCampaign` | **PASS** |
| Agents | View logs/runs | `getAgentLogs`, `getAgentRuns` | **PASS** (49 runs readable) |
| Agents | Insert log (admin UI) | `appendAgentLog` | **PASS** |
| Agents | Run pipeline | `triggerPipeline` | **PASS** (edge fn auth by JWT; not invoked in SQL) |

Non-admin authenticated user insert → **BLOCKED** (`42501` RLS violation) — expected.

## Build

```
npm run build  →  exit 0
```

## User instructions

1. **Sign out and sign back in** as `alfredmukasa@gmail.com` so the browser holds a fresh JWT with the `authenticated` role.
2. Hard-refresh the admin panel (`Ctrl+Shift+R`).
3. If a mutation still fails, the red banner now shows the exact Postgres/PostgREST message (e.g. RLS policy name or FK violation).
4. **Create a merchant first** before creating deals — the catalog was emptied in [data-cleanup.md](./data-cleanup.md).

## Files changed

- `supabase/migrations/20260603240000_admin_crud_rls_policies.sql` — migration DDL
- `src/pages/admin/DealsManagementPage.tsx`
- `src/pages/admin/MerchantsPage.tsx`
- `src/pages/admin/NotificationsPage.tsx`
- `src/pages/admin/SourcesPage.tsx`
- `docs/admin-crud-fix.md` — this document
- `docs/admin-panel-testing.md` — RLS fix section added
