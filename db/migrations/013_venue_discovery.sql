-- 0024 场地发现：地域、来源、任务、地点、证据与预算。审核复用 inspiration_drafts。
CREATE TABLE discovery_versions (
  version text PRIMARY KEY, source text NOT NULL, checked_on date NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE discovery_regions (
  version text NOT NULL REFERENCES discovery_versions(version),
  code text NOT NULL, name text NOT NULL,
  level text NOT NULL CHECK (level IN ('province','city','prefecture','county','district','destination')),
  parent text, tier smallint NOT NULL DEFAULT 2 CHECK (tier IN (1,2)),
  seat text, aliases jsonb NOT NULL DEFAULT '[]',
  PRIMARY KEY (version, code)
);
CREATE TABLE discovery_region_changes (
  version text NOT NULL, from_code text NOT NULL, from_name text NOT NULL,
  to_code text NOT NULL, to_name text NOT NULL, note text,
  PRIMARY KEY (version, from_code)
);
CREATE TABLE discovery_sources (
  id text PRIMARY KEY, title text NOT NULL, agency text NOT NULL,
  allow jsonb NOT NULL,
  region text,
  purpose text NOT NULL CHECK (purpose IN ('baseline','list','change','heat','lead')),
  min_interval int NOT NULL DEFAULT 5 CHECK (min_interval >= 5),
  update_cycle text NOT NULL DEFAULT 'daily',
  parser text NOT NULL, parser_version int NOT NULL DEFAULT 1,
  last_success timestamptz, last_error text, failures int NOT NULL DEFAULT 0,
  disabled boolean NOT NULL DEFAULT false,
  etag text, last_modified text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE discovery_plans (
  id text PRIMARY KEY, enabled boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE discovery_tasks (
  id uuid PRIMARY KEY, region text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('baseline','heat','catalog','audit')),
  source text REFERENCES discovery_sources(id),
  scope jsonb NOT NULL DEFAULT '{}',
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','paused','done','failed','cancelled')),
  lease uuid, heartbeat timestamptz, started_at timestamptz, finished_at timestamptz,
  checkpoint jsonb NOT NULL DEFAULT '{}', attempts int NOT NULL DEFAULT 0, error text,
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX discovery_queue ON discovery_tasks (state, scheduled_for);
CREATE TABLE discovery_runs (
  id uuid PRIMARY KEY, task uuid REFERENCES discovery_tasks(id),
  region text, summary jsonb NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz
);
CREATE TABLE discovery_places (
  id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('city','attraction')),
  name text NOT NULL, normalized_name text NOT NULL,
  aliases jsonb NOT NULL DEFAULT '[]',
  city text, county text,
  lat numeric(9,6), lng numeric(9,6), coord_system text,
  parent uuid REFERENCES discovery_places(id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','conflict')),
  product_id text, draft_key text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE discovery_place_regions (
  place uuid NOT NULL REFERENCES discovery_places(id) ON DELETE CASCADE,
  region text NOT NULL,
  PRIMARY KEY (place, region)
);
CREATE TABLE discovery_external_ids (
  source text NOT NULL, external_id text NOT NULL,
  place uuid NOT NULL REFERENCES discovery_places(id) ON DELETE CASCADE,
  PRIMARY KEY (source, external_id)
);
CREATE TABLE discovery_evidence (
  id uuid PRIMARY KEY,
  place uuid REFERENCES discovery_places(id) ON DELETE CASCADE,
  source text NOT NULL REFERENCES discovery_sources(id),
  url text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('listing','rating','announcement','closure','reopening','heat','observation')),
  stage text CHECK (stage IN ('draft','comment','official','revoked')),
  fingerprint text NOT NULL,
  period_start date, period_end date, published_on date,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  value numeric, unit text, rank int, list_size int,
  agency text, scope text, excerpt text NOT NULL, list_id text,
  UNIQUE (source, url, fingerprint)
);
CREATE INDEX discovery_evidence_place ON discovery_evidence (place, period_end);
CREATE TABLE discovery_budget (day date PRIMARY KEY, pages int NOT NULL DEFAULT 0, model_calls int NOT NULL DEFAULT 0);
CREATE TABLE discovery_pages (
  source text NOT NULL REFERENCES discovery_sources(id),
  url text NOT NULL, fingerprint text NOT NULL,
  etag text, last_modified text, status int NOT NULL DEFAULT 200,
  parse_count int,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source, url)
);
ALTER TABLE discovery_sources ADD COLUMN last_count int;
ALTER TABLE inspiration_drafts
  ADD COLUMN discovery_place uuid REFERENCES discovery_places(id),
  ADD COLUMN discovery_run uuid REFERENCES discovery_runs(id);
CREATE INDEX discovery_drafts ON inspiration_drafts (discovery_run) WHERE discovery_run IS NOT NULL;