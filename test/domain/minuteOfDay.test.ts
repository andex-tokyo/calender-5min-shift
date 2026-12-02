import test from "node:test";
import assert from "node:assert/strict";
import { MinuteOfDay } from "../../src/domain/minuteOfDay.ts";

test("of: 0〜1439 の整数だけ通し、同じ分ならいつも同じ値(=== で比べられる)", () => {
  assert.equal(MinuteOfDay.of(605).minutes, 605);
  assert.equal(MinuteOfDay.of(605), MinuteOfDay.of(605));
  assert.equal(MinuteOfDay.of(0).minutes, 0);
  assert.equal(MinuteOfDay.of(1439).minutes, 1439);
});

test("of: 整数でない・範囲外は RangeError", () => {
  const rangeError = { name: "RangeError", message: /MinuteOfDay must be an integer in 0\.\.1439/ };
  for (const minutes of [755.5, -1, 1440, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.throws(() => MinuteOfDay.of(minutes), rangeError, String(minutes));
  }
});

test("hour・minute・toString", () => {
  const time = MinuteOfDay.of(605);
  assert.equal(time.hour, 10);
  assert.equal(time.minute, 5);
  assert.equal(time.toString(), "10:05");
  assert.equal(MinuteOfDay.of(615).toString(), "10:15");
  assert.equal(MinuteOfDay.of(0).toString(), "0:00");
});

test("plusWithinDay: 同じ日に収まらなければ outOfDay", () => {
  assert.equal(MinuteOfDay.of(600).plusWithinDay(5), MinuteOfDay.of(605));
  assert.equal(MinuteOfDay.of(1435).plusWithinDay(5), "outOfDay");
  assert.equal(MinuteOfDay.of(2).plusWithinDay(-5), "outOfDay");
});

test("plusWithinDay: ちょうど 0:00・23:59 になるなら同じ日に収まる", () => {
  assert.equal(MinuteOfDay.of(5).plusWithinDay(-5), MinuteOfDay.of(0));
  assert.equal(MinuteOfDay.of(1434).plusWithinDay(5), MinuteOfDay.of(1439));
});

test("plusAcrossDays: 前の日・次の日にまたいだら 0〜1439 に折り返す", () => {
  assert.equal(MinuteOfDay.of(1435).plusAcrossDays(5), MinuteOfDay.of(0));
  assert.equal(MinuteOfDay.of(1435).plusAcrossDays(10), MinuteOfDay.of(5));
  assert.equal(MinuteOfDay.of(0).plusAcrossDays(-5), MinuteOfDay.of(1435));
  assert.equal(MinuteOfDay.of(0).plusAcrossDays(1440 * 2 + 5), MinuteOfDay.of(5));
});

test("plusAcrossDays: 整数でない分を足すと RangeError", () => {
  assert.throws(() => MinuteOfDay.of(0).plusAcrossDays(0.5), RangeError);
});

test("isBefore: 相手より前のときだけ真", () => {
  assert.equal(MinuteOfDay.of(600).isBefore(MinuteOfDay.of(605)), true);
  assert.equal(MinuteOfDay.of(605).isBefore(MinuteOfDay.of(605)), false);
  assert.equal(MinuteOfDay.of(610).isBefore(MinuteOfDay.of(605)), false);
});

test("minutesUntilNext: 相手のほうが前なら翌日の相手までの分。同じなら 0", () => {
  assert.equal(MinuteOfDay.of(600).minutesUntilNext(MinuteOfDay.of(630)), 30);
  assert.equal(MinuteOfDay.of(1430).minutesUntilNext(MinuteOfDay.of(10)), 20);
  assert.equal(MinuteOfDay.of(605).minutesUntilNext(MinuteOfDay.of(605)), 0);
});
