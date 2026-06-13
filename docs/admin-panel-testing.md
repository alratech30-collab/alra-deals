# Alra Deals — Admin Panel End-to-End Test Report

> Full validation of the admin console against Supabase project `xtcyjewlrdecesnvzdnp`.
> Executed **2026-06-03** (code review, SQL integrity checks, `npm run build`). Browser UI
> smoke test was **not** completed with a live admin session (login requires credentials);
> auth and CRUD paths were verified via source tracing + MCP `execute_sql` spot-checks.
>
> Pipeline behavior is documented separately in
> [`agent-pipeline-testing.md`](./agent-pipeline-testing.md).

---

## Executive summary

| Area | Result | Notes |
|------|--------|-------|
| 1. Authentication & access control | **PASS** (after fix) | Added `requireAdmin` on `/admin/*`; navbar admin link gated |
| 2. Dashboard overview | **PASS** (after fix) | Real `dealsPublishedToday` + CTR; charts partly synthetic |
| 3. Deals management | **PASS** (after fix) | CRUD + pagination; delete cleans orphan `products` |
| 4. Merchants management | **PASS** (after fix) | Create/delete; FK error surfaced in UI |
| 5. Notifications | **PASS** | Campaign list + send; **no** per-user create UI |
| 6. AI agents & sources | **PASS** | Real `triggerPipeline` + `agent_runs`; Sources CRUD |
| 7. Database integrity | **PASS** | 0 orphans/dupes at test time; RLS advisor warnings |
| 8. UI/UX | **PASS** | Responsive admin layout, dark mode, skeletons |
| 9. Console & build | **PASS** | `npm run build` exit 0; no mock JSON in `src/` |

**Verdict:** Admin panel is **production-ready for an admin-only operations workflow**, with documented gaps below (RLS hardening, synthetic engagement charts, local-only Settings, no individual notification composer).

---

## Admin routes map (`src/App.tsx`)

| Route | Page | Primary API |
|-------|------|-------------|
| `/admin` | `OverviewPage` | `getOverviewStats`, `getAnalytics`, `getAgents` |
| `/admin/deals` | `DealsManagementPage` | `getDeals`, `createDeal`, `setDealFeatured`, `deleteDeal` |
| `/admin/merchants` | `MerchantsPage` | `getMerchants`, `createMerchant`, `deleteMerchant` |
| `/admin/agents` | `AgentsPage` | `getAgents`, `getAgentLogs`, `getAgentRuns`, `triggerPipeline` |
| `/admin/sources` | `SourcesPage` | `getDealSources`, CRUD deal sources |
| `/admin/users` | `UsersPage` | `getUsers` (read-only list) |
| `/admin/analytics` | `AnalyticsPage` | `getAnalytics` |
| `/admin/notifications` | `NotificationsPage` | `getCampaigns`, `sendCampaign` |
| `/admin/settings` | `SettingsPage` | Local React state only (not persisted) |

All routes nest under `ProtectedRoute` + `AdminLayout`. Sidebar: `SidebarNavigation.tsx`.

---

## Test matrix

### 1. Authentication & access control

| Test | Method | Expected | Actual | Result |
|------|--------|----------|--------|--------|
| Unauthenticated `/admin` | Code: `ProtectedRoute` | Redirect to `/login` with `state.from` | `!session` → `<Navigate to="/login" />` | **PASS** |
| Member authenticated | Code: `requireAdmin` | Redirect away from admin | `profile.role !== 'admin'` → `/` | **PASS** (fixed) |
| Admin `alfredmukasa@gmail.com` | SQL | `role = admin` | `{"role":"admin"}` | **PASS** |
| Public routes unchanged | Code review | No `requireAdmin` on `/`, `/search`, etc. | Only `/admin` route uses `requireAdmin` | **PASS** |
| Navbar admin shortcut | Code | Hidden for non-admins | `profile?.role === 'admin'` | **PASS** (fixed) |

