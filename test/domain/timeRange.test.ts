import test from "node:test";
import assert from "node:assert/strict";
import { MinuteOfDay } from "../../src/domain/minuteOfDay.ts";
import { TimeRange, type MoveResult } from "../../src/domain/timeRange.ts";

const t = (minutes: number): MinuteOfDay => MinuteOfDay.of(minutes);
const rangeOf = (start: number, end: number): TimeRange => TimeRange.of(t(start), t(end));
const moved = (start: number, endMovedByGoogle: number): MoveResult => rangeOf(start, endMovedByGoogle);
const cannotMove: MoveResult = "cannotMove";

test("isShifted: 開始の分が 05/20/35/50 なら真", () => {
  for (const start of [5, 20, 35, 50, 725]) {
    assert.equal(rangeOf(start, 1000).isShifted(), true, String(start));
  }
  for (const start of [0, 15, 30, 45, 720, 512]) {
    assert.equal(rangeOf(start, 1000).isShifted(), false, String(start));
  }
});

test("shiftOnToggle: ずらし済みなら earlier(戻す)、それ以外は later(ずらす)", () => {
  assert.equal(rangeOf(515, 540).shiftOnToggle(), "earlier");
  assert.equal(rangeOf(510, 540).shiftOnToggle(), "later");
  assert.equal(rangeOf(512, 540).shiftOnToggle(), "later");
});

test("toggleShift: ずらし済みなら5分戻し、それ以外は5分ずらす", () => {
  assert.deepEqual(rangeOf(515, 540).toggleShift(), moved(510, 535));
  assert.deepEqual(rangeOf(510, 540).toggleShift(), moved(515, 545));
});

test("moveStart: 開始を5分動かし、Google が長さを保って終了も動かしたあとの時間を返す", () => {
  assert.deepEqual(rangeOf(600, 630).moveStart("later"), moved(605, 635));
  assert.deepEqual(rangeOf(515, 540).moveStart("earlier"), moved(510, 535));
});

// 日付をまたぐと、Google は終了日を開始の日に戻さないので、終了を元の時刻に選び直すと24時間ずれる(2026-12-02 実機で確認)。
test("moveStart: Google が終了を翌日に送る・もともと日付をまたいでいるなら cannotMove", () => {
  assert.deepEqual(rangeOf(1380, 1435).moveStart("later"), cannotMove);
  assert.deepEqual(rangeOf(1380, 1438).moveStart("later"), cannotMove);
  assert.deepEqual(rangeOf(1380, 30).moveStart("later"), cannotMove);
  assert.deepEqual(rangeOf(1415, 0).moveStart("earlier"), cannotMove);
  assert.deepEqual(rangeOf(1380, 1434).moveStart("later"), moved(1385, 1439));
});

test("moveStart: 0時より前・日付をまたぐ・終了以降になるなら cannotMove", () => {
  assert.deepEqual(rangeOf(2, 30).moveStart("earlier"), cannotMove);
  assert.deepEqual(rangeOf(1435, 1439).moveStart("later"), cannotMove);
  assert.deepEqual(rangeOf(600, 605).moveStart("later"), cannotMove);
});

test("moveStart: ちょうど 0:00 になる・終了の1分前になるなら動かせる", () => {
  assert.deepEqual(rangeOf(5, 30).moveStart("earlier"), moved(0, 25));
  assert.deepEqual(rangeOf(600, 606).moveStart("later"), moved(605, 611));
});

test("canAutoShift: 開始が Google の区切り(00/15/30/45)で、5分ずらせるときだけ", () => {
  for (const start of [600, 615, 630, 645]) {
    assert.equal(rangeOf(start, 660).canAutoShift(), true, String(start));
  }
  assert.equal(rangeOf(605, 660).canAutoShift(), false);
  assert.equal(rangeOf(600, 600).canAutoShift(), false);
  assert.equal(rangeOf(600, 605).canAutoShift(), false);
  assert.equal(rangeOf(600, 606).canAutoShift(), true);
});

test("equals: 開始と終了が同じなら等しい", () => {
  assert.equal(rangeOf(600, 630).equals(rangeOf(600, 630)), true);
  assert.equal(rangeOf(600, 630).equals(rangeOf(600, 660)), false);
  assert.equal(rangeOf(600, 630).equals(rangeOf(605, 630)), false);
});

test("endIsNotAfterStart: 終了の時刻が開始以前(日付をまたぐ・長さ0)なら真", () => {
  assert.equal(rangeOf(1380, 30).endIsNotAfterStart(), true);
  assert.equal(rangeOf(600, 600).endIsNotAfterStart(), true);
  assert.equal(rangeOf(600, 601).endIsNotAfterStart(), false);
  assert.equal(rangeOf(1380, 1439).endIsNotAfterStart(), false);
});
