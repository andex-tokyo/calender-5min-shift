import test from "node:test";
import assert from "node:assert/strict";
import { MinuteOfDay } from "../../../../src/domain/minuteOfDay.ts";
import { IcalTime } from "../../../../src/adapters/googleCalendar/timeFormats/icalTime.ts";

test("from: Google の項目の data-ical の形にする", () => {
  assert.equal(IcalTime.from(MinuteOfDay.of(9 * 60 + 30)), "T093000");
  assert.equal(IcalTime.from(MinuteOfDay.of(1265)), "T210500");
});

test("from: 一日の最初と最後の分も、ゼロ埋めした6桁で書く", () => {
  assert.equal(IcalTime.from(MinuteOfDay.of(0)), "T000000");
  assert.equal(IcalTime.from(MinuteOfDay.of(1439)), "T235900");
});

test("parse: data-ical から時刻を読む。形が違う・範囲外なら null", () => {
  assert.equal(IcalTime.parse("T093000")?.minutes, 570);
  assert.equal(IcalTime.parse("T000000")?.minutes, 0);
  assert.equal(IcalTime.parse("T250000"), null);
  assert.equal(IcalTime.parse("abc"), null);
  assert.equal(IcalTime.parse(undefined), null);
});

test("parse: 時と分の範囲の境界値", () => {
  assert.equal(IcalTime.parse("T235900")?.minutes, 1439);
  assert.equal(IcalTime.parse("T236000"), null);
  assert.equal(IcalTime.parse("T240000"), null);
});

test("parse: null なら null", () => {
  assert.equal(IcalTime.parse(null), null);
});
