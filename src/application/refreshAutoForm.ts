import type { RefreshForm } from "./ports/useCases.ts";
import { refreshEndDropdown } from "./refreshEndDropdown.ts";

export const refreshAutoForm: RefreshForm = ({ findFormParts, shiftStart }) => {
  const parts = findFormParts();
  if (!parts) {
    return;
  }
  const { timeFields, button, startDropdown, endDropdown, isNewEvent } = parts;
  const shownTimeRange = timeFields.read();
  refreshEndDropdown(endDropdown, shownTimeRange);
  button.hide();
  startDropdown.mark();
  if (isNewEvent && shownTimeRange !== "unreadable" && shownTimeRange.canAutoShift()) {
    shiftStart(timeFields);
  }
};
