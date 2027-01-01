#!/usr/bin/env node
/**
 * Rebuilds the pack artifacts with haproxy-schema.
 *
 * Usage: node scripts/generate.mjs [artifact-id ...]
 * Without arguments, every version declared in package.json is rebuilt.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { packVersions, root } from "./lib/pack.mjs";

const workspace = join(root, "..");
const schemaRepo = join(workspace, "haproxy-schema");
const schemaPackage = join(schemaRepo, "haproxy_schema");

function run(args) {
  const result = spawnSync("uv", ["run", "--project", schemaRepo, "haproxy-schema", ...args], {
    stdio: "inherit",
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function build(id) {
  const base = id.replace(/r1$/, "");
  const doc = join(workspace, "haproxy_git", `haproxy-${base}`, "doc", "configuration.txt");
  const dkall = join(schemaPackage, `dkall-${base}.txt`);
  if (!existsSync(doc)) {
    console.error(`Missing documentation input: ${doc}`);
    process.exit(1);
  }
  if (!existsSync(dkall)) {
    console.error(`Missing dkall input: ${dkall}`);
    process.exit(1);
  }
  const outputs = [
    "--compact",
    ...["--dkall", dkall],
    ...["--out", join(root, "schemas", `haproxy-${id}.schema.json`)],
    ...["--language-data-out", join(root, "schemas", `haproxy-${id}.language.json`)],
    ...["--grammar-out", join(root, "syntaxes", `haproxy-${id}.tmLanguage.json`)],
    ...["--coverage-out", join(schemaPackage, `coverage-${id}.json`)],
  ];
  if (id !== base) {
    run(["build-hapee", "--hapee-version", id, "--fetch", "--oss-doc", doc, ...outputs]);
    return;
  }

  run([
    "build",
    ...["--version", id],
    ...["--doc", doc],
    ...outputs,
    "--metadata-provenance-out",
    join(schemaPackage, `schema-metadata-provenance-${id}.json`),
  ]);
  for (const audit of ["doc-parse-audit", "schema-fidelity-audit"]) {
    run([
      audit,
      ...["--version", id],
      ...["--doc", doc],
      ...["--dkall", dkall],
      ...["--out", join(schemaPackage, `${audit}-${id}.json`)],
    ]);
  }
}

const known = packVersions();
const requested = process.argv.slice(2);
const unknown = requested.filter((id) => !known.includes(id));
if (unknown.length > 0) {
  console.error(`Not declared in package.json: ${unknown.join(", ")}. Known: ${known.join(", ")}`);
  process.exit(1);
}
if (!existsSync(schemaPackage)) {
  console.error(`haproxy-schema must be cloned next to this repository: ${schemaRepo}`);
  process.exit(1);
}

for (const id of requested.length > 0 ? requested : known) {
  console.log(`== HAProxy ${id} ==`);
  build(id);
}
