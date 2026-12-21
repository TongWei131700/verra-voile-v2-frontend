ALTER TABLE inspiration_drafts ADD COLUMN metadata jsonb;
CREATE TABLE inspiration_requests (
  session_id uuid NOT NULL, request_id uuid NOT NULL, fingerprint text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), result jsonb,
  PRIMARY KEY(session_id,request_id)
);
CREATE INDEX inspiration_expiry ON inspiration_requests(created_at);
CREATE TABLE inspiration_budget (day date PRIMARY KEY, calls integer NOT NULL);
