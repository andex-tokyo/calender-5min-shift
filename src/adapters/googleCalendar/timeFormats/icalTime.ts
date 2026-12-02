import { MinuteOfDay } from "../../../domain/minuteOfDay.ts";

const twoDigits = (n: number): string => String(n).padStart(2, "0");

// Google の時刻のドロップダウンの項目が持つ data-ical("T093000")。Google はクリックされた項目のこれで時刻を決める。
export const IcalTime = {
  from(time: MinuteOfDay): string {
    return `T${twoDigits(time.hour)}${twoDigits(time.minute)}00`;
  },

  parse(ical: string | null | undefined): MinuteOfDay | null {
    const match = (ical ?? "").match(/^T(\d{2})(\d{2})(\d{2})$/);
    if (!match) {
      return null;
    }
    const hours = parseInt(match[1]!, 10);
    const minutes = parseInt(match[2]!, 10);
    if (hours > 23 || minutes > 59) {
      return null;
    }
    return MinuteOfDay.of(hours * 60 + minutes);
  },
};
