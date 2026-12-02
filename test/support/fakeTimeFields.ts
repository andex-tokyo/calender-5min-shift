import { TimeRange } from "../../src/domain/timeRange.ts";
import { StartTimePick } from "../../src/domain/startTimePick.ts";
import type { TimeFields, TimeFieldName } from "../../src/application/ports/external.ts";
import { MinuteOfDay } from "../../src/domain/minuteOfDay.ts";

const after = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const t = (minutes: number): MinuteOfDay => MinuteOfDay.of(minutes);
export const eventTimeOf = (start: number, end: number): TimeRange => TimeRange.of(t(start), t(end));
export const pickOf = (before: readonly [number, number], pickedStart: number): StartTimePick =>
  StartTimePick.of(eventTimeOf(before[0], before[1]), t(pickedStart));

export type SetCall = { expected: TimeRange; field: TimeFieldName; time: MinuteOfDay };

// selects は setIfUnchangedFrom に渡された欄の名前、sets はその引数、awaitedStarts は readAfterStartShows に渡された開始。
export type FakeState = {
  start: number;
  end: number;
  selects: TimeFieldName[];
  sets: SetCall[];
  awaitedStarts: MinuteOfDay[];
};

// 偽の TimeFields。readAfterStartShows は待たずに今の値を返す。setIfUnchangedFrom は expected と同じか確かめ → 100ms 待ち → 再び確かめ → 開始なら長さを保って終了も動かし、
// 終了なら開始より後のときだけ変える。
export const fakeTimeFields = (start: number, end: number): { timeFields: TimeFields; state: FakeState } => {
  const state: FakeState = { start, end, selects: [], sets: [], awaitedStarts: [] };
  const read = () => eventTimeOf(state.start, state.end);
  const timeFields: TimeFields = {
    read,
    readAfterStartShows: async (start) => {
      state.awaitedStarts.push(start);
      return read();
    },
    setIfUnchangedFrom: async (expected, field, time) => {
      const isExpected = () => state.start === expected.start.minutes && state.end === expected.end.minutes;
      const minutes = time.minutes;
      state.selects.push(field);
      state.sets.push({ expected, field, time });
      if (!isExpected()) {
        return false;
      }
      await after(100);
      if (!isExpected()) {
        return false;
      }
      if (field === "start") {
        const length = state.end - state.start;
        state.start = minutes;
        state.end = minutes + length;
      } else if (minutes > state.start) {
        state.end = minutes;
      }
      return true;
    },
  };
  return { timeFields, state };
};

// どの読み方でも unreadable を返す。setIfUnchangedFrom が呼ばれたら selects に欄の名前を残す。
export const unreadableTimeFields = (): { timeFields: TimeFields; selects: TimeFieldName[] } => {
  const selects: TimeFieldName[] = [];
  return {
    selects,
    timeFields: {
      read: () => "unreadable",
      readAfterStartShows: async () => "unreadable",
      setIfUnchangedFrom: async (_expected, field) => {
        selects.push(field);
        return true;
      },
    },
  };
};
