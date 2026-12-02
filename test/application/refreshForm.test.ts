import test from "node:test";
import assert from "node:assert/strict";
import { refreshManualForm } from "../../src/application/refreshManualForm.ts";
import { refreshAutoForm } from "../../src/application/refreshAutoForm.ts";
import type { RefreshForm } from "../../src/application/ports/useCases.ts";
import type {
  EndFieldDropdown,
  FormParts,
  ShiftButton,
  StartFieldDropdown,
  TimeFields,
} from "../../src/application/ports/external.ts";
import { fakeTimeFields, unreadableTimeFields } from "../support/fakeTimeFields.ts";

// 部品への呼び出しを記録する。ボタンに渡された onClick も残す。
const recordParts = () => {
  const calls: string[] = [];
  const onClicks: (() => void)[] = [];
  const button: ShiftButton = {
    show: (direction, onClick) => {
      calls.push(`button.show:${direction}`);
      onClicks.push(onClick);
    },
    hide: () => calls.push("button.hide"),
  };
  const startDropdown: StartFieldDropdown = {
    mark: () => calls.push("startDropdown.mark"),
    restore: () => calls.push("startDropdown.restore"),
  };
  const endDropdown: EndFieldDropdown = {
    markForShiftedStart: (start) => calls.push(`endDropdown.mark:${start}`),
    restore: () => calls.push("endDropdown.restore"),
  };
  return { calls, onClicks, button, startDropdown, endDropdown };
};

const applyWith = (refresh: RefreshForm, timeFields: TimeFields, isNewEvent: boolean) => {
  const { onClicks, ...recorded } = recordParts();
  const parts: FormParts = { ...recorded, timeFields, isNewEvent };
  const shifted: TimeFields[] = [];
  refresh({ findFormParts: () => parts, shiftStart: (timeFields) => shifted.push(timeFields) });
  return { calls: recorded.calls, onClicks, parts, shifted };
};

const apply = (refresh: RefreshForm, start: number, end: number, isNewEvent: boolean) => {
  const { calls, shifted } = applyWith(refresh, fakeTimeFields(start, end).timeFields, isNewEvent);
  return { calls, shifts: shifted.length };
};

test("refreshManualForm: 開始のドロップダウンを戻してボタンを出し、自分ではずらさない", () => {
  assert.deepEqual(apply(refreshManualForm, 600, 630, true), {
    calls: ["endDropdown.restore", "startDropdown.restore", "button.show:later"],
    shifts: 0,
  });
});

test("refreshManualForm: 開始がずらし済みなら、ボタンは戻す向きで、終了のドロップダウンは実際の長さにする", () => {
  assert.deepEqual(apply(refreshManualForm, 605, 630, false), {
    calls: ["endDropdown.mark:10:05", "startDropdown.restore", "button.show:earlier"],
    shifts: 0,
  });
});

test("refreshAutoForm: ボタンを隠して開始のドロップダウンに印を付け、新しい予定で開始がずらせるなら1回ずらす", () => {
  assert.deepEqual(apply(refreshAutoForm, 600, 630, true), {
    calls: ["endDropdown.restore", "button.hide", "startDropdown.mark"],
    shifts: 1,
  });
});

test("refreshAutoForm: ずらすときは、見つけたフォームの時刻の欄を渡す", () => {
  const { parts, shifted } = applyWith(refreshAutoForm, fakeTimeFields(600, 630).timeFields, true);
  assert.equal(shifted.length, 1);
  assert.equal(shifted[0], parts.timeFields);
});

test("refreshAutoForm: 新しい予定で開始がずらし済みなら、終了のドロップダウンを実際の長さにし、ずらさない", () => {
  const { calls, shifts } = apply(refreshAutoForm, 605, 630, true);
  assert.ok(calls.includes("endDropdown.mark:10:05"), calls.join(","));
  assert.equal(shifts, 0);
});

test("refreshAutoForm: 既存の予定や、開始がずらせない予定ではずらさない", () => {
  assert.equal(apply(refreshAutoForm, 600, 630, false).shifts, 0);
  assert.equal(apply(refreshAutoForm, 605, 630, true).shifts, 0);
  assert.equal(apply(refreshAutoForm, 600, 605, true).shifts, 0);
});

test("refreshManualForm: ボタンを押すと、見つけたフォームの時刻の欄で1回ずらす", () => {
  const { onClicks, parts, shifted } = applyWith(refreshManualForm, fakeTimeFields(600, 630).timeFields, true);
  assert.equal(onClicks.length, 1);
  onClicks[0]!();
  assert.equal(shifted.length, 1);
  assert.equal(shifted[0], parts.timeFields);
});

test("refreshManualForm: 時刻が読めなければ、ドロップダウンを戻して、ずらす向きのボタンを出す", () => {
  const { calls, shifted } = applyWith(refreshManualForm, unreadableTimeFields().timeFields, true);
  assert.deepEqual(calls, ["endDropdown.restore", "startDropdown.restore", "button.show:later"]);
  assert.equal(shifted.length, 0);
});

test("refreshAutoForm: 時刻が読めなければ、ボタンを隠して印を付けるだけで、新しい予定でもずらさない", () => {
  const { calls, shifted } = applyWith(refreshAutoForm, unreadableTimeFields().timeFields, true);
  assert.deepEqual(calls, ["endDropdown.restore", "button.hide", "startDropdown.mark"]);
  assert.equal(shifted.length, 0);
});

test("refreshManualForm・refreshAutoForm: 予定のフォームが見つからなければ何もしない", () => {
  for (const refresh of [refreshManualForm, refreshAutoForm]) {
    let shifts = 0;
    assert.doesNotThrow(() =>
      refresh({ findFormParts: () => null, shiftStart: () => (shifts += 1) }),
    );
    assert.equal(shifts, 0);
  }
});
