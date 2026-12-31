# AEGIS — Software Engineering Study Notes
## Phases 1 & 2 | Norfolk Crisis Intelligence Platform

### 1. The problem and the elevator pitch
AEGIS is an educational crisis-intelligence prototype that helps an operator prioritize simulated emergency incidents, identify eligible response resources, review assignments, and explore what-if scenarios. It uses a Norfolk map as spatial context. The public weather page reads National Weather Service (NWS) data separately; it is not a dispatch system or an official warning service. All operational incidents and units are fictional.

Practice pitch: "I built AEGIS to explore how fragmented emergency data could become explainable operational decisions. The first version established a geospatial UI, an entity model, and deterministic allocation. The second iteration introduced a server API, relational persistence, transactional updates, optimistic concurrency, and an independently labeled public-data ingestion pipeline."

Only describe work you understand and actually contributed to. It is fine to explain that you used an AI coding assistant and then independently verified, studied, and extended the code.

### 2. Phase 1 — Foundation and UI
- HTML defines the page structure, controls and dialogs. CSS provides responsive layout, dark styling, color contrast, status colors, and grid layouts. Browser JavaScript renders records and handles events.
- The Canvas map converts latitude/longitude to Web Mercator pixel coordinates, then shifts those pixels relative to the current center and zoom. Pan changes the center; zoom changes scale. Marker coordinates are approximate fictional positions.
- OpenStreetMap tiles add geographic context. A simplified schematic is used if map tiles fail. Tiles are not incident data.
- Define data as entities, not strings in a UI. Incident: unique ID, type, location, impact, urgency, vulnerability, status. Resource: unique ID, type, location, availability, nullable incident ID. Audit event: action, detail, timestamp.
- The initial dataset contains six synthetic incidents and nine fictional response units. No real incident data was collected.
- Phase 1 persisted a JSON state in browser localStorage. Advantages: easy, offline-friendly, no server. Limitations: per browser, tamperable, no reliable multi-device sync, no database constraints.

### 3. Risk scoring (the math)
Risk = round(0.45 * impact + 0.35 * urgency + 0.20 * vulnerability).
Each input is an integer 0–100. Weights add to 1.0.
Example: impact 91, urgency 94, vulnerability 78.
(0.45 * 91) + (0.35 * 94) + (0.20 * 78) = 89.45, rounded to 89.
Critical >= 85; high 70–84; medium 50–69; low 0–49.
This is explainable and reproducible but the weights are assumptions, not learned or clinically/operationally validated. Do not call this machine learning.

Recommendation algorithm:
1. Filter unresolved incidents, sort by descending risk and stable ID.
2. For each open incident, identify the required resource type.
3. Filter to currently available matching units.
4. Calculate Haversine distance between unit and incident.
5. Sort by distance, then stable unit ID. Recommend the nearest eligible unit.
6. Human reviews before confirming. Confirming assigns the unit and marks the incident Responding. Resolving releases the unit.
Haversine measures great-circle straight-line distance, not actual travel time. It accounts for Earth's curvature. Complexity: sorting I incidents is O(I log I); for each incident matching up to R units, filter O(R) and sort O(R log R), worst-case O(I log I + I R log R). A single min scan can reduce the per-incident selection to O(R). Global optimal assignment is a different constrained optimization problem; this is a greedy heuristic.

Scenario lab: copy incidents, increase impact and urgency, cap at 100, recompute scores, compare baseline/projected values. This is a deterministic sensitivity analysis, not weather forecasting. The original records are not mutated.

### 4. Phase 2 — Architecture
Browser (HTML/CSS/JS) -> HTTPS JSON API (Cloudflare Worker) -> D1 relational SQL database.
Worker also retrieves two independent public NWS feeds -> validates/normalizes -> timestamped cache -> public context page.
Shared model functions (web/model.js) power display and server validation. Server is the authority for mutations. Worker runs JavaScript on a managed serverless platform rather than Python/FastAPI. D1 uses SQLite, not PostgreSQL/PostGIS. This is a deliberate cost and deployability choice; PostgreSQL and PostGIS are natural future migration targets.
The source is separated into web/, worker/, drizzle/ and tests. scripts/build.mjs combines frontend assets, shared model, and API code into a deployable Worker module.

