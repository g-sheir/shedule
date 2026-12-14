CREATE INDEX IF NOT EXISTS entries_timeline ON entries (owner, entry_date DESC, created_at DESC);
