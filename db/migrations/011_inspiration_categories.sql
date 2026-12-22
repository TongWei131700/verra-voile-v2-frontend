ALTER TABLE inspiration_drafts
  ADD COLUMN suggested_category text CHECK (suggested_category IN ('venue','wedding-team','flowers','dresses','photography','wine','travel-photo')),
  ADD COLUMN approved_category text CHECK (approved_category IN ('venue','wedding-team','flowers','dresses','photography','wine','travel-photo'));

UPDATE inspiration_drafts SET approved_category = category WHERE status = 'approved';
