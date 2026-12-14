# HowToNode.org

This is a community supported blog about how to program in nodejs.

It's served by [revision][], straight from this repository: every push is a deploy, and there's no build and no server code of the site's own. The `articles` folder is the site, as `revision-config.json` says. Each article is a Markdown file there, which revision serves as a page in `articles/_layout.html`; the same address gives a coding agent, or `curl`, the Markdown itself.

Until 2026 it ran on [wheat][], a git based blogging engine written in node.

[revision]: https://revision.studio/
[wheat]: https://github.com/creationix/wheat

## Contributing

The best way to contribute is to fork this repository and add your article. If this is your first article, then please add an entry for yourself in the `articles/authors` folder as well.

### Article format

Every article is a Markdown file in `articles`, with front matter at the top. Its name is its address: `articles/control-flow-part-ii.md` is `/control-flow-part-ii`.

    ---
    title: Control Flow in Node Part II
    author: Tim Caswell
    date: 2010-02-04T08:24:35Z
    node: v0.1.91
    ---

    I had so much fun writing the last article on control flow, that I decided to...

    ## First section

    More content goes here.

All four lines must be there; leave `node:` empty if the article isn't about a version of node. What comes before the first heading is the article's introduction on the home page and in the feed.

Sample code goes in a folder named after the article, and in the article as a fenced code block. A paragraph that's only a link to the file, right before the block, becomes the block's label:

    [callback.js](control-flow-part-ii/callback.js)

    ```js
    fs.readFile('mydata.txt', function (err, buffer) { /* ... */ });
    ```

    ```output
    What the code prints, if you'd like to show it.
    ```

Pictures and links are written from the site's root, as `control-flow-part-ii/diagram.png`.

### Author format

Every author has a Markdown file in `articles/authors`, named `Name Surname.md`, the same as the `author:` of their articles.

    ---
    title: Name Surname
    github: your_github_account
    twitter: your_twitter_account
    bitbucket:
    homepage: http://yourhomepage.com
    location: City, State, Country
    gravatar: the md5 of your email address, for your picture
    ---

    A few words about you.

Keep every line, and leave empty what you don't have. Without `gravatar`, your GitHub picture is used.

### What needs no step, and what needs one

The home page, the lists of articles and the authors' details are read in the browser from the files themselves (`articles/site.js`), so a new article shows up as soon as it's pushed. The feed is the one thing that's generated: after adding or changing an article, run `bun tools/feed.mjs` and commit `articles/feed.xml`.

### Seeing it on your machine

Any coding agent can serve a checkout live: see `AGENTS.md`. Or push a branch to the `revision` remote, and it's at `https://howtonode-org--<branch>.revision.site/`.
