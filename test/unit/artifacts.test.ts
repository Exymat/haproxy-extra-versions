import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { computeDiagnostics } from "@core/diagnostics";
import { normalizeSchemaData } from "@core/schema/contract";
import { createDocument } from "@core-test/helpers/document";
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

  it.each(versions)("%s includes named sample contexts and typed reference arguments", (id) => {
    const { schema } = loadBundle(id);
    expect(schema.semantic_groups).toHaveProperty(
      "sample_checkpoints",
      expect.arrayContaining(["FE_HRQ_HDR", "BE_HRS_HDR"]),
    );
    expect(schema.symbols).toMatchObject({
      sample_fetch_references: {
        fe_conn: { proxy_capability: "frontend" },
        nbsrv: { proxy_capability: "backend" },
        srv_is_up: { qualification: "backend/server" },
      },
      sample_converter_references: {
        table_http_req_rate: { argument_index: 0, qualification: "peers/table" },
      },
    });
  });

  it.each(versions)("%s restores API 3 keyword variants and typed action models", (id) => {
    const { schema, languageData } = loadBundle(id);
    const timeout = languageData.keywords["timeout client"];
    expect(timeout.description).toBeTruthy();
    expect(timeout.variants?.[0].description).toBe(timeout.description);
    expect(schema.keywords["timeout client"].variants?.[0].argument_model).toEqual(
      schema.keywords["timeout client"].argument_model,
    );
    const actions = schema.validation_rules.action_arguments;
    expect(actions?.["set-header"]?.slots.map((slot) => slot.value_kind)).toEqual([
      "header-name",
      "log-format",
    ]);
    expect(actions?.["set-var"]?.parenthesized?.value_kind).toBe("variable-name");
    expect(schema.keywords["timeout client"].argument_model?.slots[0].value_kind).toBe("duration");
  });

  it.each(versions)("%s loads lifecycle metadata and reports removed directives", (id) => {
    const { schema } = loadBundle(id);
    const keywords = schema.validation_rules.lifecycle?.keywords;
    expect(keywords?.["bind-process"]).toMatchObject({
      deprecated_since: "2.5",
      removed_since: "2.7",
    });
    expect(keywords?.clitimeout.replacement).toEqual({
      keyword: "timeout client",
      preserve_arguments: true,
    });
    expect(diagnosticsFor(id, "defaults\n    clitimeout 10s\n")).toContain("L2 removed-keyword");
  });

  it.each(["2.4", "2.4r1", "2.5", "2.5r1", "2.7", "2.7r1"])(
    "%s applies the bind-process transition in the selected edition",
    (id) => {
      const onDirective = diagnosticsFor(id, "frontend web\n    bind-process 1").filter((entry) =>
        entry.startsWith("L2 "),
      );
      if (id.startsWith("2.4")) expect(onDirective).toEqual([]);
      if (id.startsWith("2.5")) expect(onDirective).toEqual(["L2 deprecated-keyword"]);
      if (id.startsWith("2.7")) expect(onDirective).toEqual(["L2 removed-keyword"]);
    },
  );

  it.each(["3.3", "3.3r1"])("%s requires the experimental flag for shm-stats-file", (id) => {
    const directive = "    shm-stats-file /tmp/haproxy-stats";
    expect(diagnosticsFor(id, "global\n" + directive)).toContain("L2 experimental-keyword");
    expect(
      diagnosticsFor(id, "global\n    expose-experimental-directives\n" + directive),
    ).not.toContain("L3 experimental-keyword");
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

  it.each(versions)("%s loads send and expect argument grammars", (id) => {
    const grammars = loadBundle(id).schema.validation_rules.argument_grammars;
    expect(Object.keys(grammars ?? {}).sort()).toEqual(["http-check expect", "http-check send"]);
    expect(
      diagnosticsFor(
        id,
        "defaults\n  option httpchk\nbackend b\n  http-check send hdr Host api hdr Accept",
      ),
    ).toContain("L4 missing-argument");
  });

  it("falls back when an older pack profile has no argument grammars", () => {
    const raw = JSON.parse(
      execFileSync("git", ["show", "HEAD:schemas/haproxy-3.5.schema.json"], {
        cwd: root,
        encoding: "utf8",
      }),
    ) as unknown;
    const legacy = normalizeSchemaData(raw);
    expect(legacy.validation_rules.argument_grammars).toBeUndefined();
    const { languageData } = loadBundle("3.5");
    const codes = computeDiagnostics(
      createDocument(
        "defaults\n  option httpchk\nbackend b\n  http-check send hdr Host api hdr Accept",
      ),
      legacy,
      { languageData, unusedSymbols: false },
    ).map((diagnostic) => diagnostic.code);
    expect(codes).not.toContain("missing-argument");
  });
});
