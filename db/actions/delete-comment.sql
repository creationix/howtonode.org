-- @signed-in
-- A comment goes when its writer, or the site's owner, says so.
DELETE FROM comments WHERE id = $id AND (user = $_user OR $_owner = 1);