### 5. SQL: relational data and constraints
Tables:
- incidents(id PRIMARY KEY, type, title, area, lat, lon, impact, urgency, vulnerability, status, time, description)
- resources(id PRIMARY KEY, name, type, area, lat, lon, status, incident_id FOREIGN KEY references incidents.id)
- audit_events(id, action, detail, time, revision)
- workspace_meta(id, revision)
- public_cache(key, fetched_at, payload)

Primary key uniquely identifies a row. Foreign key links related records. NULL incident_id means no assignment. CHECK constraints reject invalid scores, statuses, and inconsistent resource assignment. A partial unique index on resources.incident_id where it is not NULL enforces one active unit per incident; it permits many unassigned units. Index on (type,status) supports filtering.

Example conceptual query:
SELECT i.title, r.name, r.status
FROM incidents i
LEFT JOIN resources r ON r.incident_id = i.id;

LEFT JOIN includes incidents with no assigned resource. INNER JOIN would omit them.

A schema migration is a versioned SQL file defining tables and constraints. Seeding creates example records separately on the first database read. Do not modify an applied migration; append a new one.

### 6. REST-style API and HTTP
GET /api/health checks the database binding/schema.
GET /api/state returns the current revision, incidents, resources and most recent 300 audit events.
POST /api/actions accepts JSON {action, revision, ...parameters}, validates input, and performs an action.
GET /api/context retrieves public NWS context or cached results.

HTTP 200 = success, 400 = invalid action/input, 403 = cross-origin mutation rejected, 409 = conflicting revision/recommendation, 413 = body too large, 415 = incorrect content type, 503 = backend unavailable. JSON is a serialized data exchange format; REST is an architectural approach, not a programming language.
Server validates action IDs, expected revision, resource eligibility, scores, type and area; frontend validation is only convenience. Prepared SQL statements bind values rather than concatenating input, reducing SQL injection risk. The private Site access boundary is not a full application RBAC implementation.

### 7. Transactions and race conditions
A race condition occurs when two operations act on the same state, both assuming it is current. Example: two browser tabs review the same available unit.
A revision increments with each committed action. Client submits the revision it saw. Server compares it against current database revision. Within one atomic D1 batch, a conditional UPDATE increments the revision; if another mutation has occurred, the CHECK constraint aborts the batch rather than allowing an invalid revision. The incident update, unit update, and audit insert commit together. The server responds with 409 and the UI reloads current state when there is a conflict.
Atomicity: all updates succeed or none do. Consistency: constraints preserve valid states. Isolation: concurrent actions should not corrupt shared state. Durability: committed data persists. This is a practical example of ACID concepts; not a claim of a fully distributed transaction system.
The reset action restores seed records but retains earlier server audit history. The Phase 1 browser-local records are retained for optional JSON export; they are not automatically migrated to the new SQL database.

### 8. Public data pipeline and provenance
NWS API endpoints:
- https://api.weather.gov/alerts/active?point=36.8508,-76.2859 — alerts matching an illustrative Norfolk point.
- https://api.weather.gov/stations/KORF/observations/latest — latest observation at Norfolk International Airport.
Official documentation: https://www.weather.gov/documentation/services-web-api and https://www.weather.gov/documentation/services-web-alerts.
Pipeline: fetch fixed source URL -> check response status -> parse GeoJSON -> validate shape -> normalize fields -> store JSON cache with fetched_at -> render with source URL, retrieval timestamp, observation/alert timestamps and status.
A five-minute cache reduces redundant requests; a retrieval timestamp is not necessarily the measurement timestamp. If a refresh fails and cache exists, label data stale. If no cache exists, show unavailable. Never invent a temperature or claim absence of alerts after a failed fetch. Wind converts km/h to mph; temperature converts Celsius to Fahrenheit.
Actual local conditions at one station or point do not represent all of Norfolk. No public data is automatically turned into a synthetic incident, used to calculate risk, or used for dispatch. Live road and hospital feeds are not integrated yet.

