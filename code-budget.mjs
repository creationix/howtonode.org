// A budget for a project's code, so it stays small as features land.
//
//   node code-budget.mjs            checks the code against code-budget.json
//   node code-budget.mjs --update   sets the budget to what the code is now, and a little more
//   node code-budget.mjs --show     prints what each file counts for
//
// It counts tokens, not lines, so long lines aren't a way round it, and
// decisions: each `if`, loop, `case`, `catch`, `?`, `&&`, `||` and `??`.
// Comments count for nothing: explaining the code is free. In an HTML file,
// what counts is the code of its <script> elements, those without a src.
//
// code-budget.json says what to count, and holds the budget:
//   { "include": ["src"], "exclude": ["src/vendor"], "tokens": 12000, "decisions": 900 }
//
// Run the check with the project's tests. When it fails, make the code
// simpler; run --update only when the growth is meant, since the change to
// code-budget.json is then there for everyone to see. Prefer clear code to
// compact code: the budget is for less code, not denser code.
//
// It needs Node.js 22 or later, or Bun, and nothing else. Revision hands it
// out at /_revision/code-budget.mjs.

import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** How much the budget is set above what the code is, so a small fix isn't refused. */
const HEADROOM = 1.02;
const CODE = /\.(?:m?[jt]sx?|c[jt]s|html?)$/;
const SCRIPT = /<script\b(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi;

/** The code in a file: all of it, or an HTML page's scripts. */
function codeOf(file, text) {
  return /\.html?$/.test(file) ? [...text.matchAll(SCRIPT)].map((match) => match[1]).join("\n") : text;
}
const DECISIONS = new Set(["if", "for", "while", "case", "catch", "&&", "||", "??", "?"]);
// A comment, a string or template, a word or number, an operator, or any one character.
const TOKEN =
  /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`|[A-Za-z_$][\w$]*|\d[\w.]*|\?\?=?|\?\.|\?:|&&=?|\|\|=?|=>|[=!]==?|[<>]=?|\S/g;

/** What a file's text counts for. */
export function measure(text) {
  let tokens = 0;
  let decisions = 0;
  for (const [token] of text.matchAll(TOKEN)) {
    if (token.startsWith("//") || token.startsWith("/*")) {
      continue;
    }
    tokens += 1;
    if (DECISIONS.has(token)) {
      decisions += 1;
    }
  }
  return { tokens, decisions };
}

function filesUnder(path, exclude) {
  if (exclude.some((each) => path === each || path.startsWith(`${each}/`))) {
    return [];
  }
  if (statSync(path).isDirectory()) {
    return readdirSync(path)
      .filter((name) => name !== "node_modules" && !name.startsWith("."))
      .flatMap((name) => filesUnder(join(path, name), exclude));
  }
  // Declarations have no code in them, and neither has this file's own kind.
  return CODE.test(path) && !/\.d\.[mc]?ts$/.test(path) && !path.endsWith("code-budget.mjs") ? [path] : [];
}

function main() {
  const mode = process.argv[2] ?? "--check";
  let budget;
  try {
    budget = JSON.parse(readFileSync("code-budget.json", "utf8"));
  } catch {
    budget = { include: ["src"], exclude: [] };
  }
  const exclude = (budget.exclude ?? []).map((each) => each.replace(/\/$/, ""));
  const files = (budget.include ?? ["src"]).flatMap((each) => filesUnder(each.replace(/\/$/, ""), exclude)).sort();
  let tokens = 0;
  let decisions = 0;
  for (const file of files) {
    const counted = measure(codeOf(file, readFileSync(file, "utf8")));
    tokens += counted.tokens;
    decisions += counted.decisions;
    if (mode === "--show") {
      console.log(`${String(counted.tokens).padStart(7)} tokens ${String(counted.decisions).padStart(5)} decisions  ${file}`);
    }
  }
  console.log(`${tokens} tokens, ${decisions} decisions, in ${files.length} files`);
  if (mode === "--update") {
    const next = {
      include: budget.include ?? ["src"],
      exclude: budget.exclude ?? [],
      tokens: Math.ceil(tokens * HEADROOM),
      decisions: Math.ceil(decisions * HEADROOM),
    };
    writeFileSync("code-budget.json", `${JSON.stringify(next, null, 2)}\n`);
    console.log(`the budget is now ${next.tokens} tokens and ${next.decisions} decisions`);
    return;
  }
  if (mode === "--show") {
    return;
  }
  if (budget.tokens === undefined) {
    console.error("there's no budget yet: run it with --update to set one");
    process.exit(1);
  }
  const over = [];
  if (tokens > budget.tokens) {
    over.push(`${tokens - budget.tokens} tokens`);
  }
  if (decisions > budget.decisions) {
    over.push(`${decisions - budget.decisions} decisions`);
  }
  if (over.length > 0) {
    console.error(
      `over the code budget by ${over.join(" and ")} (${budget.tokens} tokens, ${budget.decisions} decisions). Make the code simpler, or run --update if the growth is meant.`,
    );
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop() ?? "")) {
  main();
}
