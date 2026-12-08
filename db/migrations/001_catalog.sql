CREATE COLLATION venue_name_zh (provider = icu, locale = 'zh-u-co-pinyin');

CREATE TABLE countries (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z]{2}$'),
  name text NOT NULL
);
CREATE TABLE venue_styles (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  compact_description text NOT NULL,
  summary text NOT NULL,
  icon_key text NOT NULL,
  hero_url text NOT NULL,
  position integer NOT NULL UNIQUE CHECK (position > 0),
  published boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  CHECK (NOT is_default OR published)
);
CREATE UNIQUE INDEX venue_styles_one_default ON venue_styles (is_default) WHERE is_default;
CREATE TABLE home_style_cards (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  english_title text NOT NULL,
  image_url text NOT NULL,
  position integer NOT NULL UNIQUE CHECK (position > 0),
  target_style_id bigint REFERENCES venue_styles(id),
  published boolean NOT NULL DEFAULT true
);
CREATE TABLE venues (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  original_name text,
  country_code text NOT NULL REFERENCES countries(code),
  published boolean NOT NULL DEFAULT true
);
CREATE TABLE venue_photos (
  venue_id bigint NOT NULL REFERENCES venues(id),
  position integer NOT NULL CHECK (position > 0),
  url text NOT NULL,
  PRIMARY KEY (venue_id, position)
);
CREATE TABLE venue_style_memberships (
  style_id bigint NOT NULL REFERENCES venue_styles(id),
  venue_id bigint NOT NULL REFERENCES venues(id),
  position integer NOT NULL CHECK (position > 0),
  PRIMARY KEY (style_id, venue_id)
);
CREATE INDEX memberships_featured ON venue_style_memberships(style_id, position, venue_id);
CREATE TABLE design_sessions (
  digest text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE INDEX design_sessions_expiry ON design_sessions(expires_at);
CREATE TABLE design_drafts (
  session_digest text NOT NULL REFERENCES design_sessions(digest) ON DELETE CASCADE,
  venue_id bigint NOT NULL REFERENCES venues(id),
  notes text NOT NULL CHECK (char_length(notes) <= 2000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_digest, venue_id)
);