### 9. Testing
Unit tests check weighted risk arithmetic, severity boundaries, distance from a point to itself, compatible resource selection, invalid assignments, resolution/release and what-if calculations.
Backend integration tests use Node's SQLite adapter to exercise the actual SQL schema and API: initial seeding, persistence, valid assignment, rejection of wrong-type resource, stale revision (409), failed-action rollback, incident validation, reset and audit retention, source normalization, stale cache, unavailable source. This is a local adapter, not identical to Cloudflare's production D1 runtime; production deployment is a separate verification.
UI tests: Phase 1 browser verified assignment and scenario reset. Phase 2 should be verified by opening two tabs, checking revision conflicts, and confirming the source-status labels and persistent records. Review test output before claiming tests passed.
Test both happy paths and edge cases. Regression tests ensure previously working behaviors stay working.

### 10. Interview questions and sample explanations
Q: Why start with a rule-based engine instead of an LLM?
A: I wanted deterministic outputs, low cost, clear evidence, and testability. The rules are a baseline we can measure before adding ML.
Q: Why did you pick D1 instead of PostgreSQL?
A: Hosting supports a serverless SQLite binding, so I could deploy the backend without maintaining a separate database. I would adopt PostGIS for richer spatial queries and a more demanding production workload.
Q: How did you prevent double assignment?
A: The server checks type and availability, validates the client's revision, then atomically updates the incident, resource, and audit log. A unique index and CHECK constraints provide an additional database-level guard.
Q: How do you handle third-party API downtime?
A: A timestamped cache, explicit stale/unavailable labels, a request timeout, and no fabricated results. Public context is decoupled from simulation records.
Q: What tradeoffs did you make?
A: The nearest-unit rule doesn't optimize the entire network, distance ignores road closures, and the scoring weights are synthetic. I favored explainability and reliable data flow before complex optimization.
Q: What makes the architecture scalable?
A: Separation of presentation, API, domain functions, SQL data, and external ingestion. I would paginate large result sets, index query patterns, separate background ingestion, add role-based permissions and optimize spatial search before claiming production scalability.
Q: How would you improve the project?
A: Ingest validated road closure and flood gauge data with provenance; use route-network costs and capacity constraints; evaluate allocation against baseline; add access controls and richer observability; properly validate models against historical data.

### 11. Your study checklist
- [ ] Explain data types and primary/foreign keys without reading notes.
- [ ] Calculate one risk score manually.
- [ ] Trace assignment from button click to API validation to SQL transaction to UI.
- [ ] Explain why simultaneous requests cannot both reserve a unit.
- [ ] Write a SELECT using a LEFT JOIN.
- [ ] Run the tests and add one edge case.
- [ ] Explain when stale data should be shown instead of a live result.
- [ ] Demonstrate the differences between public data and simulated incidents.
- [ ] Explain the limitations openly. Never claim a real dispatch, ML system, PostgreSQL database, or a live feed that hasn't successfully loaded.

### 12. Next phase
Build a better optimization algorithm with multiple capacities, graph routing and measured performance. Add ingestion for public road or hydrological data after checking usage policies. Then experiment with predictive models and a grounded explanation assistant. Maintain a README, tests, architecture diagram, and transparent record of how AI tools contributed.

---

# Phase 3 — Optimization and Uncertainty

## 13. Problem statement
A greedy recommendation can consume a unit that would be more valuable at another incident. Phase 3 compares greedy and exact allocation on the same hypothetical network and projected-risk inputs. It is a read-only planning tool: it never reserves a resource or changes operational records. All road links, times, resource positions and risk distributions are synthetic.

## 14. Graph algorithms
A graph G=(V,E) is a set of vertices (neighborhoods) and weighted edges (fictional connections). The Phase 3 graph has eight nodes and eleven undirected links. Each edge has a nonnegative fictional time cost in minutes. Closing a link removes the edge for that scenario. Dijkstra repeatedly settles the unvisited node with the smallest known distance and relaxes its incident edges. Relaxation compares dist[u]+weight(u,v) with dist[v]. A predecessor map reconstructs the shortest path. A disconnected destination returns null and is excluded from assignment. We use a fixed two-minute mobilization cost per assignment. Same-neighborhood travel is modeled as zero link time plus mobilization; it is not actual real-world travel.
Our implementation selects the minimum using a sorted set, so it is simple for eight nodes but not ideal at city-scale. A binary-heap priority queue can support O((V+E) log V) Dijkstra. Route results are cached per origin/destination pair within each planning request.

