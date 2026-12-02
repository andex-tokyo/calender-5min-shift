import test from "node:test";
import assert from "node:assert/strict";
import { TimeRange } from "../../../src/domain/timeRange.ts";
import { toggleStartShiftKeepingEnd } from "../../../src/application/toggleStartShiftKeepingEnd.ts";
import { detectEventEditPage, type EventForm, type Page } from "../../../src/adapters/googleCalendar/form/eventForm.ts";
import { createUnparsedReporter, timeFieldsFrom, sameEventFormResolverFor } from "../../../src/adapters/googleCalendar/timeFields.ts";
import { after, asDocument, asForm, captureWarnings, fakeDetectScene, fakeForm, fakeGoogleForm } from "../../support/fakeCalendar.ts";
import { MinuteOfDay } from "../../../src/domain/minuteOfDay.ts";
import { sleep } from "../../../src/adapters/googleCalendar/form/sleep.ts";

const eventTimeOf = (start: number, end: number) => TimeRange.of(MinuteOfDay.of(start), MinuteOfDay.of(end));

test("sameEventFormResolverFor: root も URL も同じ予定のフォームがあれば、それを返す", () => {
  const doc = fakeDetectScene();
  const location = { pathname: "/calendar/u/0/r/eventedit/abc" };
  const form = detectEventEditPage(doc, location);
  assert.ok(form);
  assert.equal(sameEventFormResolverFor(form, { doc, location })()?.root, form.root);
});

test("sameEventFormResolverFor: 同じ予定のフォームでなくなっていたら null を返し、debug ログを出す", (c) => {
  // detectAgain が返すフォームと URL を、ケースごとに差し替えた偽物で判定表を作る。
  const formWith = (root: unknown, detectAgain: () => EventForm | null): EventForm =>
    asForm({ root, detectAgain });
  const cases: { name: string; arrange: () => { form: EventForm; page: Page; afterStart: () => void } }[] = [
    {
      name: "フォームが見つからない",
      arrange: () => ({
        form: formWith({ isConnected: true }, () => null),
        page: { doc: asDocument({}), location: { pathname: "/r/eventedit/abc" } },
        afterStart: () => {},
      }),
    },
    {
      name: "別の root",
      arrange: () => ({
        form: formWith({ isConnected: true }, () => formWith({ isConnected: true }, () => null)),
        page: { doc: asDocument({}), location: { pathname: "/r/eventedit/abc" } },
        afterStart: () => {},
      }),
    },
    {
      name: "root が画面から外れた",
      arrange: () => {
        const root = { isConnected: true };
        const form: EventForm = formWith(root, () => form);
        return {
          form,
          page: { doc: asDocument({}), location: { pathname: "/r/eventedit/abc" } },
          afterStart: () => {
            root.isConnected = false;
          },
        };
      },
    },
    {
      name: "URL が替わった",
      arrange: () => {
        const location = { pathname: "/r/eventedit/abc" };
        const form: EventForm = formWith({ isConnected: true }, () => form);
        return {
          form,
          page: { doc: asDocument({}), location },
          afterStart: () => {
            location.pathname = "/r/eventedit/other";
          },
        };
      },
    },
  ];
  for (const { name, arrange } of cases) {
    const debug = c.mock.method(console, "debug", () => {});
    const { form, page, afterStart } = arrange();
    const resolve = sameEventFormResolverFor(form, page);
    afterStart();
    assert.equal(resolve(), null, name);
    assert.deepEqual(
      debug.mock.calls.map((call) => call.arguments),
      [["[shift5min] original event form is gone; aborted"]],
      name,
    );
    debug.mock.restore();
  }
});

test("timeFieldsFrom.read: フォームが無ければ unreadable で、ログは出さない", async () => {
  const { result, logs } = await captureWarnings(() => timeFieldsFrom(() => null, sleep, createUnparsedReporter()).read());
  assert.equal(result, "unreadable");
  assert.deepEqual(logs, []);
});

test("timeFieldsFrom.read: 読めれば TimeRange", () => {
  const { form } = fakeGoogleForm(600, 630);
  assert.deepEqual(timeFieldsFrom(() => form).read(), TimeRange.of(MinuteOfDay.of(600), MinuteOfDay.of(630)));
});

test("timeFieldsFrom.read: 時刻が読めなければ unreadable を返し、元の文字で console.warn を出す。同じ文字では続けて出さない", async () => {
  const { form: unreadable, texts } = fakeForm({ start: "10:00", end: "終日" });
  const timeFields = timeFieldsFrom(() => unreadable, sleep, createUnparsedReporter());
  const { result, logs } = await captureWarnings(() => [timeFields.read(), timeFields.read()]);
  assert.deepEqual(result, ["unreadable", "unreadable"]);
  assert.deepEqual(logs, [["[shift5min] time not parsed:", "10:00 - 終日"]]);
  texts.end = "未定";
  const { logs: next } = await captureWarnings(() => timeFields.read());
  assert.deepEqual(next, [["[shift5min] time not parsed:", "10:00 - 未定"]]);
});

