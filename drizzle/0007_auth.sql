-- Password accounts belong only to the loopback installation.
CREATE TABLE local_accounts (
  username TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL
);
CREATE TABLE login_sessions (
  digest TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  username TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX login_sessions_expiry ON login_sessions(expires_at);
CREATE TABLE login_attempts (
  bucket TEXT PRIMARY KEY NOT NULL,
  until_ms INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
