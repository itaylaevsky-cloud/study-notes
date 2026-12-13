// Builds the PDF of one course's latest cheat sheet. Runs in the GitHub Action (.github/workflows/compile-pdf.yml):
// reads the sheet and its figures from Supabase, writes the .tex in Itay's style, compiles it twice
// with LuaLaTeX (in colour and in grayscale print mode), renders every page to a JPEG, and uploads doc.pdf + page images to the private
// Storage bucket "pdfs". Status and errors go to study.pdfs, which the app reads.
//
// The repo is public, so the Action log is public too: this script never prints sheet content or
// LaTeX output, only counts. The full error stays in the database.
//
//   SUPABASE_URL=... SUPABASE_SECRET_KEY=... SLUG=feedback-systems npx tsx scripts/build-pdf.ts
//   LOCAL_SHEET=sheet.json OUT_DIR=out npx tsx scripts/build-pdf.ts      (compile only, no database)
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { sheet2tex } from "../src/lib/latex/sheet2tex";
import type { Sheet, SheetBlock } from "../src/lib/types";

type Figure = { mime: string; bytes: Buffer };
type Built = { pdf: Buffer; pages: Buffer[] };

const BUCKET = "pdfs";

function figureIds(sheet: Sheet): string[] {
  const blocks: SheetBlock[] = [...(sheet.refresher ?? []), ...sheet.sections.flatMap((s) => s.blocks)];
  return [...new Set(blocks.flatMap((b) => (b.type === "figure" ? [b.figure_id] : [])))];
}

function run(cmd: string, args: string[], cwd: string): void {
  execFileSync(cmd, args, { cwd, stdio: "ignore", timeout: 5 * 60_000 });
}

/** The lines of a LaTeX log that explain a failure ("! ..." and the two lines after each). */
function latexErrors(log: string): string {
  const lines = log.split("\n");
  const out: string[] = [];
  lines.forEach((l, i) => {
    if (l.startsWith("!")) out.push(...lines.slice(i, i + 3));
  });
  return (out.length ? out : lines.slice(-30)).join("\n").slice(0, 4000);
}

