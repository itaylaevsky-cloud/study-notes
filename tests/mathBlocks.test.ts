import { test } from "node:test";
import assert from "node:assert/strict";
import { splitQquad, tablePipes } from "../src/lib/mathBlocks";

test("a formula line splits at top-level \\qquad, keeping each part's own commas", () => {
  assert.deepEqual(splitQquad("g_m = \\frac{2I_D}{V}, \\qquad r_o = \\frac{1}{\\lambda I_D}, \\qquad V_{GS} = V_T."), [
    "g_m = \\frac{2I_D}{V},",
    "r_o = \\frac{1}{\\lambda I_D},",
    "V_{GS} = V_T.",
  ]);
  assert.deepEqual(splitQquad("\\text{a \\qquad b}"), ["\\text{a \\qquad b}"]);
  assert.deepEqual(splitQquad("a \\qquad\\text{ו-}\\qquad b"), ["a", "b"]);
  assert.deepEqual(splitQquad("x \\qquadx"), ["x \\qquadx"]);
});

test("tablePipes: | inside a formula does not split a table cell", () => {
  const row = "| a | $$\\sum|x_n|^2\\leq\\|v\\|^2$$ | b |";
  assert.equal(tablePipes(row), "| a | $$\\sum\\vert x_n\\vert ^2\\leq\\|v\\|^2$$ | b |");
  assert.equal(tablePipes("לא טבלה: $$|x|$$"), "לא טבלה: $$|x|$$");
});
