# Alra Deals — Agent Architecture & Pipeline Data Flow

This document outlines the structural design, database schema, operational mechanics, and step-by-step data flow of the AI agent pipelines in **Alra Deals**.

---

## 1. Structural Agent Classification
The system models operational logic through specialized agents represented in the `ai_agents` database table. These agents interact during a unified pipeline run to discover, analyze, verify, and log deals.

```
                  +-----------------------------------+
                  |      pipeline-orchestrator        |
                  |  (Trigger: cron / manual HTTP)    |
                  +-----------------+-----------------+
                                    |
                                    v
                  +-----------------+-----------------+
                  |      acquire_pipeline_lock()      |
                  +-----------------+-----------------+
                                    |
            +-----------------------+-----------------------+
            | (Discovery)           | (Analysis)            | (Verification)
            v                       v                       v
     +--------------+        +--------------+        +--------------+
     |  Scrape Stage | ----> | Analyze Stage| ----> |  Sync Stage  |
     +--------------+        +--------------+        +--------------+
            |                       |                       |
            +-----------------------+-----------------------+
                                    |
                                    v
                       +------------+------------+
                       |    agent_logs / runs    |
                       | (Postgres Realtime UI)  |
                       +-------------------------+
```

### Core Agents

1. **Discovery Agent (`type: 'Discovery'`)**
   * **Responsibility:** Deals discovery and raw data extraction.
   * **Mechanics:** Executes pluggable connector drivers (Simulated, Amazon PA-API, Walmart IO, Custom API) to crawl sources.
   * **Output:** Produces `RawDeal[]` structures containing source URLs, merchant names, raw prices, and expiration details.
2. **Analysis Agent (`type: 'Analysis'`)**
   * **Responsibility:** Formatting, cleaning, mathematical scoring, categorization, and de-duplication.
   * **Mechanics:** Scores deals (0–100) based on savings, applies keyword-based category matching, computes cryptographic hashes, and drops duplicate/low-value listings.
   * **Output:** Produces `AnalyzedDeal[]` containing pros, cons, and AI-generated copy.
3. **Verification Agent (`type: 'Verification'`)**
   * **Responsibility:** Database synchronization, merchant verification, and transaction isolation.
   * **Mechanics:** Resolves merchants, batch-upserts products (on conflict: fingerprint), and batch-upserts deals (on conflict: source/external ID).
   * **Output:** Idempotent database state updates.

---

## 2. Database Schema Configuration
Agents and pipeline metadata are persisted via three relational tables:

```mermaid
erDiagram
    ai_agents {
        uuid id PK
        varchar agent_name
        varchar type
        varchar status
        text description
        timestamp last_run
        int processed_count
        numeric success_rate
        int avg_runtime_seconds
    }
    agent_logs {
        uuid id PK
        uuid agent_id FK
        timestamp created_at
        varchar log_level
        text message
    }
    agent_runs {
        uuid id PK
        uuid pipeline_run_id
        uuid agent_id FK
        varchar stage
        varchar status
        timestamp started_at
        timestamp finished_at
        int duration_ms
        int items_in
        int items_out
        int items_failed
        text error
        jsonb metadata
    }
    ai_agents ||--o{ agent_logs : "emits"
    ai_agents ||--o{ agent_runs : "runs"
```

*   **`ai_agents`**: Registers active agents, their health states (`active` | `idle` | `error`), and historical metrics (deals processed, success rate, and average execution time).
*   **`agent_runs`**: Gathers step-by-step transaction audits for every stage in the pipeline (scrape, analyze, sync), storing item ingestion rates, drop rates, and timing.
*   **`agent_logs`**: Tracks error logs, info steps, warnings, and success signals, synced via Postgres Realtime to the Admin console.

---

## 3. Concurrency & Pipeline Control

### A. Execution Triggers
1.  **Scheduled execution (`pg_cron`)**: Handled by the `pipeline-orchestrator` Deno Edge Function, triggered daily via standard database cron.
2.  **Manual trigger**: Handled by the `run-pipeline` Deno Edge Function, exposed to authenticated administrators on the Admin Dashboard via a "Run now" button.

### B. Single-Run Guard (Distributed Locking)
To prevent overlapping processes, the pipeline requests a global lock in Postgres before performing work:

```sql
create or replace function public.acquire_pipeline_lock(p_key text, p_ttl_seconds int)
returns boolean as $$
declare
  v_locked boolean;
begin
  -- Checks if lock is currently held, inserts with expiration if not.
  ...
$$;
```

