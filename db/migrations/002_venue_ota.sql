CREATE TABLE venue_ota_details (
  venue_id bigint PRIMARY KEY REFERENCES venues(id),
  region text NOT NULL,
  city text NOT NULL,
  tagline text NOT NULL,
  about jsonb NOT NULL CHECK (jsonb_typeof(about) = 'array' AND jsonb_array_length(about) > 0),
  features jsonb NOT NULL CHECK (jsonb_typeof(features) = 'array' AND jsonb_array_length(features) > 0),
  street text NOT NULL,
  locality text NOT NULL,
  map_url text NOT NULL,
  website_url text NOT NULL,
  source_url text NOT NULL
);

CREATE TABLE venue_ota_media (
  venue_id bigint NOT NULL REFERENCES venue_ota_details(venue_id),
  role text NOT NULL CHECK (role IN ('cover', 'portrait', 'gallery')),
  position integer NOT NULL CHECK (position > 0 AND (role = 'gallery' OR position = 1)),
  url text NOT NULL,
  alt text NOT NULL,
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  PRIMARY KEY (venue_id, role, position)
);
