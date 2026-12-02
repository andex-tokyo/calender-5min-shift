import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { LABEL_ATTR,
  HIDDEN_ATTR,
  shiftedStartItemDisplay,
  shiftedEndItemDisplay,
  markStartDropdown,
  restoreStartDropdown,
  markEndDropdown,
  restoreEndDropdown,
  startDropdownItemsOf,
  endDropdownItemsOf,
} from "../../../../src/adapters/googleCalendar/form/dropdownMark.ts";
import type { EventForm } from "../../../../src/adapters/googleCalendar/form/eventForm.ts";
import { fakeDropdownItem, asDropdownItems } from "../../../support/fakeDropdownItem.ts";
import { MinuteOfDay } from "../../../../src/domain/minuteOfDay.ts";

// 偽物は素のオブジェクト。境界で本体の型に寄せる。
const asForm = (fake: unknown): EventForm => fake as EventForm;

test("shiftedStartItemDisplay: 元の時刻 + 印(選ぶと+5分)と、+5分した ical", () => {
  const s = (text: string) => shiftedStartItemDisplay(text);
  assert.deepEqual(s("午前11:00"), { label: "午前11:00 (+5m)", ical: "T110500" });
  assert.deepEqual(s("09:00"), { label: "09:00 (+5m)", ical: "T090500" });
  assert.deepEqual(s("9:30 AM"), { label: "9:30 AM (+5m)", ical: "T093500" });
  assert.deepEqual(s("9:30pm"), { label: "9:30pm (+5m)", ical: "T213500" });
  assert.deepEqual(s("午前11:55"), { label: "午前11:55 (+5m)", ical: "T120000" });
  assert.equal(s("23:55"), null);
  assert.equal(s("abc"), null);
});

test("textContent が読めない項目は印付けも復元も何もしない", () => {
  const o = fakeDropdownItem("abc", "T090000", "lbT090000");
  markStartDropdown(asDropdownItems(o));
  assert.equal(o.dataset.ical, "T090000");
  assert.equal(o.id, "lbT090000");
  assert.equal(o.getAttribute(LABEL_ATTR), null);
  restoreStartDropdown(asDropdownItems(o));
  assert.equal(o.dataset.ical, "T090000");
});

test("data-ical を持たない項目にも、印を付けるなら+5分した data-ical を付ける", () => {
  const o = fakeDropdownItem("09:00", undefined, "lb");
  markStartDropdown(asDropdownItems(o));
  assert.equal(o.getAttribute(LABEL_ATTR), "09:00 (+5m)");
  assert.equal(o.dataset.ical, "T090500");
  assert.equal(o.id, "lb");
  markStartDropdown(asDropdownItems(o));
  assert.equal(o.dataset.ical, "T090500");
  restoreStartDropdown(asDropdownItems(o));
  assert.equal(o.getAttribute(LABEL_ATTR), null);
  assert.equal(o.dataset.ical, "T090000");
});

test("開始の dropdown の印付け: 何度呼んでも二重にずれず、textContent は変えずに印と+5分の data-ical・id を付ける", () => {
  const a = fakeDropdownItem("午前11:00", "T110000", "lbT110000");
  const b = fakeDropdownItem("09:00", "T090000", "lbT090000");
  const c = fakeDropdownItem("9:30 AM", "T093000", "lbT093000");
  const items = asDropdownItems(a, b, c);
  markStartDropdown(items);
  markStartDropdown(items);
  assert.equal(a.textContent, "午前11:00");
  assert.equal(a.getAttribute(LABEL_ATTR), "午前11:00 (+5m)");
  assert.equal(a.dataset.ical, "T110500");
  assert.equal(a.id, "lbT110500");
  assert.equal(b.getAttribute(LABEL_ATTR), "09:00 (+5m)");
  assert.equal(b.dataset.ical, "T090500");
  assert.equal(c.getAttribute(LABEL_ATTR), "9:30 AM (+5m)");
  assert.equal(c.dataset.ical, "T093500");
});

test("開始の dropdown の印付け: 23:55 の項目は翌日になるので印を付けず、data-ical・id もそのまま", () => {
  const d = fakeDropdownItem("23:55", "T235500", "lbT235500");
  markStartDropdown(asDropdownItems(d));
  assert.equal(d.getAttribute(LABEL_ATTR), null);
  assert.equal(d.dataset.ical, "T235500");
  assert.equal(d.id, "lbT235500");
});

