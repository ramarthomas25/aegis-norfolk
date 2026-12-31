# AEGIS — Crisis Intelligence | Portfolio walkthrough

Educational crisis intelligence simulation focused on Norfolk, Virginia. All operational incidents, resource positions, travel times, and forecasts are synthetic. Public NWS context is separate. This is not a real emergency response system.

## 90-second demo script
- 0:00–0:15: Open Command center. Explain the problem: disconnected incident/resource records make prioritization difficult; AEGIS models a unified operational picture.
- 0:15–0:30: Open a simulated incident and show the three weighted risk factors, matching resource recommendation and audit history. Describe the SQL revision check.
- 0:30–0:50: Open Optimization lab and select the controlled benchmark. Calculate: greedy 24 vs exact 17 aggregate modeled minutes, or 29% reduction on this fixture. Change a hypothetical closure and rerun. Avoid claiming actual emergency response savings.
- 0:50–1:10: Open Decision assistant. Ask "Why is Ocean View critical?" followed by "Which unit should go there?" Inspect evidence cards. Explain retrieval, constrained templates and the optional model router.
- 1:10–1:25: Open System status. Discuss role-based checks, request IDs, bounded metrics, and the private Site access boundary. Explain that these are isolate-local telemetry, not an uptime SLA.
- 1:25–1:30: End with limitations and next steps: real validated data, multi-unit capacities, larger evaluation, configured role allowlists and durable monitoring.

## Architecture
Browser (HTML, CSS, Canvas, JavaScript)
  -> Same-origin API / Sites access boundary
    -> Server-side role policy -> validated commands -> atomic D1/SQLite transaction and audit log
    -> Read-only state -> shared domain model -> risk / Dijkstra / bitmask DP / Monte Carlo
    -> Assistant routes intent -> evidence from state and computed plans
    -> NWS context -> normalized cache; no effect on modeled risk
    -> Request ID, response latency, bounded isolate telemetry, structured logs

## Resume bullets (adapt only after personally reviewing the code)
- Developed AEGIS, a Norfolk-focused crisis intelligence simulation with a responsive geospatial dashboard, relational incident/resource data, and revision-checked transactional updates.
- Implemented Dijkstra routing, seeded Monte Carlo scenario analysis and an exact bitmask-DP allocation solver; demonstrated 29% lower aggregate modeled travel cost versus greedy on a controlled 2x2 benchmark, with 80 brute-force optimality comparisons.
- Built an evidence-grounded natural-language decision assistant using TF-IDF intent routing, cited data retrieval, and a read-only API, with configurable role-based controls and structured request telemetry.

## Interview prompts
- Explain why the optimization objective is lexicographic and how a bitmask state avoids duplicated allocation.
- Explain a stale revision conflict and why a transaction is essential.
- Explain why optional LLM routing does not generate or control factual answers.
- What does p95 mean? Why isn't an isolate sample an uptime guarantee?
- How would you give an interviewer access without allowing writes? Configure restricted role allowlists before enabling public/shared access. Do not share the private owner-only link as if it were public.
- What code did you personally implement or study? Be honest about AI-assisted development. Reproduce the benchmark, run the tests, review the source, and be ready to modify a module yourself.

## Publication checklist
1. Run npm run build && npm test on Node 24+.
2. Review repository contents; exclude private Site hosting metadata, credentials, local data, build artifacts and Git history for a public copy.
3. Create a GitHub repository under your account and add a sanitized source export; do not publish credentials or claim affiliation with Palantir, Norfolk or emergency services.
4. Record a 90-second Chromebook screen recording using the walkthrough. No video has been recorded by this project build.
5. Before widening Site audience, set restricted access policy and allowlist trusted site-scoped IDs. Verify denial and successful admin access against the hosted environment. A source-only repo can remain independently accessible without opening the hosted dashboard.
