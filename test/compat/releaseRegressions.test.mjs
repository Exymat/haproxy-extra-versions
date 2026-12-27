import { beforeAll, expect, it } from "vitest";

import { releaseRegressions } from "@core-test/helpers/releaseRegressions";
import { diagnosticsFor, installPack, versions } from "../unit/helpers";

beforeAll(installPack);

it.each(versions)("checks core diagnostics using the installed %s assets", (id) => {
  for (const [content, expected] of releaseRegressions(id)) {
    const codes = diagnosticsFor(id, content).map((entry) => entry.split(" ")[1]);
    expect.soft(codes, content).toEqual(expected);
  }
});
