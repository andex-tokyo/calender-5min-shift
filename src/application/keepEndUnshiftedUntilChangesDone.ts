import { StartTimePick } from "../domain/startTimePick.ts";
import { keepEndUnshifted } from "./keepEndUnshifted.ts";
import type { KeepEndUnshiftedUntilChangesDone } from "./ports/useCases.ts";

// 選び直す前の範囲は、Google が選択を反映する前(呼ばれた時点)に読む。順番が来てからでは遅い。
export const keepEndUnshiftedUntilChangesDone: KeepEndUnshiftedUntilChangesDone = ({ pickedStart, findFormParts, runInTurn }) => {
  const parts = findFormParts();
  if (!parts) {
    return undefined;
  }
  const before = parts.timeFields.read();
  if (before === "unreadable") {
    return undefined;
  }
  const startTimePick = StartTimePick.of(before, pickedStart);
  return runInTurn(() => keepEndUnshifted({ timeFields: parts.timeFields, startTimePick }));
};