## 15. Exact allocation with dynamic programming
We model one-to-one matching: open simulated incidents on one side, available fictional units on the other. A matching edge exists if the unit type is compatible and the destination is reachable.
Objective, in strict lexicographic order:
1. Maximize the number of assigned incidents.
2. Among those plans, maximize the sum of projected mean risk scores covered.
3. Among those, minimize summed modeled assignment minutes.
These priorities are design choices, not validated emergency policy. For example, in a hypothetical case the model prioritizes two reachable assignments over one even if the one incident is critical. A production policy would require stakeholder validation and possibly a critical-incident-first constraint.

A bitmask is an integer whose bits represent used resources. With three units, mask 101 (binary) means units 0 and 2 are reserved. Start DP[0] with an empty plan. For each incident, either skip it or assign an eligible unreserved unit j. The new mask is mask | (1 << j). We keep the best objective per mask. Because future choices depend only on used units and the remaining incidents, a dominated plan for the same mask can be discarded. This is the optimal substructure property. At the end choose the best plan across masks.
Complexity: O(I * R * 2^R) transition evaluations, where I is open incidents and R is available units; stored plan arrays add O(R) copying per transition in this implementation. DP has O(2^R) states, each containing up to R pairs. The code caps available resources at 12 and API inputs at 500 incident records. This exponential approach is appropriate for a small demonstration, not large fleet optimization. A scalable alternative is min-cost max-flow or a linear assignment formulation, extended with time windows, capacities and route constraints.

## 16. Benchmark the algorithm
Controlled 2x2 example using two fictional rescue units and incidents:
- Greedy sends Ghent unit to Park Place (5+2=7 min); Lakewood unit to Larchmont via Park Place (7+8+2=17 min).
- Exact sends Lakewood unit to Park Place (7+2=9 min); Ghent unit to Larchmont (6+2=8 min).
- Both cover 2 incidents and the same total projected risk.
- Greedy total: 24 modeled minutes; exact: 17. Difference 7 minutes, 29.2% lower aggregate modeled time (7/24). These are not measured real dispatch savings.
The default workspace may yield no improvement because units already share neighborhoods with incidents. This is a valid outcome: an optimizer need not improve every case. Compare on identical cost inputs, not against an unfair baseline. The Phase 3 greedy baseline uses projected-risk ordering and graph travel costs rather than the original Phase 1 Haversine distance.

## 17. Monte Carlo scenario modeling
Predictive scenario analysis here means generating 256 synthetic risk outcomes per open incident, not training a machine learning model. Inputs: horizon 0–6 hours and assumed stress 0–100%. For each trial, a seeded pseudo-random generator produces a growth multiplier 0.5–1.5. Growth = (hours/6) * (stress/100) * 40 * factor * exposure. Exposure = 1 for flood/road incident; 0.35 otherwise. Growth changes impact by 1x, urgency by 0.55x, vulnerability by 0.12x; clamp inputs to [0,100], then use the Phase 1 weighted risk formula. The mean is used for ordering and matching priority, and the 10th/90th percentile values visualize uncertainty. "Trials >= 85" is the fraction of synthetic generated scores reaching the critical threshold; it is not an empirically calibrated probability. The same inputs yield the same results through deterministic seeding; zero horizon/stress yields baseline.
In future, replace assumed growth and type exposure with validated historical training and test data. Avoid data leakage: train on past records and evaluate on later unseen records; compare error to a baseline. Track MAE/RMSE, calibration, and uncertainty coverage. Do not claim a trained predictive model until these steps are done.

