/** The core without the pack: LTS versions only, and a clean fallback for the others. */
import * as assert from "node:assert";
import * as vscode from "vscode";

import {
  activateCore,
  fixture,
  LTS_VERSIONS,
  PACK_ID,
  publishedDiagnostics,
  selectVersion,
} from "./helpers";

describe("Core extension without HAProxy Extra Versions", () => {
  before(activateCore);

  it("runs without the pack", async () => {
    assert.strictEqual(vscode.extensions.getExtension(PACK_ID), undefined);
    assert.deepStrictEqual((await activateCore()).supportedVersions(), [
      ...LTS_VERSIONS,
      ...LTS_VERSIONS.map((version) => `${version}r1`),
    ]);
  });

  for (const id of [...LTS_VERSIONS, "3.4r1"]) {
    it(`supports ${id}`, async () => {
      await selectVersion(id);
      assert.deepStrictEqual(await publishedDiagnostics(fixture("common.cfg"), id), []);
    });
  }

  it("falls back to the default version for a pack version", async () => {
    await selectVersion("3.5");
    const config = "backend b\n    decompression algo-res gzip";
    assert.deepStrictEqual(await publishedDiagnostics(config, "3.2"), ["L2 unknown-keyword"]);
  });
});
