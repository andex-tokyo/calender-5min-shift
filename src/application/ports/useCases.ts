import type { MinuteOfDay } from "../../domain/minuteOfDay.ts";
import type { StartTimePick } from "../../domain/startTimePick.ts";
import type { FindFormParts, TimeFields } from "./external.ts";

export type UseCase<Input, Output> = (input: Input) => Output;

// ボタンを押したときと、自動モードで新しい予定を開いたときに呼ぶ。
export type ToggleStartShiftKeepingEndInput = { readonly timeFields: TimeFields };
export type ToggleStartShiftKeepingEndOutput = Promise<void>;
export type ToggleStartShiftKeepingEnd = UseCase<ToggleStartShiftKeepingEndInput, ToggleStartShiftKeepingEndOutput>;

// 開始の候補を選んだあとに呼ぶ。
export type KeepEndUnshiftedInput = { readonly timeFields: TimeFields; readonly startTimePick: StartTimePick };
export type KeepEndUnshiftedOutput = Promise<void>;
export type KeepEndUnshifted = UseCase<KeepEndUnshiftedInput, KeepEndUnshiftedOutput>;

// 開始の候補がクリックされたときに呼ぶ。終了の補正は、ほかの書き換えが終わるのを待ってから必ず動く。
export type KeepEndUnshiftedUntilChangesDoneInput = {
  readonly pickedStart: MinuteOfDay;
  readonly findFormParts: FindFormParts;
  readonly runInTurn: (job: () => Promise<void>) => Promise<void>;
};
export type KeepEndUnshiftedUntilChangesDoneOutput = Promise<void> | undefined;
export type KeepEndUnshiftedUntilChangesDone = UseCase<KeepEndUnshiftedUntilChangesDoneInput, KeepEndUnshiftedUntilChangesDoneOutput>;

// 予定の画面が出たとき・変わったときに、何度でも呼ぶ。手動のフォームとして整え直す refreshManualForm と、
// 自動のフォームとして整え直す refreshAutoForm があり、設定でどちらかに切り替える。
export type RefreshFormInput = {
  readonly findFormParts: FindFormParts;
  // 見つけたフォームの時刻の欄で、開始を5分ずらす/戻す。
  readonly shiftStart: (timeFields: TimeFields) => void;
};
export type RefreshFormOutput = void;
export type RefreshForm = UseCase<RefreshFormInput, RefreshFormOutput>;
