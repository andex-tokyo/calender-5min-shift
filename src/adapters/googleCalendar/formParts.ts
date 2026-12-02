import type { EndFieldDropdown, FormParts, ShiftButton, StartFieldDropdown } from "../../application/ports/external.ts";
import { detectEventForm, type EventForm, type Page } from "./form/eventForm.ts";
import { timeFieldsFor } from "./timeFields.ts";
import {
  endDropdownItemsOf,
  markEndDropdown,
  markStartDropdown,
  restoreEndDropdown,
  restoreStartDropdown,
  startDropdownItemsOf,
} from "./form/dropdownMark.ts";
import { alignRowToTitle, mountShiftButton, unmountShiftButton } from "./form/shiftButton.ts";

// この拡張が予定のフォームに足す部品。画面には呼ばれたときに初めて触れる(モードが決まる前に DOM を変えないため)。

export const shiftButtonOf = (form: EventForm, fallbackLang: string): ShiftButton => ({
  show(direction, onClick) {
    alignRowToTitle(mountShiftButton(form, { onClick, fallbackLang, direction, disabled: false }), form.titleEl);
  },
  showDisabled(direction, onClick) {
    alignRowToTitle(mountShiftButton(form, { onClick, fallbackLang, direction, disabled: true }), form.titleEl);
  },
  hide: () => unmountShiftButton(form),
});

export const startFieldDropdownOf = (form: EventForm): StartFieldDropdown => ({
  mark: () => markStartDropdown(startDropdownItemsOf(form)),
  restore: () => restoreStartDropdown(startDropdownItemsOf(form)),
});

export const endFieldDropdownOf = (form: EventForm): EndFieldDropdown => ({
  markForShiftedStart: (start) => markEndDropdown(endDropdownItemsOf(form), start),
  restore: () => restoreEndDropdown(endDropdownItemsOf(form)),
});

export type { Page };

export const findFormPartsOnPage = (page: Page, fallbackLang: string): FormParts | null => {
  const form = detectEventForm(page.doc, page.location);
  if (!form) {
    return null;
  }
  return {
    timeFields: timeFieldsFor(form, page),
    button: shiftButtonOf(form, fallbackLang),
    startDropdown: startFieldDropdownOf(form),
    endDropdown: endFieldDropdownOf(form),
    isNewEvent: form.isNewEvent,
  };
};
