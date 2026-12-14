-- An article's comments, oldest first. `mine` says the caller may delete one:
-- its writer, or the site's owner.
SELECT id, name, picture, body, created,
  CASE WHEN user = $_user OR $_owner = 1 THEN 1 ELSE 0 END AS mine
FROM comments WHERE article = $article ORDER BY id;