test("timeFieldsFrom.read: 開始の時刻が読めなくても unreadable を返し、元の文字を報告する", () => {
  const { form } = fakeForm({ start: "終日", end: "10:30" });
  const reported: string[] = [];
  assert.equal(timeFieldsFrom(() => form, sleep, (text) => reported.push(text)).read(), "unreadable");
  assert.deepEqual(reported, ["終日 - 10:30"]);
});

test("createUnparsedReporter: 文字が A→B→A と替われば、替わるたびに console.warn を出す", (c) => {
  const warn = c.mock.method(console, "warn", () => {});
  const report = createUnparsedReporter();
  report("A");
  report("B");
  report("A");
  assert.deepEqual(
    warn.mock.calls.map((call) => call.arguments),
    [
      ["[shift5min] time not parsed:", "A"],
      ["[shift5min] time not parsed:", "B"],
      ["[shift5min] time not parsed:", "A"],
    ],
  );
});

test("timeFieldsFrom.setIfUnchangedFrom: 画面の時刻が expected と違えば項目を足さずに false を返し、debug ログを出す", async (c) => {
  const debug = c.mock.method(console, "debug", () => {});
  const { form, calls } = fakeForm();
  const timeFields = timeFieldsFrom(() => form);
  assert.equal(await timeFields.setIfUnchangedFrom(eventTimeOf(600, 660), "start", MinuteOfDay.of(605)), false);
  assert.deepEqual(calls.appended, []);
  assert.deepEqual(calls.clicked, []);
  assert.deepEqual(debug.mock.calls[0]?.arguments, [
    "[shift5min] times were changed outside this operation; skipped",
  ]);
});

test("timeFieldsFrom.setIfUnchangedFrom: 画面の時刻が expected のままなら選び、画面への反映を待ってから true を返す", async () => {
  const { form, calls, texts } = fakeForm();
  const waited: number[] = [];
  const ok = await timeFieldsFrom(() => form, async (ms) => {
    waited.push(ms);
    texts.start = "10:05";
  }).setIfUnchangedFrom(eventTimeOf(600, 630), "start", MinuteOfDay.of(605));
  assert.equal(ok, true);
  assert.equal(calls.appended.length, 1);
  assert.deepEqual(waited, [100]);
});

test("timeFieldsFrom.setIfUnchangedFrom: 選んだ時刻が画面に出るまで3回まで選び直し、出なければ false", async (c) => {
  c.mock.method(console, "debug", () => {});
  // 選んだ待ちの attempt 回目に、Google が開始を 10:05 にしたことにする。null なら最後まで反映しない。
  const applyStartAt = (texts: { start: string }, attempt: number | null) => {
    let waits = 0;
    return async (): Promise<void> => {
      waits += 1;
      if (waits === attempt) {
        texts.start = "10:05";
      }
    };
  };
  const cases: { appliedAt: number | null; ok: boolean; appended: number }[] = [
    { appliedAt: 1, ok: true, appended: 1 },
    { appliedAt: 2, ok: true, appended: 2 },
    { appliedAt: 3, ok: true, appended: 3 },
    { appliedAt: null, ok: false, appended: 3 },
  ];
  for (const { appliedAt, ok, appended } of cases) {
    const { form, calls, texts } = fakeForm();
    const result = await timeFieldsFrom(() => form, applyStartAt(texts, appliedAt)).setIfUnchangedFrom(
      eventTimeOf(600, 630),
      "start",
      MinuteOfDay.of(605),
    );
    assert.equal(result, ok, `appliedAt=${appliedAt}`);
    assert.equal(calls.appended.length, appended, `appliedAt=${appliedAt}`);
  }
});

test("timeFieldsFrom.setIfUnchangedFrom: 終了を選ぶときは、終了の文字の表記で項目を作り、終了が画面に出たら true", async () => {
  const { form, calls, texts } = fakeForm();
  const ok = await timeFieldsFrom(() => form, async () => {
    texts.end = "10:40";
  }).setIfUnchangedFrom(eventTimeOf(600, 630), "end", MinuteOfDay.of(640));
  assert.equal(ok, true);
  assert.equal(calls.appended.length, 1);
  assert.equal(calls.appended[0].dataset.ical, "T104000");
  assert.equal(calls.appended[0].textContent, "10:40");
});

