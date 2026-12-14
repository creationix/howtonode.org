// Writes articles/feed.xml from the articles' front matter and introductions.
// Revision runs no code of the site's, so the feed is a file: run this with
// `bun tools/feed.mjs` after adding or changing an article, and commit the result.
import fs from "node:fs";
import path from "node:path";

const SITE = "https://howtonode.org";
const dir = path.join(import.meta.dirname, "../articles");
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const items = fs
  .readdirSync(dir)
  .filter((file) => file.endsWith(".md"))
  .map((file) => {
    const [, front, body] = /^---\n([^]*?)\n---\n([^]*)$/.exec(fs.readFileSync(path.join(dir, file), "utf8"));
    const fields = Object.fromEntries([...front.matchAll(/^([\w-]+):[ \t]*(.*?)[ \t]*$/gm)].map(([, key, value]) => [key, value]));
    const html = Bun.markdown.html(body);
    const heading = html.search(/<h\d/);
    // Links and pictures in an article are written from the site's root.
    const intro = (heading > 0 ? html.slice(0, heading) : html).replaceAll(/(href|src)="(?![a-z]+:|\/\/|#)\/?/g, `$1="${SITE}/`);
    return { name: file.slice(0, -3), ...fields, intro };
  })
  .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

const feed = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>How To Node</title>
<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
<link>${SITE}</link>
<description>How To Node is a blog featuring projects and tutorials relating to the Node.js project.</description>
<pubDate>${new Date(items[0].date).toUTCString()}</pubDate>
<language>en</language>
${items
  .map(
    (item) => `<item>
<title>${escape(item.title)}</title>
<link>${SITE}/${item.name}</link>
<comments>${SITE}/${item.name}#disqus_thread</comments>
<pubDate>${new Date(item.date).toUTCString()}</pubDate>
<guid isPermaLink="true">${SITE}/${item.name}</guid>
<dc:creator>${escape(item.author)}</dc:creator>
<description>${escape(item.intro)}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;
fs.writeFileSync(path.join(dir, "feed.xml"), feed);
console.log(`feed.xml: ${items.length} articles, ${feed.length} bytes`);
