# ALRA DEALS — SUPABASE INTEGRATION + AUTHENTICATION + ONBOARDING IMPLEMENTATION

**IMPORTANT:** Before making any changes, analyze the entire existing codebase and documentation. Preserve all existing functionality, routes, UI components, business logic, AI agent dashboards, analytics, search functionality, merchant management, notifications, theme system, and deal pages.

DO NOT remove or rewrite existing features unless absolutely required.

The goal is to upgrade the project from a mock-data MVP into a production-ready application using Supabase.

---

# PHASE 1 — DATABASE DESIGN

First create a complete Supabase schema based on the existing application architecture.

Create the following tables:

## users
- id (uuid, primary key)
- email
- full_name
- avatar_url
- role (user/admin)
- onboarding_completed
- created_at
- updated_at

## user_preferences
- id
- user_id
- favorite_categories
- email_notifications
- push_notifications
- deal_alerts
- created_at

## merchants
- id
- name
- logo_url
- website_url
- affiliate_program
- affiliate_link
- is_active
- created_at

## products
- id
- merchant_id
- title
- description
- image_url
- category
- brand
- created_at

## deals
- id
- product_id
- original_price
- sale_price
- discount_percentage
- deal_score
- deal_status
- affiliate_url
- expires_at
- created_at
- updated_at

## deal_categories
- id
- category_name
- icon

## saved_deals
- id
- user_id
- deal_id
- created_at

## viewed_deals
- id
- user_id
- deal_id
- viewed_at

## notifications
- id
- user_id
- title
- message
- is_read
- created_at

## ai_agents
- id
- agent_name
- status
- last_run
- processed_count
- created_at

## agent_logs
- id
- agent_id
- log_level
- message
- created_at

## analytics_events
- id
- user_id
- deal_id
- event_type
- metadata
- created_at

---

# PHASE 2 — SUPABASE CONNECTION

Install and configure:

- `@supabase/supabase-js`

Create:

## `src/lib/supabase.ts`

Configure:
- Supabase client
- Environment variables
- Secure initialization

Create:

## `.env.local`

Use the credentials provided below by the user.

DO NOT hardcode credentials anywhere else.

---

# PHASE 3 — AUTHENTICATION

Replace mock authentication with Supabase Authentication.

## Login Page
Features:
- Continue with Google
- Email Login
- Loading states
- Error handling
- Friendly UI

## Registration Page
Features:
- Continue with Google
- Name
- Email
- Password
- Validation

## Logout
- Fully working

## Session Persistence
- User stays logged in after refresh

## Protected Routes
Protect:
- Profile
- Saved Deals
- Admin Dashboard

Redirect unauthenticated users to login.

---

# PHASE 4 — GOOGLE AUTHENTICATION

Configure Supabase OAuth:

## Google Provider

Requirements:
- Sign in with Google
- Sign up with Google
- Session persistence
- Avatar import
- User name import

### First-time user logic:
When a new user signs in for the first time:

Automatically create:
- users record
- user_preferences record

Ensure:
- No duplicate records

---

# PHASE 5 — ONBOARDING FLOW

Create 3 onboarding screens.

Only show onboarding after first successful registration.

After onboarding:
- Set `onboarding_completed = true`
- Never show onboarding again

---

## ONBOARDING SCREEN 1
**Headline:**  
Find Better Deals Faster

**Content:**  
Discover verified discounts from trusted stores.

**Buttons:**
- Continue
- Skip

---

## ONBOARDING SCREEN 2
**Headline:**  
Personalize Your Deals

Allow category selection:
- Tech
- Fashion
- Gaming
- Home
- Travel
- Software

Buttons:
- Back
- Continue

---

## ONBOARDING SCREEN 3
**Headline:**  
Get Deal Alerts

Allow user to enable:
- Email alerts
- Deal notifications
- Weekly deal digest

Buttons:
- Back
- Finish

---

# PHASE 6 — DATA MIGRATION

Replace ALL mock JSON usage.

Convert:

- Deals
- Users
- Merchants
- Notifications
- Agent Logs

To Supabase queries.

Maintain existing API abstraction layer.

DO NOT break current components.

---

# PHASE 7 — ADMIN DASHBOARD INTEGRATION

Connect admin dashboard to Supabase.

Dashboard must display real data:
- Users
- Deals
- Merchants
- Agent Logs
- Notifications

## CRUD Operations

### Deals
- Create
- Edit
- Delete

### Merchants
- Create
- Edit
- Delete

### Notifications
- Create
- Send

All operations must update Supabase.

---

# PHASE 8 — QUALITY REQUIREMENTS

Ensure:
- No TypeScript errors
- No console errors
- No broken routes
- Mobile responsive
- Dark mode works
- Light mode works
- Proper loading states
- Proper error handling
- Proper empty states

Run build verification.

Application must compile successfully.

---

## FINAL RULES

- Do not remove existing functionality
- Do not change business logic
- Only upgrade to Supabase architecture
- Preserve current design and UX