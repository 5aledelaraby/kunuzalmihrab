-- Daily visit totals for the owner's Telegram visit notifications (apps/api/src/notify.ts).
-- One small row per day: no visitor data, only counts.
CREATE TABLE IF NOT EXISTS visit_counts (
  day TEXT PRIMARY KEY,
  visits INTEGER NOT NULL DEFAULT 0,
  new_visitors INTEGER NOT NULL DEFAULT 0
);
