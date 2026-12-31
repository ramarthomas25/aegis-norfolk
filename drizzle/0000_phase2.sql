CREATE TABLE IF NOT EXISTS workspace_meta (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL CHECK(revision>=0));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS incidents (
 id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('Flood','Power outage','Road closure','Medical surge')),
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 70), area TEXT NOT NULL, lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90), lon REAL NOT NULL CHECK(lon BETWEEN -180 AND 180),
 impact INTEGER NOT NULL CHECK(impact BETWEEN 0 AND 100), urgency INTEGER NOT NULL CHECK(urgency BETWEEN 0 AND 100), vulnerability INTEGER NOT NULL CHECK(vulnerability BETWEEN 0 AND 100),
 status TEXT NOT NULL CHECK(status IN ('Open','Responding','Resolved')), time TEXT NOT NULL, description TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS resources (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('Rescue','Utility','Public works','EMS')),
 area TEXT NOT NULL, lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90), lon REAL NOT NULL CHECK(lon BETWEEN -180 AND 180),
 status TEXT NOT NULL CHECK(status IN ('Available','Assigned','Offline')), incident_id TEXT REFERENCES incidents(id),
 CHECK((status='Assigned' AND incident_id IS NOT NULL) OR (status!='Assigned' AND incident_id IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS one_unit_per_incident ON resources(incident_id) WHERE incident_id IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS resource_type_status_idx ON resources(type, status);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS audit_events (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL, detail TEXT NOT NULL, time TEXT NOT NULL, revision INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS public_cache (key TEXT PRIMARY KEY, fetched_at TEXT NOT NULL, payload TEXT NOT NULL);
