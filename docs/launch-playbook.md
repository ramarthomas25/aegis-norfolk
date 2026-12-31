# AEGIS Phase 6 — Launch, demo and interview playbook

## What changed
The full owner-private AEGIS application is unchanged. Phase 6 adds a separate public-ready, read-only engineering demo generated from the same model and optimization modules, with a controlled fixture, synthetic neighborhood graph, scenario controls, exact assignment evidence and synthetic risk distributions. The demo runs from a single HTML file in Chrome: no API requests, keys, account, database or installation required. It is not the full private dashboard. GitHub publication and a recording are separate actions.

## Launch checklist
- [x] Sanitized source: no Site identity, private Git history, API keys, runtime database or owner URL.
- [x] Single-file demonstration built from current source.
- [x] Full regression suite + offline demo integration checks passed locally on Node 24.
- [x] CI workflow includes demo build and test (not independently executed on GitHub).
- [ ] Create the public repository in your own GitHub account and push the sanitized source.
- [ ] Enable Pages from main /docs, then verify the actual public URL in a signed-out browser.
- [ ] Record a short walkthrough in your own voice.
- [ ] Practice explaining and changing the code yourself.

The repository can be public while the full deployed dashboard stays private. Never open shared/public access to the private app merely to show a recruiter; the development role assumes trusted platform identity and an owner-private audience. The public demo intentionally omits database mutations, credentials, live data, and assistant integrations. No license was selected for you; choose an appropriate license only after reviewing the rights to all included material.

## How to run on Chromebook
1. Download and extract the source ZIP. Open docs/index.html in Chrome for the interactive demo (works offline).
2. For full local development, use an installed Node.js 24+ runtime in Chromebook Linux and open the extracted folder in VS Code. Check `node --version`.
3. `npm run build` then `npm test`. Run `npm run dev` for the local fictional workspace. Do not expose the local dev server publicly.
4. To regenerate the public demo after edits, run `npm run build:demo`. Commit the generated docs/index.html along with changes.
5. To upload with GitHub CLI after installing it in Linux, sign in with `gh auth login` (never paste credentials into a chat). In the extracted repository root run:
   ```bash
   git init -b main
   git add .
   git commit -m "Initial AEGIS portfolio release"
   gh repo create aegis-norfolk --public --source=. --remote=origin --push
   ```
   These commands assume a new repository and a configured Git author. If the name already exists, stop and inspect the existing repository; do not overwrite it. The generated ZIP excludes .git, dist, node_modules and secrets. Enable Pages separately in GitHub's repository settings using main /docs.

## 90-second screen recording plan
Use the Chromebook screen recorder or another recorder you already use. Open docs/index.html in Chrome (or the verified Pages URL). Hide browser bookmarks or notifications if they contain private information. Record your own voice if comfortable. Do not claim that a prerecorded demo is a live emergency feed.

| Time | On-screen action | What to say |
|---|---|---|
| 0–15 s | Show hero and simulation label | "AEGIS is a simulated crisis intelligence application I developed with AI assistance to learn how fragmented emergency data can become explainable resource decisions." |
| 15–35 s | Click Explore the planner, show 24 vs 17 | "This controlled two-incident example shows a greedy strategy can use a resource that is more valuable for the next incident. The exact solver evaluates assignments globally, achieving 29.2% lower modeled cost with equal coverage and risk." |
| 35–50 s | Show schematic graph, open closures and close a link; calculate | "Dijkstra recalculates shortest paths when a hypothetical graph link closes. All route times are fictional." |
| 50–65 s | Select Norfolk simulation, set horizon/stress and calculate | "The risk model projects uncertainty with seeded Monte Carlo trials. These are synthetic scenarios, not weather forecasts." |
| 65–80 s | Scroll to assignments and risk intervals | "The plan returns matching resources, selected paths, cost and unserved reasons. The full private application also has SQL audit history and evidence-based text queries." |
| 80–90 s | Show engineering summary and close | "The source and tests are documented. My next goal is stronger held-out evaluation, scalable optimization and validated inputs." |

