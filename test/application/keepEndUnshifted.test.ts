import test from "node:test";
import assert from "node:assert/strict";
import { keepEndUnshifted } from "../../src/application/keepEndUnshifted.ts";
import { eventTimeOf, fakeTimeFields, pickOf, t, unreadableTimeFields } from "../support/fakeTimeFields.ts";

test("keepEndUnshifted: 10:00〜10:30 から 11:05 を選ぶと 11:05〜11:30 になる", async () => {
  const { timeFields, state } = fakeTimeFields(665, 695);
  await keepEndUnshifted({ timeFields, startTimePick: pickOf([600, 630], 665) });
  assert.equal(state.start, 665);
  assert.equal(state.end, 690);
});

test("keepEndUnshifted: 8:35〜9:00 から 8:30 を選ぶと 8:30〜9:00 になる", async () => {
  const { timeFields, state } = fakeTimeFields(510, 535);
  await keepEndUnshifted({ timeFields, startTimePick: pickOf([515, 540], 510) });
  assert.equal(state.start, 510);
  assert.equal(state.end, 540);
});

test("keepEndUnshifted: 選んだ開始が画面に出ていなければ、終了を変えない", async () => {
  const { timeFields, state } = fakeTimeFields(600, 630);
  await keepEndUnshifted({ timeFields, startTimePick: pickOf([600, 630], 665) });
  assert.deepEqual(state.sets, []);
  assert.equal(state.end, 630);
});

test("keepEndUnshifted: 選んだ開始が画面に出るのを readAfterStartShows で待つ", async () => {
  const { timeFields, state } = fakeTimeFields(665, 695);
  await keepEndUnshifted({ timeFields, startTimePick: pickOf([600, 630], 665) });
  assert.deepEqual(state.awaitedStarts, [t(665)]);
});

test("keepEndUnshifted: 終了は、待ったあとに読んだ範囲から変わっていないときだけ変えるよう setIfUnchangedFrom に頼む", async () => {
  const { timeFields, state } = fakeTimeFields(665, 695);
  await keepEndUnshifted({ timeFields, startTimePick: pickOf([600, 630], 665) });
  assert.deepEqual(state.sets, [{ expected: eventTimeOf(665, 695), field: "end", time: t(690) }]);
});

test("keepEndUnshifted: 待ったあとに時刻が読めなければ、終了を変えない", async () => {
  const { timeFields, selects } = unreadableTimeFields();
  await keepEndUnshifted({ timeFields, startTimePick: pickOf([600, 630], 665) });
  assert.deepEqual(selects, []);
});
