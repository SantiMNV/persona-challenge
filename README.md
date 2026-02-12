# Throxy Persona Ranker

Lead ingestion + AI-assisted ranking system for selecting the most relevant contacts per company.

## How To Run Locally

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Create `.env` from `.env.example`:

```bash
cp .env.example .env
```

Set:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY`
- `OPENROUTER_API_KEY`

### 3. Create database table

Run `schema.sql` in your Supabase SQL editor.

### 4. Load leads

Option A (seed provided CSV into `batch_id=initial`):

```bash
pnpm seed
```

Option B (upload from UI):

- Start app, then upload a CSV from the workspace.

### 5. Start the app

```bash
pnpm dev
```

Open `http://localhost:3000`.

## Very Brief Architecture

- `src/app/page.tsx`: main ranking workspace UI.
- `src/app/api/leads/upload/route.ts`: CSV ingestion endpoint.
- `src/app/api/ranking/route.ts`: executes ranking run.
- `src/app/api/ranking/results/route.ts`: grouped/sorted result retrieval (+ top N per company).
- `src/lib/services/ranking.service.ts`: orchestration layer.
- `src/lib/services/lead-classifier.service.ts`: AI classification per company.
- `src/lib/services/lead-scorer.ts`: deterministic scoring formula.
- `src/lib/persona-spec.ts`: persona tables + scoring configuration.
- `src/lib/services/ranking-run-logger.ts`: stores per-run logs in `challenge/output/ranking-runs`.

### Architecture Philosophy
We have not overengineered the solution. We built the minimum viable implementation that works, while maintaining:

1. **Clean, maintainable code:** Structure matters more than cleverness. We created reusable components, followed React best practices, and scoped files properly within semantic domains.

## How Ranking Works

Ranking is a two-step process: AI classification, then deterministic scoring.

### 1) Company-scoped AI classification

For each company in the batch:

1. Company size is inferred from `account_employee_range` (`startup | smb | midmarket | enterprise`).
2. All leads in that company are sent in one model call (`google/gemini-2.5-flash` via OpenRouter).
3. The model classifies each lead into persona enums:
   - `target` (primary target role)
   - `department`
   - `seniorityRelevance`
   - `is_hard_excluded`
   - `is_soft_excluded`
   - `is_champion`

The output is schema-validated with Zod and constrained to valid enum values from the persona spec.

### 2) Deterministic score computation

Each lead is scored from 0 to 100.

Hard rules first:

- If `isHardExcluded=true` => score = `null`.
- If no valid primary target => score = `null`.

Signals:

- `primaryTargetSignal`: blend of target priority + target rank
- `departmentSignal`: blend of department relevance + department rank
- `senioritySignal`: normalized seniority relevance

Signal blends:

- priority/relevance component: `70%`
- rank component: `30%`

Final weighted score:

- `0.7 * primaryTargetSignal`
- `0.2 * departmentSignal`
- `0.1 * senioritySignal`

Adjustments:

- soft exclusion penalty: `x 0.6`
- champion boost: `x 1.05`
- clamp max score to `100`

### Bonuses (3 in total)

I've implemented the following bonuses:

**1. 🟡 Medium: Add and rank new leads through CSV uploads**
- Full implementation with batch processing and UI integration.

**I've also implemented the following extra features:**

**2. Batch System with `batch_id`**

We implemented a comprehensive batching system using `batch_id` that allows us to:

- Differentiate between different model changes and functionality updates
- Support fetching and deleting leads by batch
- Maintain data isolation between different experiments and iterations
- Enable A/B testing of different ranking approaches

**3. JSON Logging System for Debugging**

We use a robust logging system that stores detailed run results in JSON format located in `challenge/output/ranking-runs`. This includes:

- Complete prompts sent to the AI model
- Structured responses from the classification API
- Scoring calculations and adjustments applied
- Performance metrics for debugging and optimization

Persistence behavior:

- Positive scores are stored as numeric values.
- Non-relevant leads are stored as `score = null` (excluded from ranked outreach).

### Why this fits the challenge goal

The goal is not just sorting all leads globally, but selecting relevant top leads inside each company. This implementation enforces relevance first (`null` for excluded/non-target), then ranks remaining leads by persona fit.

## Key Decisions Taken

1. Single AI call per company, not per lead.
   Reason: lower cost and better intra-company consistency for role comparisons.

2. Keep LLM responsibility limited to classification.
   Reason: model decides categorical persona mapping; final ranking stays deterministic and auditable in code.

3. Strict structured output with schema validation.
   Reason: avoid free-text parsing issues and keep output safe to score automatically.

4. Separate hard exclusion vs soft exclusion.
   Reason: hard exclusion removes leads; soft exclusion keeps optional but significantly downranks.

5. Run company classifications concurrently.
   Reason: independent workloads, faster total ranking time.

6. Log every run (prompt + structured response).
   Reason: easier debugging and evaluation of model decisions.

## Tradeoffs Due To Time / Scope

1. Classification uses mostly `lead_job_title`.
   Tradeoff: simple and fast, but misses extra context from LinkedIn/profile fields. We are not using `Industry Considerations` because for the example query we want to sort top N within a company, not top N across all companies. Therefore, fields like industry and whether they've raised investment are only useful for comparing companies, not leads within a company. We're also not using the website link or Notion profile. A more advanced version could use scraping or tools like Firecrawl.

2. No retry/backoff/fallback model strategy.
   Tradeoff: cleaner MVP, but less resilient to transient provider failures.

3. Score persistence updates one lead at a time.
   Tradeoff: straightforward implementation, but less efficient than bulk updates.

4. Persona dimensions about business vertical/funding signals were not integrated.
   Tradeoff: focused on per-company lead relevance objective first.

5. No advanced evaluation loop (e.g., prompt optimization against evaluation set).
   Tradeoff: prioritized a reliable end-to-end MVP over optimization tooling.

6. Basic observability.
   Tradeoff: JSON run logs are useful for manual inspection, but there are no dashboards/metrics aggregation.

7. Better supabase security and RLS.
