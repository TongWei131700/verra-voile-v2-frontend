CREATE TABLE venue_design_profiles (
 venue_id bigint REFERENCES venues(id) PRIMARY KEY,
 position integer NOT NULL CHECK(position>0),
 feature text NOT NULL, cover text NOT NULL, hint text NOT NULL, description text NOT NULL,
 city text, address text, map_url text, source_url text UNIQUE NOT NULL,
 photos jsonb NOT NULL CHECK(jsonb_array_length(photos)>0), amenities jsonb NOT NULL,
 checked_on date NOT NULL
);
CREATE TABLE venue_facts (
 venue_id bigint REFERENCES venues(id) PRIMARY KEY,
 capacity_raw text, venue_capacity_max integer CHECK(venue_capacity_max>0),
 price_from numeric(12,2) CHECK(price_from>=0), currency char(3), price_unit text,
 CHECK((price_from IS NULL)=(currency IS NULL))
);
CREATE TABLE venue_import_records (
 venue_id bigint REFERENCES venues(id), source_url text NOT NULL, content_hash text NOT NULL,
 candidate jsonb NOT NULL, fetched_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(source_url,content_hash)
);
CREATE TRIGGER catalog_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON venue_design_profiles
 FOR EACH STATEMENT EXECUTE FUNCTION bump_catalog_revision();
CREATE TRIGGER catalog_changed AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON venue_facts
 FOR EACH STATEMENT EXECUTE FUNCTION bump_catalog_revision();
