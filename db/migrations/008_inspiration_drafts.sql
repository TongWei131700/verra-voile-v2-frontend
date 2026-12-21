CREATE TABLE inspiration_drafts (
  category text NOT NULL,
  normalized_name text NOT NULL,
  name text NOT NULL,
  request_text text NOT NULL,
  mentions integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (category, normalized_name)
);
