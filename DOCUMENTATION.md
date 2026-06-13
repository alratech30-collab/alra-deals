# Alra Deals — Project Documentation

> A premium, AI-powered deal discovery platform presented like a financial newsroom for shopping deals. Built as a production-style React single-page application with a fully designed user-facing platform and a Stripe/Vercel-tier admin console.

- **Status:** Complete and verified. `npm run build` passes with zero TypeScript/build errors; the dev server boots cleanly and all routes render.
- **Project location:** `C:\Users\alfre\source\alra-deals`
- **Local URL:** `http://localhost:5180/` (admin at `http://localhost:5180/admin`)

---

## 1. Overview

Alra Deals shows users the best verified discounts, coupons, and affiliate deals from multiple merchants. The product has two systems:

1. **User-facing deal platform** — editorial, news-style browsing of curated deals.
2. **Admin dashboard** — operational console for deals, merchants, AI agents, analytics, users, and notifications.

The visual language is deliberately *not* an e-commerce template. It leans on a hybrid of Bloomberg (clean financial layout), Apple (minimal premium), Notion (spacing/typography), and Stripe (dashboard UX), expressed through an "ethereal glass / dark-tech" aesthetic.

The data is currently **mock JSON**, served through an API-ready data layer so a real backend (for example a FastAPI service) can drop in behind the same async contract with no UI changes.

---

## 2. Tech Stack

| Concern | Choice |
|---|---|
| Build tool | Vite 8 |
| Framework | React 19 + TypeScript |
| Routing | React Router 7 (`react-router-dom`) |
| Styling | Tailwind CSS v4 (CSS-first `@theme`, class-based dark mode) |
| Animation | Motion (`motion`) / Framer Motion 12 |
| Charts | Recharts 3 |
| Icons | `@phosphor-icons/react` (single icon family) |
| Fonts | `@fontsource-variable/geist`, `@fontsource-variable/newsreader`, `@fontsource/geist-mono` (self-hosted, no Google `<link>`) |
| Utilities | `clsx` |
| Linting | ESLint 10 + typescript-eslint |

### Scripts (`package.json`)

```bash
npm run dev      # start Vite dev server (fixed port 5180)
npm run build    # tsc -b && vite build (type-check + production build)
npm run preview  # preview the production build
npm run lint     # eslint
```

---

## 3. Getting Started

```bash
cd C:\Users\alfre\source\alra-deals
npm install
npm run dev
```

Then open **http://localhost:5180/**.

### Important: port note

The dev server is pinned to **port 5180** with `strictPort: true` in `vite.config.ts`. This was done deliberately because another, unrelated Vite project on this machine occupies port `5173` and shows the stock "Get started / Count is 0" template. **Alra Deals only runs on 5180** — if you see the default Vite welcome page, you are on the wrong port (5173), not on Alra Deals.

```ts
// vite.config.ts
server: {
  port: 5180,
  strictPort: true,
},
resolve: {
  alias: { '@': '<project>/src' },  // import via '@/...'
},
```

---

## 4. Design System

The design system is implemented with Tailwind v4 CSS-first tokens in `src/index.css`. Semantic tokens flip between light and dark; brand accents are stable across themes.

### Theme & color tokens

- **Dark base (default):** OLED-leaning black — `--bg: #050505`, surfaces `#0f0f10` / `#161618`, foreground `#f3f3f1`.
- **Light base:** warm off-white — `--bg: #fbfbfa`, surfaces `#ffffff` / `#f3f2ee`, foreground off-black `#111111` (never pure black).
- **Accent (savings):** electric/neon green `--color-accent: #00e599` (+ `accent-soft`, `accent-deep`, `accent-dim`).
- **Secondary accent:** electric blue `--color-blue: #4d9fff`.
- **Semantic:** `--color-danger: #ff5c5c`, `--color-warning: #ffb547`.
- **Hairlines & glows:** translucent hairline borders plus low-opacity emerald/blue mesh glow tokens for ambient backgrounds.

### Typography

- **Headings (h1–h4):** Newsreader (editorial serif), tight tracking `-0.02em`, line-height `1.08` — this is what sells the "financial newsroom" feel.
- **Body / UI:** Geist (variable sans).
- **Numbers / prices / scores / timers / meta:** Geist Mono with tabular figures (`"tnum"`) — the Bloomberg/financial vibe.

