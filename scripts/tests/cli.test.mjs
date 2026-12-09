import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const cli = fileURLToPath(new URL("../../bin/ucheat.mjs", import.meta.url));

function run(...args) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: "utf8",
  });
  assert.ifError(result.error);
  return result;
}

test("help and tool section listing expose the available CLI commands", () => {
  const help = run("--help");
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Available tools:/);
  assert.match(help.stdout, /node bin\/ucheat\.mjs <tool>/);

  const sections = run("git");
  assert.equal(sections.status, 0);
  assert.match(sections.stdout, /git — sections/);
  assert.match(sections.stdout, /stash/i);
});

test("exact and fuzzy section queries render their source content", () => {
  const exact = run("git", "stash");
  assert.equal(exact.status, 0);
  assert.match(exact.stdout, /git > stash/i);
  assert.match(exact.stdout, /git stash/);

  const fuzzy = run("git", "stsh");
  assert.equal(fuzzy.status, 0);
  assert.match(fuzzy.stdout, /stash/i);
});

test("an unmatched query returns exit code 1 with a useful hint", () => {
  const result = run("unrecognized-tool-query-xyz");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No cheatsheet section matches/);
  assert.match(result.stderr, /--help/);
});

test("duplicate exact section names are reported as ambiguous", () => {
  const result = run("Misc");
  assert.equal(result.status, 2);
  assert.match(result.stdout, /Ambiguous query/);
  assert.match(result.stdout, /closest matches/);
});