export function compile(sheet: Sheet, courseName: string, figures: Map<string, Figure>, dir: string, bw = false): Built {
  const files = new Map<string, string>();
  for (const [id, f] of figures) {
    if (f.mime === "image/svg+xml") {
      writeFileSync(join(dir, `fig-${id}.svg`), f.bytes);
      run("rsvg-convert", ["-f", "pdf", "-o", `fig-${id}.pdf`, `fig-${id}.svg`], dir);
      files.set(id, `fig-${id}.pdf`);
    } else {
      const ext = f.mime === "image/png" ? "png" : "jpg";
      writeFileSync(join(dir, `fig-${id}.${ext}`), f.bytes);
      files.set(id, `fig-${id}.${ext}`);
    }
  }
  writeFileSync(join(dir, "doc.tex"), sheet2tex(sheet, { courseName, bw, figureFile: (id) => files.get(id) }));
  for (let pass = 0; pass < 2; pass++) {
    try {
      run("lualatex", ["-interaction=nonstopmode", "-halt-on-error", "doc.tex"], dir);
    } catch {
      let log = "";
      try {
        log = readFileSync(join(dir, "doc.log"), "utf8");
      } catch {}
      throw new Error("LaTeX failed:\n" + latexErrors(log));
    }
  }
  for (const f of readdirSync(dir)) if (/^page-\d+\.jpg$/.test(f)) rmSync(join(dir, f));
  run("pdftoppm", ["-r", "150", "-jpeg", "-jpegopt", "quality=82", ...(bw ? ["-gray"] : []), "doc.pdf", "page"], dir);
  const pageFiles = readdirSync(dir)
    .filter((f) => /^page-\d+\.jpg$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  return { pdf: readFileSync(join(dir, "doc.pdf")), pages: pageFiles.map((f) => readFileSync(join(dir, f))) };
}

async function main() {
  const dir = mkdtempSync(join(tmpdir(), "sheet-"));

  if (process.env.LOCAL_SHEET) {
    const sheet = JSON.parse(readFileSync(process.env.LOCAL_SHEET, "utf8")) as Sheet;
    const figs = new Map<string, Figure>();
    const figDir = process.env.LOCAL_FIG_DIR;
    if (figDir) {
      for (const f of readdirSync(figDir)) {
        const m = f.match(/^(.+)\.(png|jpg|svg)$/);
        if (m) figs.set(m[1], { mime: m[2] === "png" ? "image/png" : m[2] === "jpg" ? "image/jpeg" : "image/svg+xml", bytes: readFileSync(join(figDir, f)) });
      }
    }
    const out = process.env.OUT_DIR ?? "out";
    mkdirSync(out, { recursive: true });
    for (const bw of [false, true]) {
      const built = compile(sheet, "Local test", figs, dir, bw);
      const pre = bw ? "bw-" : "";
      writeFileSync(join(out, `${pre}doc.pdf`), built.pdf);
      built.pages.forEach((p, i) => writeFileSync(join(out, `${pre}page-${i + 1}.jpg`), p));
      console.log(`ok${bw ? " (bw)" : ""}: ${built.pages.length} pages in ${out}`);
    }
    return;
  }

  const url = process.env.SUPABASE_URL?.trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  const slug = process.env.SLUG?.trim();
  if (!url || !key || !slug) throw new Error("SUPABASE_URL, SUPABASE_SECRET_KEY and SLUG are required");
  const sb = createClient(url, key, { db: { schema: "study" }, auth: { persistSession: false, autoRefreshToken: false } });

  const { data: course, error: ce } = await sb.from("courses").select("id, slug, name_he, name_en").eq("slug", slug).maybeSingle();
  if (ce || !course) throw new Error(`course not found: ${ce?.message ?? slug}`);
  const setStatus = async (f: Record<string, unknown>) => {
    // Update only: the app inserts the row (with its sheet_version) before it starts the Action.
    const { error } = await sb.from("pdfs").update(f).eq("course_id", course.id);
    if (error) console.error("status update failed:", error.message);
  };

  try {
    const { data: sheetRow, error: se } = await sb
      .from("cheat_sheets")
      .select("version, content")
      .eq("course_id", course.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (se || !sheetRow) throw new Error(`no cheat sheet: ${se?.message ?? ""}`);
    await setStatus({ sheet_version: sheetRow.version, status: "running", error: null });

    const ids = figureIds(sheetRow.content as Sheet);
    const figs = new Map<string, Figure>();
    if (ids.length) {
      const { data: rows, error: fe } = await sb.from("figures").select("id, mime, data").in("id", ids);
      if (fe) throw new Error(`figures: ${fe.message}`);
      for (const r of rows ?? []) {
        const s = String(r.data);
        figs.set(r.id, { mime: r.mime, bytes: s.startsWith("\\x") ? Buffer.from(s.slice(2), "hex") : Buffer.from(s, "base64") });
      }
    }

    const courseName = course.name_en ? `${course.name_he} (${course.name_en})` : course.name_he;
    const built = compile(sheetRow.content as Sheet, courseName, figs, dir);
    const builtBw = compile(sheetRow.content as Sheet, courseName, figs, dir, true);

    // Replace whatever was stored for this course before.
    const { data: old } = await sb.storage.from(BUCKET).list(course.id);
    for (const folder of old ?? []) {
      const { data: inner } = await sb.storage.from(BUCKET).list(`${course.id}/${folder.name}`);
      const paths = (inner ?? []).map((f) => `${course.id}/${folder.name}/${f.name}`);
      if (paths.length) await sb.storage.from(BUCKET).remove(paths);
    }
    const base = `${course.id}/v${sheetRow.version}`;
    const up = async (name: string, body: Buffer, type: string) => {
      const { error } = await sb.storage.from(BUCKET).upload(`${base}/${name}`, body, { contentType: type, upsert: true });
      if (error) throw new Error(`upload ${name}: ${error.message}`);
    };
    await up("doc.pdf", built.pdf, "application/pdf");
    for (let i = 0; i < built.pages.length; i++) await up(`page-${i + 1}.jpg`, built.pages[i], "image/jpeg");
    await up("bw-doc.pdf", builtBw.pdf, "application/pdf");
    for (let i = 0; i < builtBw.pages.length; i++) await up(`bw-page-${i + 1}.jpg`, builtBw.pages[i], "image/jpeg");

    await setStatus({
      sheet_version: sheetRow.version,
      status: "done",
      pages: built.pages.length,
      pages_bw: builtBw.pages.length,
      error: null,
      finished_at: new Date().toISOString(),
    });
    console.log(`ok: ${built.pages.length} + ${builtBw.pages.length} pages, ${figs.size} figures`);
  } catch (e) {
    await setStatus({ status: "failed", error: (e as Error).message.slice(0, 4000), finished_at: new Date().toISOString() });
    console.log("failed (details are in the app)");
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.log("failed:", (e as Error).message.split("\n")[0]);
  process.exitCode = 1;
});
