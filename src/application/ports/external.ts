// ユースケースが呼ぶ外の世界(時刻・画面・設定)。実装は adapters にある。
import type { Mode } from "../../domain/mode.ts";
import type { MinuteOfDay } from "../../domain/minuteOfDay.ts";
import type { TimeRange, Shift } from "../../domain/timeRange.ts";

export type TimeFieldName = "start" | "end";

// 時刻の欄を読んだ結果。予定の画面が無い、または時刻として読めない文字なら unreadable。
export type TimeFieldsReading = TimeRange | "unreadable";

export type TimeFields = {
  read(): TimeFieldsReading;
  // expected は「変える直前に画面がこうなっているはず」の範囲(読んだ画面か、Google の動きから予想した画面)。
  // 利用者が変えていたら何もせずに false。true なら、画面がその時刻になったのを確かめてある。
  setIfUnchangedFrom(expected: TimeRange, field: TimeFieldName, time: MinuteOfDay): Promise<boolean>;
  // 待ちきれなければ、その時点の値を返す。
  readAfterStartShows(start: MinuteOfDay): Promise<TimeFieldsReading>;
};

// direction は押したときの向き(later なら「5分ずらす」、earlier なら「5分戻す」)。
export type ShiftButton = {
  show(direction: Shift, onClick: () => void): void;
  // 押せない状態で出す。開始を5分動かせない予定(短すぎる・日付をまたぐ)に使う。
  // 行は使い回すので、押せるようになったときのために onClick も渡す。
  showDisabled(direction: Shift, onClick: () => void): void;
  hide(): void;
};

// mark で候補に (+5m) を付け、選ぶと5分後が入るようにする。
export type StartFieldDropdown = {
  mark(): void;
  restore(): void;
};

// ずらし済みの開始に合わせて、候補を区切りの時刻と実際の長さにする。
export type EndFieldDropdown = {
  markForShiftedStart(start: MinuteOfDay): void;
  restore(): void;
};

// 今の画面で見つけた予定のフォームの部品。
export type FormParts = {
  readonly timeFields: TimeFields;
  readonly button: ShiftButton;
  readonly startDropdown: StartFieldDropdown;
  readonly endDropdown: EndFieldDropdown;
  readonly isNewEvent: boolean;
};

// 呼ぶたびに、今の画面から予定のフォームの部品を見つけ直す。予定の画面でなければ null。
export type FindFormParts = () => FormParts | null;

export type ModeSetting = {
  load(): Promise<Mode>;
  onChange(listener: (mode: Mode) => void): void;
};
