-- Sign-in with Quran ID (apps/api/src/quran-id.ts).
-- One row per signed-in browser. The browser holds only a random session token in an HttpOnly
-- cookie; this table is keyed by that token's SHA-256, so a copy of the table cannot be used as a
-- cookie. The Quran Foundation tokens are kept encrypted (AES-GCM) and never reach the browser.
-- Rows unused for 60 days are removed by the hourly job. No email address is stored.
CREATE TABLE qid_sessions (
  id             TEXT PRIMARY KEY,          -- hex SHA-256 of the cookie token
  sub            TEXT NOT NULL,             -- Quran ID user id
  name           TEXT,                      -- first name, to greet the user
  tokens         TEXT NOT NULL,             -- encrypted {access, refresh}
  access_expires INTEGER NOT NULL,          -- unix ms
  created_at     INTEGER NOT NULL,
  last_seen      INTEGER NOT NULL
);
CREATE INDEX qid_sessions_sub ON qid_sessions (sub);
CREATE INDEX qid_sessions_last_seen ON qid_sessions (last_seen);
