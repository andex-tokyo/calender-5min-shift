import { MinuteOfDay } from "./minuteOfDay.ts";

// Google の時刻の候補は15分おき(00/15/30/45)。そこから5分遅らせた開始を「ずらし済み」と呼ぶ。
const GRID_MIN = 15;
export const SHIFT_MIN = 5;

export type Shift = "later" | "earlier";

// 開始を動かすと Google は長さを保って終了も動かすので、その終了も動かしたあとの範囲。
export type MoveResult = TimeRange | "cannotMove";

const isOnGrid = (time: MinuteOfDay): boolean => time.minutes % GRID_MIN === 0;

export const isShiftedTime = (time: MinuteOfDay): boolean => time.minutes % GRID_MIN === SHIFT_MIN;

const minutesOf = (shift: Shift): number => (shift === "later" ? SHIFT_MIN : -SHIFT_MIN);

// 日付をまたぐ予定があるので、start < end は不変条件にしない。
export class TimeRange {
  readonly start: MinuteOfDay;
  readonly end: MinuteOfDay;

  private constructor(start: MinuteOfDay, end: MinuteOfDay) {
    this.start = start;
    this.end = end;
  }

  static of(start: MinuteOfDay, end: MinuteOfDay): TimeRange {
    return new TimeRange(start, end);
  }

  equals(other: TimeRange): boolean {
    return this.start === other.start && this.end === other.end;
  }

  isShifted(): boolean {
    return isShiftedTime(this.start);
  }

  shiftOnToggle(): Shift {
    return this.isShifted() ? "earlier" : "later";
  }

  toggleShift(): MoveResult {
    return this.moveStart(this.shiftOnToggle());
  }

  moveStart(shift: Shift): MoveResult {
    const minutes = minutesOf(shift);
    // 開始は同じ日に収める。終了は翌日の0時台もありうるので、日をまたいでよい。
    const start = this.start.plusWithinDay(minutes);
    if (start === "outOfDay" || !start.isBefore(this.end)) {
      return "cannotMove";
    }
    return TimeRange.of(start, this.end.plusAcrossDays(minutes));
  }

  canAutoShift(): boolean {
    return isOnGrid(this.start) && this.moveStart("later") !== "cannotMove";
  }
}
