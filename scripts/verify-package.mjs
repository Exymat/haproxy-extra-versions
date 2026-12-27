#!/usr/bin/env node
/**
 * Checks that the VSIX contains every declared artifact and nothing internal.
 *
 *   node scripts/verify-package.mjs                  what vsce would package
 *   node scripts/verify-package.mjs <pack.vsix>      a packaged extension
 */
import { readFileSync } from "node:fs";
import { listFiles } from "@vscode/vsce";

import { artifactFiles, packVersions, root } from "./lib/pack.mjs";
import { listZipEntries } from "./lib/vsix-zip.mjs";

const EXPECTED = [
  "CHANGELOG.md",
  "LICENSE",
  "NOTICE",
  "README.md",
  "icon.png",
  "language-configuration.json",
  "out/extension.js",
  "package.json",
  ...packVersions().flatMap(artifactFiles),
];
/** Names that vsce gives to these files inside the archive. */
const PACKAGED_NAMES = new Map([
  ["CHANGELOG.md", "changelog.md"],
  ["LICENSE", "LICENSE.txt"],
  ["README.md", "readme.md"],
]);

function packagedFiles(vsix) {
  const prefix = "extension/";
  return listZipEntries(readFileSync(vsix))
    .filter((name) => name.startsWith(prefix) && !name.endsWith("/"))
    .map((name) => name.slice(prefix.length));
}

const vsix = process.argv[2];
const expected = vsix ? EXPECTED.map((file) => PACKAGED_NAMES.get(file) ?? file) : EXPECTED;
const files = vsix
  ? packagedFiles(vsix)
  : (await listFiles({ cwd: root })).map((file) => file.replaceAll("\\", "/"));
const missing = expected.filter((file) => !files.includes(file));
const unexpected = files.filter((file) => !expected.includes(file));
if (missing.length > 0 || unexpected.length > 0) {
  console.error(`Missing: ${missing.join(", ") || "none"}`);
  console.error(`Unexpected: ${unexpected.join(", ") || "none"}`);
  process.exit(1);
}
console.log(`Package contents verified (${files.length} files)`);