## 18. Backend and testing
POST /api/plan validates the configuration, reads the SQL snapshot, calculates projections, paths and assignments on the server and returns a JSON plan tagged with the snapshot revision. Browser supports a clearly labeled local computation fallback if server fails. The output is read-only; plans can be exported as JSON but do not affect the existing API assignment constraints. Phase 2 persisted records and migrations are preserved.
Tests validate paths, blocked routes, horizon bounds, seeded forecast reproducibility, no duplicate resource use, shortages, a greedy counterexample, no mutation of state, and HTTP input validation. An independent exhaustive matcher checks the DP on 80 small matrices. This validates implementation correctness for these samples, not real-world accuracy.

## 19. Phase 3 interview practice
Q: Why is greedy suboptimal? A: It makes locally optimal choices while ignoring opportunity cost. The first incident may take the only good unit for another incident.
Q: How do you know the exact optimizer is optimal? A: For each used-resource mask, DP considers skip/assignment transitions. The retained best plan dominates all weaker plans at the same state; exhaustive tests independently confirm the objective on small matrices.
Q: Why Dijkstra? A: All modeled edge weights are nonnegative, and Dijkstra correctly finds minimum-cost paths under that assumption. Closing an edge removes it from graph traversal.
Q: How is uncertainty shown? A: Seeded Monte Carlo trials generate illustrative risk distributions, displaying a mean and 10th–90th percentile band. These aren't validated weather forecasts.
Q: Why not use AI yet? A: Before using an LLM or learning-based model, we need reproducible algorithms, reliable data provenance and baseline evaluation. We can then ground AI explanations in verified plan results.
Q: What are the key scalability limitations? A: Bitmask DP grows exponentially with available units, graph travel times are fictional, and the objective allows only one unit per incident. For a real system use min-cost flow or optimization with capacity/time windows and real validated transport data.

Practice: Open Optimization lab; select benchmark; calculate; verify 24 vs 17. Close the Ghent–Park Place link; calculate again and explain rerouting and changed optimum. Change horizon to zero, then six hours; explain why the baseline/mean differ. Export JSON and identify revision, pairs, unserved reasons, projected risk, and trial count. Explain why none of these changes modifies the persistent simulation.

# Phase 4 — Evidence-grounded decision assistant

## 20. Problem and design
AEGIS now has a natural-language interface to its existing synthetic incident registry, resource inventory, risk formula, optimizer, scenario projections and audit records. It is a read-only decision-support tool: questions do not assign units, edit records, or dispatch anyone. Each factual answer links to evidence from the same retrieved snapshot, with a revision number where available. Separately labeled NWS public context may be cached, stale or unavailable.

Instead of requiring a paid LLM, the default assistant runs on the server using a lightweight example-based intent classifier and constrained answer templates. This is natural-language information retrieval, not a general-purpose generative AI model or a trained predictive model.

## 21. How the classifier works
The training examples are hand-written questions grouped by 11 supported intents. Tokenization splits and lowercases text, removes common stop words and applies a small plural normalization. Term frequency counts occurrences; inverse document frequency gives more weight to rarer terms. In this implementation, TF-IDF weight = (1 + ln(term count)) × (1 + ln((number of examples + 1)/(document frequency + 1))). A sparse map stores only nonzero features. Cosine similarity = dot(a,b)/(norm(a) × norm(b)); the best example similarity per intent is compared across intents. Keyword rules resolve common overlaps. Low match, vocabulary coverage, or separation between top scores causes abstention. Similarity is not a calibrated probability. The model does not train on historical emergencies.
Example: "compare greedy and exact optimization" routes to optimization, and the response is calculated using the actual scenario solver rather than generated text.

## 22. Retrieval and grounded answers
POST /api/assistant validates the question (1–500 characters), optional previous incident ID, mode and scenario configuration. It loads the current D1-backed workspace, classifies intent, resolves exact incident IDs/titles or neighborhood names, and computes the answer. A shared risk formula and Phase 3 solver prevent duplicated business logic. Ambiguous names ask for clarification; unknown IDs are not fabricated. A bounded conversation context stores the latest resolved incident ID in the browser for follow-up questions such as "Which unit should go there?" No server-side chat history is saved. Conversation export contains evidence and revision metadata.
Conceptually similar to retrieval-augmented generation (RAG), but the default is retrieval-augmented templating: there is no vector database, embedding model or generative answer synthesis. The evidence IDs link to records or methods used by the response. The answer may become outdated when the workspace changes; revision metadata helps identify that.

