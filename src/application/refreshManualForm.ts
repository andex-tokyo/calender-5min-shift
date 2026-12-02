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
  if (shownTimeRange === "unreadable") {
    button.show("later", () => shiftStart(timeFields));
    return;
  }
  const direction = shownTimeRange.shiftOnToggle();
  const onClick = () => shiftStart(timeFields);
  if (shownTimeRange.toggleShift() === "cannotMove") {
    button.showDisabled(direction, onClick);
    return;
  }
  button.show(direction, onClick);
};
