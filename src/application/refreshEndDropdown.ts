import type { EndFieldDropdown, TimeFieldsReading } from "./ports/external.ts";

// 終了の候補は、手動のフォームでも自動のフォームでも同じにする。
// 日付をまたぐ予定の候補は開始からの並びでないので、読み替えない(24時間以上の予定は見分けられず読み替えてしまう)。
export const refreshEndDropdown = (endDropdown: EndFieldDropdown, shownTimeRange: TimeFieldsReading): void => {
  if (shownTimeRange !== "unreadable" && shownTimeRange.isShifted() && !shownTimeRange.endIsNotAfterStart()) {
    endDropdown.markForShiftedStart(shownTimeRange.start);
  } else {
    endDropdown.restore();
  }
};