test("timeFieldsFrom.setIfUnchangedFrom: 1回目が反映されず、2回目の前に画面の時刻が外から変わったら、2回目は足さずに false", async (c) => {
  c.mock.method(console, "debug", () => {});
  const { form, calls, texts } = fakeForm();
  const ok = await timeFieldsFrom(() => form, async () => {
    texts.start = "11:00";
    texts.end = "11:30";
  }).setIfUnchangedFrom(eventTimeOf(600, 630), "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.equal(calls.appended.length, 1);
});

test("timeFieldsFrom.setIfUnchangedFrom: 時刻が読めなければ項目を足さない", async () => {
  const { form, calls } = fakeForm({ start: "10:00", end: "終日" });
  const ok = await timeFieldsFrom(() => form).setIfUnchangedFrom(eventTimeOf(600, 630), "start", MinuteOfDay.of(605));
  assert.equal(ok, false);
  assert.deepEqual(calls.appended, []);
});

test("timeFieldsFrom.setIfUnchangedFrom: 選ぶ前の確認で時刻が読めなくなったら、項目を足さずに false を返し、読めない文字は報告しない", async (c) => {
  c.mock.method(console, "debug", () => {});
  const { form: good } = fakeForm();
  const { form: broken, calls } = fakeForm({ start: "10:00", end: "終日" });
  let resolves = 0;
  const resolve = () => {
    resolves += 1;
    return resolves === 1 ? good : broken;
  };
  const reported: string[] = [];
  const ok = await timeFieldsFrom(resolve, sleep, (text) => reported.push(text)).setIfUnchangedFrom(
    eventTimeOf(600, 630),
    "start",
    MinuteOfDay.of(605),
  );
  assert.equal(ok, false);
  assert.ok(resolves >= 2);
  assert.deepEqual(calls.appended, []);
  assert.deepEqual(reported, []);
});

test("timeFieldsFrom.setIfUnchangedFrom: 待っている間に時刻が変わったら足さない", async () => {
  const { form, calls, texts } = fakeForm();
  const timeFields = timeFieldsFrom(() => form);
  const selecting = timeFields.setIfUnchangedFrom(eventTimeOf(600, 630), "start", MinuteOfDay.of(605));
  await after(30);
  texts.start = "11:05";
  assert.equal(await selecting, false);
  assert.deepEqual(calls.appended, []);
  assert.deepEqual(calls.clicked, ["combobox"]);
});

test("結合: toggleStartShiftKeepingEnd(timeFieldsFrom) で 10:00〜10:30 が 10:05〜10:30 になる", async () => {
  const { form, state } = fakeGoogleForm(600, 630);
  await toggleStartShiftKeepingEnd({ timeFields: timeFieldsFrom(() => form) });
  assert.equal(state.start, 605);
  assert.equal(state.end, 630);
});

test("timeFieldsFrom.readAfterStartShows: 開始が指定の値になるまで待ってから読む", async () => {
  const { form, texts } = fakeForm();
  let waits = 0;
  const wait = async (): Promise<void> => {
    waits += 1;
    if (waits === 3) {
      texts.start = "11:05";
      texts.end = "11:35";
    }
  };
  const now = await timeFieldsFrom(() => form, wait).readAfterStartShows(MinuteOfDay.of(665));
  assert.equal(waits, 3);
  assert.deepEqual(now, TimeRange.of(MinuteOfDay.of(665), MinuteOfDay.of(695)));
});

test("timeFieldsFrom.readAfterStartShows: 10 回待っても変わらなければ、その時点の値を返す", async () => {
  const { form } = fakeForm();
  let waits = 0;
  const now = await timeFieldsFrom(() => form, async () => {
    waits += 1;
  }).readAfterStartShows(MinuteOfDay.of(665));
  assert.equal(waits, 10);
  assert.deepEqual(now, TimeRange.of(MinuteOfDay.of(600), MinuteOfDay.of(630)));
});

test("timeFieldsFrom.readAfterStartShows: 開始がもう指定の値なら、待たずに返す", async () => {
  const { form } = fakeForm();
  let waits = 0;
  const now = await timeFieldsFrom(() => form, async () => {
    waits += 1;
  }).readAfterStartShows(MinuteOfDay.of(600));
  assert.equal(waits, 0);
  assert.deepEqual(now, TimeRange.of(MinuteOfDay.of(600), MinuteOfDay.of(630)));
});

test("timeFieldsFrom.readAfterStartShows: 時刻が読めなければ、待たずに unreadable を返す", async () => {
  const { form } = fakeForm({ start: "10:00", end: "終日" });
  let waits = 0;
  const now = await timeFieldsFrom(() => form, async () => {
    waits += 1;
  }, () => {}).readAfterStartShows(MinuteOfDay.of(665));
  assert.equal(waits, 0);
  assert.equal(now, "unreadable");
});

test("timeFieldsFrom.readAfterStartShows: 待つ途中で時刻が読めなくなったら、そこで止めて unreadable を返す", async () => {
  const { form, texts } = fakeForm();
  let waits = 0;
  const now = await timeFieldsFrom(() => form, async () => {
    waits += 1;
    if (waits === 2) {
      texts.end = "終日";
    }
  }, () => {}).readAfterStartShows(MinuteOfDay.of(665));
  assert.equal(waits, 2);
  assert.equal(now, "unreadable");
});
