import test from "node:test";
import assert from "node:assert/strict";
import { refreshManualForm } from "../../../src/application/refreshManualForm.ts";
import { refreshAutoForm } from "../../../src/application/refreshAutoForm.ts";
import { endFieldDropdownOf, shiftButtonOf, startFieldDropdownOf } from "../../../src/adapters/googleCalendar/formParts.ts";
import { toggleStartShiftKeepingEnd } from "../../../src/application/toggleStartShiftKeepingEnd.ts";
import { timeFieldsFrom } from "../../../src/adapters/googleCalendar/timeFields.ts";
import { detectEventForm } from "../../../src/adapters/googleCalendar/form/eventForm.ts";
import { markStartDropdown } from "../../../src/adapters/googleCalendar/form/dropdownMark.ts";
import { LABEL_ATTR } from "../../../src/adapters/googleCalendar/form/dropdownMark.ts";
import { fakeGoogleForm } from "../../support/fakeCalendar.ts";
import { type Loose, fakeModeForm, fakeEditPage } from "../../support/fakePage.ts";

// main と同じ組み立てで、モードに合うフォームを整える。
const renderFormForMode = (
  form: Loose,
  mode: Loose,
  { onShiftRequested, fallbackLang }: { onShiftRequested: (form: Loose) => void; fallbackLang: string },
): void => {
  const refreshForm = mode === "auto" ? refreshAutoForm : refreshManualForm;
  const parts = {
    timeFields: timeFieldsFrom(() => form),
    button: shiftButtonOf(form, fallbackLang),
    startDropdown: startFieldDropdownOf(form),
    endDropdown: endFieldDropdownOf(form),
    isNewEvent: form.isNewEvent,
  };
  refreshForm({ findFormParts: () => parts, shiftStart: () => onShiftRequested(form) });
};

test("formParts + refreshForm auto: ボタンを外し(hide)、開始のドロップダウンに印を付ける(mark)", () => {
  const { form, startItems, state } = fakeModeForm({ withRow: true });
  const row = state.row;
  renderFormForMode(form, "auto", { onShiftRequested() {}, fallbackLang: "en" });
  assert.equal(row.removed, true);
  assert.equal(startItems[0].getAttribute(LABEL_ATTR), "09:00 (+5m)");
  assert.equal(startItems[0].dataset.ical, "T090500");
});

test("formParts + refreshForm auto: 表示だけの簡易作成ダイアログの新規予定も、依頼した +5 分が同じ選択処理で反映される", async () => {
  const { form, state } = fakeGoogleForm(600, 630, { collapsed: true });
  const quickCreate: Loose = { ...form, isNewEvent: true };
  const requests: Loose[] = [];
  renderFormForMode(quickCreate, "auto", {
    onShiftRequested: (f: Loose) => requests.push(toggleStartShiftKeepingEnd({ timeFields: timeFieldsFrom(() => f) })),
    fallbackLang: "en",
  });
  assert.equal(requests.length, 1);
  await Promise.all(requests);
  assert.equal(state.start, 605);
  assert.equal(state.end, 630);
});

test("formParts + refreshForm manual: 開始のドロップダウンの印を戻し(restore)、ボタンを置き(show)、クリックで onShiftRequested(form) を呼ぶ", () => {
  const page = fakeEditPage({ start: "10:05", end: "10:35" });
  markStartDropdown(page.startItems);
  const form: Loose = detectEventForm(page.doc, page.location);
  const requested: Loose[] = [];
  renderFormForMode(form, "manual", { onShiftRequested: (f: Loose) => requested.push(f), fallbackLang: "en" });
  assert.equal(page.startItems[0].getAttribute(LABEL_ATTR), null);
  assert.equal(page.startItems[0].dataset.ical, "T090000");
  assert.equal(page.rows(), 1);
  const button = page.root.querySelectorAll(".shift5min-row")[0].children[0];
  assert.equal(button.textContent, "5分戻す");
  button.listeners.click();
  assert.deepEqual(requested, [form]);
});

test("formParts + refreshForm manual: 開始がずらし済み(12:05)なら終了のドロップダウンに印を付け、そうでなければ戻す", () => {
  const run = (startText: string, prepare: (item: Loose) => void) => {
    const page = fakeEditPage({ start: startText, end: "13:05" });
    page.endItems[0].textContent = "12:35";
    prepare(page.endItems[0]);
    const form: Loose = detectEventForm(page.doc, page.location);
    renderFormForMode(form, "manual", { onShiftRequested() {}, fallbackLang: "en" });
    return page.endItems[0];
  };
  const shifted = run("12:05", (item) => {
    item.dataset.ical = "T123500";
  });
  assert.notEqual(shifted.getAttribute(LABEL_ATTR), null);
  assert.equal(shifted.dataset.ical, "T123000");
  const restored = run("12:00", (item) => {
    item.setAttribute(LABEL_ATTR, "12:30");
    item.dataset.ical = "T123000";
  });
  assert.equal(restored.getAttribute(LABEL_ATTR), null);
  assert.equal(restored.dataset.ical, "T123500");
});

test("formParts + refreshForm manual: 開始を5分動かせない予定ではボタンを押せない状態で出し、動かせる予定では押せる状態に戻す", () => {
  const run = (end: string) => {
    const page = fakeEditPage({ start: "10:00", end });
    const form: Loose = detectEventForm(page.doc, page.location);
    renderFormForMode(form, "manual", { onShiftRequested() {}, fallbackLang: "en" });
    return page.root.querySelectorAll(".shift5min-row")[0].children[0];
  };
  assert.equal(run("10:05").disabled, true);
  assert.equal(run("10:30").disabled, false);
});
