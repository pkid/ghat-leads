CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  captured_at TEXT NOT NULL,
  source TEXT NOT NULL,
  extension_version TEXT,
  locale TEXT,
  timezone TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
