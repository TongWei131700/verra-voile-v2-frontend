ALTER TABLE inspiration_drafts
  ADD COLUMN status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  ADD COLUMN product_id text,
  ADD COLUMN reviewed_at timestamptz;
