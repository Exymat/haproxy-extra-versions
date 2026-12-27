import * as assert from "node:assert";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";

export const CORE_ID = "Exymat.haproxy-config";
export const PACK_ID = "Exymat.haproxy-extra-versions";
export const LTS_VERSIONS = ["2.6", "2.8", "3.0", "3.2", "3.4"];

/** An unknown keyword. Once it is reported, the diagnostics for the document are complete. */
const SENTINEL = "    not-a-keyword";

interface CoreApi {
  apiVersion: number;
  supportedVersions: () => string[];
}

interface CapturedToken {
  c: string;
  t: string;
}

export async function activateCore(): Promise<CoreApi> {
  const extension = vscode.extensions.getExtension<CoreApi | undefined>(CORE_ID);
  assert.ok(extension, `${CORE_ID} is not loaded`);
  const api = await extension.activate();
  const { version } = extension.packageJSON as { version: string };
  assert.ok(
    api,
    `${CORE_ID} ${version} does not support version packs. Release a newer core first`,
  );
  // VS Code can start the tests before it accepts writes to an extension's settings.
  await waitFor("the HAProxy settings", () =>
    vscode.workspace.getConfiguration("haproxy").inspect("edition")?.defaultValue === undefined
      ? undefined
      : true,
  );
  return api;
}

export function fixture(name: string): string {
  const base = process.env.HAPROXY_HOST_FIXTURES;
  assert.ok(base, "HAPROXY_HOST_FIXTURES is not set");
  return readFileSync(path.join(base, "fixtures", name), "utf8");
}

export async function waitFor<T>(
  what: string,
  read: () => T | undefined | Promise<T | undefined>,
): Promise<T> {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const value = await read();
    if (value !== undefined) {
      return value;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new assert.AssertionError({ message: `Timed out waiting for ${what}` });
}

/** Selects an artifact ID such as `3.5` or `3.3r1` the way a user does, through the settings. */
export async function selectVersion(id: string): Promise<void> {
  const hapee = id.endsWith("r1");
  const config = vscode.workspace.getConfiguration("haproxy");
  const target = vscode.ConfigurationTarget.Global;
  await config.update("edition", hapee ? "hapee" : "community", target);
  await config.update("version", hapee ? id.slice(0, -2) : id, target);
}

function currentDocument(uri: vscode.Uri): vscode.TextDocument | undefined {
  return vscode.workspace.textDocuments.find((entry) => entry.uri.toString() === uri.toString());
}

export async function waitForLanguage(
  uri: vscode.Uri,
  languageId: string,
): Promise<vscode.TextDocument> {
  return waitFor(`language ${languageId}, got ${currentDocument(uri)?.languageId}`, () => {
    const document = currentDocument(uri);
    return document?.languageId === languageId ? document : undefined;
  });
}

/** Opens a configuration and waits until it uses the grammar for `id`. */
export async function openConfig(
  content: string,
  id: string,
  language = "haproxy",
): Promise<vscode.TextDocument> {
  const document = await vscode.workspace.openTextDocument({ language, content });
  await vscode.window.showTextDocument(document);
  return waitForLanguage(document.uri, `haproxy-${id}`);
}

function describeDiagnostic(diagnostic: vscode.Diagnostic): string {
  const { code } = diagnostic;
  const name = typeof code === "object" ? code.value : code;
  return `L${diagnostic.range.start.line + 1} ${name}`;
}

/** Published diagnostics for `config`, without the one this function provokes itself. */
export async function publishedDiagnostics(config: string, id: string): Promise<string[]> {
  const body = config.trimEnd();
  const document = await openConfig(`${body}\n${SENTINEL}\n`, id);
  const sentinel = `L${body.split(/\r?\n/).length + 1} unknown-keyword`;
  return waitFor(`diagnostics on ${id}`, () => {
    const found = vscode.languages.getDiagnostics(document.uri).map(describeDiagnostic);
    return found.includes(sentinel) ? found.filter((entry) => entry !== sentinel) : undefined;
  });
}

export async function completionLabels(
  document: vscode.TextDocument,
  position: vscode.Position,
): Promise<string[]> {
  const list = await vscode.commands.executeCommand<vscode.CompletionList>(
    "vscode.executeCompletionItemProvider",
    document.uri,
    position,
  );
  return list.items.map((item) => (typeof item.label === "string" ? item.label : item.label.label));
}

export async function hoverText(
  document: vscode.TextDocument,
  position: vscode.Position,
): Promise<string> {
  const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
    "vscode.executeHoverProvider",
    document.uri,
    position,
  );
  return hovers
    .flatMap((hover) => hover.contents)
    .map((entry) => (typeof entry === "string" ? entry : entry.value))
    .join("\n");
}

/** TextMate scopes VS Code gives to `text` in a saved file, with the grammars it registered. */
export async function scopesOf(config: string, id: string, text: string): Promise<string> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(folder, "The tests need a workspace folder");
  const uri = vscode.Uri.joinPath(folder.uri, `tokens-${id}.haproxy-${id}`);
  await vscode.workspace.fs.writeFile(uri, Buffer.from(config, "utf8"));
  await vscode.workspace
    .getConfiguration("files")
    .update("associations", { [`*.haproxy-${id}`]: `haproxy-${id}` }, true);
  const tokens = await vscode.commands.executeCommand<CapturedToken[]>(
    "_workbench.captureSyntaxTokens",
    uri,
  );
  const token = tokens.find((entry) => entry.c.trim() === text);
  assert.ok(token, `No token "${text}" in ${JSON.stringify(tokens.map((entry) => entry.c))}`);
  return token.t;
}
