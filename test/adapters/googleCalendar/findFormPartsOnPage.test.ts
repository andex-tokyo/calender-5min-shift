import test from "node:test";
import assert from "node:assert/strict";
import { TimeRange } from "../../../src/domain/timeRange.ts";
import { findFormPartsOnPage } from "../../../src/adapters/googleCalendar/formParts.ts";
import { asDocument, fakeDetectScene } from "../../support/fakeCalendar.ts";
import { MinuteOfDay } from "../../../src/domain/minuteOfDay.ts";

// fakeDetectScene は簡易作成ダイアログとしても見つかるので、編集ページ([role="main"])だけを返す画面にする。
const editPageOnly = (): Document => {
  const scene = fakeDetectScene();
  return asDocument({
    body: scene.body,
    querySelector: (sel: string) => (sel === '[role="main"]' ? scene.body : null),
  });
};

test("findFormPartsOnPage: 既存の予定の画面なら、その画面の時刻を読む部品を返し、新規ではない", () => {
  const doc = editPageOnly();
  const parts = findFormPartsOnPage({ doc, location: { pathname: "/calendar/u/0/r/eventedit/abc" } }, "en");
  assert.ok(parts);
  assert.deepEqual(parts.timeFields.read(), TimeRange.of(MinuteOfDay.of(600), MinuteOfDay.of(630)));
  assert.equal(parts.isNewEvent, false);
});

test("findFormPartsOnPage: 予定の画面でなければ null", () => {
  const doc = asDocument({ querySelector: () => null, body: null });
  assert.equal(findFormPartsOnPage({ doc, location: { pathname: "/calendar/u/0/r/week" } }, "en"), null);
});