## 23. Safety and optional model routing
The assistant endpoint is separate from the existing mutation endpoint; even a malicious question cannot invoke an assignment via the assistant. The model wrapper has no tools, SQL access, or write permission via its interface. Cross-origin requests, oversize/invalid JSON, invalid scenario parameters and unsupported mode values are rejected. Browser output escapes untrusted strings. Mutation requests are refused; unknown questions abstain. These controls are defense in depth, not a claim that all adversarial phrasing is detected. The assistant may classify an unfamiliar question incorrectly or use the highest open risk as a default when no specific incident is identified.
Optional model router: an administrator can configure server-side OPENAI_API_KEY and AEGIS_OPENAI_MODEL secrets. If both are configured and a user explicitly opts in, only their question (not the retrieved database records or conversation history) is sent to the OpenAI Responses API with a strict intent enum and no tools. Server validation accepts only known intent values; timeouts or errors fall back to the local router. The answer is still computed from trusted records, not model-generated facts. Do not enter personal or sensitive information. External API usage may cost money. No live API key was configured or tested in this build; integration tested with mocked responses only. The local mode requires no language-model subscription/API key.
API documentation: https://platform.openai.com/docs/api-reference/responses

## 24. Testing and evaluation
The 19 assistant question cases include briefings, risk calculations, follow-up context, resource availability, shortage analysis, exact-vs-greedy benchmark, forecasts, audit, sources, unknown questions/IDs, mutation refusals, mocked unavailable weather, and optional routing/fallback. Every cited evidence ID is verified, inputs are validated, and state is compared before and after. HTTP tests verify origin enforcement, revision and no state changes from assistant queries. All previous model, SQL, and 80 brute-force solver comparisons also pass. These are controlled implementation tests, not a measured accuracy or safety guarantee; the sample questions are small and partly overlap classifier examples. A larger evaluation should include held-out paraphrases, multi-intent questions, ambiguity, stale evidence, and adversarial queries, reporting intent precision/recall and unsupported-answer rate.

## 25. Interview questions
Q: What is grounding? A: An answer must derive from retrieved source records or calculated results, and cite them. The assistant does not invent arbitrary numbers.
Q: Why TF-IDF and cosine similarity? A: They offer interpretable, inexpensive lexical matching. Rare terms contribute more, and the cosine measures relative overlap rather than raw text length. They do not understand semantic paraphrases like a modern embedding model.
Q: Why separate intent routing from answer rendering? A: Even when a model interprets the user's wording, the application validates the allowed intent and computes factual values from its own evidence. This limits the model's influence and preserves reproducibility.
Q: How was prompt injection addressed? A: The endpoint is read-only, the model cannot call tools, the schema restricts output to a known enum, output is validated, and unsupported or mutation questions are declined. No security control is perfect, so do not expose sensitive data or grant unnecessary permissions.
Q: What would you improve? A: A held-out evaluation dataset, stronger entity resolution, explicit multi-turn state management, structured provenance, authentication/RBAC, rate limits, observability and validated real-world data.
Q: What did you build? A: A server-backed crisis intelligence simulation combining geospatial visualization, relational state, deterministic risk scores, exact resource optimization and a grounded natural-language interface. It is not a real emergency dispatch system.

Practice: Ask for a situation report. Explain why Ocean View is critical, then ask which unit should go there. Inspect the evidence chips. Ask "Compare the benchmark" (24 vs 17 aggregate modeled minutes). Ask for an unrelated fact or request an assignment: the assistant should abstain or decline. Export the conversation and locate source IDs and revision metadata. In Optimization lab, change scenario stress and return to the assistant to ask for a forecast. Explain the difference between simulated risk, public context and actual emergencies.

# Phase 5 — Reliability, access controls and portfolio readiness

