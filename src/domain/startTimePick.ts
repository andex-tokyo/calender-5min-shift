import type { MinuteOfDay } from "./minuteOfDay.ts";
import { SHIFT_MIN, isShiftedTime, type TimeRange } from "./timeRange.ts";

// 開始の候補を選び直したときの段階。
//
//   StartTimePick ──observe(画面)──┬─→ NotApplied        選んだ開始が画面に出ていない、または同じ開始
//                                 ├─→ EndChangedByUser  長さが保たれていない(利用者が終了も変えた)
//                                 └─→ LengthKept        Google が長さを保って終了も動かした
//
// どの段階も endFix() で終了の直し方を答える。直すのは LengthKept だけ。

export type EndFix = MinuteOfDay | "keep";

export interface ObservedStartChange {
  endFix(): EndFix;
}

const shiftIn = (start: MinuteOfDay): number => (isShiftedTime(start) ? SHIFT_MIN : 0);

export class StartTimePick {
  readonly before: TimeRange;
  readonly newStart: MinuteOfDay;

  private constructor(before: TimeRange, newStart: MinuteOfDay) {
    this.before = before;
    this.newStart = newStart;
  }

  static of(before: TimeRange, newStart: MinuteOfDay): StartTimePick {
    return new StartTimePick(before, newStart);
  }

  observe(afterChange: TimeRange): ObservedStartChange {
    if (afterChange.start !== this.newStart || this.newStart === this.before.start) {
      return new NotApplied();
    }
    const startMoved = this.newStart.minutes - this.before.start.minutes;
    if (afterChange.end.minutes !== this.before.end.minutes + startMoved) {
      return new EndChangedByUser();
    }
    return new LengthKept(this.before.start, afterChange);
  }
}

export class NotApplied implements ObservedStartChange {
  endFix(): EndFix {
    return "keep";
  }
}

export class EndChangedByUser implements ObservedStartChange {
  endFix(): EndFix {
    return "keep";
  }
}

// Google が終了に持ち込んだ5分ずらしを外す。
export class LengthKept implements ObservedStartChange {
  readonly startBefore: MinuteOfDay;
  readonly afterChange: TimeRange;

  constructor(startBefore: MinuteOfDay, afterChange: TimeRange) {
    this.startBefore = startBefore;
    this.afterChange = afterChange;
  }

  endFix(): EndFix {
    const shiftDropped = shiftIn(this.startBefore);
    const shiftAdded = shiftIn(this.afterChange.start);
    const end = this.afterChange.end.plusWithinDay(shiftDropped - shiftAdded);
    if (shiftDropped === shiftAdded || end === "outOfDay" || !this.afterChange.start.isBefore(end)) {
      return "keep";
    }
    return end;
  }
}
