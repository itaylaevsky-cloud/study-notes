// Pure helpers for editing a cheat sheet in the app (tested in tests/sheetEdit.test.ts).
import type { Sheet, SheetBlock } from "./types";

/** Where a block sits: section index, or -1 for the refresher; and its index in that list. */
export type BlockRef = { section: number; block: number };

export function getBlock(sheet: Sheet, ref: BlockRef): SheetBlock | undefined {
  const list = ref.section === -1 ? sheet.refresher : sheet.sections[ref.section]?.blocks;
  return list?.[ref.block];
}

/** A copy of the sheet with one block changed and marked hand_edited (so the AI keeps it when merging). */
export function editBlock(sheet: Sheet, ref: BlockRef, change: { title?: string; md: string }): Sheet {
  const copy: Sheet = structuredClone(sheet);
  const list = ref.section === -1 ? copy.refresher : copy.sections[ref.section]?.blocks;
  const old = list?.[ref.block];
  if (!list || !old) throw new Error("block not found");
  const md = change.md.trim();
  if (!md) throw new Error("empty text");
  const title = (change.title ?? ("title" in old ? old.title : "")).trim();
  list[ref.block] =
    old.type === "box"
      ? { ...old, title: title || old.title, md, hand_edited: true }
      : old.type === "widget"
        ? { ...old, title: title || old.title, html: change.md, hand_edited: true }
        : old.type === "figure"
          ? { ...old, caption: md, hand_edited: true }
          : { type: "prose", md, hand_edited: true };
  return copy;
}
