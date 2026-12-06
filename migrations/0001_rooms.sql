CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  a_name TEXT NOT NULL DEFAULT '',
  a_city TEXT NOT NULL DEFAULT '',
  to_name TEXT NOT NULL DEFAULT '',
  b_name TEXT NOT NULL DEFAULT '',
  b_city TEXT NOT NULL DEFAULT '',
  token_hash TEXT NOT NULL,
  a_key TEXT NOT NULL,
  b_key TEXT,
  status TEXT NOT NULL DEFAULT 'sent', -- sent | in_booth | complete
  created_at INTEGER NOT NULL,
  b_started_at INTEGER,
  completed_at INTEGER,
  expires_at INTEGER NOT NULL
);
CREATE INDEX rooms_expiry ON rooms (expires_at);
