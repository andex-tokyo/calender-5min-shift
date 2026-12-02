import { SHIFT_ROW_CLASS,
  TIME_SUMMARY_SELECTOR,
  byLabel,
  timeComboboxSelector,
} from "./calendarDom.ts";

// 実際の DOM で確かめていない推定の表。実機と違えばここだけを直す。
const TIME_ZONE_LABELS = ["タイムゾーン", "Time zone"];
// 「繰り返し」は aria-label にだけ出て、行の文言には出ない。
const REPEAT_ARIA_ONLY_LABELS = ["繰り返し"];
const REPEAT_TEXTS = ["繰り返さない", "Does not repeat"];

const DATE_TIME_PART_LABELS = [
  ...["終日", "All day"],
  ...TIME_ZONE_LABELS,
  ...REPEAT_ARIA_ONLY_LABELS,
  ...REPEAT_TEXTS,
  ...["開始日", "Start date"],
  ...["終了日", "End date"],
];

// 閉じたダイアログの2行目(タイムゾーン・繰り返さない)は aria-label が無いので文言で見る。
const DATE_TIME_PART_TEXTS = [...TIME_ZONE_LABELS, ...REPEAT_TEXTS];

const GUESTS_ROW_TEXTS = ["ゲストを追加", "Add guests"];

const TABLIST_SELECTOR = '[role="tablist"]';

const DATE_TIME_PART_SELECTOR = [
  TIME_SUMMARY_SELECTOR.start,
  TIME_SUMMARY_SELECTOR.end,
  timeComboboxSelector("start"),
  timeComboboxSelector("end"),
  byLabel("", DATE_TIME_PART_LABELS),
].join(", ");

const ancestorDirectlyUnder = (parent: Element, el: Element): Element | null => {
  let child: Element | null = el;
  while (child && child.parentElement !== parent) {
    child = child.parentElement;
  }
  return child;
};

type FormRows = { titleRow: Element; dateTimeRow: Element };

export const findFormRows = (titleEl: Element, timeEl: Element): FormRows | null => {
  let common = titleEl.parentElement;
  while (common && !common.contains(timeEl)) {
    common = common.parentElement;
  }
  if (!common) {
    return null;
  }
  const titleRow = ancestorDirectlyUnder(common, titleEl);
  const dateTimeRow = ancestorDirectlyUnder(common, timeEl);
  // タイトルと時刻の欄が同じ親の直下に並ぶなら、行を見分けられない。
  if (!titleRow || !dateTimeRow || titleRow === dateTimeRow || (titleRow === titleEl && dateTimeRow === timeEl)) {
    return null;
  }
  return { titleRow, dateTimeRow };
};

const isGuestsRow = (el: Element): boolean => {
  const text = el.textContent ?? "";
  return GUESTS_ROW_TEXTS.some((guestsText) => text.includes(guestsText));
};

// startEl から stopAt の手前まで上り、後ろの兄弟にゲストの行があるところの要素を返す。無ければ null。
// 実機の簡易作成ダイアログでは、時計アイコンのまとまりがタイトルと兄弟ではなく、
// タブを含む入れ物の中でゲストの行と並んでいるため(2026-11-27 に実機で確認)。
export const findDateTimeSection = (startEl: Element, stopAt: Element): Element | null => {
  for (let el: Element | null = startEl; el && el !== stopAt; el = el.parentElement) {
    for (let sibling = el.nextElementSibling; sibling; sibling = sibling.nextElementSibling) {
      if (isGuestsRow(sibling)) {
        return el;
      }
    }
  }
  return null;
};

// 「予定の詳細/時間を探す」のタブ(tablist)を含む行は部品とみなさない。
export const isDateTimePart = (el: Element): boolean => {
  if (el.querySelector(TABLIST_SELECTOR)) {
    return false;
  }
  if (el.querySelector(DATE_TIME_PART_SELECTOR)) {
    return true;
  }
  const text = el.textContent ?? "";
  return DATE_TIME_PART_TEXTS.some((partText) => text.includes(partText));
};

export const findDateTimeBlockEnd = (dateTimeRow: Element): Element => {
  let end = dateTimeRow;
  for (let sibling = dateTimeRow.nextElementSibling; sibling; sibling = sibling.nextElementSibling) {
    if (sibling.className === SHIFT_ROW_CLASS) {
      continue;
    }
    if (!isDateTimePart(sibling)) {
      break;
    }
    end = sibling;
  }
  return end;
};

// 時計アイコンのまとまり(日時の欄と、その下の終日・繰り返しなど)の最後。ボタンはこの直後に置く。
export const findDateTimeBlockEndOf = (titleEl: Element, startEl: Element): Element | null => {
  const rows = findFormRows(titleEl, startEl);
  if (!rows) {
    return null;
  }
  const section = findDateTimeSection(startEl, rows.dateTimeRow) || rows.dateTimeRow;
  return findDateTimeBlockEnd(section);
};
