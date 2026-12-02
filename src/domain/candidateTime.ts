import type { MinuteOfDay } from "./minuteOfDay.ts";
import { SHIFT_MIN } from "./timeRange.ts";

// Google が出す開始・終了の時刻の候補を、ずらし済みの開始に合わせて読み替える。
// どれも「表示の時刻」から「その候補を選んだときに入る時刻」を求める。

export type CandidateStartTime = MinuteOfDay | "nextDay";

export type CandidateEndTime = { readonly end: MinuteOfDay; readonly duration: number } | "hidden";

export const candidateStartTime = (shown: MinuteOfDay): CandidateStartTime => {
  const start = shown.plusWithinDay(SHIFT_MIN);
  return start === "outOfDay" ? "nextDay" : start;
};

// Google は終了の候補を「開始から15分おき」に作るので、開始が 12:05 だと 12:20, 12:35… と区切りから5分ずれる。
// 実機(2026-11-27): 開始 12:05 の終了の候補は 12:05(0 分)・12:20(15 分)・12:35(30 分)・1:05(1 時間)…。
export const candidateEndTime = (shownEnd: MinuteOfDay, start: MinuteOfDay): CandidateEndTime => {
  const duration = start.minutesUntilNext(shownEnd) - SHIFT_MIN;
  if (duration <= 0) {
    return "hidden";
  }
  return { end: shownEnd.plusAcrossDays(-SHIFT_MIN), duration };
};
