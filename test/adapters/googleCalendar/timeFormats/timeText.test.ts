import test from "node:test";
import assert from "node:assert/strict";
import { MinuteOfDay } from "../../../../src/domain/minuteOfDay.ts";
import { TimeText } from "../../../../src/adapters/googleCalendar/timeFormats/timeText.ts";

test("time: 画面の文字から時刻を読む", () => {
  assert.equal(TimeText.of("午前12:00").time?.minutes, 0);
  assert.equal(TimeText.of("午後12:00").time?.minutes, 720);
  assert.equal(TimeText.of("午後 1:30").time?.minutes, 810);
  assert.equal(TimeText.of("午前9:05").time?.minutes, 545);
  assert.equal(TimeText.of("12:05am").time?.minutes, 5);
  assert.equal(TimeText.of("9:05am").time?.minutes, 545);
  assert.equal(TimeText.of("1:30 PM").time?.minutes, 810);
  assert.equal(TimeText.of("21:05").time?.minutes, 1265);
});

test("time: 時刻を含まない文字なら null", () => {
  assert.equal(TimeText.of("終日").time, null);
  assert.equal(TimeText.of("").time, null);
});

test("of: null や undefined は空の文字として扱い、時刻は null で、format は 24 時間表記", () => {
  const m = MinuteOfDay.of(13 * 60 + 35);
  for (const text of [null, undefined]) {
    assert.equal(TimeText.of(text).time, null, String(text));
    assert.equal(TimeText.of(text).format(m), "13:35", String(text));
  }
});

test("time: 範囲内の境界値は解析できる", () => {
  assert.equal(TimeText.of("0:00").time?.minutes, 0);
  assert.equal(TimeText.of("23:59").time?.minutes, 1439);
  assert.equal(TimeText.of("午前0:00").time?.minutes, 0);
  assert.equal(TimeText.of("午後0:30").time?.minutes, 750);
  assert.equal(TimeText.of("午後11:59").time?.minutes, 1439);
  assert.equal(TimeText.of("12:59 PM").time?.minutes, 779);
  assert.equal(TimeText.of("11:59pm").time?.minutes, 1439);
});

test("time: 分が 60 以上なら null", () => {
  assert.equal(TimeText.of("10:60").time, null);
  assert.equal(TimeText.of("午後1:60").time, null);
  assert.equal(TimeText.of("1:75 PM").time, null);
});

test("time: 表記ごとの時の範囲を外れたら null", () => {
  assert.equal(TimeText.of("24:00").time, null);
  assert.equal(TimeText.of("午後13:00").time, null);
  assert.equal(TimeText.of("午前24:00").time, null);
  assert.equal(TimeText.of("13:00 PM").time, null);
  assert.equal(TimeText.of("0:30am").time, null);
});

test("time: 桁が多い入力の一部を時刻として拾わない", () => {
  assert.equal(TimeText.of("112:00").time, null);
  assert.equal(TimeText.of("10:300").time, null);
});

test("format: 元の文字と同じ表記で書く。時刻が読めない文字なら 24 時間表記", () => {
  const m = MinuteOfDay.of(13 * 60 + 35);
  assert.equal(TimeText.of("午後1:30").format(m), "午後1:35");
  assert.equal(TimeText.of("午後1:30（30 分）").format(m), "午後1:35");
  assert.equal(TimeText.of("21:05").format(m), "13:35");
  assert.equal(TimeText.of("1:30PM").format(m), "1:35PM");
  assert.equal(TimeText.of("1:30 pm").format(m), "1:35 pm");
  assert.equal(TimeText.of("1:30 pm (30 mins)").format(m), "1:35 pm");
  assert.equal(TimeText.of("終日").format(m), "13:35");
  assert.equal(TimeText.of("").format(m), "13:35");
});

test("format: 12 時間表記の境目と、24 時間表記のゼロ埋め", () => {
  const m = MinuteOfDay.of(13 * 60 + 35);
  assert.equal(TimeText.of("午前9:00").format(m), "午後1:35");
  assert.equal(TimeText.of("9:00AM").format(m), "1:35PM");
  assert.equal(TimeText.of("9:00 am").format(m), "1:35 pm");
  assert.equal(TimeText.of("09:00").format(m), "13:35");
  assert.equal(TimeText.of("午前9:00").format(MinuteOfDay.of(0)), "午前12:00");
  assert.equal(TimeText.of("午前9:00").format(MinuteOfDay.of(725)), "午後12:05");
  assert.equal(TimeText.of("9:00 AM").format(MinuteOfDay.of(545)), "9:05 AM");
  assert.equal(TimeText.of("09:00").format(MinuteOfDay.of(545)), "09:05");
});

test("format: 英語の 12 時間表記では 0:00 は 12:00 am、12:00 は 12:00 pm で、元の文字の大小と空白に合わせる", () => {
  assert.equal(TimeText.of("9:00 am").format(MinuteOfDay.of(0)), "12:00 am");
  assert.equal(TimeText.of("9:00 am").format(MinuteOfDay.of(720)), "12:00 pm");
  assert.equal(TimeText.of("9:00AM").format(MinuteOfDay.of(0)), "12:00AM");
  assert.equal(TimeText.of("9:00AM").format(MinuteOfDay.of(720)), "12:00PM");
});

test("replaceTime: 最初の時刻を同じ表記で置き換え、他の文字は残す", () => {
  const t = MinuteOfDay.of(750);
  assert.equal(TimeText.of("午後12:35（30 分）").replaceTime(t), "午後12:30（30 分）");
  assert.equal(TimeText.of("9:30 AM").replaceTime(MinuteOfDay.of(575)), "9:35 AM");
  assert.equal(TimeText.of("12:35pm (30 mins)").replaceTime(t), "12:30pm (30 mins)");
  assert.equal(TimeText.of("abc").replaceTime(t), "abc");
});

test("replaceTime: 時刻が2つある文字では、最初の時刻だけを置き換える", () => {
  assert.equal(TimeText.of("10:00〜10:30").replaceTime(MinuteOfDay.of(605)), "10:05〜10:30");
});

test("replaceTime: am/pm の無い表記では、時刻のあとの空白を残す", () => {
  assert.equal(TimeText.of("10:00 - 10:30").replaceTime(MinuteOfDay.of(605)), "10:05 - 10:30");
  assert.equal(TimeText.of("12:35 (30 mins)").replaceTime(MinuteOfDay.of(750)), "12:30 (30 mins)");
});
