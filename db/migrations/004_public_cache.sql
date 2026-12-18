CREATE TABLE catalog_revision (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  revision bigint NOT NULL DEFAULT 0
);
INSERT INTO catalog_revision DEFAULT VALUES;
GRANT SELECT ON catalog_revision TO PUBLIC;

CREATE FUNCTION bump_catalog_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  EXECUTE format('UPDATE %I.catalog_revision SET revision = revision + 1', TG_TABLE_SCHEMA);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION bump_catalog_revision() FROM PUBLIC;

DO $$
DECLARE relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY['countries','venue_styles','home_style_cards','venues',
    'venue_photos','venue_style_memberships','venue_ota_details','venue_ota_media']
  LOOP
    EXECUTE format('CREATE TRIGGER catalog_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON %I
      FOR EACH STATEMENT EXECUTE FUNCTION bump_catalog_revision()', relation_name);
  END LOOP;
END;
$$;
