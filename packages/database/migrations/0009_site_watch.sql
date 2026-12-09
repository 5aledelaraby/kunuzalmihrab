-- Hourly site watch (apps/api/src/watch.ts): remembers whether the site is failing and when the
-- owner was last alerted, so a lasting problem sends at most one Telegram message a day.
-- Additive only.
CREATE TABLE site_watch (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
