// What every page of howtonode.org does in the browser. There's no build and
// no server code: the list of articles is read from revision's manifest of the
// site's files and from the articles' own pages, so a new article shows up on
// the home page, and beside its author's others, as soon as it's pushed.

navigator.serviceWorker?.register("/_revision/sw.js", { scope: "/" }).catch(() => {});

/** The project's name at revision, for the address of one commit's copy of the site. */
const PROJECT = "howtonode-org";
const GITHUB = "https://github.com/creationix/howtonode.org";

const $ = (selector, root = document) => root.querySelector(selector);
const el = (tag, props = {}, ...children) => {
  const made = Object.assign(document.createElement(tag), props);
  made.append(...children.filter(Boolean));
  return made;
};
const link = (href, text) => el("a", { href, textContent: text });
const longDate = (date) =>
  new Date(date).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const shortDate = (date) => new Date(date).toISOString().slice(0, 10).replaceAll("-", ".");
const authorPath = (name) => `/authors/${encodeURIComponent(name)}`;

// ---- The articles, from their own pages ----

/** One article, read from its page: what the layout shows of its front matter, and what comes before its first heading. */
async function readArticle(name) {
  const html = await (await fetch(`/${name}`, { headers: { accept: "text/html" } })).text();
  const page = new DOMParser().parseFromString(html, "text/html");
  const intro = [];
  let heading = false;
  for (const node of $(".article .body", page)?.children ?? []) {
    heading = /^H\d$/.test(node.tagName);
    if (heading) break;
    intro.push(node.outerHTML);
  }
  if (!heading) intro.length = Math.min(intro.length, 1);
  return {
    title: $(".article h1", page)?.textContent.trim() ?? name,
    author: $(".byline .by", page)?.dataset.author ?? "",
    date: $(".byline time", page)?.dateTime ?? "",
    node: $(".old-node-warning", page)?.dataset.node ?? "",
    intro: intro.join("\n"),
  };
}

let listed;
/**
 * Every article, newest first, as { name, title, author, date, node, intro }.
 * Each is kept in localStorage under the id of its file, so only an article
 * that changed is read again.
 */
function articles() {
  listed ??= (async () => {
    const { files } = await (await fetch("/_revision/manifest")).json();
    let kept = {};
    try {
      kept = JSON.parse(localStorage.getItem("articles") ?? "{}");
    } catch {}
    const found = {};
    await Promise.all(
      Object.entries(files).map(async ([path, id]) => {
        const name = /^([^/]+)\.md$/.exec(path)?.[1];
        if (!name) return;
        const key = `${id}:${files["_layout.html"]}`;
        found[name] = kept[name]?.key === key ? kept[name] : { key, ...(await readArticle(name)) };
      }),
    );
    try {
      localStorage.setItem("articles", JSON.stringify(found));
    } catch {}
    return Object.entries(found)
      .map(([name, article]) => ({ name, ...article }))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  })();
  return listed;
}

function articleList(list, withAuthor) {
  return el(
    "ul",
    {},
    ...list.map((article) =>
      el(
        "li",
        {},
        link(`/${article.name}`, article.title),
        withAuthor && ` by ${article.author}`,
        article.node && el("span", { className: "versiontag", textContent: article.node }),
      ),
    ),
  );
}

// ---- Authors, from the front matter of their pages ----

const authors = new Map();
/** An author's front matter: { title, github, twitter, bitbucket, homepage, location, gravatar }. */
function author(name) {
  if (!authors.has(name)) {
    authors.set(
      name,
      fetch(`${authorPath(name)}.md`)
        .then((response) => (response.ok ? response.text() : ""))
        .then((text) => {
          const fields = { title: name };
          const front = /^---\n([^]*?)\n---/.exec(text)?.[1] ?? "";
          for (const [, key, value] of front.matchAll(/^([\w-]+):[ \t]*(.*?)[ \t]*$/gm)) fields[key] = value;
          return fields;
        })
        .catch(() => ({ title: name })),
    );
  }
  return authors.get(name);
}

const avatar = (who, size) =>
  who.gravatar
    ? `https://www.gravatar.com/avatar/${who.gravatar}?r=pg&s=${size}&d=identicon`
    : who.github
      ? `https://github.com/${who.github}.png?size=${size}`
      : `https://www.gravatar.com/avatar/?s=${size}&d=identicon`;

