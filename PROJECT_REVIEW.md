# Alra Deals — Project Review & Codebase Architecture Guide

Welcome to the **Alra Deals** codebase. This document provides a comprehensive overview of the system's architecture, design language, data layers, and AI integrations. It is designed to help new developers understand the codebase, the technical decisions made, and the operational mechanics of the platform.

---

## 1. System Philosophy & Design Aesthetics

Alra Deals is presented as a **financial newsroom for retail shopping deals** (similar to Bloomberg or a premium newsfeed). It avoids generic e-commerce templates and instead utilizes a custom **"dark-tech / ethereal glass"** design system.

### Core Visual Principles
- **Harmony in Dark Mode:** Uses an OLED-leaning black base (`#050505`) with warm surface highlights (`#0f0f10` / `#161618`) and an electric emerald green (`#00e599`) accent for discount highlights.
- **Harmonious Typography:**
  - **Serif Editorial Headings:** [Newsreader](https://fonts.google.com/specimen/Newsreader) (tight tracking and line heights) for titles, which delivers a premium publication feel.
  - **Modern UI Sans-Serif:** [Geist](https://vercel.com/font) for body copy and general layout items.
  - **Tabular Figures:** [Geist Mono](https://vercel.com/font/mono) with tabular number properties (`tnum`) for pricing, discounts, timer countdowns, and financial statistics.
- **Visual Primitives:** Standardized on Phosphor Icons and a custom **Double-Bezel Card** system (`Bezel.tsx`) to render premium, inset card containers.

---

## 2. Tech Stack & Engineering Standards

The project is structured as a modern React Single Page Application (SPA):

- **Build Pipeline:** Vite 8 + TypeScript.
- **Routing Engine:** React Router 7 (`react-router-dom`), leveraging lazy-loaded pages at the route level to minimize initial JS bundles.
- **Styling Paradigm:** Tailwind CSS v4 using a CSS-first `@theme` configuration. Accordions, dropdowns, and sidebar filters utilize Tailwind container queries and variable state hooks.
- **Animation Physics:** Framer Motion 12 (`motion`), restricted to custom cubic-bezier transitions (`ease-out-expo`) and physical spring animations, with strict support for `prefers-reduced-motion`.
- **Charting System:** Recharts 3, utilized for historical deal activity and admin analytics.
- **Linting & Code Style:** Strict ESLint 10 + `typescript-eslint` rules with zero tolerated compiler warnings.

---

## 3. Normalized Database Schema (Supabase)

The database layer is hosted on Supabase (PostgreSQL) and is fully normalized. It utilizes Row Level Security (RLS) policies to ensure security, allowing read-only access to anonymous users and locking mutations behind admin roles.

```mermaid
erDiagram
    users {
        uuid id PK
        varchar email
        varchar full_name
        varchar avatar_url
        varchar role "admin | member"
        boolean onboarding_completed
        timestamp created_at
    }
    user_preferences {
        uuid user_id PK, FK
        text favorite_categories "array"
        boolean email_notifications
        boolean push_notifications
        boolean deal_alerts
        boolean weekly_roundup
    }
    categories {
        uuid id PK
        varchar name
        varchar slug UNIQUE
        text description
        varchar icon
        varchar image_url
        uuid parent_id FK
        int sort_order
        boolean is_active
        timestamp created_at
    }
    products {
        uuid id PK
        uuid merchant_id FK
        varchar title
        text description
        varchar image_url
        varchar category
        uuid category_id FK
        uuid subcategory_id FK
        varchar brand
        numeric rating
        int review_count
        varchar stock_status
        timestamp created_at
    }
    deals {
        uuid id PK
        uuid product_id FK, UNIQUE
        numeric original_price
        numeric sale_price
        int discount_percentage
        numeric deal_score
        varchar deal_status "active | expired"
        varchar affiliate_url
        text ai_explanation
        text pros "array"
        text cons "array"
        boolean featured
        boolean trending
        int clicks
        timestamp expires_at
        timestamp created_at
    }
    merchants {
        uuid id PK
        varchar name
        varchar logo_url
        varchar category
        varchar affiliate_link
        varchar website_url
        varchar affiliate_id
        numeric rating
        int total_deals
        int active_deals
        numeric revenue_estimate
        numeric click_through_rate
        boolean verified
        timestamp joined_at
    }

    users ||--|| user_preferences : "defines"
    categories ||--o{ categories : "parent of"
    categories ||--o{ products : "categorizes"
    merchants ||--o{ products : "supplies"
    products ||--|| deals : "promotes"
```

---

## 4. E-Commerce Category System

We implemented a dynamic category system supporting 22 top-level categories and nested subcategories.

### Key Components
1. **Types (`src/types/index.ts`):** Defined the `CategoryNode` representing hierarchical categories. Redefined legacy `Category` as a dynamic string to support dynamic taxonomy updates from the database without visual breaks.
2. **Data Mapping (`src/lib/api.ts`):** `getCategories()` queries all active rows, maps them, and builds a hierarchical tree in linear time $O(N)$.
3. **Public Navigation & Browse Views:**
   - **Mega Menu ([TopNavbar.tsx](file:///d:/Business_projects/alra-deals/src/components/TopNavbar.tsx)):** A premium glassmorphic mega-menu that updates dynamically based on the category tree. Renders parent categories in the left column and shows their children on hover, with a clean mobile accordion fallback.
   - **Catalog Filter Page ([CategoryPage.tsx](file:///d:/Business_projects/alra-deals/src/pages/CategoryPage.tsx)):** Mounts on `/category/:parentSlug` and `/category/:parentSlug/:subSlug`. Resolves category hierarchies and features dynamic sidebar filters:
     - Checkbox options for nested subcategories.
     - Brand selectors based on active category products.
     - Availability stock-status filters.
     - Dynamic price slider filtering.
     - Minimum star-rating filters.
   - **SEO Metadata & JSON-LD ([SeoTags.tsx](file:///d:/Business_projects/alra-deals/src/components/SeoTags.tsx)):** Automatically injects page titles, meta descriptions, Open Graph parameters, and JSON-LD schema strings (`BreadcrumbList` and `Product`) for search indexing.
   - **XML Sitemap ([generate-sitemap.js](file:///d:/Business_projects/alra-deals/scripts/generate-sitemap.js)):** Node.js script executed during Vite builds. It queries the active database categories and deals to output an XML sitemap (`public/sitemap.xml`) with fallback routes on connection failures.

---

## 5. Admin Console & Catalog Operations

Accessible via `/admin`, the console is styled like Stripe/Vercel dashboards to manage catalogs:

- **Categories Management ([CategoriesManagementPage.tsx](file:///d:/Business_projects/alra-deals/src/pages/admin/CategoriesManagementPage.tsx)):** Displays a collapsible visual category tree, with parent/child sort controls and inline CRUD panels.
- **Products Catalog ([ProductsManagementPage.tsx](file:///d:/Business_projects/alra-deals/src/pages/admin/ProductsManagementPage.tsx)):** Contains a searchable datatable with parent and subcategory filters, product editor modals, and a bulk CSV importer.

---

## 6. AI Agent Pipeline & DeepSeek Integration

The platform handles automated deal generation and enrichment using a structured agent framework:

```
+------------------+     +-------------------+     +----------------------+
| Discovery Agent  | --> |  Analysis Agent   | --> |  Verification Agent  |
| (Scrapes Raw     |     |  (Scoring, Class, |     |  (DB Sync & Conflict |
|  Deal Feeds)     |     |   DeepSeek Brain) |     |   Fingerprint Logic) |
+------------------+     +-------------------+     +----------------------+
```

### DeepSeek API "Brain" Integration
The **Analysis Agent** connects to the **DeepSeek API** (`deepseek-chat` model) to evaluate deal value and generate copy.
- **Resilient Fallback:** The agent features a local scoring formula. If the DeepSeek API is offline or times out (6-second limit), it falls back to mathematical evaluations without halting the pipeline.
- **Mathematical Scoring Formula:** Used as a baseline and fallback:
  $$Score = (Discount \% \times 55) + (SavingsLog \times 20) + (MerchantTrust \times 15) + (Freshness \times 10)$$

### Concurrency Lock
To prevent overlapping runs, the pipeline utilizes a database-level locking system:
```sql
select public.acquire_pipeline_lock('deal_pipeline', 300); -- 5-minute TTL lock
```

---

## 7. Developer Onboarding Checklist

Follow these steps to run and build the application locally:

### 1. Environment Configuration
Verify that `.env.local` exists in the root directory:
```env
VITE_SUPABASE_URL=https://xtcyjewlrdecesnvzdnp.supabase.co
VITE_SUPABASE_ANON_KEY=your_public_anon_key
DEEPSEEK_API_KEY=your_deepseek_key
```

### 2. Local Setup & Verification
```bash
# 1. Install dependencies
npm install

# 2. Run the linter
npm run lint

# 3. Test compilation and sitemap generation
npm run build

# 4. Start the dev server on fixed port 5180
npm run dev
```

*Note: The dev server is bound to port `5180` in `vite.config.ts` (`strictPort: true`) to prevent collisions with other local services.*
