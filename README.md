# AEGIS — Norfolk Crisis Intelligence
**Educational crisis intelligence simulation, version 5.** All operational records, locations, route costs and projections are simulated. No real-world dispatch. Public NWS weather is separate contextual data.

AEGIS integrates a geospatial command center, SQLite-backed incident/resource ontology, explainable risk, exact resource allocation, evidence-grounded natural-language queries and system diagnostics.

## Quick start
Use Node.js 24+ (built-in SQLite; no npm dependencies). On Chromebook, use Linux terminal or another Node 24 environment:
```sh
npm run build
npm test
npm run benchmark
npm run dev
```
Open the local URL printed by the server. Local development injects a fictional admin identity and uses in-memory SQLite; do **not** expose the dev server publicly. It is not an auth proxy. A hosted deployment uses Sites dispatch identity and managed D1; public source does not contain Site identity or credentials. The hosted link is private, so it won't be accessible to recruiters without a deliberate sharing decision.

## Architecture
```mermaid
flowchart TD
  UI[Responsive browser / Canvas map] --> API[Same-origin Worker API]
  API --> AUTH[Site identity and role policy]
  AUTH --> CMD[Validated simulation commands]
  CMD --> DB[(D1 SQLite / revision / audit)]
  AUTH --> READ[Read-only snapshot]
  READ --> DB
  READ --> MODEL[Risk / Dijkstra / exact DP / Monte Carlo]
  READ --> AI[TF-IDF / constrained evidence answers]
  AI --> MODEL
  API --> NWS[Public NWS cache]
  NWS --> DB
  API --> OBS[Request IDs / bounded isolate telemetry]
```
- `web/`: responsive UI, map, domain and optimization modules, study notes and demo guide.
- `worker/api.js`: API, SQL operations, input validation, public weather caching.
- `worker/security.js`: server roles, security headers, request IDs and metrics.
- `worker/assistant.js`: bounded retrieval assistant and optional model router.
- `drizzle/`: schema-only D1 migration.
- `scripts/`: deterministic build, in-memory local runtime, benchmark.
- `tests*.mjs`: unit, SQL/API integration, optimizer and assistant cases.

## Performance and correctness
Controlled 2×2 fixture: greedy 24 vs exact 17 aggregate modeled minutes (29.2% reduction, equal coverage and projected risk). 80 brute-force comparisons check exact allocation on small matrices. 19 assistant cases validate evidence and boundaries. API tests cover role denial, stale updates, atomic transactions, origin checks and headers. `npm run benchmark` measures local planning CPU/wall-clock execution only, not hosting latency. A captured run is in `docs/benchmark-results.json`; timings vary by machine.

## API and access policy
| Endpoint | Purpose |
| --- | --- |
| GET /api/health, /api/access | database status, role/permissions |
| GET /api/state, /api/context | synthetic state and separate public weather |
| POST /api/plan, /api/assistant | read-only planning and evidence queries |
| POST /api/actions | validated revision-checked simulation changes |
| GET /api/diagnostics | administrator-only bounded metrics |
Default hosted configuration is **owner-private** and trusts the platform's owner-only access boundary; unauthenticated writes are denied. Before sharing, configure server-side `AEGIS_ACCESS_MODE=restricted` plus comma-separated site-scoped `AEGIS_ADMIN_IDS` and `AEGIS_OPERATOR_IDS`. Unknown identities become viewers. Operators can create, assign, resolve and toggle units; admins may additionally reset and view diagnostics or opt into configured external model routing. No client-supplied role is trusted. Hosted identity is supplied by dispatch; do not expose the Worker directly, or trust arbitrary headers from an untrusted proxy. Role allowlists have been tested via synthetic API identities, not configured with actual users. No live LLM key configured. See .env.example; hosted secrets are platform-managed, not read from a local .env by the demo server.

## Limitations
No actual dispatch, validated traffic network, trained weather forecast or calibrated predictions. The default assistant is retrieval and templates, not a generative model. Bitmask DP is exponential in available resources (cap 12); one unit per incident; at most 500 incidents. Telemetry is process/isolate-local, last 200 samples, not persistent or an uptime SLA. No durable rate limiter, automated alerts, external security audit or production RBAC administration UI. Actual emergency deployments require validated data and policy, privacy/security review, and human oversight.

## Study and demonstration
See [Engineering study notes](web/study-notes.md) and [Portfolio guide](web/portfolio.md). The guide includes a 90-second recording script, resume bullets and interview questions. GitHub Actions workflow is included for CI when uploaded; it has not been run on GitHub.

## Phase 6 — Recruiter demo (public-ready, read only)

Open [the interactive demo](docs/index.html) locally in Chrome after downloading it, or configure GitHub Pages to serve the repository's `docs/` directory. The generated HTML embeds the same model and optimizer used by the full app; there are no remote scripts, requests, API keys, backend writes or private-site links. The benchmark is a deterministic 2×2 fixture and the neighborhood network is a fictional schematic. The public demo intentionally omits authentication, SQL writes, private workspace history, live NWS data and the assistant.

Rebuild and verify the single-file demo with:

```sh
npm run build:demo
npm test
```

The extra demo test runs the embedded implementation in a minimal DOM harness; it tests rendered values and control callbacks, not visual layout, browser accessibility or full browser behavior. GitHub Actions runs the build and tests on pushes when enabled. GitHub Pages publication is a separate hosting setting.

See [Phase 6 launch playbook](docs/launch-playbook.md) for a recruiter walkthrough, recording plan, interview questions and public release checklist. AEGIS is AI-assisted development; review the implementation thoroughly before claiming personal knowledge, and be candid about the tools used.
