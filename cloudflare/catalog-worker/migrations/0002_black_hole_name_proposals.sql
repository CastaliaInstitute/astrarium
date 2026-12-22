CREATE TABLE IF NOT EXISTS black_hole_name_proposals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  ra REAL NOT NULL CHECK (ra >= 0 AND ra < 360),
  dec REAL NOT NULL CHECK (dec >= -90 AND dec <= 90),
  distance_ly REAL CHECK (distance_ly IS NULL OR distance_ly > 0),
  mass_solar REAL CHECK (mass_solar IS NULL OR mass_solar > 0),
  object_type TEXT NOT NULL DEFAULT 'unknown' CHECK (object_type IN ('stellar', 'intermediate', 'supermassive', 'candidate', 'unknown')),
  proposer TEXT,
  story TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS black_hole_name_proposals_active_name
  ON black_hole_name_proposals (name COLLATE NOCASE)
  WHERE status != 'rejected';

CREATE INDEX IF NOT EXISTS black_hole_name_proposals_status_created
  ON black_hole_name_proposals (status, created_at);
