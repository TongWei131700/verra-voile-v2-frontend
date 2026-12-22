CREATE TABLE card_batches (
  id uuid PRIMARY KEY, fingerprint text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('text','url','image')),
  material jsonb, state text NOT NULL DEFAULT 'queued',
  stage text NOT NULL DEFAULT '等待处理', lease uuid, started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), error text,
  results jsonb NOT NULL DEFAULT '[]', calls int NOT NULL DEFAULT 0
);
CREATE INDEX card_jobs ON card_batches (state,created_at);
CREATE TABLE card_budget (day date PRIMARY KEY, calls integer NOT NULL);
ALTER TABLE inspiration_drafts ADD COLUMN batch_id uuid REFERENCES card_batches(id);
CREATE INDEX card_batch_drafts ON inspiration_drafts(batch_id) WHERE batch_id IS NOT NULL;
