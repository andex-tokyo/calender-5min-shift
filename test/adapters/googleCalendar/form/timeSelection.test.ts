import test from "node:test";
import assert from "node:assert/strict";
import { selectTimeByAddingItem } from "../../../../src/adapters/googleCalendar/form/timeSelection.ts";
import { fakeCollapsedForm, fakeForm } from "../../../support/fakeCalendar.ts";
import { MinuteOfDay } from "../../../../src/domain/minuteOfDay.ts";

const silence = () => {};

test("selectTimeByAddingItem: 待機中にクリック元のフォームが消えたら項目を足さない", async () => {
  const { form, calls } = fakeForm();
  const answers = [form, null];
  const ok = await selectTimeByAddingItem(() => answers.shift() ?? null, "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(calls.appended, []);
  assert.deepEqual(calls.clicked, ["combobox"]);
});

test("selectTimeByAddingItem: 同じフォームのままなら、Google の項目と同じ形の項目を dropdown に足してクリックする", async () => {
  const { form, calls } = fakeForm();
  const ok = await selectTimeByAddingItem(() => form, "start", MinuteOfDay.of(605));
  assert.equal(ok, true);
  assert.equal(calls.appended.length, 1);
  const item = calls.appended[0];
  assert.equal(item.className, "VKy0Ic");
  assert.equal(item.tabIndex, -1);
  assert.equal(item.dataset.ical, "T100500");
  assert.equal(item.textContent, "10:05");
  assert.equal(item.id, "lbT100500");
  assert.equal(item.attrs.role, "option");
  assert.equal(item.attrs.jsaction, "mouseenter:vSTZcb; click:KjsqPd");
  assert.deepEqual(calls.clicked, ["combobox", "item"]);
});

test("selectTimeByAddingItem: 項目の表示の文字は書き込む欄(開始・終了)の表記に従う", async () => {
  const cases = [
    ["10:00", "10:05"],
    ["午前10:00", "午前10:05"],
    ["10:00 AM", "10:05 AM"],
  ] as const;
  for (const [text, expected] of cases) {
    const start = fakeForm({ start: text, end: "ignored" });
    await selectTimeByAddingItem(() => start.form, "start", MinuteOfDay.of(605));
    assert.equal(start.calls.appended[0].textContent, expected, text);
    const end = fakeForm({ start: "ignored", end: text });
    await selectTimeByAddingItem(() => end.form, "end", MinuteOfDay.of(605));
    assert.equal(end.calls.appended[0].textContent, expected, text);
  }
});

test("selectTimeByAddingItem: 時刻が表示だけの簡易作成ダイアログでは、表示をクリックして入力欄を開いてから選ぶ", async () => {
  const { form, calls } = fakeCollapsedForm({ opens: true });
  const ok = await selectTimeByAddingItem(() => form, "start", MinuteOfDay.of(605));
  assert.equal(ok, true);
  assert.equal(calls.appended.length, 1);
  assert.equal(calls.appended[0].dataset.ical, "T100500");
  assert.deepEqual(calls.clicked, ["summary", "combobox", "item"]);
});

test("selectTimeByAddingItem: 表示をクリックしても入力欄が現れなければ項目を足さない", async (c) => {
  c.mock.method(console, "error", silence);
  const { form, calls } = fakeCollapsedForm({ opens: false });
  const ok = await selectTimeByAddingItem(() => form, "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(calls.appended, []);
  assert.deepEqual(calls.clicked, ["summary"]);
});

test("selectTimeByAddingItem: 始めにフォームが取れなければ false で、何もクリックしない", async () => {
  const { calls } = fakeForm();
  const ok = await selectTimeByAddingItem(() => null, "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(calls.clicked, []);
  assert.deepEqual(calls.appended, []);
});

test("selectTimeByAddingItem: 入力欄も時刻の表示も無ければ false で、console.error に残す", async (c) => {
  const error = c.mock.method(console, "error", silence);
  const { form, root, calls } = fakeForm();
  root.querySelector = () => null;
  const ok = await selectTimeByAddingItem(() => form, "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(calls.clicked, []);
  assert.equal(error.mock.callCount(), 1);
  assert.match(String(error.mock.calls[0]?.arguments[0]), /start combobox not found/);
});

test("selectTimeByAddingItem: 表示をクリックした後にフォームが取れなければ false で、項目を足さない", async (c) => {
  c.mock.method(console, "error", silence);
  const { form, calls } = fakeCollapsedForm({ opens: true });
  const answers = [form, null];
  const ok = await selectTimeByAddingItem(() => answers.shift() ?? null, "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(calls.clicked, ["summary"]);
  assert.deepEqual(calls.appended, []);
});

test("selectTimeByAddingItem: 待機後のフォームがクリックした入力欄を含まなければ false で、console.debug に残す", async (c) => {
  const debug = c.mock.method(console, "debug", silence);
  const clicked = fakeForm();
  const other = fakeForm();
  const answers = [clicked.form, other.form];
  const ok = await selectTimeByAddingItem(() => answers.shift() ?? null, "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(clicked.calls.appended, []);
  assert.deepEqual(other.calls.appended, []);
  assert.equal(debug.mock.callCount(), 1);
  assert.match(String(debug.mock.calls[0]?.arguments[0]), /start: event form or its times changed while selecting; aborted/);
});

test("selectTimeByAddingItem: dropdown が見つからなければ false で項目を足さず、console.error に残す", async (c) => {
  const error = c.mock.method(console, "error", silence);
  const { form, root, calls } = fakeForm();
  const combobox = root.querySelector("input");
  root.querySelector = (sel: string) => (sel.includes("combobox") ? combobox : null);
  root.ownerDocument.getElementById = () => null;
  const ok = await selectTimeByAddingItem(() => form, "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(calls.clicked, ["combobox"]);
  assert.deepEqual(calls.appended, []);
  assert.equal(error.mock.callCount(), 1);
  assert.match(String(error.mock.calls[0]?.arguments[0]), /start listbox not found/);
});