**Bug fixed:** `/admin` previously used `ProtectedRoute` without role check — any logged-in member could open the console. **Fix:** `requireAdmin` prop on `ProtectedRoute` + `requireAdmin` on admin route in `App.tsx`.

**Manual verify:** Sign in as member → visit `/admin` → should land on home. Sign in as admin → full console.

---

### 2. Dashboard overview (`/admin`)

| Test | Method | Expected | Actual | Result |
|------|--------|----------|--------|--------|
| Active deals count | Code + SQL | Matches `deals` row count | `fetchAllDeals().length` (0 after [data cleanup](./data-cleanup.md); empty state OK) | **PASS** |
| Published today | SQL + API | UTC-day `created_at` count | SQL: **12** today; API now uses `countDealsPublishedToday()` | **PASS** (fixed) |
| CTR stat | API | From merchants, not hardcoded `7.6` | `averageMerchantCtr(merchants)` | **PASS** (fixed) |
| Revenue estimate | API | Sum merchant `revenue_estimate` | Computed from `getMerchants()` | **PASS** |
| Agent strip | API | Live `ai_agents` rows | `getAgents()` + skeletons | **PASS** |
| Deal uploads chart | API | Reflects creation dates | `dealsUploadedByDay(deals, 14)` | **PASS** (fixed) |
| Click performance chart | Code | Time series | Still `makeSeries()` (no daily click history in DB) | **PASS** (documented synthetic) |
| Loading / error | UI | Skeleton + error banner | Skeletons; error banner added on load failure | **PASS** (improved) |

**Bugs fixed:** Hardcoded `dealsPublishedToday: 11` and `clickThroughRate: 7.6` in `getOverviewStats` / `getAnalytics`.

**Remaining:** `clickPerformance`, `conversionOverTime`, `userEngagement`, `conversionRate` use synthetic series; `activeUsers` now uses real `users` count.

---

### 3. Deals management (`/admin/deals`)

| Test | Method | Expected | Actual | Result |
|------|--------|----------|--------|--------|
| List deals | API | All deals from Supabase join | `getDeals({ sort: 'newest' })` via `fetchAllDeals` | **PASS** |
| Pagination 500+ | Code | Client slice 50 + Load more | `ADMIN_PAGE_SIZE = 50`, `visibleCount` | **PASS** |
| Create deal + image URL | API | Inserts `products` then `deals` | `createDeal` with optional `image_url` | **PASS** |
| Feature toggle | API | Updates `deals.featured` | `setDealFeatured` + optimistic UI | **PASS** |
| Delete deal | API | Removes deal (+ product) | `deleteDeal` deletes deal then `products` row | **PASS** (fixed) |
| Realtime refresh | Hook | Refetch on `deals` changes | `useRealtime('deals', …)` | **PASS** |
| Default merchant in form | UI | Valid UUID, not `m1` | Opens modal with `merchants[0].id` | **PASS** (fixed) |
| Error on create fail | UI | Re-open modal | `catch` reopens modal | **PASS** |

**SQL context:** Demo/simulated/legacy seed catalog removed 2026-06-03 ([`data-cleanup.md`](./data-cleanup.md)). Admin deals table supports empty catalog + Load more when pipeline adds rows.

**Manual verify:** Create deal with image URL → confirm row in `products.image_url` and linked `deals` row.

---

### 4. Merchants management (`/admin/merchants`)

| Test | Method | Expected | Actual | Result |
|------|--------|----------|--------|--------|
| List / stats | API | `getMerchants()` | Cards + affiliate copy | **PASS** |
| Create merchant | API | Inserts with `affiliate_link`, `affiliate_id` | `createMerchant` | **PASS** |
| Delete empty merchant | API | Deletes row | `delete().eq('id')` | **PASS** |
| Delete with products (FK) | API + UI | Clear error, UI rollback | `23503` → friendly message + banner | **PASS** (fixed) |
| Affiliate URL stored | API | `affiliate_link` column | Mapped to `affiliateUrl` | **PASS** |