---

## 4. Operational Data Flow & Logic

### Stage 1: Scrape (Discovery Agent)
1.  The Discovery Agent checks the `deal_sources` table for enabled sources.
2.  For each enabled source, it loads configuration parameters and decrypts Vault credentials.
3.  Executes the connector. If a connector fails, it retries up to 3 times (exponential backoff) using a resilient handler wrapper.
4.  Logs performance status and returns the collected `RawDeal[]` batch.

### Stage 2: Analyze (Analysis Agent)
Each deal in `RawDeal[]` is run through a cleaning and valuation filter:

1.  **Validation Check:** Dropped if pricing is zero, discount is invalid ($Sale \ge Original$), or headline/merchant is empty.
2.  **Classification:** Scans titles and brands against semantic lists to classify the deal into one of six categories: `Tech`, `Fashion`, `Gaming`, `Home`, `Software`, `Travel`.
3.  **Cryptographic Fingerprints:**
    *   `fingerprint`: SHA-256 hash of the sanitized merchant name + clean title. Used to deduplicate the product catalog.
    *   `urlHash`: MD5 hash of the source URL to identify exact link matches.
4.  **Mathematical Scoring:** Deals are graded using a weighted formula (0–100):
    $$Score = (DiscountComponent \times 55) + (SavingsLogComponent \times 20) + (TrustComponent \times 15) + (FreshnessComponent \times 10)$$
    *   *Discount (55%):* Linear scale peaking at $70\%$ discount.
    *   *Absolute Savings (20%):* Logarithmic curve (base 10) evaluating dollar amount saved.
    *   *Merchant Trust (15%):* Multiplied against merchant ratings (0.0 to 5.0).
    *   *Freshness (10%):* Freshly-discovered deals with maximum duration before expiration score higher.
5.  **Deduplication:** Sorts the batch by score and discards duplicate fingerprints, keeping only the highest-scoring deal.

### Stage 3: Sync (Verification Agent)
To protect data integrity, saving data is done in batches:

1.  **Resolve Merchants:** Resolves merchant names against the `merchants` table. Automatically creates default partner records for unrecognized merchants.
2.  **Upsert Products:** Writes to `products` table using the unique `fingerprint` index constraint to avoid duplicate models. Returns the generated UUIDs.
3.  **Upsert Deals:** Maps product IDs to deals and upserts records to the `deals` table on the `(source, external_id)` composite index constraint, updating price trends and refreshing expirations.

---

## 5. End-to-End Pipeline Pipeline Data Flow Map
This diagram maps out how data is ingested, mutated, and stored across the system:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Admin Dashboard
    participant API as Edge Function (run-pipeline)
    participant DB as Postgres Database
    participant Disc as Discovery Agent
    participant Anal as Analysis Agent
    participant Sync as Verification Agent

    Admin->>API: POST /run-pipeline (with Admin JWT)
    API->>DB: acquire_pipeline_lock('deal_pipeline')
    DB-->>API: Lock acquired (True)
    
    API->>DB: Get enabled deal_sources
    DB-->>API: returns sources configuration
    
    Note over API,Disc: STAGE 1: SCRAPE (Discovery)
    API->>Disc: run Scrape Stage
    loop for each source
        Disc->>Disc: execute connector driver
    end
    Disc-->>API: returns RawDeal[]
    
    Note over API,Anal: STAGE 2: ANALYZE (Analysis)
    API->>Anal: run Analyze Stage
    loop for each raw deal
        Anal->>Anal: validate details (sale < original)
        Anal->>Anal: classify category (keyword mapping)
        Anal->>Anal: calculate dealScore (weighted formula)
        Anal->>Anal: compute SHA-256 fingerprint & URL hash
    end
    Anal->>Anal: deduplicate batch (keep highest scores)
    Anal-->>API: returns AnalyzedDeal[]
    
    Note over API,Sync: STAGE 3: SYNC (Verification)
    API->>Sync: run Sync Stage
    Sync->>DB: resolve and create merchants
    Sync->>DB: upsert products (ON CONFLICT fingerprint)
    Sync->>DB: upsert deals (ON CONFLICT source, external_id)
    Sync-->>API: returns SyncResult (counts)
    
    API->>DB: update ai_agents & agent_runs statuses
    API->>DB: release_pipeline_lock('deal_pipeline')
    API-->>Admin: returns PipelineResult JSON
```
