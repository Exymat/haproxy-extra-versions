/** A pack built for another pack API is ignored, and the core keeps working. */
import * as assert from "node:assert";
import * as vscode from "vscode";

import { activateCore, fixture, PACK_ID, publishedDiagnostics, selectVersion } from "./helpers";

describe("HAProxy Extra Versions built for another pack API", () => {
  before(activateCore);

  it("loads the pack extension without its versions", async () => {
    const pack = vscode.extensions.getExtension(PACK_ID);
    assert.ok(pack);
    await pack.activate();
    const supported = (await activateCore()).supportedVersions();
    assert.ok(!supported.includes("3.5"), supported.join(", "));
    assert.ok(supported.includes("3.4"));
  });

  it("keeps the LTS versions working", async () => {
    await selectVersion("3.4");
    assert.deepStrictEqual(await publishedDiagnostics(fixture("common.cfg"), "3.4"), []);
  });

  it("falls back to the default version for a pack version", async () => {
    await selectVersion("3.5");
    assert.deepStrictEqual(await publishedDiagnostics(fixture("common.cfg"), "3.2"), []);
  });
});
