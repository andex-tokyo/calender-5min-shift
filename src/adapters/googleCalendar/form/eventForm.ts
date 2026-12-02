import { TIME_SUMMARY_SELECTOR, byLabel, timeComboboxSelector } from "./calendarDom.ts";
import { findDateTimeBlockEndOf } from "./dateTimeBlock.ts";

export type EventForm = {
  // 操作の途中でフォームを取り直すときに使う。
  readonly detectAgain: DetectEventForm;
  readonly root: Element;
  readonly titleEl: Element;
  readonly isNewEvent: boolean;
  readonly dateTimeEnd: Element;
  readStartText(): string;
  readEndText(): string;
};

export type PageLocation = { pathname: string };

export type Page = { doc: Document; location: PageLocation };

export type DetectEventForm = (doc: Document, location: PageLocation) => EventForm | null;

// 1回の操作の中で、操作対象の予定のフォームを今の画面から取り直す。別の予定に替わっていれば null。
export type ResolveEventForm = () => EventForm | null;

const TITLE_LABELS = ["タイトルを追加", "Add title", "タイトル", "Title"];

const NEW_EVENT_PATH_PATTERN = /\/r\/eventedit\/?$/;

const isEventEditPath = (pathname: string): boolean => pathname.includes("/r/eventedit");

// 予定IDの無い /r/eventedit だけ新規。複製(/duplicate/<ID>)も元の時刻のまま開くので既存側に倒す。
const isNewEventEditPath = (pathname: string): boolean => NEW_EVENT_PATH_PATTERN.test(pathname);

// Node のテストには DOM のクラスが無いので、instanceof ではなく中身で見分ける。
const isInputElement = (el: Element): el is HTMLInputElement =>
  "value" in el && el.tagName === "INPUT";

const innerTextOf = (el: Element): string =>
  "innerText" in el && typeof el.innerText === "string" ? el.innerText : "";

const textOfElement = (el: Element | null): string =>
  !el
    ? ""
    : isInputElement(el)
      ? el.value.trim()
      : (innerTextOf(el) || el.textContent || "").trim();

const formFromElements = (
  detectAgain: DetectEventForm,
  root: Element | null,
  titleEl: Element | null,
  startEl: Element | null,
  endEl: Element | null,
  isNewEvent: boolean,
): EventForm | null => {
  if (!root || !startEl || !titleEl) {
    return null;
  }
  const dateTimeEnd = findDateTimeBlockEndOf(titleEl, startEl);
  if (!dateTimeEnd) {
    return null;
  }
  return {
    detectAgain,
    root,
    titleEl,
    isNewEvent,
    dateTimeEnd,
    readStartText: () => textOfElement(startEl),
    readEndText: () => textOfElement(endEl),
  };
};

const findTitle = (scope: Element): Element | null =>
  scope.querySelector(byLabel("input", TITLE_LABELS));

export const detectQuickCreateDialog: DetectEventForm = (doc) => {
  const dialog = doc.querySelector('div[role="dialog"]');
  if (!dialog) {
    return null;
  }
  const startEl = dialog.querySelector(
    `${TIME_SUMMARY_SELECTOR.start}, ${timeComboboxSelector("start")}`,
  );
  const endEl = dialog.querySelector(
    `${TIME_SUMMARY_SELECTOR.end}, ${timeComboboxSelector("end")}`,
  );
  // 簡易作成ダイアログは新規作成にだけ出る。
  return formFromElements(detectQuickCreateDialog, dialog, findTitle(dialog), startEl, endEl, true);
};

export const detectEventEditPage: DetectEventForm = (doc, location) => {
  if (!isEventEditPath(location.pathname)) {
    return null;
  }
  const root = doc.querySelector('[role="main"]') || doc.body;
  if (!root) {
    return null;
  }
  const startEl = root.querySelector(timeComboboxSelector("start"));
  const endEl = root.querySelector(timeComboboxSelector("end"));
  return formFromElements(
    detectEventEditPage,
    root,
    findTitle(root),
    startEl,
    endEl,
    isNewEventEditPath(location.pathname),
  );
};

// 画面を増やすときはここに検出関数を足す。並びは試す順。
const DETECTORS: readonly DetectEventForm[] = [detectQuickCreateDialog, detectEventEditPage];

export const detectEventForm: DetectEventForm = (doc, location) => {
  for (const detect of DETECTORS) {
    const form = detect(doc, location);
    if (form) {
      return form;
    }
  }
  return null;
};