> Note: The original brief mentioned Inter. The applied "Taste Skill" anti-slop design direction (requested later) **replaces Inter** with Geist + Newsreader + Geist Mono, and **replaces Lucide** with Phosphor icons.

### Signature components & motion

- **Double-bezel cards** — every major card/banner is an outer "shell" wrapping an inner "core" with an inset top highlight, using squircle radii (`1.5rem` / `2rem`). Implemented as `.bezel-shell` / `.bezel-core` plus the `Bezel` component.
- **Eyebrow tags** — small uppercase mono pills above major headings (`.eyebrow`).
- **Pill CTAs** with a "button-in-button" trailing arrow icon.
- **Motion** uses custom easing only (`--ease-out-expo: cubic-bezier(0.16,1,0.3,1)`, `--ease-fluid: cubic-bezier(0.32,0.72,0,1)`) and spring physics; scroll-entry reveals animate transform + opacity. `backdrop-blur` is reserved for fixed/sticky surfaces.
- **Accessibility:** honors `prefers-reduced-motion` (animations/transitions reduced globally).

### Theme switching

`ThemeProvider` (`src/context/ThemeContext.tsx`) stores the choice under `localStorage` key `alra-theme`, defaults to **dark**, and toggles the `dark`/`light` class on `<html>`. An inline no-flash script in `index.html` applies the saved theme before paint.

---

## 5. Project Structure

```
alra-deals/
├─ index.html                 # app shell + no-flash theme script + meta
├─ vite.config.ts             # fixed port 5180, '@' alias, build tuning
├─ package.json
├─ DOCUMENTATION.md           # this file
├─ README.md
└─ src/
   ├─ main.tsx                # entry; mounts <App/> inside ErrorBoundary + ThemeProvider + Router
   ├─ App.tsx                 # route table (public + /admin), lazy-loaded routes
   ├─ index.css               # Tailwind v4 tokens, design system, base styles
   ├─ types/index.ts          # all domain types (Deal, Merchant, User, Agent, Analytics, ...)
   ├─ lib/
   │  ├─ api.ts               # API-ready data layer (mock today, fetch-ready)
   │  ├─ motion.ts            # shared motion variants/easing
   │  └─ utils.ts             # formatting + helpers
   ├─ hooks/
   │  ├─ useAsync.ts          # async fetch state (loading/data/error) for skeletons
   │  └─ useMerchantMap.ts    # merchant id -> merchant lookup
   ├─ context/ThemeContext.tsx
   ├─ data/                   # mock JSON
   │  ├─ deals.json           # ~20+ deals across all categories
   │  ├─ merchants.json
   │  ├─ users.json
   │  ├─ agents.json
   │  ├─ agent_logs.json
   │  └─ campaigns.json
   ├─ layouts/
   │  ├─ PublicLayout.tsx     # navbar + footer wrapper for user pages
   │  └─ AdminLayout.tsx      # sidebar + topbar shell for /admin
   ├─ components/
   │  ├─ ui/                  # primitives: Button, Card, Badge, Input, Select,
   │  │                       #   Modal, Skeleton, Eyebrow, CategoryPill, Bezel,
   │  │                       #   GlowBackground, Reveal, ThemeToggle, PageLoader
   │  ├─ admin/               # SidebarNavigation, StatCard, charts
   │  ├─ DealCard.tsx
   │  ├─ FeaturedDealBanner.tsx
   │  ├─ DealScoreMeter.tsx
   │  ├─ PriceComparisonBlock.tsx
   │  ├─ CountdownTimer.tsx
   │  ├─ AgentStatusCard.tsx
   │  ├─ AnalyticsChartCard.tsx
   │  ├─ TopNavbar.tsx        # fluid-island glass nav
   │  ├─ Footer.tsx
   │  ├─ SectionHeading.tsx
   │  ├─ SkeletonCard.tsx
   │  └─ ErrorBoundary.tsx    # top-level graceful failure screen
   └─ pages/
      ├─ HomePage.tsx
      ├─ DealDetailsPage.tsx
      ├─ SearchPage.tsx
      ├─ ProfilePage.tsx
      ├─ NotFoundPage.tsx
      └─ admin/
         ├─ OverviewPage.tsx
         ├─ DealsManagementPage.tsx
         ├─ MerchantsPage.tsx
         ├─ AgentsPage.tsx
         ├─ UsersPage.tsx
         ├─ AnalyticsPage.tsx
         ├─ NotificationsPage.tsx
         └─ SettingsPage.tsx
```

