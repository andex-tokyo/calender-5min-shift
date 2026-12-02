import type { MinuteOfDay } from "../../../domain/minuteOfDay.ts";
import { candidateEndTime, candidateStartTime } from "../../../domain/candidateTime.ts";
import { DROPDOWN_ITEM_SELECTOR } from "./calendarDom.ts";
import type { EventForm } from "./eventForm.ts";
import { findTimeDropdown } from "./timeDropdown.ts";
import { IcalTime } from "../timeFormats/icalTime.ts";
import { TimeText } from "../timeFormats/timeText.ts";

type ShownItem = { readonly label: string; readonly ical: string };

type EndItemDisplay = ShownItem | { readonly hidden: true };

type DropdownItems = ArrayLike<HTMLElement>;

// Google は textContent を常に元の時刻に戻すので、見せる文字はこの属性に持たせる。
export const LABEL_ATTR = "data-shift5min-label";

export const HIDDEN_ATTR = "data-shift5min-hidden";

export const SHIFT_MARK = "(+5m)";

const JA_DURATION_PATTERN = /（[^）]*）/;
const ANY_DURATION_PATTERN = /\s*\([^)]*\)/;

// 元の時刻は textContent から求めるので、何度呼んでも二重にずれない。
export const shiftedStartItemDisplay = (text: string): ShownItem | null => {
  const time = TimeText.of(text).time;
  if (time === null) {
    return null;
  }
  const start = candidateStartTime(time);
  if (start === "nextDay") {
    return null;
  }
  return { label: `${text.trim()} ${SHIFT_MARK}`, ical: IcalTime.from(start) };
};

const replaceIdSuffix = (item: HTMLElement, from: string | undefined, to: string): void => {
  if (!from || !item.id || !item.id.endsWith(from)) {
    return;
  }
  item.id = item.id.slice(0, item.id.length - from.length) + to;
};

const icalOfOriginalText = (item: HTMLElement): string | undefined => {
  const time = TimeText.of(item.textContent).time;
  return time !== null ? IcalTime.from(time) : undefined;
};

// 以下の書き込みは、値が今と違うときだけ DOM に触れる(MutationObserver を回さないため)。

// data-ical と、それで終わる id をそろえて書き換える。
const setIcal = (item: HTMLElement, ical: string): void => {
  const current = item.dataset.ical;
  if (current === ical) {
    return;
  }
  item.dataset.ical = ical;
  replaceIdSuffix(item, current, ical);
};

const setMark = (item: HTMLElement, attr: string, value: string | null): void => {
  if (item.getAttribute(attr) === value) {
    return;
  }
  if (value === null) {
    item.removeAttribute(attr);
  } else {
    item.setAttribute(attr, value);
  }
};

// 印を付ける項目には必ずずらした data-ical も持たせる(無ければ付ける)。クリック時に読むため。
const writeShiftedIcalAndLabel = (item: HTMLElement, shown: ShownItem): void => {
  setIcal(item, shown.ical);
  setMark(item, LABEL_ATTR, shown.label);
};

const removeShiftedLabelAndRestoreIcal = (item: HTMLElement): void => {
  if (item.getAttribute(LABEL_ATTR) === null) {
    return;
  }
  const original = icalOfOriginalText(item);
  if (original === undefined) {
    // 選ぶと+5分ずれたままになる。Google が項目を描き直せば直る。
    console.error("[shift5min] shifted item text not parsed, ical left shifted:", item.textContent);
  } else if (item.dataset.ical !== undefined) {
    setIcal(item, original);
  }
  setMark(item, LABEL_ATTR, null);
};

const showStartItemShifted = (item: HTMLElement): void => {
  const shown = shiftedStartItemDisplay(item.textContent ?? "");
  if (!shown) {
    removeShiftedLabelAndRestoreIcal(item);
    return;
  }
  writeShiftedIcalAndLabel(item, shown);
};

export const markStartDropdown = (items: DropdownItems): void =>
  Array.from(items).forEach(showStartItemShifted);

export const restoreStartDropdown = (items: DropdownItems): void =>
  Array.from(items).forEach(removeShiftedLabelAndRestoreIcal);

const japaneseDurationText = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} 分`;
  }
  return rest === 0 ? `${hours} 時間` : `${hours} 時間 ${rest} 分`;
};

// 長さの書き方が分からない表記(日本語以外)は、長さを消して時刻だけにする。
export const shiftedEndItemDisplay = (
  text: string,
  start: MinuteOfDay,
): EndItemDisplay | null => {
  const originalEnd = TimeText.of(text).time;
  if (originalEnd === null) {
    return null;
  }
  const end = candidateEndTime(originalEnd, start);
  if (end === "hidden") {
    return { hidden: true };
  }
  const withNewTime = TimeText.of(text).replaceTime(end.end);
  const label = JA_DURATION_PATTERN.test(withNewTime)
    ? withNewTime.replace(JA_DURATION_PATTERN, `（${japaneseDurationText(end.duration)}）`)
    : withNewTime.replace(ANY_DURATION_PATTERN, "");
  return { label: label.trim(), ical: IcalTime.from(end.end) };
};

const restoreEndItem = (item: HTMLElement): void => {
  removeShiftedLabelAndRestoreIcal(item);
  setMark(item, HIDDEN_ATTR, null);
};

const showEndItemShifted = (item: HTMLElement, start: MinuteOfDay): void => {
  const display = shiftedEndItemDisplay(item.textContent ?? "", start);
  if (!display) {
    restoreEndItem(item);
    return;
  }
  if ("hidden" in display) {
    removeShiftedLabelAndRestoreIcal(item);
    setMark(item, HIDDEN_ATTR, "");
    return;
  }
  setMark(item, HIDDEN_ATTR, null);
  writeShiftedIcalAndLabel(item, display);
};

export const markEndDropdown = (items: DropdownItems, start: MinuteOfDay): void =>
  Array.from(items).forEach((item) => showEndItemShifted(item, start));

export const restoreEndDropdown = (items: DropdownItems): void =>
  Array.from(items).forEach(restoreEndItem);

const itemsIn = (dropdown: Element | null): DropdownItems =>
  dropdown ? dropdown.querySelectorAll<HTMLElement>(DROPDOWN_ITEM_SELECTOR) : [];

export const startDropdownItemsOf = (form: EventForm): DropdownItems =>
  itemsIn(findTimeDropdown(form, "start"));

export const endDropdownItemsOf = (form: EventForm): DropdownItems => itemsIn(findTimeDropdown(form, "end"));
