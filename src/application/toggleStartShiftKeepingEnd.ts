import type { ToggleStartShiftKeepingEnd } from "./ports/useCases.ts";

// 開始を選ぶと Google は長さを保って終了も動かすので、そのあと終了を元に戻す。
// 終了を戻せなかったら開始は戻さない(長さを保ったまま5分動いた予定が残る)。
export const toggleStartShiftKeepingEnd: ToggleStartShiftKeepingEnd = async ({ timeFields }) => {
  const original = timeFields.read();
  if (original === "unreadable") {
    return;
  }
  const moved = original.toggleShift();
  if (moved === "cannotMove") {
    return;
  }
  if (!(await timeFields.setIfUnchangedFrom(original, "start", moved.start))) {
    return;
  }
  await timeFields.setIfUnchangedFrom(moved, "end", original.end);
};
