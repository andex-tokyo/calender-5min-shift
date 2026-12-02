import type { TimeFieldName } from "../../../application/ports/external.ts";

export const TIME_FIELD_LABELS: Record<TimeFieldName, readonly string[]> = {
  start: ["開始時間", "Start time"],
  end: ["終了時間", "End time"],
};

// 簡易作成ダイアログで、日時を開く前に時刻を表示だけしている要素。
export const TIME_SUMMARY_SELECTOR: Record<TimeFieldName, string> = {
  start: 'span[data-key="startTime"]',
  end: 'span[data-key="endTime"]',
};

export const SHIFT_ROW_CLASS = "shift5min-row";

const COMBOBOX_PREFIX = 'input[role="combobox"]';

export const DROPDOWN_SELECTOR = '[role="listbox"]';

export const DROPDOWN_ITEM_SELECTOR = '[role="option"]';

export const byLabel = (selectorPrefix: string, labels: readonly string[]): string =>
  labels.map((label) => `${selectorPrefix}[aria-label="${label}"]`).join(", ");

export const timeComboboxSelector = (field: TimeFieldName): string =>
  byLabel(COMBOBOX_PREFIX, TIME_FIELD_LABELS[field]);

export const timeDropdownSelector = (field: TimeFieldName): string =>
  byLabel(DROPDOWN_SELECTOR, TIME_FIELD_LABELS[field]);
