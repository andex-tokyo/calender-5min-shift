import type { TimeFields, TimeFieldName, TimeFieldsReading } from "../../application/ports/external.ts";
import type { MinuteOfDay } from "../../domain/minuteOfDay.ts";
import { TimeRange } from "../../domain/timeRange.ts";
import type { EventForm, Page, ResolveEventForm } from "./form/eventForm.ts";
import { TimeText } from "./timeFormats/timeText.ts";
import { selectTimeByAddingItem } from "./form/timeSelection.ts";
import { sleep } from "./form/sleep.ts";

const APPLY_WAIT_MS = 100;
// 簡易作成ダイアログを開き直した直後は、選んでも Google が反映しないことがある(2026-12-02 実機で確認)。
const SELECT_ATTEMPTS = 3;
const START_POLL_LIMIT = 10;
const START_POLL_INTERVAL_MS = 50;

const rangeFromTexts = (startText: string, endText: string): TimeRange | null => {
  const start = TimeText.of(startText).time;
  const end = TimeText.of(endText).time;
  return start !== null && end !== null ? TimeRange.of(start, end) : null;
};

const isShownOnScreen = (now: TimeFieldsReading, field: TimeFieldName, time: MinuteOfDay): boolean =>
  now !== "unreadable" && now[field] === time;

// 時刻として読めない文字を console.warn に出す(終日の予定など、エラーではない場合もある)。
// 画面が変わるたびに読むので、同じ文字では続けて出さない。
export const createUnparsedReporter = (): ((text: string) => void) => {
  let lastReported: string | null = null;
  return (text) => {
    if (text === lastReported) {
      return;
    }
    lastReported = text;
    console.warn("[shift5min] time not parsed:", text);
  };
};

const reportUnparsed = createUnparsedReporter();

// 「同じ画面」は、操作を始めたときと root も URL も同じこと。
export const sameEventFormResolverFor = (form: EventForm, page: Page): ResolveEventForm => {
  const path = page.location.pathname;
  const detect = form.detectAgain;
  return () => {
    const current = detect(page.doc, page.location);
    const isSame =
      !!current &&
      current.root === form.root &&
      current.root.isConnected &&
      page.location.pathname === path;
    if (!isSame) {
      console.debug("[shift5min] original event form is gone; aborted");
    }
    return isSame ? current : null;
  };
};

// 選ぶ処理が待つたびに呼び直す。
const resolverWhileTimesAre =
  (resolveForm: ResolveEventForm, expected: TimeRange): ResolveEventForm =>
  () => {
    const form = resolveForm();
    if (!form) {
      return null;
    }
    const range = rangeFromTexts(form.readStartText(), form.readEndText());
    if (!range) {
      return null;
    }
    if (range.equals(expected)) {
      return form;
    }
    console.debug("[shift5min] times were changed outside this operation; skipped");
    return null;
  };

export const timeFieldsFrom = (
  resolveForm: ResolveEventForm,
  wait: (ms: number) => Promise<void> = sleep,
  report: (unparsedText: string) => void = reportUnparsed,
): TimeFields => {
  const read = (): TimeFieldsReading => {
    const form = resolveForm();
    if (!form) {
      return "unreadable";
    }
    // 元の文字は1回ずつ読み、同じ文字から解釈する(読み直しで食い違わないように)。
    const startText = form.readStartText();
    const endText = form.readEndText();
    const range = rangeFromTexts(startText, endText);
    if (!range) {
      report(`${startText} - ${endText}`);
      return "unreadable";
    }
    return range;
  };
  return {
    read,
    async setIfUnchangedFrom(expected, field, time) {
      for (let attempt = 1; attempt <= SELECT_ATTEMPTS; attempt += 1) {
        const selected = await selectTimeByAddingItem(
          resolverWhileTimesAre(resolveForm, expected),
          field,
          time,
        );
        if (!selected) {
          return false;
        }
        await wait(APPLY_WAIT_MS);
        if (isShownOnScreen(read(), field, time)) {
          return true;
        }
        console.debug(`[shift5min] ${field} was not applied (attempt ${attempt})`);
      }
      return false;
    },
    async readAfterStartShows(start) {
      let now = read();
      for (let polls = 0; polls < START_POLL_LIMIT; polls += 1) {
        if (now === "unreadable" || now.start === start) {
          break;
        }
        await wait(START_POLL_INTERVAL_MS);
        now = read();
      }
      return now;
    },
  };
};

export const timeFieldsFor = (form: EventForm, page: Page): TimeFields =>
  timeFieldsFrom(sameEventFormResolverFor(form, page));