---

## 6. Routing

Defined in `src/App.tsx`. The home page loads eagerly; all other routes are code-split via `React.lazy`.

| Path | Page | Layout |
|---|---|---|
| `/` | Home | Public |
| `/deal/:id` | Deal Details | Public |
| `/search` | Search | Public |
| `/profile` | User Profile | Public |
| `/admin` | Dashboard Overview | Admin |
| `/admin/deals` | Deals Management | Admin |
| `/admin/merchants` | Merchants | Admin |
| `/admin/agents` | AI Agents | Admin |
| `/admin/users` | Users | Admin |
| `/admin/analytics` | Analytics | Admin |
| `/admin/notifications` | Notifications | Admin |
| `/admin/settings` | Settings | Admin |
| `*` | Not Found | — |

---

## 7. Data Layer (API-ready)

`src/lib/api.ts` is the single source of data access. Today it reads from local mock JSON; every function returns a typed `Promise` and routes through one `request` helper.

- **Mock vs. live:** controlled by `VITE_API_BASE_URL`. When it is empty, `USE_MOCK` is `true` and data resolves from JSON with simulated latency (so skeleton loaders are visible). Set `VITE_API_BASE_URL` to a real backend (e.g. a FastAPI service) and the same `request` helper performs typed `fetch` calls against `${BASE_URL}${path}` — **function signatures and return types do not change**, so no UI edits are needed.
- **Latency simulation:** `delay()` clones values (`structuredClone`) and resolves after ~140–420ms depending on the endpoint.

### Exposed functions

- Deals: `getDeals(query)`, `getDealById(id)`, `getFeaturedDeals()`, `getTrendingDeals()`, `getTopPicks(limit)`, `searchDeals(query)`, `getRelatedDeals(id, limit)`, `getDealsByCategory(category)`, `getSearchSuggestions(term)`
- Merchants: `getMerchants()`, `getMerchantById(id)`
- Agents: `getAgents()`, `getAgentLogs(agentId?)`
- Users: `getUsers()`, `getCurrentUser()`
- Notifications: `getCampaigns()`
- Analytics: `getAnalytics()`, `getOverviewStats()`

### Query model (`DealQuery`)

Filtering/sorting is centralized in `applyQuery()` and supports: `category`, `search`, `minDiscount`, `maxPrice`, `merchantId`, and `sort` (`score` | `discount` | `newest` | `price-low` | `price-high`). Categories: **Tech, Fashion, Gaming, Home, Software, Travel**.

### Domain types (`src/types/index.ts`)

`Deal`, `Merchant`, `User` (with `savedDeals`, `viewedDeals`, `preferredCategories`, `notifications`), `Agent` (type/status), `AgentLog` (level/timestamp/message), `Analytics`, `NotificationCampaign`, plus `TimeSeriesPoint` / `NamedMetric` chart shapes.

---

## 8. User-Facing Pages

### Home (`HomePage.tsx`)
- **Hero** — headline "Today's best verified deals", AI-curated subtext, "Explore Deals" CTA, gradient + animated glow background.
- **Featured deals** — large editorial banner + grid (image, big discount %, original vs sale price, deal score, expiry badge, "View Deal").
- **Categories** — Tech / Fashion / Gaming / Home / Software / Travel.
- **Trending feed** — news-article-style cards with a load-more pattern.
- **Today's Top Picks** — AI-ranked list-style UI.

### Deal Details (`DealDetailsPage.tsx`)
Large hero image, AI-generated headline, `PriceComparisonBlock` (Original → Discounted → Savings %), `DealScoreMeter` (0–10 gauge), "Why this deal is good" AI explanation, Pros/Cons, merchant info, affiliate "Buy Now", live `CountdownTimer` to expiry, related deals. Subtle load animations + skeletons.

### Search (`SearchPage.tsx`)
Search bar with autocomplete suggestions; filters for category, discount %, price range, and merchant; results in editorial card format.

### Profile (`ProfilePage.tsx`)
Saved deals, viewed-deals history, category preferences, and notification toggles (email digest, price drops, weekly roundup, push alerts).

---

## 9. Admin Dashboard

Wrapped in `AdminLayout` (sidebar + topbar), styled like Stripe/Vercel.

