# Contributing

Contributions are welcome. All participants must follow the [Code of Conduct](CODE_OF_CONDUCT.md). To propose a change:

1. **Open an issue, then branch.** Every change starts from a GitHub issue — open one first, whatever the size. Fork the repository, then create a branch off `master` under the `issues/` prefix: it is the only accepted prefix, and an `issues/` branch is the only thing you may push. Branch names are **kebab-case only** — lowercase ASCII letters, digits, and single hyphens as separators, matching `^issues/[a-z0-9]+(-[a-z0-9]+)*$`. No underscores, dots, spaces, slashes beyond the prefix, or capitals. Lead with the issue number so the branch is traceable (e.g. `issues/42-mysql-dump-flags`).
2. **Set up the tooling.** Follow the local installation instructions in [README.md](README.md). `npm install` also installs the Husky pre-commit hook. Nothing needs to be configured and there is no `.env` file — reading and editing the cheatsheets needs no build step at all.
3. **Work within the existing structure.** Command cheatsheets belong in [`shell/`](shell/), curated resource lists in [`knowledgebase/`](knowledgebase/). Use a kebab-case filename, open the page with [freshness metadata](#freshness-metadata), then an `# H1`, a one-line blockquote summary, and `## ` sections of fenced code blocks. Cite sources where relevant and close the page with a link back to the folder index. A new or renamed page must be added to both the root [README.md](README.md) table of contents **and** the matching folder index ([`shell/README.md`](shell/README.md) or [`knowledgebase/README.md`](knowledgebase/README.md)). Check both tables by hand: `npm run check:links` validates every relative link and anchor that exists, so it catches a broken link but not a missing one.
4. **Match conventions.** Follow the style of neighboring pages: plain Markdown, 2-space indent, short comment above each command. Trailing whitespace is deliberately **not** trimmed in `.md` files because it encodes hard line breaks, so do not run a bulk whitespace strip. New command flags, tool names, and proper nouns will fail the spell check — add them to the `words` array in [`.cspell.json`](.cspell.json) rather than rewording the content.
5. **Regenerate the derived artifacts.** Editing anything under `shell/`, `knowledgebase/`, or `README.md` changes the CLI index. Run `npm run build:cli-index` and commit `assets/cli-index.json` with the content change; `npm test` fails on any drift. The pre-commit hook rebuilds and stages `assets/search-index.json` for you — and `npm test` now checks that one too, so if you commit with `--no-verify` the gate will fail until you run `npm run build:index` and commit the result.
6. **Validate before submitting.** Check the page you changed first, then run the complete suite:

   ```bash
   npx remark --quiet --frail shell/git.md
   npx cspell shell/git.md
   npx markdown-link-check --config .mlc-config.json shell/git.md

   npm test
   ```

   `npm test` runs lint, links, spell, the snippet self-test, behavior checks, the CLI index, and the search index in order. Behavior checks exercise CLI exit codes and rendered content, and build the print export to verify generated links and anchors. The pre-commit hook applies the lint, spell, and link checks to staged files automatically.

   CI additionally runs `npm run check:browser` with Playwright Chromium and `npm run check:rendered` with the locked Ruby Markdown renderer. Run these for changes affecting search or heading IDs; [Testing](README.md#testing) documents their optional local setup. They are separate from the Node-only gate. Neither contacts the published site.

   Both index checks compare regenerated output with `HEAD`, so correct, uncommitted content and index changes still produce a diff failure. Run `npm run build:cli-index` and `npm run build:index` explicitly before reviewing the generated changes; the first index failure stops `npm test` before it reaches the second check. Commit each index with its source changes, then rerun the suite.

   The link gate checks **relative links and anchors only** — it makes no network calls, so it never fails because somebody else's site is down. External URLs are checked separately by `npm run check:links:external`, which runs weekly in [`check-links.yml`](.github/workflows/check-links.yml) and is not part of the gate. If you add external links to a page, it is worth running that once yourself:

   ```bash
   npx markdown-link-check --config .mlc-config.external.json knowledgebase/web-development-tools.md
   ```

   Expect occasional false positives there: some hosts refuse automated requests, and a repeat run on the same commit can report a different count.

   The snippet self-test has fixtures asserting against real lines in `shell/git.md`, `shell/docker.md`, `shell/jq.md`, and `shell/linux.md`, so editing those pages can fail the gate; update the assertion in `scripts/build-snippets.mjs` rather than deleting it.
7. **Open a pull request.** Push your `issues/` branch and open a PR against `master` with a clear description of what changed, why it changed, and how it was verified. Keep each PR scoped to a single purpose and reference the issue the branch is named for.

## Freshness metadata

Every content page under `shell/` and `knowledgebase/` opens with a YAML frontmatter block:

```yaml
---
last_reviewed: 2026-06-09
tested_on: git 2.43
---
```

- `last_reviewed` (**required**): the ISO date (`YYYY-MM-DD`) on which a human last verified the page's content. **Update it only after reviewing the content, not after every edit.** It is a manual attestation ("I checked this page on this date"), not a value derived from git — nothing computes it for you and nothing forces you to bump it, so keeping it honest is on the contributor. An automated check or AI-assisted edit alone does not attest to a human review. Dates remain specific to each page's actual review so pages cross the staleness line gradually rather than all at once.
- `tested_on` (**optional**): the tool version the commands were verified against. It may be a string (`tested_on: git 2.43`) or a YAML list when several versions were checked:

  ```yaml
  tested_on:
    - git 2.43
    - git 2.44
  ```

  Both forms lint and spell clean (see [`shell/git.md`](shell/git.md) for a list example). Use it on version-sensitive sheets (git, docker, node, npm) and omit it on the resource lists in `knowledgebase/`. No check ever fails when `tested_on` is missing.

For a command whose behavior depends on a tool version, add a blockquote note just under the page intro:

```markdown
> Tested on: git 2.43
```

Two scripts read this metadata. Both are report-only: they **always exit zero**, even on parse errors, and neither is part of `npm test` or the pre-commit hook.

```bash
npm run check:freshness  # writes assets/freshness-badge.json, rendered in the README
npm run check:drift      # lists pages edited after their attested review date
```

> **Review drift:** run `check:drift` to see which content pages were edited after their attested `last_reviewed` date. Clearing drift requires a page-by-page review by a maintainer: rewriting every date to today would attest to a review nobody performed. Update a page's date only after verifying its content, rather than after every edit.

The badge message reads `<N> to review`, where `N` counts pages whose `last_reviewed` is older than 183 days plus pages with a missing, invalid, or typo'd date. A typo'd key (e.g. `last_reveiwed`) prints a distinct `WARN:` line so it is not silently folded into "missing". The badge is green when `N` is zero, yellow up to 10% of counted pages, and red above that. The two folder index pages keep their frontmatter but are excluded from the count — they are navigation, not reviewable cheatsheets.

> **Badge link-check caveat:** neither link config validates the badge's nested `?url=...` GitHub Pages target. `npm run check:links` skips external URLs entirely, and `npm run check:links:external` only resolves the outer `img.shields.io` host. After a change publishes to `master`, open the README and confirm the badge renders a count rather than "inaccessible". shields.io caches endpoint responses for about 300 seconds, so allow a few minutes.

## Releasing the `ucheat` CLI (maintainers)

The repository doubles as the npm package `ucheat`, which renders cheatsheet sections in the terminal.

> **Not published yet.** `ucheat` is not on the npm registry — `npm view ucheat` currently answers `E404`, and the name is unclaimed. Until a first release happens, the supported way to run the CLI is `node bin/ucheat.mjs` from a clone, and `npx ucheat` will not work for anyone.

### First publish

1. Confirm the name is still free: `npm view ucheat` should answer `E404 Not Found`. Anything else means someone claimed it and the package needs renaming in [`package.json`](package.json) before going further.
2. Run the gate: `npm test`. A publish carries `assets/cli-index.json`, so it must not be stale.
3. Inspect the tarball without sending it: `npm publish --dry-run`. Confirm the file list is only `bin/`, `assets/cli-index.json`, `README.md`, `package.json`, and `LICENSE.md` — `files` in the manifest controls this, and anything else in the listing is a packaging mistake.
4. `npm login` with the maintainer account, and enable two-factor auth on it first.
5. `npm publish`. The package is unscoped, so it is public by default; `prepublishOnly` regenerates `assets/cli-index.json` before packing, so a published tarball can never ship a stale index.
6. Smoke-test from a directory outside the repository: `npx ucheat@latest git stash`.
7. Update this note and the [README](README.md) CLI section to describe `npx ucheat` as available rather than planned, and add the supported `ucheat` releases to the table in [SECURITY.md](SECURITY.md). The CLI's own help text needs no edit: [`bin/ucheat.mjs`](bin/ucheat.mjs) derives the command it prints from how it was invoked, so it says `node bin/ucheat.mjs` from a clone and `ucheat` once the bin shim is on PATH.

Step 3 previews the package without publishing it. Review that file list before step 5, which sends the release to the registry.

### Subsequent releases

1. Bump `version` in [`package.json`](package.json) and confirm `npm view ucheat versions` shows what you expect.
2. `npm test`, then `npm publish --dry-run`, then `npm publish`.
3. Smoke-test `npx ucheat@latest git stash` from outside the repository.

Export artifacts are released separately: dispatch the [`release-export.yml`](.github/workflows/release-export.yml) workflow with an existing tag. The workflow checks out that tag, builds the print HTML tree and the VS Code snippet bundle from its content, and attaches both to the corresponding GitHub Release.

By contributing you agree that your contributions are licensed under the repository's [MIT License](LICENSE.md). To reach the maintainer directly, use <contact@zlatanstajic.com>.
