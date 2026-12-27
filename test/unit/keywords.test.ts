import { beforeAll, describe, expect, it } from "vitest";

import { provideCompletionItems } from "@core/completion";
import { provideHover } from "@core/hover";
import { createDocument } from "@core-test/helpers/document";
import type { MarkdownString, Position } from "vscode";

import {
  diagnosticsFor,
  fixture,
  hapeeVersions,
  installPack,
  loadBundle,
  versions,
} from "./helpers";

beforeAll(installPack);

/** Diagnostics other than deprecations, which still mean that the keyword works. */
function problemsFor(id: string, config: string): string[] {
  return diagnosticsFor(id, config).filter((entry) => !entry.endsWith(" deprecated-keyword"));
}

/** Each keyword is valid in `known` and rejected by the neighbouring version. */
const CASES: { known: string; unknown: string; config: string; code: string }[] = [
  { known: "2.4", unknown: "2.5", config: "global\n    nbproc 1", code: "removed-keyword" },
  { known: "2.4", unknown: "2.6", config: "global\n    nbproc 1", code: "removed-keyword" },
  { known: "2.5", unknown: "2.4", config: "global\n    grace 10s", code: "wrong-section" },
  { known: "2.7", unknown: "2.6", config: "global\n    quick-exit", code: "unknown-keyword" },
  {
    known: "2.9",
    unknown: "2.8",
    config: "global\n    tune.disable-zero-copy-forwarding",
    code: "unknown-keyword",
  },
  {
    known: "3.1",
    unknown: "3.0",
    config: "global\n    tune.bufsize.small 1024",
    code: "unknown-keyword",
  },
  { known: "3.3", unknown: "3.2", config: "global\n    noktls", code: "unknown-keyword" },
  {
    known: "3.5",
    unknown: "3.4",
    config: "backend b\n    decompression algo-res gzip",
    code: "unknown-keyword",
  },
  {
    known: "3.4",
    unknown: "3.5",
    config: "global\n    tune.quic.disable-udp-gso",
    code: "unknown-keyword",
  },
  {
    known: "3.6-dev",
    unknown: "3.5",
    config: "global\n    tune.quic.fe.cc.initial-rtt 100",
    code: "unknown-keyword",
  },
  {
    known: "3.3r1",
    unknown: "3.3",
    config: "global\n    waf-load /etc/waf.rules",
    code: "unknown-keyword",
  },
];

describe("version-specific keywords", () => {
  it.each(CASES)("$config is valid on $known and not on $unknown", (entry) => {
    expect(problemsFor(entry.known, entry.config)).toEqual([]);
    expect(diagnosticsFor(entry.unknown, entry.config)).toContain(`L2 ${entry.code}`);
  });

  it.each(hapeeVersions)("module-load needs HAPEE on %s", (id) => {
    const config = "global\n    module-load hapee-lb-update.so";
    expect(diagnosticsFor(id, config)).toEqual([]);
    expect(diagnosticsFor(id.slice(0, -2), config)).toEqual(["L2 unknown-keyword"]);
  });

  it.each(["forceclose", "http-tunnel"])(
    "option %s is deprecated on 2.4 and gone in 2.5",
    (name) => {
      const config = `defaults\n    option ${name}\n    no option ${name}`;
      for (const id of ["2.4", "2.4r1"]) {
        expect(diagnosticsFor(id, config)).toEqual([
          "L2 deprecated-keyword",
          "L3 deprecated-keyword",
        ]);
      }
      expect(diagnosticsFor("2.5", config)).toContain("L2 unknown-option");
    },
  );

  it.each(versions)("accepts option pgsql-check on %s", (id) => {
    expect(diagnosticsFor(id, "backend b\n    option pgsql-check user haproxy")).toEqual([]);
  });

  it.each(["3.5", "3.6-dev"])("checks the http-hardening section on %s", (id) => {
    expect(diagnosticsFor(id, fixture("http-hardening.cfg"))).toEqual([]);
    expect(diagnosticsFor(id, "http-hardening strict\n    no-such-check on\n")).toEqual([
      "L2 unknown-keyword",
    ]);
  });

  it("does not know the http-hardening section before 3.5", () => {
    expect(diagnosticsFor("3.4", fixture("http-hardening.cfg"))).not.toEqual([]);
  });

  it("accepts a 2.4 configuration that 2.6 rejects", () => {
    expect(problemsFor("2.4", fixture("legacy-2.4.cfg"))).toEqual([]);
    expect(diagnosticsFor("2.6", fixture("legacy-2.4.cfg"))).toContain("L2 removed-keyword");
  });
});

describe("language features", () => {
  const document = createDocument("backend b\n    decompression algo-res gzip\n    dec\n");

  it("completes a 3.5 keyword only on 3.5", async () => {
    const labels = async (id: string): Promise<unknown[]> => {
      const { schema, languageData } = loadBundle(id);
      const position = { line: 2, character: 7 } as Position;
      const items = await provideCompletionItems(document, position, languageData, schema);
      return items.map((item) => item.label);
    };
    expect(await labels("3.5")).toEqual(
      expect.arrayContaining([expect.stringMatching(/^decompression/)]),
    );
    expect(await labels("3.4")).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/^decompression/)]),
    );
  });

  it("explains a 3.5 keyword on hover with a link to the 3.5 manual", () => {
    const { schema, languageData } = loadBundle("3.5");
    const position = { line: 1, character: 6 } as Position;
    const hover = provideHover(document, position, languageData, schema);
    const contents = [hover?.contents].flat() as MarkdownString[];
    expect(contents.map((entry) => entry.value).join("")).toContain("docs.haproxy.org/3.5/");
  });
});
