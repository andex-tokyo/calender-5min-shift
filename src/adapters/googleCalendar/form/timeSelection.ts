import type { TimeFieldName } from "../../../application/ports/external.ts";
import { sleep } from "./sleep.ts";
import type { MinuteOfDay } from "../../../domain/minuteOfDay.ts";
import { TIME_SUMMARY_SELECTOR } from "./calendarDom.ts";
import type { EventForm, ResolveEventForm } from "./eventForm.ts";
import { findTimeCombobox, findTimeDropdown } from "./timeDropdown.ts";
import { IcalTime } from "../timeFormats/icalTime.ts";
import { TimeText } from "../timeFormats/timeText.ts";

const UI_SETTLE_WAIT_MS = 100;

const GOOGLE_DROPDOWN_ITEM_CLASS = "VKy0Ic";
const GOOGLE_DROPDOWN_ITEM_JSACTION = "mouseenter:vSTZcb; click:KjsqPd";

// Google のドロップダウンの項目と同じ形の項目。
const createDropdownItem = (
  doc: Document,
  dropdown: Element,
  time: MinuteOfDay,
  currentText: TimeText,
): HTMLElement => {
  const icalTime = IcalTime.from(time);
  const item = doc.createElement("div");
  item.className = GOOGLE_DROPDOWN_ITEM_CLASS;
  item.setAttribute("role", "option");
  item.tabIndex = -1;
  item.dataset.ical = icalTime;
  item.textContent = currentText.format(time);
  item.setAttribute("jsaction", GOOGLE_DROPDOWN_ITEM_JSACTION);
  item.id = `${dropdown.id}${icalTime}`;
  return item;
};

// 簡易作成ダイアログは時刻を表示(span)だけしていることがあるので、表示をクリックして入力欄を開く。
const findOrOpenCombobox = async (
  resolveForm: ResolveEventForm,
  form: EventForm,
  field: TimeFieldName,
): Promise<Element | null> => {
  const combobox = findTimeCombobox(form, field);
  if (combobox) {
    return combobox;
  }
  const summary = form.root.querySelector(TIME_SUMMARY_SELECTOR[field]);
  if (!summary) {
    return null;
  }
  (summary as HTMLElement).click();
  await sleep(UI_SETTLE_WAIT_MS);
  const opened = resolveForm();
  return opened ? findTimeCombobox(opened, field) : null;
};

const currentTextOf = (form: EventForm, field: TimeFieldName): string =>
  field === "start" ? form.readStartText() : form.readEndText();

// 待っている間に別の予定へ切り替わることがあるので、項目を足す直前にフォームを取り直して確かめる。
export const selectTimeByAddingItem = async (
  resolveForm: ResolveEventForm,
  field: TimeFieldName,
  time: MinuteOfDay,
): Promise<boolean> => {
  const form = resolveForm();
  if (!form) {
    return false;
  }
  const doc = form.root.ownerDocument;
  const combobox = await findOrOpenCombobox(resolveForm, form, field);
  if (!combobox) {
    console.error(`[shift5min] ${field} combobox not found`);
    return false;
  }
  (combobox as HTMLElement).click();
  await sleep(UI_SETTLE_WAIT_MS);
  const current = resolveForm();
  if (!current || !current.root.contains(combobox)) {
    console.debug(`[shift5min] ${field}: event form or its times changed while selecting; aborted`);
    return false;
  }
  const dropdown = findTimeDropdown(current, field, combobox);
  if (!dropdown) {
    console.error(`[shift5min] ${field} listbox not found`);
    return false;
  }
  const item = createDropdownItem(doc, dropdown, time, TimeText.of(currentTextOf(current, field)));
  dropdown.appendChild(item);
  item.click();
  return true;
};

