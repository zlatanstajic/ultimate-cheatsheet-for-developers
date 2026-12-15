import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { load } from "js-yaml";
import { rewriteLink } from "../lib/print-links.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const printRoot = join(root, "dist/print");
const search = JSON.parse(readFileSync(join(root, "assets/search-index.json"), "utf8"));
const siteConfig = load(readFileSync(join(root, "_config.yml"), "utf8"));
const linkContext = { baseUrl: `${siteConfig.url}${siteConfig.baseurl}/`, exclusions: siteConfig.exclude };

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? htmlFiles(path) : entry.name.endsWith(".html") ? [path] : [];
  });
}

function documentData(path) {
  const html = readFileSync(path, "utf8");
  return {
    html,
    ids: new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])),
  };
}

test("search index and print pages share Kramdown GFM section anchors", () => {
  const pages = new Map();
  for (const path of htmlFiles(printRoot)) {
    const rel = relative(printRoot, path).replaceAll("\\", "/");
    pages.set(rel, documentData(path));
  }

  for (const doc of search.docs) {
    if (!doc.anchor) continue;
    const pagePath = doc.url ? doc.url.replace(/\.md$/, ".html") : "index.html";
    const page = pages.get(pagePath);
    assert.ok(page, `print export exists for ${doc.url}`);
    assert.ok(page.ids.has(doc.anchor.slice(1)), `${pagePath} contains ${doc.anchor}`);
  }

  const curl = pages.get("shell/curl.html");
  assert.ok(curl?.ids.has("methods--data"), "GFM maps Methods & Data to methods--data");
  assert.ok(search.docs.some((doc) => doc.url === "shell/curl.html" && doc.anchor === "#methods--data"));
});

test("print export links resolve to a generated page, a local anchor, or a real source URL", () => {
  const pages = new Map();
  for (const path of htmlFiles(printRoot)) {
    const rel = relative(printRoot, path).replaceAll("\\", "/");
    pages.set(rel, documentData(path));
  }

  for (const [source, page] of pages) {
    for (const [, href] of page.html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) continue;

      const [target, fragment = ""] = href.split("#", 2);
      if (!target) {
        assert.ok(page.ids.has(fragment), `${source} local anchor #${fragment}`);
        continue;
      }

      const targetPath = resolve(dirname(join(printRoot, source)), target);
      if (target.endsWith(".html")) {
        const relTarget = relative(printRoot, targetPath).replaceAll("\\", "/");
        const targetPage = pages.get(relTarget);
        assert.ok(targetPage, `${source} link ${href} resolves to an exported page`);
        if (fragment) assert.ok(targetPage.ids.has(fragment), `${source} link ${href} has a valid anchor`);
      }
    }
  }

  const index = pages.get("index.html").html;
  assert.match(index, /https:\/\/github\.com\/zlatanstajic\/ultimate-cheatsheet-for-developers\/blob\/master\/LICENSE\.md/);
  assert.match(index, /https:\/\/github\.com\/zlatanstajic\/ultimate-cheatsheet-for-developers\/blob\/master\/CONTRIBUTING\.md/);
  assert.match(index, /https:\/\/github\.com\/zlatanstajic\/ultimate-cheatsheet-for-developers\/blob\/master\/_config\.yml/);
  assert.match(index, /https:\/\/zlatanstajic\.github\.io\/ultimate-cheatsheet-for-developers\/CODE_OF_CONDUCT\.html/);
  assert.match(index, /https:\/\/zlatanstajic\.github\.io\/ultimate-cheatsheet-for-developers\/search\.html/);
});

test("print links route Jekyll-excluded non-Markdown sources to GitHub and published files to Pages", () => {
  assert.equal(
    rewriteLink("../scripts/Gemfile", { dirRel: "knowledgebase" }, linkContext),
    "https://github.com/zlatanstajic/ultimate-cheatsheet-for-developers/blob/master/scripts/Gemfile",
  );
  assert.equal(
    rewriteLink("../scripts/build-search-index.mjs", { dirRel: "shell" }, linkContext),
    "https://github.com/zlatanstajic/ultimate-cheatsheet-for-developers/blob/master/scripts/build-search-index.mjs",
  );
  assert.equal(
    rewriteLink("../bin/ucheat.mjs", { dirRel: "shell" }, linkContext),
    "https://github.com/zlatanstajic/ultimate-cheatsheet-for-developers/blob/master/bin/ucheat.mjs",
  );
  assert.equal(
    rewriteLink("../.github/workflows/ci.yml", { dirRel: "shell" }, linkContext),
    "https://github.com/zlatanstajic/ultimate-cheatsheet-for-developers/blob/master/.github/workflows/ci.yml",
  );
  assert.equal(
    rewriteLink("_config.yml", { dirRel: "" }, linkContext),
    "https://github.com/zlatanstajic/ultimate-cheatsheet-for-developers/blob/master/_config.yml",
  );
  assert.equal(
    rewriteLink("search.html", { dirRel: "" }, linkContext),
    "https://zlatanstajic.github.io/ultimate-cheatsheet-for-developers/search.html",
  );
  assert.equal(
    rewriteLink("assets/img/favicon.ico", { dirRel: "" }, linkContext),
    "https://zlatanstajic.github.io/ultimate-cheatsheet-for-developers/assets/img/favicon.ico",
  );
  assert.equal(
    rewriteLink("CODE_OF_CONDUCT.md", { dirRel: "" }, linkContext),
    "https://zlatanstajic.github.io/ultimate-cheatsheet-for-developers/CODE_OF_CONDUCT.html",
  );
});
