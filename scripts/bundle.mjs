#!/usr/bin/env node
import * as esbuild from "esbuild";
import { join } from "node:path";

import { root } from "./lib/pack.mjs";

await esbuild.build({
  entryPoints: [join(root, "src/extension.ts")],
  bundle: true,
  outfile: join(root, "out/extension.js"),
  platform: "node",
  format: "cjs",
  target: "es2024",
  external: ["vscode"],
  sourcemap: true,
  logLevel: "info",
});
