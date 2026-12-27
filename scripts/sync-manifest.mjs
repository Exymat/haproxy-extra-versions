#!/usr/bin/env node
/**
 * Derives languages, grammars, and section names in package.json from `haproxyVersionPack.versions` and the generated artifacts.
 * With `--check`, reports drift instead of writing.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { readManifest, root } from "./lib/pack.mjs";
import { resolveVscodeTestVersion } from "./lib/vscode-test-version.mjs";

const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

function displayName(id) {
  return id.endsWith("r1") ? `HAProxy ${id.slice(0, -2)} HAPEE` : `HAProxy ${id}`;
}

/** Returns the manifest with every derived field recomputed. */
export function syncedManifest(manifest) {
  const { versions } = manifest.haproxyVersionPack;
  const sections = new Set(
    versions.flatMap((id) => Object.keys(readJson(`schemas/haproxy-${id}.schema.json`).sections)),
  );
  return {
    ...manifest,
    haproxyVersionPack: { ...manifest.haproxyVersionPack, sections: [...sections].sort() },
    contributes: {
      languages: versions.map((id) => ({
        id: `haproxy-${id}`,
        aliases: [displayName(id)],
        configuration: "./language-configuration.json",
      })),
      grammars: versions.map((id) => ({
        language: `haproxy-${id}`,
        scopeName: readJson(`syntaxes/haproxy-${id}.tmLanguage.json`).scopeName,
        path: `./syntaxes/haproxy-${id}.tmLanguage.json`,
      })),
    },
  };
}

function main() {
  const path = join(root, "package.json");
  const current = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  const manifest = readManifest();
  const minimum = resolveVscodeTestVersion(root, { HAPROXY_VSCODE_VERSION: "minimum" });
  if (manifest.devDependencies["@types/vscode"] !== minimum) {
    throw new Error("@types/vscode must be pinned to the minimum version in engines.vscode");
  }
  const synced = `${JSON.stringify(syncedManifest(manifest), null, 2)}\n`;
  if (current === synced) {
    console.log("package.json matches the generated artifacts");
    return;
  }
  if (process.argv.includes("--check")) {
    console.error("package.json is out of date. Run: npm run sync:manifest");
    process.exit(1);
  }
  writeFileSync(path, synced, "utf8");
  console.log("package.json updated");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