## 30-second elevator pitch
AEGIS is an educational crisis-intelligence simulation for Norfolk. It connects synthetic incident and resource data with an explainable weighted risk model, shortest-path routing, and constrained resource allocation. I used a greedy baseline and an exact dynamic-programming solver, compared them on a controlled fixture, and tested the exact solution against independent brute-force cases. The private application has SQL state and a bounded evidence-retrieval assistant; the separate public-ready demo makes the algorithms reproducible without exposing the backend. I developed it with AI assistance and am studying each component so I can explain and modify it independently.

## Technical interview practice
1. **What's the problem?** Unify incident risk, resource compatibility, availability and route feasibility into a reproducible recommendation, while making assumptions explicit.
2. **Why not greedy?** Greedy is simple and fast but makes local choices without considering opportunity cost. The controlled two-incident fixture demonstrates 24 vs 17 modeled minutes.
3. **How does DP work?** For each incident, choose skip or assign a compatible unused unit. A bitmask represents used resources; retain the best objective for each mask. Compare lexicographically by coverage, projected risk covered, then cost. The 12-unit cap bounds exponential state growth.
4. **Why Dijkstra?** All link costs are nonnegative. Closed edges are excluded; unreachable targets return null. A fixed fictional two-minute mobilization time is added. The graph is not a real routing service.
5. **Why seed Monte Carlo?** For same inputs and incident ID, the pseudorandom sequence reproduces the simulated distribution. Means and percentiles are scenario summaries, not calibrated weather probabilities.
6. **Is this real AI?** The default assistant uses lexical TF-IDF similarity, constrained intents and server-owned answer templates. It does not generate arbitrary answers; the optional LLM router is unconfigured. Grounding means computed facts and source records rather than unsupported prose.
7. **How do concurrent updates work?** The client sends a revision. A transactional write checks it, updates compatible records and writes an audit event, or rejects a stale update.
8. **How did you test?** Controlled fixture, 80 brute-force allocation comparisons, 19 assistant cases, SQL and role tests, and a new static demo harness. The demo harness checks DOM wiring, not full visual/browser quality.
9. **Why a separate demo?** A public audience should not be given write access to a private backend. A single browser-only artifact exercises the same optimizer in a safe synthetic sandbox and is easy to reproduce.
10. **What's the largest weakness?** Fictional data and policy assumptions, exponential exact solver, small test dataset, uncalibrated risk and limited identity/telemetry integration. A real system needs validation, scalable algorithms, authorization and stakeholder review.

## Study by doing: three small code changes
- In web/model.js, predict the effect of increasing the vulnerability weight, then modify the weights so they still sum to one. Rebuild and inspect risk rankings. Explain why policy weights are not empirical truth.
- In web/optimizer.js, draw the benchmark nodes on paper. Compute both matchings, then create another fixture that makes greedy suboptimal. Add an assertion in tests-optimizer.mjs.
- In tests-demo.mjs, add a scenario where a specific resource becomes unreachable. Check that the UI reports an unserved reason. Run npm run build:demo and npm test.

## Resume / application language
AEGIS — Crisis Intelligence Simulation | JavaScript, SQL, Dijkstra, Dynamic Programming, Monte Carlo
- Built an AI-assisted crisis intelligence simulation that integrates synthetic incident and resource data, explainable risk scoring, and a transactional SQL-backed workspace.
- Implemented and evaluated exact allocation against a greedy baseline, achieving a 29.2% reduction in aggregate modeled travel cost on a controlled benchmark with equal coverage and risk priority.
- Developed a separate browser-only interactive demonstration from the shared algorithm modules, supported by automated regression tests and documented deployment/security boundaries.

Use the resume claims only after reviewing the work and understanding your actual contributions. Do not claim real-world emergency savings, deployed public production access, a trained predictive model, or independently writing every line.
