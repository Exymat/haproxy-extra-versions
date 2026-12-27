import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));

/** Checkout of the core extension, which the tests load next to this pack. */
export const coreRoot = resolve(process.env.HAPROXY_CORE_DIR ?? join(root, "../haproxy-vscode"));

export function readManifest() {
  return JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
}

/** Artifact IDs shipped by the pack, such as `3.5`, `3.3r1`, or `3.6-dev`. */
export function packVersions() {
  return readManifest().haproxyVersionPack.versions;
}

/** Files the core extension loads for one artifact ID. */
export function artifactFiles(id) {
  return [
    `schemas/haproxy-${id}.schema.json`,
    `schemas/haproxy-${id}.language.json`,
    `syntaxes/haproxy-${id}.tmLanguage.json`,
  ];
}
