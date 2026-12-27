import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";
import { createOnigScanner, createOnigString, loadWASM } from "vscode-oniguruma";
import { INITIAL, IRawGrammar, Registry } from "vscode-textmate";

import { root } from "../../scripts/lib/pack.mjs";
import { fixture, manifest, versions } from "./helpers";

const DIRECTIVE = "keyword.other.directive.haproxy";

beforeAll(async () => {
  const wasm = createRequire(import.meta.url).resolve("vscode-oniguruma/release/onig.wasm");
  await loadWASM(readFileSync(wasm).buffer);
});

/** Returns `text => scopes` for every token, using the grammar the manifest declares. */
async function tokenize(
  id: string,
  content: string,
): Promise<{ text: string; scopes: string[] }[]> {
  const entry = manifest.contributes.grammars.find((item) => item.language === `haproxy-${id}`);
  const raw = JSON.parse(readFileSync(join(root, entry?.path ?? ""), "utf8")) as IRawGrammar;
  const registry = new Registry({
    onigLib: Promise.resolve({ createOnigScanner, createOnigString }),
    loadGrammar: () => Promise.resolve(null),
  });
  const grammar = await registry.addGrammar(raw);
  let stack = INITIAL;
  return content.split("\n").flatMap((line) => {
    const result = grammar.tokenizeLine(line, stack);
    stack = result.ruleStack;
    return result.tokens.map((token) => ({
      text: line.slice(token.startIndex, token.endIndex),
      scopes: token.scopes,
    }));
  });
}

describe("highlighting", () => {
  it.each(versions)("%s scopes every token of a common configuration", async (id) => {
    const tokens = await tokenize(id, fixture("common.cfg"));
    const plain = tokens.filter((token) => token.text.trim() && token.scopes.length < 2);
    expect(plain.map((token) => token.text)).toEqual([]);
    const maxconn = tokens.find((token) => token.text === "maxconn");
    expect(maxconn?.scopes).toContain(DIRECTIVE);
  });

  it.each([
    ["2.4", "global\n    nbproc 1", "nbproc"],
    ["2.5", "global\n    grace 10s", "grace"],
    ["2.7", "global\n    quick-exit", "quick-exit"],
    ["2.9", "global\n    tune.disable-zero-copy-forwarding", "tune.disable-zero-copy-forwarding"],
    ["3.1", "global\n    tune.bufsize.small 1024", "tune.bufsize.small"],
    ["3.3", "global\n    noktls", "noktls"],
    ["3.5", "backend b\n    filter-sequence request comp-req", "filter-sequence"],
    ["3.6-dev", "global\n    tune.quic.fe.cc.initial-rtt 100", "tune.quic.fe.cc.initial-rtt"],
    ["3.3r1", "global\n    module-load hapee-lb-update.so", "module-load"],
  ])("%s highlights its own keyword in %j", async (id, content, keyword) => {
    const tokens = await tokenize(id, content);
    expect(tokens.find((token) => token.text === keyword)?.scopes).toContain(DIRECTIVE);
  });
});