test("開始の dropdown の restore: 印を外し、data-ical と id を元の時刻に戻す", () => {
  const a = fakeDropdownItem("午前11:00", "T110000", "lbT110000");
  const c = fakeDropdownItem("9:30 AM", "T093000", "lbT093000");
  const items = asDropdownItems(a, c);
  markStartDropdown(items);
  restoreStartDropdown(items);
  assert.equal(a.getAttribute(LABEL_ATTR), null);
  assert.equal(a.dataset.ical, "T110000");
  assert.equal(a.id, "lbT110000");
  assert.equal(a.textContent, "午前11:00");
  assert.equal(c.getAttribute(LABEL_ATTR), null);
  assert.equal(c.dataset.ical, "T093000");
});

test("開始の dropdown の印付け: 印の付いた項目の文字が 23:55 に替わったら、印を外し data-ical・id を T235500 に戻す", () => {
  const o = fakeDropdownItem("09:00", "T090000", "lbT090000");
  markStartDropdown(asDropdownItems(o));
  o.textContent = "23:55";
  markStartDropdown(asDropdownItems(o));
  assert.equal(o.getAttribute(LABEL_ATTR), null);
  assert.equal(o.dataset.ical, "T235500");
  assert.equal(o.id, "lbT235500");
});

test("開始の dropdown の印付け: 印の付いた項目の文字が読めなくなれば、印を外し、元の時刻に戻せないことを console.error に残す", (c) => {
  const error = c.mock.method(console, "error", () => {});
  const o = fakeDropdownItem("09:00", "T090000", "lbT090000");
  markStartDropdown(asDropdownItems(o));
  o.textContent = "abc";
  markStartDropdown(asDropdownItems(o));
  assert.equal(o.getAttribute(LABEL_ATTR), null);
  assert.equal(o.dataset.ical, "T090500");
  assert.equal(error.mock.callCount(), 1);
  assert.match(String(error.mock.calls[0]!.arguments.join(" ")), /abc/);
});

// 実機(2026-11-27): 開始 12:05 の終了の候補は「午後12:05（0 分）」「午後12:20（15 分）」「午後12:35（30 分）」
// 「午後1:05（1 時間）」「午後1:35（1.5 時間）」…「午前2:05（14 時間）」。data-ical を書き換えると選択に使われる。
test("shiftedEndItemDisplay: 開始がずらし済みなら5分前の区切りの時刻と、実際の長さにする", () => {
  const start = MinuteOfDay.of(725); // 12:05
  const e = (text: string) => shiftedEndItemDisplay(text, start);
  assert.deepEqual(e("午後12:35（30 分）"), { label: "午後12:30（25 分）", ical: "T123000" });
  assert.deepEqual(e("午後12:20（15 分）"), { label: "午後12:15（10 分）", ical: "T121500" });
  assert.deepEqual(e("午後1:05（1 時間）"), { label: "午後1:00（55 分）", ical: "T130000" });
  assert.deepEqual(e("午後1:35（1.5 時間）"), { label: "午後1:30（1 時間 25 分）", ical: "T133000" });
  assert.deepEqual(e("午後2:05（2 時間）"), { label: "午後2:00（1 時間 55 分）", ical: "T140000" });
  // 日付をまたぐ項目
  assert.deepEqual(e("午前2:05（14 時間）"), { label: "午前2:00（13 時間 55 分）", ical: "T020000" });
  // 開始以前になる項目は隠す
  assert.deepEqual(e("午後12:05（0 分）"), { hidden: true });
  // 長さの書き方が分からない表記(英語など)は、長さを出さず時刻だけにする
  assert.deepEqual(e("12:35pm (30 mins)"), { label: "12:30pm", ical: "T123000" });
  assert.equal(e("abc"), null);
});

test("終了の dropdown の mark/restore: 印を付け(何度呼んでも同じ)、restore で id・data-ical・hidden が戻る", () => {
  const a = fakeDropdownItem("午後12:35（30 分）", "T123500", "eT123500");
  const zero = fakeDropdownItem("午後12:05（0 分）", "T120500", "eT120500");
  markEndDropdown(asDropdownItems(a, zero), MinuteOfDay.of(725));
  markEndDropdown(asDropdownItems(a, zero), MinuteOfDay.of(725));
  assert.equal(a.getAttribute(LABEL_ATTR), "午後12:30（25 分）");
  assert.equal(a.dataset.ical, "T123000");
  assert.equal(a.id, "eT123000");
  assert.equal(a.textContent, "午後12:35（30 分）");
  assert.equal(zero.getAttribute(HIDDEN_ATTR), "");
  restoreEndDropdown(asDropdownItems(a, zero));
  assert.equal(a.getAttribute(LABEL_ATTR), null);
  assert.equal(a.dataset.ical, "T123500");
  assert.equal(a.id, "eT123500");
  assert.equal(zero.getAttribute(HIDDEN_ATTR), null);
  assert.equal(zero.dataset.ical, "T120500");
});

