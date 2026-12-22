import assert from "node:assert/strict";
import { createReadStream, readFileSync } from "node:fs";
import { access } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (pathname === "/search.html") {
    response.writeHead(200, { "content-type": mimeTypes[".html"] });
    const source = readFileSync(resolve(root, "search.html"), "utf8");
    response.end(source
      .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
      .replaceAll("{{ site.baseurl }}", ""));
    return;
  }

  const relativePath = decodeURIComponent(pathname).replace(/^\/+/, "");
  const target = relativePath.endsWith(".html")
    ? `dist/print/${relativePath}`
    : relativePath;
  const file = resolve(root, target);
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }
  try {
    await access(file);
    response.writeHead(200, { "content-type": mimeTypes[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});

await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const address = server.address();
let browser;

try {
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    headless: true,
  });
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const page = await browser.newPage();
  await page.goto(`${baseUrl}/search.html`);
  const input = page.locator("#search-input");
  await input.waitFor({ state: "visible" });
  await input.waitFor({ state: "attached" });
  await page.waitForFunction(() => !document.querySelector("#search-input").disabled);

  assert.equal(await input.getAttribute("aria-label"), "Search query");
  assert.equal(await page.locator('[role="status"]').getAttribute("aria-live"), "polite");

  await page.keyboard.press("Tab");
  assert.equal(await input.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.insertText("git stash");
  const result = page.locator("#search-results a").first();
  await result.waitFor({ state: "visible" });
  assert.match(await result.getAttribute("href"), /^\/shell\/git\.html#stash$/);
  await page.keyboard.press("Tab");
  assert.equal(await result.evaluate((element) => element === document.activeElement), true);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/shell\/git\.html#stash$/);
  assert.equal(await page.locator("h2#stash").count(), 1);

  await page.goto(`${baseUrl}/search.html`);
  await page.waitForFunction(() => !document.querySelector("#search-input").disabled);
  await page.locator("#search-input").fill("*+");
  await page.getByText("No results.").waitFor({ state: "visible" });

  const failedPage = await browser.newPage();
  await failedPage.route("**/assets/search-index.json", (route) => route.abort());
  await failedPage.goto(`${baseUrl}/search.html`);
  await failedPage.getByText("Search index could not be loaded.").waitFor({ state: "visible" });
  assert.equal(await failedPage.locator("#search-input").isDisabled(), true);

  console.log("Browser search checks passed (keyboard, result navigation, special input, accessible status, index failure).");
} finally {
  if (browser) await browser.close();
  await new Promise((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose()));
}
