/** Both extensions enabled: the pack's versions work through the core's features. */
import * as assert from "node:assert";
import * as vscode from "vscode";

import {
  activateCore,
  completionLabels,
  fixture,
  hoverText,
  LTS_VERSIONS,
  openConfig,
  PACK_ID,
  publishedDiagnostics,
  scopesOf,
  selectVersion,
  waitForLanguage,
} from "./helpers";

interface PackManifest {
  haproxyVersionPack: { versions: string[] };
}

/** One keyword per version, with the closest version that does not know it. */
const SAMPLES = [
  { id: "2.4", section: "global", keyword: "nbproc", value: "1", unknownOn: "2.6" },
  { id: "3.3r1", section: "global", keyword: "waf-load", value: "/etc/waf", unknownOn: "3.3" },
  {
    id: "3.5",
    section: "backend b",
    keyword: "decompression",
    value: "algo-res gzip",
    unknownOn: "3.4",
  },
  {
    id: "3.6-dev",
    section: "global",
    keyword: "tune.quic.fe.cc.initial-rtt",
    value: "100",
    unknownOn: "3.5",
  },
];

function packManifest(): PackManifest {
  const pack = vscode.extensions.getExtension(PACK_ID);
  assert.ok(pack, `${PACK_ID} is not loaded`);
  return pack.packageJSON as PackManifest;
}

describe("HAProxy Extra Versions with the core extension", () => {
  before(activateCore);

  it("adds every pack version next to the LTS versions", async () => {
    const supported = (await activateCore()).supportedVersions();
    for (const id of [...LTS_VERSIONS, ...packManifest().haproxyVersionPack.versions]) {
      assert.ok(supported.includes(id), `${id} is missing from ${supported.join(", ")}`);
    }
    assert.strictEqual(new Set(supported).size, supported.length, "A version is listed twice");
  });

  it("activates without removing its versions", async () => {
    const pack = vscode.extensions.getExtension(PACK_ID);
    await pack?.activate();
    assert.strictEqual(pack?.isActive, true);
    assert.ok((await activateCore()).supportedVersions().includes("3.5"));
  });

  it("registers a language for every version", async () => {
    const languages = await vscode.languages.getLanguages();
    for (const id of packManifest().haproxyVersionPack.versions) {
      assert.ok(languages.includes(`haproxy-${id}`), `haproxy-${id} is not registered`);
    }
  });

  for (const { id, section, keyword, value, unknownOn } of SAMPLES) {
    describe(`HAProxy ${id}`, () => {
      const config = `${section}\n    ${keyword} ${value}\n    `;

      before(() => selectVersion(id));

      it("reports nothing on a common configuration", async () => {
        assert.deepStrictEqual(await publishedDiagnostics(fixture("common.cfg"), id), []);
      });

      it(`completes and explains ${keyword}`, async () => {
        const document = await openConfig(config, id);
        const labels = await completionLabels(document, new vscode.Position(2, 4));
        assert.ok(
          labels.some((label) => label.startsWith(keyword)),
          `${keyword} is not offered among ${labels.length} items`,
        );
        const hover = await hoverText(document, new vscode.Position(1, 6));
        assert.ok(hover.includes(keyword), `Unexpected hover: ${hover}`);
      });

      it(`highlights ${keyword}`, async () => {
        const scopes = await scopesOf(config, id, keyword);
        assert.match(scopes, /haproxy/);
        assert.match(scopes, /keyword|support|entity|storage/);
        assert.doesNotMatch(scopes, /invalid/);
      });

      it(`accepts ${keyword}, which ${unknownOn} rejects`, async () => {
        const errors = (found: string[]): string[] =>
          found.filter((entry) => /unknown-keyword|removed-keyword|wrong-section/.test(entry));
        assert.deepStrictEqual(errors(await publishedDiagnostics(config, id)), []);
        await selectVersion(unknownOn);
        assert.notDeepStrictEqual(errors(await publishedDiagnostics(config, unknownOn)), []);
      });
    });
  }

  it("switches an open document between pack and LTS versions", async () => {
    await selectVersion("3.5");
    const { uri } = await openConfig("backend b\n    decompression algo-res gzip\n", "3.5");
    for (const id of ["3.4", "3.6-dev", "3.3r1", "3.2", "3.5"]) {
      await selectVersion(id);
      await waitForLanguage(uri, `haproxy-${id}`);
    }
  });

  it("detects a plaintext file that starts with a section only the pack knows", async () => {
    await selectVersion("3.5");
    await openConfig(fixture("http-hardening.cfg"), "3.5", "plaintext");
  });

  it("checks the sections that 3.5 added", async () => {
    await selectVersion("3.5");
    assert.deepStrictEqual(await publishedDiagnostics(fixture("http-hardening.cfg"), "3.5"), []);
  });

  it("agrees on a repeated pack header across completion, hover, diagnostics and signature help", async () => {
    await selectVersion("3.5");
    const incomplete =
      "defaults\n  option httpchk\nbackend b\n    http-check send hdr Host api hdr Accept\n";
    assert.ok(
      (await publishedDiagnostics(incomplete, "3.5")).some((entry) =>
        entry.includes("missing-argument"),
      ),
    );
    const document = await openConfig(incomplete, "3.5");
    const line = 3;
    const text = incomplete.split("\n")[line];
    const labels = await completionLabels(document, new vscode.Position(line, text.length));
    assert.ok(Array.isArray(labels));
    const hover = await hoverText(document, new vscode.Position(line, text.lastIndexOf("hdr")));
    assert.match(hover, /hdr/);
    const signature = await vscode.commands.executeCommand<vscode.SignatureHelp>(
      "vscode.executeSignatureHelpProvider",
      document.uri,
      new vscode.Position(line, text.length),
    );
    assert.ok(signature && signature.signatures.length > 0);
    assert.ok(signature.activeParameter >= 0);
    assert.ok(signature.activeParameter < signature.signatures[0].parameters.length);
    assert.deepStrictEqual(
      (await publishedDiagnostics(`${incomplete.trimEnd()} application/json\n`, "3.5")).filter(
        (entry) => entry.includes("missing-argument"),
      ),
      [],
    );
  });
});
