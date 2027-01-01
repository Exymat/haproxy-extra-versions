/**
 * HAProxy Extra Versions only ships data. The core extension owns every language
 * feature and loads this pack's schemas, so nothing here registers a provider.
 */
import * as vscode from "vscode";

const CORE_EXTENSION_ID = "Exymat.haproxy-config";

/** The part of the core extension's API that this pack calls. */
interface CoreApi {
  registerVersionPack: (registration: {
    extensionUri: vscode.Uri;
    versions: readonly string[];
    sections: readonly string[];
    apiVersion: number;
  }) => vscode.Disposable;
}

interface PackManifest {
  haproxyVersionPack: { apiVersion: number; versions: string[]; sections: string[] };
}

function isCoreApi(value: unknown): value is CoreApi {
  const api = value as (CoreApi & { apiVersion?: number }) | undefined;
  return typeof api?.registerVersionPack === "function" && api.apiVersion === 2;
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const core = vscode.extensions.getExtension<unknown>(CORE_EXTENSION_ID);
  const api = await core?.activate();
  if (!isCoreApi(api)) {
    await reportOutdatedCore();
    return;
  }
  const { haproxyVersionPack } = context.extension.packageJSON as PackManifest;
  try {
    // The core already read the manifest, so this confirms the pack instead of adding it twice.
    context.subscriptions.push(
      api.registerVersionPack({ extensionUri: context.extensionUri, ...haproxyVersionPack }),
    );
  } catch (error) {
    // The core has shown this problem to the user already.
    console.error(error);
  }
}

async function reportOutdatedCore(): Promise<void> {
  const open = "Show Extension";
  const choice = await vscode.window.showErrorMessage(
    "HAProxy Extra Versions needs a newer HAProxy Language Support extension. Update it to use the additional HAProxy versions.",
    open,
  );
  if (choice === open) {
    await vscode.commands.executeCommand("extension.open", CORE_EXTENSION_ID);
  }
}
