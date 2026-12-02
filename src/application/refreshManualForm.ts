import type { RefreshForm } from "./ports/useCases.ts";
import { refreshEndDropdown } from "./refreshEndDropdown.ts";

export const refreshManualForm: RefreshForm = ({ findFormParts, shiftStart }) => {
  const parts = findFormParts();
  if (!parts) {
    return;
  }
  const { timeFields, button, startDropdown, endDropdown } = parts;
  const shownTimeRange = timeFields.read();
  refreshEndDropdown(endDropdown, shownTimeRange);
  startDropdown.restore();
  button.show(shownTimeRange !== "unreadable" ? shownTimeRange.shiftOnToggle() : "later", () => shiftStart(timeFields));
};
