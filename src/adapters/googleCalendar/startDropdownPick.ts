import type { MinuteOfDay } from "../../domain/minuteOfDay.ts";
import { DROPDOWN_SELECTOR, DROPDOWN_ITEM_SELECTOR } from "./form/calendarDom.ts";
import { isStartTimeDropdown } from "./form/timeDropdown.ts";
import { IcalTime } from "./timeFormats/icalTime.ts";

export const isStartDropdownItem = (item: HTMLElement): boolean => {
  const dropdown = item.closest(DROPDOWN_SELECTOR);
  return !!dropdown && isStartTimeDropdown(dropdown);
};

// 利用者が実際にしたクリックだけ。拡張自身の item.click() は isTrusted が偽になる。
const isUserClick = (event: Event): boolean => event.isTrusted;

// 印(+5m)の有無は問わない。
export const startTimePickedBy = (event: Event): MinuteOfDay | null => {
  if (!isUserClick(event)) {
    return null;
  }
  const target = event.target as Element | null;
  const item = target && target.closest ? target.closest<HTMLElement>(DROPDOWN_ITEM_SELECTOR) : null;
  if (!item || !isStartDropdownItem(item)) {
    return null;
  }
  return IcalTime.parse(item.dataset.ical);
};
