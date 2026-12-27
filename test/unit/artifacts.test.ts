import { readdirSync } from "node:fs";
import { join } from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { artifactFiles, root } from "../../scripts/lib/pack.mjs";
import {
  communityVersions,
  fixture,
  diagnosticsFor,
  hapeeVersions,
  installPack,
  loadBundle,
  versions,
} from "./helpers";

beforeAll(installPack);

describe("artifacts", () => {
  it("contain exactly the declared versions", () => {
    const found = ["schemas", "syntaxes"].flatMap((directory) =>
      readdirSync(join(root, directory))
        .filter((file) => file.startsWith("haproxy-"))
        .map((file) => `${directory}/${file}`),
    );
    expect(found.sort()).toEqual(versions.flatMap(artifactFiles).sort());
  });

  it.each(versions)("%s loads through the core with a matching version", (id) => {
    const { schema, languageData } = loadBundle(id);
    expect(schema.version).toBe(id);
    expect(languageData.version).toBe(id);
    expect(Object.keys(schema.sections)).toEqual(
      expect.arrayContaining(["global", "defaults", "frontend", "backend", "listen"]),
    );
  });

  it.each(versions)("%s accepts a common configuration", (id) => {
    expect(diagnosticsFor(id, fixture("common.cfg"))).toEqual([]);
  });

  it.each(versions)("%s still reports mistakes", (id) => {
    expect(diagnosticsFor(id, "global\n    not-a-keyword 1\n")).toEqual(["L2 unknown-keyword"]);
  });

  it.each(communityVersions)("%s links to its own manual", (id) => {
    const segment = id === "3.6-dev" ? "dev" : id;
    const text = JSON.stringify(loadBundle(id).languageData);
    expect(text).toContain(`https://docs.haproxy.org/${segment}/configuration.html#`);
    const links = new Set(text.match(/https:\/\/docs\.haproxy\.org\/[^/]+\//g));
    expect([...links]).toEqual([`https://docs.haproxy.org/${segment}/`]);
  });

  it.each(hapeeVersions)("%s extends its community version", (id) => {
    const enterprise = loadBundle(id).schema.keywords;
    const community = loadBundle(id.slice(0, -2)).schema.keywords;
    expect(Object.keys(community).filter((name) => !(name in enterprise))).toEqual([]);
    expect(enterprise["module-load"]).toBeDefined();
    expect(community["module-load"]).toBeUndefined();
  });
});
