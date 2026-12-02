export const MINUTES_PER_DAY = 24 * 60;

// 1日の中の時刻。中身は 0時からの分(10:05 → 605)。
// 同じ分ならいつも同じインスタンスを返すので、=== で比べられる。
export class MinuteOfDay {
  readonly minutes: number;

  private constructor(minutes: number) {
    this.minutes = minutes;
  }

  private static readonly all: readonly MinuteOfDay[] = Array.from(
    { length: MINUTES_PER_DAY },
    (_, minutes) => new MinuteOfDay(minutes),
  );

  static of(minutes: number): MinuteOfDay {
    if (!Number.isInteger(minutes) || minutes < 0 || minutes >= MINUTES_PER_DAY) {
      throw new RangeError(`MinuteOfDay must be an integer in 0..${MINUTES_PER_DAY - 1}: ${minutes}`);
    }
    return MinuteOfDay.all[minutes]!;
  }

  get hour(): number {
    return Math.floor(this.minutes / 60);
  }

  get minute(): number {
    return this.minutes % 60;
  }

  plusWithinDay(minutes: number): MinuteOfDay | "outOfDay" {
    const next = this.minutes + minutes;
    return next >= 0 && next < MINUTES_PER_DAY ? MinuteOfDay.of(next) : "outOfDay";
  }

  // 23:55 の 10 分後 → 0:05
  plusAcrossDays(minutes: number): MinuteOfDay {
    const next = this.minutes + minutes;
    return MinuteOfDay.of(((next % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY);
  }

  isBefore(other: MinuteOfDay): boolean {
    return this.minutes < other.minutes;
  }

  // other のほうが前なら、翌日の other までとして数える。
  minutesUntilNext(other: MinuteOfDay): number {
    return (other.minutes - this.minutes + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  }

  toString(): string {
    return `${this.hour}:${String(this.minute).padStart(2, "0")}`;
  }
}