test("終了の dropdown の mark: 隠していた項目が表示対象に戻れば hidden が外れる", () => {
  const o = fakeDropdownItem("午後12:35（30 分）", "T123500", "eT123500");
  markEndDropdown(asDropdownItems(o), MinuteOfDay.of(755)); // 12:35 開始 → 長さ -5 以下で隠れる
  assert.equal(o.getAttribute(HIDDEN_ATTR), "");
  markEndDropdown(asDropdownItems(o), MinuteOfDay.of(725));
  assert.equal(o.getAttribute(HIDDEN_ATTR), null);
  assert.equal(o.getAttribute(LABEL_ATTR), "午後12:30（25 分）");
});

test("終了の dropdown の mark: 印の付いた項目が開始の変更で隠れる側になれば、hidden を付け、印を外し data-ical・id を戻す", () => {
  const o = fakeDropdownItem("午後12:35（30 分）", "T123500", "eT123500");
  markEndDropdown(asDropdownItems(o), MinuteOfDay.of(725));
  markEndDropdown(asDropdownItems(o), MinuteOfDay.of(755));
  assert.equal(o.getAttribute(HIDDEN_ATTR), "");
  assert.equal(o.getAttribute(LABEL_ATTR), null);
  assert.equal(o.dataset.ical, "T123500");
  assert.equal(o.id, "eT123500");
});

test("終了の dropdown の mark: 印や hidden の付いた項目の文字が読めなくなれば、印も hidden も外す", (c) => {
  c.mock.method(console, "error", () => {});
  const marked = fakeDropdownItem("午後12:35（30 分）", "T123500", "eT123500");
  const hidden = fakeDropdownItem("午後12:05（0 分）", "T120500", "eT120500");
  markEndDropdown(asDropdownItems(marked, hidden), MinuteOfDay.of(725));
  marked.textContent = "abc";
  hidden.textContent = "abc";
  markEndDropdown(asDropdownItems(marked, hidden), MinuteOfDay.of(725));
  assert.equal(marked.getAttribute(LABEL_ATTR), null);
  assert.equal(marked.getAttribute(HIDDEN_ATTR), null);
  assert.equal(hidden.getAttribute(LABEL_ATTR), null);
  assert.equal(hidden.getAttribute(HIDDEN_ATTR), null);
});

// 開始・終了の dropdown を持つ偽フォーム。開始・終了の dropdown は aria-label の違いで区別する。
const fakeDropdownForm = ({
  startItems,
  endItems,
}: {
  startItems: unknown[];
  endItems: unknown[];
}): EventForm => {
  const dropdownOf = (items: unknown[]) => ({
    id: "lb",
    querySelectorAll: (sel: string) => (sel === '[role="option"]' ? items : []),
  });
  const startDropdown = dropdownOf(startItems);
  const endDropdown = dropdownOf(endItems);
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
  return asForm({ root });
};

test("startDropdownItemsOf・endDropdownItemsOf: 開始/終了の dropdown の項目を返す", () => {
  const s = [fakeDropdownItem("9:00", "T090000", "s")];
  const e = [fakeDropdownItem("10:00", "T100000", "e")];
  const form = fakeDropdownForm({ startItems: s, endItems: e });
  assert.equal(startDropdownItemsOf(form), s as unknown);
  assert.equal(endDropdownItemsOf(form), e as unknown);
});

test("startDropdownItemsOf・endDropdownItemsOf: dropdown が見つからなければ空", () => {
  const none = asForm({
    root: {
      ownerDocument: { getElementById: () => null, querySelector: () => null },
      querySelector: () => null,
    },
  });
  assert.deepEqual(Array.from(startDropdownItemsOf(none)), []);
  assert.deepEqual(Array.from(endDropdownItemsOf(none)), []);
});

test("styles.css: 印のある項目は ::after で attr() の文字を出す", () => {
  const css = fs.readFileSync(path.join(import.meta.dirname, "../../../../styles.css"), "utf8");
  const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim(),
    body: m[2] ?? "",
  }));
  assert.ok(
    rules.some(
      (r) =>
        r.selector.includes("::after") &&
        r.selector.includes(LABEL_ATTR) &&
        new RegExp(`content:\\s*attr\\(${LABEL_ATTR}\\)`).test(r.body),
    ),
  );
});

test("styles.css: 隠す印の付いた項目は表示しない", () => {
  const css = fs.readFileSync(path.join(import.meta.dirname, "../../../../styles.css"), "utf8");
  assert.match(css, new RegExp(`\\[${HIDDEN_ATTR}\\][^{]*\\{[^}]*display:\\s*none`));
});
