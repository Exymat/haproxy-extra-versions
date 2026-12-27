import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { root } from "../../scripts/lib/pack.mjs";

describe("generate scripts", () => {
  it("refuses unknown artifact ids", () => {
    const result = spawnSync(process.execPath, [join(root, "scripts", "generate.mjs"), "9.9"], {
      encoding: "utf8",
    });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Not declared in package.json");
  });

  it("checks generate inputs before building", () => {
    const source = readFileSync(join(root, "scripts", "generate.mjs"), "utf8");
    expect(source).toContain("Missing documentation input");
    expect(source).toContain("Missing dkall input");
  });
});
