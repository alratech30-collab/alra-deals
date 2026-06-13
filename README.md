# Alra Deals

A premium, AI-powered financial newsroom for verified shopping deals. The public
site reads like editorial financial news: deals are scored against price history,
explained in plain language, and presented in a dark, glassy, editorial layout.
The admin console is a dense, Stripe and Vercel tier dashboard for managing the
deal pipeline and the AI agents behind it.

This is a front-end build with a mock-backed data layer that is structured to
swap onto a real backend (for example a FastAPI service) without touching the UI.

## Tech stack

- Vite + React + TypeScript
- React Router for routing (public layout and admin layout)
- Tailwind CSS v4 (CSS-first theme via `@theme`, class-based dark mode)
- Motion (`motion/react`) for animation and scroll-entry reveals
- Recharts for the admin charts
- Phosphor Icons (`@phosphor-icons/react`) as the single icon family
- Fonts: Geist (UI), Newsreader (editorial serif headlines), Geist Mono (numbers)

## Design system

The interface follows an "ethereal glass" dark-tech language:

- Default dark mode on OLED black, plus a warm off-white light mode. Theme is
  toggled by a class on `<html>`, persisted to `localStorage`, with an inline
  script in `index.html` to avoid a flash of the wrong theme.
- Electric emerald accent for savings, with an electric-blue secondary.
- Signature double-bezel cards: an outer shell wraps an inner core with a hairline
  ring and an inset top highlight (`src/components/ui/Bezel.tsx`).
- Editorial serif headlines, monospace for all prices, discounts, scores, and timers.
- Ambient radial mesh glow orbs on a fixed, pointer-events-none layer.
- Floating "fluid island" glass navbar on the public site.
- Custom cubic-bezier and spring motion only. Reveals animate transform and
  opacity (and a brief blur), never layout properties.

## Getting started

```bash
npm install
npm run dev      # start the dev server (Vite prints the local URL)
npm run build    # type-check (tsc -b) and build for production
npm run preview  # preview the production build
```

Requirements: Node 18+ (built and verified on Node 22).

## Project structure

```
src/
  assets/                 static assets from the scaffold
  components/
    ui/                   design primitives (Bezel, Button, Card, Badge, Input,
                          Select, Modal, Skeleton, Eyebrow, CategoryPill,
                          ThemeToggle, GlowBackground, Reveal, PageLoader)
    admin/                admin-only pieces (SidebarNavigation, StatCard, charts)
    DealCard, FeaturedDealBanner, DealScoreMeter, PriceComparisonBlock,
    CountdownTimer, AgentStatusCard, AnalyticsChartCard, SectionHeading,
    SkeletonCard, TopNavbar, Footer
  context/
    ThemeContext.tsx      theme provider + useTheme hook
  data/                   mock JSON: deals, merchants, users, agents, agent_logs,
                          campaigns
  hooks/                  useAsync, useMerchantMap
  layouts/                PublicLayout, AdminLayout
  lib/
    api.ts                data layer (typed async functions over the mock data)
    motion.ts             shared easings, springs, reveal variants
    utils.ts              cn() + currency/date/number formatting helpers
  pages/                  HomePage, DealDetailsPage, SearchPage, ProfilePage,
                          NotFoundPage
    admin/                OverviewPage, DealsManagementPage, MerchantsPage,
                          AgentsPage, UsersPage, AnalyticsPage,
                          NotificationsPage, SettingsPage
  types/                  shared TypeScript interfaces
  App.tsx                 routes (public + /admin), lazy-loaded pages
  main.tsx                app bootstrap, fonts, providers
  index.css               Tailwind v4 theme, design tokens, base styles
```

## Routes

Public (PublicLayout):

- `/` home, the deal news homepage (hero, featured, categories, trending feed
  with load more, AI-ranked top picks)
- `/deal/:id` deal detail (price breakdown, score gauge, AI explanation, pros and
  cons, merchant info, affiliate buy button, live countdown, related deals)
- `/search` search with autocomplete and filters (category, discount, price, merchant)
- `/profile` saved deals, viewed history, category preferences, notification toggles

Admin (AdminLayout, sidebar + topbar):

- `/admin` overview (stat cards, charts, agent activity)
- `/admin/deals` deals table with create modal, row actions, and bulk actions
- `/admin/merchants` merchant cards, add/remove, affiliate links, performance
- `/admin/agents` AI agents control panel with a live logs viewer and Run now
- `/admin/users` members table and engagement
- `/admin/analytics` click-through, conversion, revenue per merchant, top deals
- `/admin/notifications` email and push campaigns with delivery state
- `/admin/settings` workspace, appearance, and pipeline controls

## Data layer (mock today, backend-ready)

All data access goes through `src/lib/api.ts`. Functions such as `getDeals`,
`getDealById`, `getFeaturedDeals`, `getTrendingDeals`, `searchDeals`,
`getMerchants`, `getAgents`, `getAgentLogs`, and `getAnalytics` return typed
Promises and route through a single `request` helper.

Today `request` resolves from the local JSON in `src/data` with a small simulated
latency so the skeleton loading states are visible. To point at a real backend,
set `VITE_API_BASE_URL` in a `.env` file. When that variable is present, the same
helper performs a typed `fetch` against `${VITE_API_BASE_URL}${path}` and the rest
of the app is unchanged. The mock JSON files mirror the shapes a FastAPI service
would return, so the swap is a configuration change rather than a rewrite.

## Notes and known limitations

- Data is mock and in-memory. Admin mutations (create deal, add or remove merchant,
  run an agent, send a campaign, toggle settings) update local React state for the
  session and are not persisted.
- The affiliate "Buy now" links point at placeholder example domains.
- Product imagery uses Picsum placeholder URLs and avatars use pravatar.
- Recharts and Motion are isolated into their own lazy-loaded chunks so the initial
  bundle stays lean.
```
