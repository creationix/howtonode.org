-- @signed-in
-- @require length($article) BETWEEN 1 AND 80 AND $article NOT GLOB '*[^a-z0-9_-]*' : That isn't an article.
-- @require length(trim($body)) BETWEEN 1 AND 5000 : A comment is 1 to 5,000 characters.
-- @require (SELECT count(*) FROM comments WHERE user = $_user AND created > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 minute')) < 3 : That's a lot of comments in a minute. Try again shortly.
-- @notify-owner New comment on {$article}
INSERT INTO comments (article, user, name, picture, body)
VALUES ($article, $_user, coalesce($_name, 'Someone'), $_picture, trim($body));
SELECT id, name, picture, body, created, 1 AS mine FROM comments WHERE id = last_insert_rowid();
