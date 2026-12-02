import test from "node:test";
import assert from "node:assert/strict";
import { toggleStartShiftKeepingEnd } from "../../src/application/toggleStartShiftKeepingEnd.ts";
import { fakeTimeFields, unreadableTimeFields } from "../support/fakeTimeFields.ts";

test("toggleStartShiftKeepingEnd: 10:00〜10:30 が 10:05〜10:30 になる", async () => {
  const { timeFields, state } = fakeTimeFields(600, 630);
  await toggleStartShiftKeepingEnd({ timeFields });
  assert.equal(state.start, 605);
  assert.equal(state.end, 630);
});

test("toggleStartShiftKeepingEnd: 8:35〜9:00 で押すと 8:30〜9:00 に戻る", async () => {
  const { timeFields, state } = fakeTimeFields(515, 540);
  await toggleStartShiftKeepingEnd({ timeFields });
  assert.equal(state.start, 510);
  assert.equal(state.end, 540);
});

test("toggleStartShiftKeepingEnd: 時刻が読めないなら、開始も終了も変えない", async () => {
  const { timeFields, selects } = unreadableTimeFields();
  await toggleStartShiftKeepingEnd({ timeFields });
  assert.deepEqual(selects, []);
});

test("toggleStartShiftKeepingEnd: 開始を5分動かせない(cannotMove)なら、開始も終了も変えない", async () => {
  const { timeFields, state } = fakeTimeFields(600, 605);
  await toggleStartShiftKeepingEnd({ timeFields });
  assert.deepEqual(state.selects, []);
  assert.equal(state.start, 600);
  assert.equal(state.end, 605);
});

test("toggleStartShiftKeepingEnd: 開始を変えられなかったら、終了も変えない", async () => {
  const { timeFields, state } = fakeTimeFields(600, 630);
  timeFields.setIfUnchangedFrom = async (_expected, field) => {
    state.selects.push(field);
    return false;
  };
  await toggleStartShiftKeepingEnd({ timeFields });
  assert.deepEqual(state.selects, ["start"]);
});

test("toggleStartShiftKeepingEnd: 終了を戻せなかったら、開始は戻さずそのままにする", async () => {
  const { timeFields, state } = fakeTimeFields(600, 630);
  const original = timeFields.setIfUnchangedFrom;
  timeFields.setIfUnchangedFrom = (expected, field, time) =>
    field === "end" ? Promise.resolve(false) : original(expected, field, time);
  await toggleStartShiftKeepingEnd({ timeFields });
  assert.equal(state.start, 605);
  assert.equal(state.end, 635);
});
