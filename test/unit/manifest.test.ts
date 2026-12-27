import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { VERSION_PACK_API_VERSION } from "@core/extension/versionPacks";
import { parseArtifactId } from "@core/extension/versionId";

import { root } from "../../scripts/lib/pack.mjs";
import { syncedManifest } from "../../scripts/sync-manifest.mjs";
import { manifest, versions } from "./helpers";

const text = (file: string): string => readFileSync(join(root, file), "utf8");

describe("manifest", () => {
  it("depends on the core extension and runs next to it", () => {
    expect(manifest.extensionDependencies).toEqual(["Exymat.haproxy-config"]);
    expect(manifest.extensionKind).toEqual(["workspace"]);
  });

  it("targets the pack API that the core provides", () => {
    expect(manifest.haproxyVersionPack.apiVersion).toBe(VERSION_PACK_API_VERSION);
  });

  it("ships everything since 2.4 that the core does not", () => {
    expect(versions).toEqual([
      ...["2.4", "2.5", "2.7", "2.9", "3.1", "3.3", "3.5", "3.6-dev"],
      ...["2.4r1", "2.5r1", "2.7r1", "2.9r1", "3.1r1", "3.3r1"],
    ]);
    expect(versions.filter((id) => !parseArtifactId(id))).toEqual([]);
  });

  it("matches the generated artifacts", () => {
    expect(syncedManifest(manifest)).toEqual(manifest);
  });

  it.each(versions)("contributes a language and a grammar for %s", (id) => {
    const language = `haproxy-${id}`;
    const { languages, grammars } = manifest.contributes;
    expect(languages.filter((entry) => entry.id === language)).toHaveLength(1);
    expect(grammars.filter((entry) => entry.language === language)).toHaveLength(1);
  });

  it("gives every grammar its own scope", () => {
    const scopes = manifest.contributes.grammars.map((grammar) => grammar.scopeName);
    expect(new Set(scopes).size).toBe(scopes.length);
  });

  it("does not register language features of its own", () => {
    expect(text("src/extension.ts")).not.toMatch(/languages\.|register\w+Provider/);
  });

  it("contributes no editor defaults, which VS Code cannot load for a language ID with a dot", () => {
    // `[haproxy-3.5]` makes its settings registry throw, and the core loses its settings too.
    expect(Object.keys(manifest.contributes).sort()).toEqual(["grammars", "languages"]);
  });

  it("indents after every section, including those the core does not have", () => {
    const { indentationRules } = JSON.parse(text("language-configuration.json")) as {
      indentationRules: { increaseIndentPattern: string };
    };
    const pattern = new RegExp(indentationRules.increaseIndentPattern);
    const missing = manifest.haproxyVersionPack.sections.filter((name) => !pattern.test(name));
    expect(missing).toEqual([]);
  });

  it("documents every version", () => {
    const readme = text("README.md");
    expect(versions.filter((id) => !readme.includes(`| ${id} `))).toEqual([]);
  });
});
