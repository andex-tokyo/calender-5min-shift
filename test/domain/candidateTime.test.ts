import test from "node:test";
import assert from "node:assert/strict";
import { MinuteOfDay } from "../../src/domain/minuteOfDay.ts";
import { candidateEndTime, candidateStartTime } from "../../src/domain/candidateTime.ts";

const t = (minutes: number): MinuteOfDay => MinuteOfDay.of(minutes);

test("candidateStartTime: 開始の候補を選んだときの開始は+5分。日付をまたぐなら nextDay", () => {
  assert.deepEqual(candidateStartTime(t(600)), t(605));
  assert.deepEqual(candidateStartTime(t(1430)), t(1435));
  assert.deepEqual(candidateStartTime(t(1435)), "nextDay");
});

// 実機(2026-11-27): Google は終了の候補を開始から15分おきに作る。開始 12:05 なら 12:20, 12:35… と区切りから5分ずれる。
test("candidateEndTime: 表示の終了の5分前の時刻と、開始からその時刻までの長さ(分)にする", () => {
  const start = t(725);
  assert.deepEqual(candidateEndTime(t(755), start), { end: t(750), duration: 25 });
  assert.deepEqual(candidateEndTime(t(125), start), { end: t(120), duration: 835 });
});

test("candidateEndTime: 5分前にすると日付を前にまたぐなら、前の日の時刻にする", () => {
  assert.deepEqual(candidateEndTime(t(0), t(725)), { end: t(1435), duration: 710 });
});

test("candidateEndTime: 長さが0分以下になるなら hidden", () => {
  assert.deepEqual(candidateEndTime(t(725), t(725)), "hidden");
  assert.deepEqual(candidateEndTime(t(730), t(725)), "hidden");
});