## 26. Authentication vs authorization
Authentication answers "who are you?" Authorization answers "what may you do?" The managed Site performs sign-in and supplies a site-scoped identity header to the Worker. The current deployment is owner-private; the server trusts that hosting boundary for authenticated owner access. An unauthenticated request has viewer permissions, not admin.
The restricted policy uses server-side AEGIS_ADMIN_IDS and AEGIS_OPERATOR_IDS allowlists; unknown identities are viewers. Viewer: read, plan and local assistant. Operator: also create/assign/resolve/toggle simulated records. Admin: also reset, diagnostics, and optional external model routing. A client header claiming admin does not change permissions. The dev server injects a fictional admin for local tests only; never expose it publicly. Before changing Site sharing, configure restricted policy with actual site-scoped IDs, then verify both denied and allowed requests on the hosted environment. No real-user allowlists were configured in Phase 5, and no audience was widened. Role tests use synthetic identities; the platform sign-in integration was not independently exercised with multiple real accounts.

## 27. Defense in depth
Server-side action allowlists act before mutation. Same-origin and JSON checks limit cross-origin writes. SQL bind parameters prevent SQL injection through values; foreign keys and unique indexes preserve invariants; revision checks prevent stale writes. A total incident cap bounds planning inputs. Content-Security-Policy restricts scripts and connections to the same origin and images to the tile provider, self or data; inline styles remain allowed for chart/map styling. No camera, microphone or location permission is requested. UI controls reflect permissions for usability, but the API is the security boundary. These controls do not constitute a penetration test or production certification. Add per-identity rate limiting, durable security monitoring and independent testing before any public operational use.

## 28. Observability
Each API response gets a random request ID and Server-Timing header. Structured logs contain route, method, status, duration and request ID; not request body, user ID, credentials or incident details. Unrecognized path is grouped, avoiding unbounded metric keys. A bounded 200-sample ring-like window tracks request duration and status; counts are cumulative within a Worker isolate. p50 is the median, p95 is the duration at or below which approximately 95% of sampled requests completed (nearest-rank). The admin diagnostics page reports those values and denied/server error counts. No distributed aggregation or persistent metrics are claimed. Isolates can restart; API duration excludes internet and browser cost. An industry implementation would use centralized metrics/traces, alerts, service-level objectives and durable audit policy.

## 29. Performance evaluation
Run npm run benchmark (Node 24). Warm up each fixture, then measure repeated calls with performance.now(), sorting durations for p50 and p95. Controlled benchmark: 100 calls; seed: 100 calls; expanded synthetic workload: 10 calls, 60 incidents and 10 units. Last local run results (milliseconds):
- 2 incidents, 2 units: p50 0.31, p95 2.61; greedy 24 vs exact 17 modeled minutes.
- 6 incidents, 7 units: p50 0.84, p95 2.28; both plans 12 modeled minutes.
- 60 incidents, 10 units: p50 14.50, p95 49.16, both plans 87 modeled minutes and 10 covered.
These measurements are machine-specific, from one local Node run, not cloud load testing. The small expanded sample is illustrative. The solver cap and exact DP trade-offs remain. A larger benchmark should independently vary incident count and units, include concurrent HTTP requests, D1 latency, cold starts and failure rates. No production latency claim.

## 30. Portfolio readiness and interviews
A GitHub-ready README documents architecture (Mermaid), API, quick start, test results and limitations. A CI workflow runs build, tests and benchmark on Node 24; not uploaded or executed on GitHub. Portfolio guide includes a 90-second screen-recording script and resume-ready examples. The Site remains private. The source export omits the hosted Site manifest, private Git history, credentials, build output and runtime data. No public GitHub repository or video has been created.
Q: Why separate authorization from UI? A: UI controls can be bypassed; server validates the trusted authenticated principal and mutation permissions.
Q: Why request IDs? A: They correlate a failed response with logs without storing payload data.
Q: What does p95 show? A: Tail latency of the measured sample; not the absolute maximum or network latency.
Q: Why restrict roles before sharing? A: The default policy relies on owner-only platform access. Restricted allowlists enforce viewer/operator/admin even when hosted access broadens.
Q: How do you show engineering competence? A: Explain each algorithm, run tests, reproduce the benchmark, demonstrate a rejected write, discuss real limitations, and be truthful about AI-assisted work. Practice modifying a module yourself.
