CREATE TABLE comments (
  id INTEGER PRIMARY KEY,
  article TEXT NOT NULL,
  user TEXT NOT NULL,
  name TEXT NOT NULL,
  picture TEXT,
  body TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX comments_article ON comments (article, id);
