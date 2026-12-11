import { test } from "node:test";
import assert from "node:assert/strict";
import { splitQquad } from "../src/lib/mathBlocks";

test("a formula line splits at top-level \\qquad, keeping each part's own commas", () => {
  assert.deepEqual(splitQquad("g_m = \\frac{2I_D}{V}, \\qquad r_o = \\frac{1}{\\lambda I_D}, \\qquad V_{GS} = V_T."), [
    "g_m = \\frac{2I_D}{V},",
    "r_o = \\frac{1}{\\lambda I_D},",
    "V_{GS} = V_T.",
  ]);
  assert.deepEqual(splitQquad("\\text{a \\qquad b}"), ["\\text{a \\qquad b}"]);
  assert.deepEqual(splitQquad("x \\qquadx"), ["x \\qquadx"]);
});