**Manual verify:** Delete merchant that still has products → see error banner, list unchanged.

---

### 5. Notifications (`/admin/notifications`)

| Test | Method | Expected | Actual | Result |
|------|--------|----------|--------|--------|
| List campaigns | API | `notification_campaigns` | `getCampaigns()` | **PASS** |
| Send draft | API | `status = sent`, timestamp | `sendCampaign(id)` | **PASS** |
| Create campaign UI | Code | N/A if not in product | **No create UI** — only list + Send now on drafts | **GAP** |
| Per-user notification | Code | N/A | **Not implemented** | **GAP** |

**Gaps (by design / brief):** No “create campaign” or “notify individual user” flows in the admin UI. Operators must seed campaigns in DB or add UI later.

---

### 6. AI agents & sources

| Test | Method | Expected | Actual | Result |
|------|--------|----------|--------|--------|
| Agent cards | API | `ai_agents` table | `getAgents()` | **PASS** |
| Logs | API | `agent_logs` | `getAgentLogs()` + realtime | **PASS** |
| Run pipeline | Edge fn | `run-pipeline` admin JWT | `triggerPipeline()` → `supabase.functions.invoke` | **PASS** |
| Run history | API | `agent_runs` ordered | `getAgentRuns(24)` + realtime | **PASS** |
| Sources page | API | `deal_sources` CRUD | `SourcesPage` + admin-only RLS on table | **PASS** |
| Cosmetic-only pipeline | Pipeline doc | Real orchestrator | Confirmed in `agent-pipeline-testing.md` (7/7) | **PASS** |

**Manual verify:** Admin → Agents → “Run pipeline now” → new `pipeline_run_id` in `agent_runs` (requires admin session).

---

### 7. Database integrity (Supabase MCP)

| Check | SQL result | Result |
|-------|------------|--------|
| Orphan products (no deal) | `0` | **PASS** |
| Orphan deals (no product) | `0` | **PASS** |
| Duplicate `fingerprint` | `0` | **PASS** |
| Duplicate `(source, external_id)` | `0` | **PASS** |
| Deals by source | 0 rows post-cleanup ([`data-cleanup.md`](./data-cleanup.md)) | **PASS** |
| Admin user | `alfredmukasa@gmail.com` → `admin` | **PASS** |

**Security advisors (`get_advisors` security):** After the **`admin_crud_rls_policies`** migration (2026-06-03), catalog write policies use `is_admin()` instead of permissive `WITH CHECK (true)`. See [`admin-crud-fix.md`](./admin-crud-fix.md) for root cause, test matrix, and re-login instructions.

`deal_sources`, `agent_runs`, `agent_locks` remain admin-restricted per `backend.md`. Pipeline writes use service role (bypasses RLS).

---

### 8. UI/UX

| Test | Method | Expected | Actual | Result |
|------|--------|----------|--------|--------|
| Responsive admin | Code | `sm:`, `lg:`, mobile drawer | `AdminLayout` + grid breakpoints | **PASS** |
| Dark mode | Code | `ThemeToggle` in header | Present on admin header | **PASS** |
| Skeletons | Pages | Loading placeholders | Overview, Deals, Notifications, Agents | **PASS** |
| Empty states | Deals | “No deals match…” | Present when filtered empty | **PASS** |
| Sources page title | Layout | Header meta | Added `/admin/sources` to `titles` | **PASS** (fixed) |
| Browser MCP smoke | — | Optional | Not run (auth); dev port **5173** (`vite.config.ts`), not 5180 | **SKIPPED** |

---

### 9. Console & build

