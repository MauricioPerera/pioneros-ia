CREATE TABLE IF NOT EXISTS folio_context (
 project TEXT NOT NULL, note TEXT NOT NULL, observed TEXT NOT NULL,
 record TEXT NOT NULL, digest TEXT NOT NULL, body TEXT NOT NULL,
 PRIMARY KEY(project,note)
);
CREATE TABLE IF NOT EXISTS folio_changes (
 project TEXT NOT NULL, proposal TEXT NOT NULL, target TEXT NOT NULL,
 revision TEXT NOT NULL, value TEXT NOT NULL, expires INTEGER NOT NULL,
 PRIMARY KEY(project,proposal)
);
CREATE INDEX IF NOT EXISTS folio_context_origin_key
  ON folio_context(project,json_extract(record,'$.origen.clave'));
