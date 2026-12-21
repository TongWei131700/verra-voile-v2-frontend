CREATE TABLE catalog_edits (
  category text PRIMARY KEY,
  revision integer NOT NULL DEFAULT 0,
  data jsonb NOT NULL DEFAULT '{"products":{},"styles":{}}'
);