1. **Overview** — stat cards (total active deals, deals published today, click-through rate, revenue estimate, AI agent activity) + charts (deal uploads over time, click performance).
2. **Deals Management** — table (product, merchant, original/sale price, discount %, deal score, status) with row actions (edit/delete/feature), a "Create Manual Deal" modal, and bulk selection actions.
3. **Merchants** — merchant cards, add/remove, copyable affiliate tracking links, performance stats.
4. **AI Agents** — control cards for Discovery, Analysis, Verification, Content, and Notification agents. Each shows status (active/idle/error), last run, deals processed, a logs viewer, and a "Run now" button wired to update local state/logs.
5. **Users** — user list/management.
6. **Analytics** — click-through rate, conversion rate, revenue per merchant, top performing deals, category mix, user engagement (Recharts).
7. **Notifications** — email campaigns, push logs, scheduled alerts.
8. **Settings** — configuration surface.

Analytics series are generated deterministically (seeded) so charts are stable across renders.

---

## 10. Reusable Components

| Component | Purpose |
|---|---|
| `DealCard` | Editorial deal card (not an e-commerce product card) |
| `FeaturedDealBanner` | Large featured/hero deal block |
| `DealScoreMeter` | 0–10 AI score gauge + bar |
| `PriceComparisonBlock` | Original → Discounted → Savings % |
| `CountdownTimer` | Live ticking countdown to expiry |
| `AgentStatusCard` | Admin AI agent status + logs + run |
| `AnalyticsChartCard` | Chart container for admin analytics |
| `SidebarNavigation` | Admin sidebar nav |
| `TopNavbar` | Public fluid-island glass navbar |
| UI primitives | `Button`, `Card`, `Badge`, `Input`, `Select`, `Modal`, `Skeleton`, `Eyebrow`, `CategoryPill`, `Bezel`, `GlowBackground`, `Reveal`, `ThemeToggle`, `PageLoader` |
| Resilience | `ErrorBoundary` (top-level graceful failure screen) |

---

## 11. Build & Verification

- `npm run build` → exit code 0; TypeScript type-check (`tsc -b`) and Vite production build both pass.
- Heavy dependencies (Recharts, Motion) and routes are code-split/lazy-loaded; `chunkSizeWarningLimit` is raised to 700kb.
- Dev server boots on port 5180 with no console errors; Home, Search, and Admin verified rendering in a browser.

---

## 12. Notable Fixes During Development

- **Design direction switch (Taste Skill):** Replaced Inter with Geist + Newsreader + Geist Mono; removed `lucide-react` and standardized on Phosphor icons; applied double-bezel cards, ambient glow, eyebrow tags, pill CTAs, custom-easing motion, and scrubbed em-dashes/emojis/AI-cliché copy.
- **Port collision:** A separate unrelated project occupies port 5173 (stock Vite template). Alra Deals was pinned to fixed port **5180** (`strictPort`) so the URL is deterministic and never drifts.
- **`index.html` encoding:** Removed corrupted em-dash mojibake from the `<title>` and `<meta description>`; rewrote as clean ASCII.
- **Error boundary:** Added a top-level `ErrorBoundary` so a thrown route degrades to a readable screen instead of a blank page.

---

## 13. Known Limitations

- **Mock, in-memory data.** Admin mutations (create deal, add/remove merchant, run agent, send campaign, change settings) persist for the current session only; a refresh resets them.
- **Placeholder assets.** Product images use Picsum, avatars use pravatar; affiliate "Buy now" links point to example domains.
- **No authentication.** The `/admin` area is open in this MVP (no login/role gate yet).
- **SPA only.** No server-side rendering; this is a Vite client app.

---

## 14. Roadmap / Next Steps

1. **Backend integration** — stand up a FastAPI service and set `VITE_API_BASE_URL`; implement the endpoints mirrored by `src/lib/api.ts` (`/deals`, `/merchants`, `/agents`, `/analytics`, ...).
2. **Auth & roles** — add login and protect `/admin` (admin vs. member from the `User.role` field already in the type model).
3. **Persistence** — replace in-memory admin mutations with real writes.
4. **Real AI agents** — wire the agent control panel to the actual discovery/analysis/verification/content/notification pipelines.
5. **Testing & CI** — add component/e2e tests and a build/lint pipeline.
6. **Analytics** — connect to a real events/metrics source instead of seeded series.
```
