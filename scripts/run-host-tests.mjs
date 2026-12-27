#!/usr/bin/env node
/**
 * Runs the host tests in VS Code, once per scenario:
 *
 *   node scripts/run-host-tests.mjs           both extensions loaded from source
 *   node scripts/run-host-tests.mjs --vsix    both extensions packaged and installed
 *
 * With --vsix, HAPROXY_PACK_VSIX names an already packaged pack, and --published-core installs
 * the core from the Marketplace instead of packaging the checkout.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createVSIX } from "@vscode/vsce";
import {
  downloadAndUnzipVSCode,
  resolveCliArgsFromVSCodeExecutablePath,
  runTests,
} from "@vscode/test-electron";

import { coreRoot, readManifest, root } from "./lib/pack.mjs";
import { resolveVscodeTestVersion } from "./lib/vscode-test-version.mjs";

const CORE_ID = "Exymat.haproxy-config";
const PACK_ID = "Exymat.haproxy-extra-versions";
const vsix = process.argv.includes("--vsix");
const publishedCore = process.argv.includes("--published-core");
const SETTINGS = {
  "extensions.autoCheckUpdates": false,
  "extensions.autoUpdate": false,
  "haproxy.diagnostics.debounceMs": 100,
  "haproxy.diagnostics.unusedSymbols": false,
  "telemetry.telemetryLevel": "off",
};

const temp = mkdtempSync(join(tmpdir(), "haproxy-extra-versions-"));

function run(command, args, cwd) {
  const shell = process.platform === "win32";
  const line = shell ? args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg)) : args;
  const program = shell && /\s/.test(command) ? `"${command}"` : command;
  const result = spawnSync(program, line, { cwd, shell, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`, { cause: result.error });
  }
}

/** A fresh profile, so scenarios cannot share settings or cached extension data. */
function createProfile(name) {
  const userData = join(temp, name, "user-data");
  mkdirSync(join(userData, "User"), { recursive: true });
  writeFileSync(join(userData, "User", "settings.json"), JSON.stringify(SETTINGS));
  const workspace = join(temp, name, "workspace");
  mkdirSync(workspace, { recursive: true });
  return { userData, workspace };
}

async function runScenario({ name, suite, development, extensionsDir, launchArgs = [] }) {
  console.log(`\n=== ${name}`);
  const { userData, workspace } = createProfile(name);
  await runTests({
    vscodeExecutablePath,
    extensionDevelopmentPath: development,
    extensionTestsPath: join(root, "out/host/index.js"),
    extensionTestsEnv: { HAPROXY_HOST_SUITE: suite, HAPROXY_HOST_FIXTURES: join(root, "test") },
    launchArgs: [
      workspace,
      `--user-data-dir=${userData}`,
      `--extensions-dir=${extensionsDir ?? join(temp, name, "extensions")}`,
      "--disable-updates",
      "--skip-welcome",
      "--skip-release-notes",
      ...launchArgs,
    ],
  });
}

/** Copy of the pack that claims a pack API the core does not provide. */
function createIncompatiblePack() {
  const target = join(temp, "incompatible-pack");
  for (const entry of ["out", "schemas", "syntaxes", "language-configuration.json"]) {
    cpSync(join(root, entry), join(target, entry), { recursive: true });
  }
  const manifest = readManifest();
  manifest.haproxyVersionPack.apiVersion += 1;
  writeFileSync(join(target, "package.json"), JSON.stringify(manifest));
  return target;
}

/** VS Code needs a development extension to run tests, and these must not be the tested ones. */
function createHarness() {
  const target = join(temp, "harness");
  mkdirSync(target, { recursive: true });
  const manifest = { name: "harness", publisher: "test", version: "0.0.1" };
  writeFileSync(
    join(target, "package.json"),
    JSON.stringify({ ...manifest, engines: { vscode: "*" } }),
  );
  return target;
}

async function packageExtension(name, cwd) {
  const packagePath = join(temp, `${name}.vsix`);
  await createVSIX({ cwd, packagePath });
  return packagePath;
}

async function installPackages() {
  const extensionsDir = join(temp, "installed");
  const [cli, ...defaults] = resolveCliArgsFromVSCodeExecutablePath(vscodeExecutablePath);
  const cliArgs = defaults.filter((arg) => !/^--(user-data|extensions)-dir=/.test(arg));
  // The core comes first, or VS Code would fetch the published one for the pack's dependency.
  const packages = [
    publishedCore ? CORE_ID : await packageExtension("core", coreRoot),
    process.env.HAPROXY_PACK_VSIX
      ? resolve(process.env.HAPROXY_PACK_VSIX)
      : await packageExtension("pack", root),
  ];
  for (const extension of packages) {
    run(cli, [
      ...cliArgs,
      `--user-data-dir=${join(temp, "install-user-data")}`,
      `--extensions-dir=${extensionsDir}`,
      "--install-extension",
      extension,
    ]);
  }
  return extensionsDir;
}

if (publishedCore && !vsix) {
  throw new Error("--published-core needs --vsix");
}
if (!publishedCore && !existsSync(join(coreRoot, "package.json"))) {
  throw new Error(`The core extension was not found in ${coreRoot}. Set HAPROXY_CORE_DIR.`);
}
const vscodeVersion = resolveVscodeTestVersion(root);
const vscodeExecutablePath = await downloadAndUnzipVSCode({
  ...(vscodeVersion ? { version: vscodeVersion } : {}),
  cachePath: process.env.VSCODE_TEST_CACHE ?? join(publishedCore ? root : coreRoot, ".vscode-test"),
});

try {
  if (vsix) {
    const extensionsDir = await installPackages();
    const development = createHarness();
    await runScenario({ name: "vsix-together", suite: "together", development, extensionsDir });
    await runScenario({
      name: "vsix-pack-disabled",
      suite: "core-only",
      development,
      extensionsDir,
      launchArgs: ["--disable-extension", PACK_ID],
    });
  } else {
    run("npm", ["run", "compile"], coreRoot);
    await runScenario({ name: "together", suite: "together", development: [coreRoot, root] });
    await runScenario({ name: "core-only", suite: "core-only", development: coreRoot });
    await runScenario({
      name: "api-mismatch",
      suite: "api-mismatch",
      development: [coreRoot, createIncompatiblePack()],
    });
  }
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
