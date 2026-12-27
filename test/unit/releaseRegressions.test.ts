import { beforeAll, expect, it } from "vitest";

import { diagnosticsFor, installPack, loadBundle, versions } from "./helpers";

beforeAll(installPack);

it.each(versions)("preserves the release mode contexts and log variables for %s", (id) => {
  const { schema, languageData } = loadBundle(id);
  expect(schema.symbols.runtime_mode_context_values).toEqual(schema.symbols.runtime_modes);
  expect(diagnosticsFor(id, 'defaults\n  mode http\n  log-format "%ci:%cp %ST %tsc"')).toEqual([]);
  expect(diagnosticsFor(id, 'defaults\n  mode http\n  log-format "%notALogVariable"')).toEqual([
    "L3 logformat-unknown-alias",
  ]);
  const aliases = languageData.groups.logformat_aliases;
  expect(aliases.map((entry) => entry.name).sort()).toEqual(
    Object.keys(schema.logformat_aliases ?? {}).sort(),
  );
  expect(aliases.find((entry) => entry.name === "%ci")?.description).toContain("client_ip");
  expect(aliases.find((entry) => entry.name === "%ST")?.description).toContain("status_code");
});

it.each(["3.5", "3.6-dev"])("%s accepts class parameters and repeated ordering steps", (id) => {
  const { schema } = loadBundle(id);
  const config = schema.keywords["filter-config"].argument_model;
  const order = schema.keywords["filter-sequence"].argument_model;
  expect(config?.max_args).toBeNull();
  expect(config?.slots.at(-1)?.variadic).toBe(true);
  expect(order?.min_args).toBe(2);
  expect(order?.max_args).toBeNull();
  expect(order?.slots.at(-1)?.variadic).toBe(true);
});
