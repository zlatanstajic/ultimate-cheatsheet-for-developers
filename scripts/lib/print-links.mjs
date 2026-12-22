import { posix } from "node:path";

const repositoryBase = "https://github.com/zlatanstajic/ultimate-cheatsheet-for-developers/blob/master/";

function isExcludedByJekyll(target, exclusions) {
  if (target.split("/").some((part) => part.startsWith(".") || part.startsWith("_"))) {
    return true;
  }

  return exclusions.some((entry) => {
    if (typeof entry !== "string") return false;
    const pattern = posix.normalize(entry).replace(/^\.\//, "").replace(/\/$/, "");
    return target === pattern || target.startsWith(pattern + "/");
  });
}

export function rewriteLink(url, ctx, { baseUrl, exclusions }) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("#") || url.startsWith("//")) {
    return url;
  }

  const parts = url.match(/^([^#?]*)([#?].*)?$/);
  const path = parts[1];
  const suffix = parts[2] ?? "";
  const target = posix.normalize(posix.join(ctx.dirRel, path));

  if (/\.md$/i.test(path)) {
    if (target === "README.md") {
      return posix.relative(ctx.dirRel, "index.html") + suffix;
    }
    if (/^(knowledgebase|shell)\//.test(target)) {
      const directory = posix.dirname(target);
      const name = posix.basename(target, ".md");
      const outputName = `${name}.html`;
      return posix.relative(ctx.dirRel, posix.join(directory, outputName)) + suffix;
    }

    if (!isExcludedByJekyll(target, exclusions)) {
      return baseUrl + target.replace(/\.md$/i, ".html") + suffix;
    }
  }

  if (isExcludedByJekyll(target, exclusions)) {
    return repositoryBase + target.split("/").map(encodeURIComponent).join("/") + suffix;
  }

  return baseUrl + target + suffix;
}
