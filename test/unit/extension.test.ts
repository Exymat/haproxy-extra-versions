import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { activate as activateCore, deactivate as deactivateCore } from "@core/extension";
import { availableHapeeVersions, availableVersions } from "@core/extension/version";
import { registeredVersionPacks } from "@core/extension/versionRegistry";
import { mockExtensionContext } from "@core-test/helpers/extensionContext";
import * as mock from "@core-test/__mocks__/vscode";
import type { ExtensionContext } from "vscode";

import { root } from "../../scripts/lib/pack.mjs";
import { activate } from "../../src/extension";
import { manifest, PACK_ID, versions } from "./helpers";

const CORE_ID = "Exymat.haproxy-config";
const LTS = ["2.6", "2.8", "3.0", "3.2", "3.4"];
const ALL_VERSIONS = [
  ...["2.4", "2.5", "2.6", "2.7", "2.8", "2.9", "3.0"],
  ...["3.1", "3.2", "3.3", "3.4", "3.5", "3.6-dev"],
];

function packContext(packageJSON: unknown = manifest) {
  return {
    extensionUri: mock.Uri.file(root),
    extension: { packageJSON },
    subscriptions: [] as { dispose: () => void }[],
  };
}

/** Installs both extensions; VS Code activates the core first because it is a dependency. */
function install(core: () => unknown, packageJSON: unknown = manifest): void {
  let api: Promise<unknown> | undefined;
  mock.setMockExtensions([
    {
      id: CORE_ID,
      extensionPath: "/core",
      packageJSON: {},
      activate: () => (api ??= Promise.resolve(core())),
    } as mock.MockExtension,
    { id: PACK_ID, extensionPath: root, packageJSON },
  ]);
}

const realCore = (): unknown => activateCore(mockExtensionContext() as never);

beforeEach(() => {
  mock.resetVscodeMock();
  mock.commands.executeCommand.mockClear();
});

afterEach(() => {
  deactivateCore();
  vi.restoreAllMocks();
});

describe("activation with the real core", () => {
  it("adds every version once and follows the core dispose contract", async () => {
    install(realCore);
    const context = packContext();
    await activate(context as unknown as ExtensionContext);
    expect(registeredVersionPacks()).toHaveLength(1);
    expect(registeredVersionPacks()[0]).toMatchObject({ id: PACK_ID, artifacts: versions });
    expect(availableVersions()).toEqual(ALL_VERSIONS);
    expect(availableHapeeVersions()).toEqual([
      ...["2.4", "2.5", "2.6", "2.7", "2.8", "2.9", "3.0", "3.1", "3.2", "3.3", "3.4"],
    ]);
    expect(mock.window.showErrorMessage).not.toHaveBeenCalled();

    context.subscriptions.forEach((entry) => entry.dispose());
    // 0.26.0 drops a pack when its registration is disposed. Later cores keep a
    // discovered pack registered while the extension remains installed.
    const remaining = availableVersions();
    expect(remaining).toEqual(remaining.includes("3.5") ? ALL_VERSIONS : LTS);
  });

  it("shows one error and adds nothing when the pack targets another API", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const newer = {
      ...manifest,
      haproxyVersionPack: { ...manifest.haproxyVersionPack, apiVersion: 2 },
    };
    install(realCore, newer);
    await activate(packContext(newer) as unknown as ExtensionContext);
    expect(availableVersions()).toEqual(LTS);
    expect(mock.window.showErrorMessage).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("Update the HAProxy extension"),
    );
    expect(log).toHaveBeenCalledTimes(1);
  });
});

describe("activation without a compatible core", () => {
  it.each([
    ["returns no API", () => install(() => undefined)],
    ["is missing", () => mock.setMockExtensions([])],
  ])("asks for an update when the core %s", async (_label, setup) => {
    setup();
    mock.window.showErrorMessage.mockResolvedValueOnce("Show Extension");
    await activate(packContext() as unknown as ExtensionContext);
    expect(mock.window.showErrorMessage).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("needs a newer HAProxy Language Support"),
      "Show Extension",
    );
    expect(mock.commands.executeCommand).toHaveBeenCalledExactlyOnceWith("extension.open", CORE_ID);
  });

  it("does nothing more when the message is dismissed", async () => {
    install(() => ({}));
    await activate(packContext() as unknown as ExtensionContext);
    expect(mock.commands.executeCommand).not.toHaveBeenCalled();
  });
});
