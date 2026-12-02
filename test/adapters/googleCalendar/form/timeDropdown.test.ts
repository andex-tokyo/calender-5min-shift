import test from "node:test";
import assert from "node:assert/strict";
import { findTimeDropdown, isStartTimeDropdown } from "../../../../src/adapters/googleCalendar/form/timeDropdown.ts";
import { asElement, asForm } from "../../../support/fakeCalendar.ts";


test("findTimeDropdown: 開始・終了の dropdown を aria-label で見分けて返す", () => {
  const startDropdown = { id: "x" };
  const endDropdown = { id: "y" };
  const doc = { getElementById: () => null, querySelector: () => null };
  const root = {
    ownerDocument: doc,
    querySelector: (sel: string) => {
      if (sel.includes("開始時間") && sel.includes("listbox")) {
        return startDropdown;
      }
      if (sel.includes("終了時間") && sel.includes("listbox")) {
        return endDropdown;
      }
      return null;
    },
  };
  const form = asForm({ root });
  assert.equal(findTimeDropdown(form, "start"), asElement(startDropdown));
  assert.equal(findTimeDropdown(form, "end"), asElement(endDropdown));
});

type LookupScene = {
  attrs?: Record<string, string>;
  byId?: Record<string, string>;
  inRoot?: boolean;
  inDoc?: boolean;
  combobox?: boolean;
};

// 探す先ごとに名前の付いた dropdown を置き、findTimeDropdown が返した名前を返す。
const foundIn = ({ attrs = {}, byId = {}, inRoot = false, inDoc = false, combobox = true }: LookupScene) => {
  const named = (name: string) => ({ name });
  const startSelector = (sel: string) => sel.includes("listbox") && sel.includes("開始時間");
  const doc = {
    getElementById: (id: string) => (byId[id] ? named(byId[id]) : null),
    querySelector: (sel: string) => (inDoc && startSelector(sel) ? named("doc") : null),
  };
  const root = {
    ownerDocument: doc,
    querySelector: (sel: string) => (inRoot && startSelector(sel) ? named("root") : null),
  };
  const box = combobox ? asElement({ getAttribute: (name: string) => attrs[name] ?? null }) : null;
  const found = findTimeDropdown(asForm({ root }), "start", box) as unknown as { name: string } | null;
  return found?.name ?? null;
};

test("findTimeDropdown: aria-controls → aria-owns → フォーム内 → doc 全体の順に探す", () => {
  const everywhere = { byId: { c: "controls", o: "owns" }, inRoot: true, inDoc: true };
  const cases: [string, LookupScene, string | null][] = [
    ["aria-controls の id があればそれを使う", { ...everywhere, attrs: { "aria-controls": "c", "aria-owns": "o" } }, "controls"],
    ["aria-controls が無ければ aria-owns を使う", { ...everywhere, attrs: { "aria-owns": "o" } }, "owns"],
    ["id の要素が無ければフォーム内を探す", { ...everywhere, attrs: { "aria-controls": "missing" } }, "root"],
    ["フォーム内に無ければ doc 全体を探す", { byId: everywhere.byId, inDoc: true, attrs: {} }, "doc"],
    ["どこにも無ければ null", { attrs: { "aria-controls": "missing" } }, null],
    ["combobox が null でどこにも無ければ null", { combobox: false, byId: everywhere.byId }, null],
  ];
  for (const [label, scene, expected] of cases) {
    assert.equal(foundIn(scene), expected, label);
  }
});

test("isStartTimeDropdown: aria-label が開始のラベルなら真、終了・無しなら偽", () => {
  const dropdownLabeled = (label: string | null) =>
    asElement({ getAttribute: (name: string) => (name === "aria-label" ? label : null) });
  assert.equal(isStartTimeDropdown(dropdownLabeled("開始時間")), true);
  assert.equal(isStartTimeDropdown(dropdownLabeled("Start time")), true);
  assert.equal(isStartTimeDropdown(dropdownLabeled("終了時間")), false);
  assert.equal(isStartTimeDropdown(dropdownLabeled(null)), false);
});
