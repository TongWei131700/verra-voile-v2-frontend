CREATE TABLE member_accounts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username text NOT NULL UNIQUE,
  salt bytea NOT NULL,
  password_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE member_sessions (
  digest bytea PRIMARY KEY,
  member_id bigint NOT NULL REFERENCES member_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX member_session_expiry ON member_sessions(expires_at);
CREATE TABLE member_attempts (
  subject bytea PRIMARY KEY,
  attempts integer NOT NULL,
  retry_at timestamptz NOT NULL
);
