import test from "node:test";
import assert from "node:assert/strict";
import { isStartDropdownItem, startTimePickedBy } from "../../../src/adapters/googleCalendar/startDropdownPick.ts";
import { markStartDropdown } from "../../../src/adapters/googleCalendar/form/dropdownMark.ts";
import { asDropdownItem, fakeDropdownItem, asDropdownItems, userClickOn, type FakeDropdownItem } from "../../support/fakeDropdownItem.ts";

const asEvent = (fake: unknown): Event => fake as Event;


test("isStartDropdownItem: 開始時間のドロップダウンの項目だけ真で、他のドロップダウンの項目や、ドロップダウンの外は偽", () => {
  const is = (fake: unknown) => isStartDropdownItem(asDropdownItem(fake));
  assert.equal(is(fakeDropdownItem("9:00", "T090000", "a", "開始時間")), true);
  assert.equal(is(fakeDropdownItem("9:00", "T090000", "a", "終了時間")), false);
  assert.equal(is({ closest: () => null }), false);
});

test("startTimePickedBy: 利用者が開始のドロップダウンの項目をクリックしたら、その項目の data-ical の時刻(印の有無は問わない)", () => {
  const marked = fakeDropdownItem("午前11:00", "T110000", "lbT110000");
  markStartDropdown(asDropdownItems(marked));
  const plain = fakeDropdownItem("午前11:00", "T110000", "lbT110000");
  const endItem = fakeDropdownItem("午前11:00", "T110000", "lbT110000", "終了時間");
  assert.equal(startTimePickedBy(userClickOn(marked))?.minutes, 665);
  assert.equal(startTimePickedBy(userClickOn(plain))?.minutes, 660);
  assert.equal(startTimePickedBy(asEvent({ isTrusted: false, target: { closest: () => marked } })), null);
  assert.equal(startTimePickedBy(userClickOn(endItem)), null);
  assert.equal(startTimePickedBy(userClickOn(null)), null);
});

test("startTimePickedBy: クリックした先が無い、または closest を持たない(要素でない)なら null", () => {
  assert.equal(startTimePickedBy(asEvent({ isTrusted: true, target: null })), null);
  assert.equal(startTimePickedBy(asEvent({ isTrusted: true, target: {} })), null);
});

test("startTimePickedBy: 開始のドロップダウンの項目でも、data-ical が無いか時刻として読めなければ null", () => {
  assert.equal(startTimePickedBy(userClickOn(fakeDropdownItem("午前11:00", undefined, "lb"))), null);
  assert.equal(startTimePickedBy(userClickOn(fakeDropdownItem("午前11:00", "T250000", "lb"))), null);
});
