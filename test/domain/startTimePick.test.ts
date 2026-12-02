import test from "node:test";
import assert from "node:assert/strict";
import { MinuteOfDay } from "../../src/domain/minuteOfDay.ts";
import { TimeRange } from "../../src/domain/timeRange.ts";
import {
  EndChangedByUser,
  LengthKept,
  NotApplied,
  StartTimePick,
  type EndFix,
  type ObservedStartChange,
} from "../../src/domain/startTimePick.ts";

const t = (minutes: number): MinuteOfDay => MinuteOfDay.of(minutes);
const rangeOf = (start: number, end: number): TimeRange => TimeRange.of(t(start), t(end));
const keep: EndFix = "keep";
const fixTo = (end: number): EndFix => t(end);

// before の範囲で newStart を選び、画面が afterChange になったときの状態。
const observe = (before: TimeRange, newStart: number, afterChange: TimeRange): ObservedStartChange =>
  StartTimePick.of(before, t(newStart)).observe(afterChange);

const endFixOf = (before: TimeRange, newStart: number, afterChange: TimeRange): EndFix =>
  observe(before, newStart, afterChange).endFix();

test("observe: 選んだ開始がまだ画面に出ていなければ NotApplied", () => {
  const observed = observe(rangeOf(515, 540), 510, rangeOf(515, 535));
  assert.ok(observed instanceof NotApplied);
  assert.equal(observed.endFix(), keep);
});

test("observe: 同じ開始を選び直しただけなら NotApplied", () => {
  const observed = observe(rangeOf(515, 540), 515, rangeOf(515, 540));
  assert.ok(observed instanceof NotApplied);
  assert.equal(observed.endFix(), keep);
});

test("observe: 長さが保たれていなければ、利用者が終了も変えたので EndChangedByUser", () => {
  const observed = observe(rangeOf(515, 540), 510, rangeOf(510, 600));
  assert.ok(observed instanceof EndChangedByUser);
  assert.equal(observed.endFix(), keep);
});

test("observe: Google が長さを保って終了も動かしたなら LengthKept", () => {
  assert.ok(observe(rangeOf(515, 540), 510, rangeOf(510, 535)) instanceof LengthKept);
});

test("endFix 手動: 8:35〜9:00 で 8:30 を選ぶと、Google が動かした 8:55 を 9:00 に戻す", () => {
  assert.deepEqual(endFixOf(rangeOf(515, 540), 510, rangeOf(510, 535)), fixTo(540));
});

test("endFix 自動: 12:00〜12:30 で 12:20 を選ぶと、Google が動かした 12:50 を 12:45 にする", () => {
  assert.deepEqual(endFixOf(rangeOf(720, 750), 740, rangeOf(740, 770)), fixTo(765));
});

test("endFix: ずらしの有無が前後で同じなら keep", () => {
  assert.deepEqual(endFixOf(rangeOf(725, 750), 740, rangeOf(740, 765)), keep);
  assert.deepEqual(endFixOf(rangeOf(540, 600), 570, rangeOf(570, 630)), keep);
});

test("endFix: 直すと終了が開始より後でなくなるなら keep", () => {
  assert.deepEqual(endFixOf(rangeOf(720, 725), 740, rangeOf(740, 745)), keep);
});

test("endFix: 直すと終了が開始の1分後になるなら、その時刻に直す", () => {
  assert.deepEqual(endFixOf(rangeOf(720, 726), 740, rangeOf(740, 746)), fixTo(741));
});

// 日付をまたぐと、Google は終了日を開始の日に戻さないので直さない(2026-12-02 実機で確認)。
test("endFix: 直すと終了が日付を越える、または Google が翌日に送った終了を戻すことになるなら keep", () => {
  assert.deepEqual(endFixOf(rangeOf(605, 1425), 615, rangeOf(615, 1435)), keep);
  assert.deepEqual(endFixOf(rangeOf(1320, 1435), 1325, rangeOf(1325, 0)), keep);
});
