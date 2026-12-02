import type { TimeFieldName } from "../../../application/ports/external.ts";
import { TIME_FIELD_LABELS, timeComboboxSelector, timeDropdownSelector } from "./calendarDom.ts";
import type { EventForm } from "./eventForm.ts";

export const findTimeCombobox = (form: EventForm, field: TimeFieldName): Element | null =>
  form.root.querySelector(timeComboboxSelector(field));

// dropdown は combobox の aria-controls/aria-owns を優先し、無ければフォーム内、最後に doc 全体を探す。
// 編集ページでは dropdown が root の外に出ることがあるため。
export const findTimeDropdown = (
  form: EventForm,
  field: TimeFieldName,
  combobox: Element | null = findTimeCombobox(form, field),
): Element | null => {
  const doc = form.root.ownerDocument;
  const id =
    combobox && (combobox.getAttribute("aria-controls") || combobox.getAttribute("aria-owns"));
  const byId = id ? doc.getElementById(id) : null;
  const selector = timeDropdownSelector(field);
  return byId || form.root.querySelector(selector) || doc.querySelector(selector);
};

export const isStartTimeDropdown = (dropdown: Element): boolean =>
  TIME_FIELD_LABELS.start.includes(dropdown.getAttribute("aria-label") ?? "");
