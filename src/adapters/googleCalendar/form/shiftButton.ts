import type { Shift } from "../../../domain/timeRange.ts";
import { SHIFT_ROW_CLASS } from "./calendarDom.ts";
import type { EventForm } from "./eventForm.ts";

export type MountOptions = { onClick: () => void; fallbackLang: string; direction: Shift; disabled: boolean };

type MountTarget = Pick<EventForm, "root" | "dateTimeEnd">;

const BUTTON_CLASS = "custom-shift-button";

const ROW_TAG = "shift5min-row";

const ALIGN_TOLERANCE_PX = 0.5;

export const shiftButtonLabel = (lang: string, direction: Shift): string => {
  const isJapanese = lang.startsWith("ja");
  if (direction === "earlier") {
    return isJapanese ? "5分戻す" : "Shift back 5min";
  }
  return isJapanese ? "5分ずらす" : "Shift 5min";
};

export const shiftButtonDisabledReason = (lang: string): string =>
  lang.startsWith("ja") ? "この予定は5分動かせません" : "This event can't be moved by 5 minutes";

export const createShiftRow = (
  doc: Document,
  label: string,
  onClick: () => void,
): HTMLElement => {
  const button = doc.createElement("button");
  button.type = "button";
  button.className = BUTTON_CLASS;
  button.textContent = label;
  button.addEventListener("click", onClick);
  // div にすると、Google が日時のまとまりを描き直すときに自分の要素として使い回し、消しては作り直す状態が続く。
  const row = doc.createElement(ROW_TAG);
  row.className = SHIFT_ROW_CLASS;
  row.appendChild(button);
  return row;
};

// 行の本来の左端 (rowLeft - currentMarginLeft) からタイトル左端までの差。
export const marginLeftToAlign = (
  titleLeft: number,
  rowLeft: number,
  currentMarginLeft: number,
): number => titleLeft - (rowLeft - currentMarginLeft);

// 描画されていない(幅が 0 の)ときは何もしない。
export const alignRowToTitle = (row: HTMLElement, titleEl: Element): void => {
  const titleRect = titleEl.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  if (!titleRect.width || !rowRect.width) {
    return;
  }
  const current = parseFloat(row.style.marginLeft) || 0;
  const next = marginLeftToAlign(titleRect.left, rowRect.left, current);
  if (Math.abs(next - current) < ALIGN_TOLERANCE_PX) {
    return;
  }
  row.style.marginLeft = `${next}px`;
};

// 既に anchor の直後にあれば DOM に触れない(MutationObserver を回さないため)。
export const placeRowAfter = <T extends Element>(row: T, anchor: Element): T => {
  const parent = anchor.parentElement;
  if (!parent) {
    return row;
  }
  if (row.parentElement === parent && anchor.nextElementSibling === row) {
    return row;
  }
  parent.insertBefore(row, anchor.nextSibling);
  return row;
};

const shiftRowsIn = (form: Pick<EventForm, "root">): HTMLElement[] =>
  Array.from(form.root.querySelectorAll<HTMLElement>(`.${SHIFT_ROW_CLASS}`));

const pageLangOrFallback = (form: Pick<EventForm, "root">, fallbackLang: string): string =>
  form.root.ownerDocument.documentElement.lang || fallbackLang;

// 同じ文言なら DOM に触れない(MutationObserver を回さないため)。
export const relabelShiftButton = (row: Pick<Element, "querySelector">, label: string): void => {
  const button = row.querySelector("button");
  if (button && button.textContent !== label) {
    button.textContent = label;
  }
};

// 変わったときだけ書く(DOM に触れない)。
const setButtonDisabled = (row: Pick<Element, "querySelector">, disabled: boolean, reason: string): void => {
  const button = row.querySelector("button");
  if (!button) {
    return;
  }
  if (button.disabled !== disabled) {
    button.disabled = disabled;
  }
  const title = disabled ? reason : "";
  if (button.title !== title) {
    button.title = title;
  }
};

// 既に行があれば再利用して文言だけ合わせ、onClick は使わない(行を作った時点のフォームに束ねたハンドラが残る)。
export const mountShiftButton = (
  form: MountTarget,
  { onClick, fallbackLang, direction, disabled }: MountOptions,
): HTMLElement => {
  const lang = pageLangOrFallback(form, fallbackLang);
  const label = shiftButtonLabel(lang, direction);
  const [existing, ...extras] = shiftRowsIn(form);
  extras.forEach((extra) => extra.remove());
  if (existing) {
    relabelShiftButton(existing, label);
  }
  const row = existing ?? createShiftRow(form.root.ownerDocument, label, onClick);
  setButtonDisabled(row, disabled, shiftButtonDisabledReason(lang));
  return placeRowAfter(row, form.dateTimeEnd);
};

export const unmountShiftButton = (form: Pick<EventForm, "root">): void => {
  shiftRowsIn(form).forEach((row) => row.remove());
};