function authorAside(who) {
  const row = (label, value) => value && el("dl", {}, el("dt", { textContent: label }), el("dd", {}, value));
  return el(
    "div",
    { className: "aside author" },
    el("h4", { textContent: "About the Author" }),
    el("img", { className: "headshot", src: avatar(who, 200), alt: "" }),
    row("Name:", link(authorPath(who.title), who.title)),
    row("Github:", who.github && link(`https://github.com/${who.github}`, who.github)),
    row("BitBucket:", who.bitbucket && link(`https://bitbucket.org/${who.bitbucket}`, who.bitbucket)),
    row("Twitter:", who.twitter && link(`https://twitter.com/${who.twitter}`, who.twitter)),
    row("Location:", who.location),
    row("Links:", who.homepage && link(who.homepage, "Homepage")),
  );
}

// ---- Code: the link to a sample's file sits on its corner, and the code is coloured ----

const KEYWORDS = new Set(
  "var let const function return if else for while do break continue new delete typeof instanceof in of this null undefined true false try catch finally throw switch case default class extends yield async await def end then fi".split(" "),
);
const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

function highlight(code) {
  const language = /language-(\S+)/.exec(code.className)?.[1] ?? "";
  if (language === "output" || language === "error") return;
  const hash = /^(sh|ruby|nginx)$/.test(language) ? "|#.*" : "";
  const token = new RegExp(
    `(\\/\\*[^]*?\\*\\/|(?<![:\\w])\\/\\/.*${hash})|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*')|(\\b\\d[\\w.]*)|([A-Za-z_$][\\w$]*)`,
    "g",
  );
  code.innerHTML = code.textContent.replaceAll(/[&<]/g, (c) => (c === "&" ? "\u0001" : "\u0002")).replace(token, (whole, comment, string, number, word) => {
    const kind = comment ? "com" : string ? "str" : number ? "lit" : KEYWORDS.has(word) ? "kwd" : "";
    return kind ? `<span class="${kind}">${whole}</span>` : whole;
  }).replaceAll("\u0001", "&amp;").replaceAll("\u0002", "&lt;");
}

/** A paragraph that's only a link, right before code, is that code's file: they become one snippet, with what it printed. */
function decorate(root) {
  for (const pre of root.querySelectorAll("pre")) {
    const code = $("code", pre);
    if (code) highlight(code);
    const label = pre.previousElementSibling;
    const anchor = label?.tagName === "P" && label.children.length === 1 && label.firstElementChild;
    if (!anchor || anchor.tagName !== "A" || anchor.textContent !== label.textContent.trim()) continue;
    const snippet = el("div", { className: "snippet" });
    label.replaceWith(snippet);
    anchor.className = "code-link";
    snippet.append(anchor, pre);
    while (/language-(output|error)/.test($("code", snippet.nextElementSibling ?? snippet)?.className ?? "") && snippet.nextElementSibling.tagName === "PRE")
      snippet.append(snippet.nextElementSibling);
  }
}

// ---- Each kind of page ----

async function indexPage() {
  const main = $("#main");
  const list = await articles();
  for (const article of list.slice(0, 15)) {
    const face = el("img", { alt: "" });
    author(article.author).then((who) => (face.src = avatar(who, 30)));
    const body = el("div", { className: "body", innerHTML: article.intro });
    decorate(body);
    main.append(
      el(
        "div",
        { className: "article" },
        el("div", { className: "author" }, face, "By ", link(authorPath(article.author), article.author), el("div", { className: "date", title: article.date, textContent: shortDate(article.date) })),
        el("h3", {}, link(`/${article.name}`, article.title)),
        body,
        el("a", { className: "more", href: `/${article.name}`, textContent: "Read more..." }),
      ),
    );
  }
  $("#all-articles").append(articleList(list, true));
}

