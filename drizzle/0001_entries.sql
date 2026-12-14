CREATE TABLE IF NOT EXISTS entries (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('plan','growth','outing')),
  entry_date TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL,
  place TEXT NOT NULL,
  height TEXT NOT NULL,
  weight TEXT NOT NULL,
  done INTEGER NOT NULL CHECK (done IN (0,1)),
  photos TEXT NOT NULL,
  revision TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (owner, id)
);
