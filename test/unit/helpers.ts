import { readFileSync } from "node:fs";
import { join } from "node:path";

import { computeDiagnostics } from "@core/diagnostics";
import { clearVersionPacks, setVersionPack } from "@core/extension/versionRegistry";
import { HaproxyLanguageData, loadLanguageData } from "@core/language/languageData";
import { loadSchema } from "@core/schema/load";
import type { HaproxySchema } from "@core/schema/types";
import { createDocument } from "@core-test/helpers/document";
import type { Diagnostic, ExtensionContext } from "vscode";

import { coreRoot, packVersions, readManifest, root } from "../../scripts/lib/pack.mjs";

export interface Manifest {
  version: string;
  extensionDependencies: string[];
  extensionKind: string[];
  haproxyVersionPack: { apiVersion: number; versions: string[]; sections: string[] };
  contributes: {
    languages: { id: string; aliases: string[]; configuration: string }[];
    grammars: { language: string; scopeName: string; path: string }[];
  };
}

export const PACK_ID = "Exymat.haproxy-extra-versions";
export const manifest = readManifest() as Manifest;
export const versions = packVersions();
export const communityVersions = versions.filter((id) => !id.endsWith("r1"));
export const hapeeVersions = versions.filter((id) => id.endsWith("r1"));

const coreContext = { extensionPath: coreRoot } as ExtensionContext;

/** Makes the core's loaders find this pack, as they do once it is installed. */
export function installPack(): void {
  clearVersionPacks();
  setVersionPack({
    id: PACK_ID,
    rootPath: root,
    artifacts: versions,
    sections: manifest.haproxyVersionPack.sections,
  });
}

export function loadBundle(id: string): {
  schema: HaproxySchema;
  languageData: HaproxyLanguageData;
} {
  return {
    schema: loadSchema(coreContext, id),
    languageData: loadLanguageData(coreContext, id),
  };
}

function codeOf({ code }: Diagnostic): string {
  return String(typeof code === "object" ? code.value : code);
}

export function diagnosticsFor(id: string, content: string): string[] {
  const { schema, languageData } = loadBundle(id);
  return computeDiagnostics(createDocument(content), schema, {
    languageData,
    unusedSymbols: false,
  }).map((diagnostic) => `L${diagnostic.range.start.line + 1} ${codeOf(diagnostic)}`);
}

export function fixture(name: string): string {
  return readFileSync(join(root, "test/fixtures", name), "utf8");
}
