CREATE TABLE otp_challenges (
  id uuid PRIMARY KEY,
  phone text NOT NULL UNIQUE,
  browser_hash text NOT NULL,
  provider_ref text,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  resend_after timestamptz NOT NULL,
  locked_until timestamptz NOT NULL DEFAULT '-infinity',
  consumed_at timestamptz
);
CREATE INDEX otp_challenges_expiry ON otp_challenges(expires_at);

CREATE TABLE rate_buckets (
  key text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX rate_buckets_expiry ON rate_buckets(window_start);

CREATE TABLE member_sessions (
  token_hash text PRIMARY KEY,
  phone text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX member_sessions_expiry ON member_sessions(expires_at);

CREATE TABLE connection_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  member_id uuid NOT NULL,
  UNIQUE (organization_id, member_id)
);
