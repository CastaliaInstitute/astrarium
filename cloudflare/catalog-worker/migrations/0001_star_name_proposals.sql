CREATE TABLE IF NOT EXISTS star_name_proposals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  ra REAL NOT NULL CHECK (ra >= 0 AND ra < 360),
  dec REAL NOT NULL CHECK (dec >= -90 AND dec <= 90),
  distance_ly REAL CHECK (distance_ly IS NULL OR distance_ly > 0),
  proposer TEXT,
  story TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS star_name_proposals_active_name
  ON star_name_proposals (name COLLATE NOCASE)
  WHERE status != 'rejected';

CREATE INDEX IF NOT EXISTS star_name_proposals_status_created
  ON star_name_proposals (status, created_at);