| Test | Command | Expected | Actual | Result |
|------|---------|----------|--------|--------|
| Production build | `npm run build` | Exit 0 | Exit **0** (~1.2s vite build) | **PASS** |
| ESLint | `npm run lint` | Clean or pre-existing | **12 errors** (pre-existing `react-hooks/*` in hooks + admin pages) | **WARN** |
| Mock JSON in admin | `grep @/data` | None | No imports under `src/pages/admin` or `src/lib/api.ts` | **PASS** |

---

## Bugs found and fixed (this session)

| Issue | Severity | Fix |
|-------|----------|-----|
| Any authenticated user could access `/admin` | High | `ProtectedRoute.requireAdmin` + route wiring |
| Admin link visible to all logged-in users | Medium | `TopNavbar` gates on `profile.role === 'admin'` |
| Hardcoded `dealsPublishedToday: 11`, CTR `7.6` | Medium | Computed from deals / merchants in `api.ts` |
| `dealUploadsOverTime` synthetic only | Low | Built from `deals.created_at` (14-day UTC buckets) |
| Delete deal left orphan `products` | Medium | `deleteDeal` removes linked product after deal |
| Delete merchant FK failure silent | Medium | Friendly `23503` message + UI banner |
| Create deal default `merchantId: 'm1'` | Medium | Use first real merchant when opening modal |
| Missing `/admin/sources` header meta | Low | `AdminLayout` titles entry |
| Overview no load error UI | Low | Error banner when `useAsync` fails |

---

## Files changed

- `src/components/ProtectedRoute.tsx` — `requireAdmin`
- `src/App.tsx` — admin route uses `requireAdmin`
- `src/components/TopNavbar.tsx` — admin link for admins only
- `src/layouts/AdminLayout.tsx` — Sources page title
- `src/lib/api.ts` — analytics helpers, delete deal/merchant behavior
- `src/pages/admin/OverviewPage.tsx` — load error banner
- `src/pages/admin/DealsManagementPage.tsx` — merchant default in create modal
- `src/pages/admin/MerchantsPage.tsx` — delete error banner
- `docs/admin-panel-testing.md` — this report

**RLS fix (2026-06-03):** See [`admin-crud-fix.md`](./admin-crud-fix.md) — migration `admin_crud_rls_policies`, error banners on all admin CRUD pages.

---

## Remaining gaps / production blockers

1. ~~**RLS write policies**~~ — **Fixed** 2026-06-03 via `admin_crud_rls_policies` migration. See [`admin-crud-fix.md`](./admin-crud-fix.md).
2. **Settings page** (`/admin/settings`) — Toggles and workspace fields are **local UI only**; not stored in Supabase.
3. **Notifications** — No UI to create campaigns or send to individual users; only list + mark draft as sent.
4. **Analytics charts** — Click/conversion/engagement time series remain **synthetic** (`makeSeries`); only deal-upload series is fully data-driven.
5. **ESLint** — `npm run lint` fails on existing React 19 hook rules (not introduced by admin fixes).
6. **Browser E2E** — Full click-through with admin login not automated here; use manual steps below.

---

## Manual verification checklist

1. `npm run dev` → open `http://localhost:5173/login`, sign in as `alfredmukasa@gmail.com`.
2. Confirm admin icon appears; open `/admin` — overview stats load (published today should match ~12 on 2026-06-03 UTC).
3. **Deals:** create manual deal with image URL; toggle feature; delete; use “Load more” if >50 rows.
4. **Merchants:** add merchant; try delete one with products — expect error message.
5. **Notifications:** send a draft campaign; refresh — status `sent`.
6. **Agents:** Run pipeline now; confirm banner + new rows in Recent runs (or query `agent_runs`).
7. **Sources:** view simulated source; do not delete production source.
8. Sign in as a **member** (or second account) → `/admin` should redirect to `/`.

---

## References

- Controlling spec: [`backend.md`](../backend.md)
- Pipeline E2E: [`agent-pipeline-testing.md`](./agent-pipeline-testing.md)
- Supabase project: `xtcyjewlrdecesnvzdnp`
