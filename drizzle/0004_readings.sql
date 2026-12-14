CREATE TABLE IF NOT EXISTS readings (
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  book_id TEXT NOT NULL,
  day TEXT NOT NULL,
  clock TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
  revision TEXT NOT NULL,
  PRIMARY KEY (owner, id),
  FOREIGN KEY (owner, book_id) REFERENCES books (owner, id) ON DELETE CASCADE,
  UNIQUE(owner,book_id,day,clock)
);