async function articlePage() {
  const name = decodeURIComponent(location.pathname).replace(/^\/|\.(md|html)$/g, "");
  const body = $(".article .body");
  decorate(body);
  const by = $(".byline .by");
  const time = $(".byline time");
  const node = $(".old-node-warning").dataset.node;
  const written = time.dateTime;
  if (!Number.isNaN(Date.parse(written))) time.textContent = longDate(written);
  by.replaceChildren(link(authorPath(by.dataset.author), by.dataset.author));

  const samples = new Map([...body.querySelectorAll(".code-link")].map((a) => [a.getAttribute("href"), a.textContent.replace(/#.*$/, "")]));
  const row = (label, value) => value && el("dl", {}, el("dt", { textContent: label }), el("dd", {}, value));
  const about = el(
    "div",
    { className: "aside" },
    el("h4", { textContent: "About this Article" }),
    row("Date Released:", written && longDate(written)),
    row("Node Version:", node && link(`https://github.com/nodejs/node/tree/${node.replace(/^v?/, "v")}`, `node ${node}`)),
    row("Code Samples:", samples.size && el("ul", {}, ...[...samples].map(([href, text]) => el("li", {}, link(href, text))))),
    row("Revisions:", el("ul", { id: "revisions" }, el("li", {}, link(`${GITHUB}/commits/master/articles/${name}.md`, "Every change, on GitHub")))),
  );
  const sidebar = $("#sidebar");
  sidebar.prepend(about);
  author(by.dataset.author).then((who) => sidebar.prepend(authorAside(who)));
  fetch("/_revision/version")
    .then((response) => response.json())
    .then(({ commit }) => {
      if (commit) $("#revisions").append(el("li", {}, link(`https://${PROJECT}--${commit.slice(0, 7)}.revision.site${location.pathname}`, "This version, for good")));
    })
    .catch(() => {});
  articles()
    .then((list) => {
      const related = list.filter((other) => other.author === by.dataset.author && other.name !== name);
      if (related.length) about.after(el("div", { className: "bubble" }, el("h4", { textContent: "Other Articles by this Author" }), articleList(related)));
    })
    .catch(() => {});
  comments(name);
}

/**
 * Comments, kept in the site's own database at revision (db/actions), written
 * by people signed in there. The threads the articles had at Disqus are a
 * button away, and load nothing of Disqus's until it's pressed.
 */
async function comments(name) {
  const box = $("#comments");
  const old = el("button", { className: "old-comments", textContent: "Show the comments from before 2026, at Disqus" });
  old.onclick = () => {
    window.disqus_config = function () {
      this.page.url = `http://howtonode.org/${name}`;
    };
    const said = () => $("#disqus_thread").append(el("p", { textContent: "Disqus couldn't be reached from here." }));
    document.head.append(el("script", { src: "https://howtonodeorg.disqus.com/embed.js", async: true, onerror: said }));
    old.remove();
  };
  $("#disqus_thread").before(old);

  let api;
  try {
    api = await import("/_revision/sql.js");
  } catch {
    return box.remove(); // opened from a plain copy, without revision
  }
  const list = el("div", { className: "comment-list" });
  const none = el("p", { className: "none", textContent: "No comments yet." });
  const problem = el("p", { className: "problem" });
  const show = (comment) => {
    const item = el(
      "div",
      { className: "comment" },
      comment.picture && el("img", { src: comment.picture, alt: "" }),
      el("b", { textContent: comment.name }),
      el("time", { dateTime: comment.created, textContent: longDate(comment.created) }),
      el("p", { textContent: comment.body }),
    );
    if (comment.mine) {
      const remove = el("button", { className: "remove", textContent: "Delete" });
      remove.onclick = () => api.sql("delete-comment", { id: comment.id }).then(() => item.remove(), fail);
      item.append(remove);
    }
    list.append(item);
    none.hidden = true;
  };
  const fail = (error) => {
    problem.textContent = error.refused ? error.message : "That didn't work just now. Try again in a moment.";
  };
  box.append(list, none, problem);
  api.sql("comments", { article: name }).then((rows) => rows.forEach(show), fail);

  const who = await api.user().catch(() => null);
  if (!who) return box.append(el("button", { textContent: "Sign in to comment", onclick: () => api.signIn() }));
  const text = el("textarea", { rows: 5, maxLength: 5000, placeholder: "Add a comment" });
  const post = el("button", { textContent: "Post comment" });
  post.onclick = async () => {
    if (!text.value.trim()) return;
    post.disabled = true;
    problem.textContent = "";
    await api.sql("add-comment", { article: name, body: text.value }).then(([comment]) => {
      show(comment);
      text.value = "";
    }, fail);
    post.disabled = false;
  };
  box.append(text, post, el("span", { className: "signed-in" }, `Signed in as ${who.name}. `, el("a", { href: "#comments", textContent: "Sign out", onclick: () => api.signOut() })));
}

async function authorPage() {
  const aside = $("#sidebar .author");
  const who = { ...aside.dataset, title: aside.dataset.name };
  aside.replaceWith(authorAside(who));
  const list = (await articles()).filter((article) => article.author === who.title);
  if (list.length) $("#sidebar").append(el("div", { className: "bubble" }, el("h4", { textContent: "Articles by this Author" }), articleList(list)));
}

const version = document.querySelector('meta[name="version"]')?.content;
if (version && $("#version")) $("#version").textContent = version;
({ index: indexPage, article: articlePage, author: authorPage })[document.body.dataset.kind]?.().catch((error) => {
  console.error(error);
  if (document.body.dataset.kind === "index")
    $("#main").append(el("div", { className: "article" }, el("p", { textContent: "The list of articles couldn't be read just now." })));
});
