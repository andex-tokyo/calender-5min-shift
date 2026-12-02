import type { EndFieldDropdown, TimeFieldsReading } from "./ports/external.ts";

// 終了の候補は、手動のフォームでも自動のフォームでも同じにする。
export const refreshEndDropdown = (endDropdown: EndFieldDropdown, shownTimeRange: TimeFieldsReading): void => {
  if (shownTimeRange !== "unreadable" && shownTimeRange.isShifted()) {
    endDropdown.markForShiftedStart(shownTimeRange.start);
  } else {
    endDropdown.restore();
  }
};
