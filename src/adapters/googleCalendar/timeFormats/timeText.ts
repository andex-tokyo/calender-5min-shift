import { MinuteOfDay } from "../../../domain/minuteOfDay.ts";

type Notation =
  | { readonly type: 'ja12' }
  | { readonly type: 'en12'; readonly upper: boolean; readonly space: boolean }
  | { readonly type: '24h' };

const DEFAULT_NOTATION: Notation = { type: '24h' };

const MAX_MINUTE = 59;

// 時・分の前後に数字が続くもの(112:00, 10:300)は時刻として拾わない。
// am/pm の前の空白は am/pm があるときだけ拾う(無いときに拾うと、置き換えで後ろの空白が消える)。
const TIME_IN_TEXT =
  /(午前|午後)?\s*(?<!\d)(\d{1,2}):(\d{2})(?!\d)(?:(\s*)([APap][Mm]))?/;

// 日本語は 午前0時/午後0時 も 午前12時/午後12時 も使う。
const HOUR_RANGE: Record<Notation['type'], { min: number; max: number }> = {
  ja12: { min: 0, max: 12 },
  en12: { min: 1, max: 12 },
  '24h': { min: 0, max: 23 },
};

const parse = (
  text: string,
): { time: MinuteOfDay; notation: Notation } | null => {
  const match = text.match(TIME_IN_TEXT);
  if (!match) {
    return null;
  }
  const [, jaPeriod, hourText, minuteText, space, enPeriod] = match;
  const notation: Notation = jaPeriod
    ? { type: 'ja12' }
    : enPeriod
      ? {
          type: 'en12',
          upper: /^[AP]/.test(enPeriod),
          space: space!.length > 0,
        }
      : DEFAULT_NOTATION;
  const hours = parseInt(hourText!, 10);
  const minutes = parseInt(minuteText!, 10);
  const range = HOUR_RANGE[notation.type];
  if (hours < range.min || hours > range.max || minutes > MAX_MINUTE) {
    return null;
  }
  if (notation.type === '24h') {
    return { time: MinuteOfDay.of(hours * 60 + minutes), notation };
  }
  const isPm = jaPeriod === '午後' || enPeriod?.toLowerCase() === 'pm';
  return {
    time: MinuteOfDay.of(((hours % 12) + (isPm ? 12 : 0)) * 60 + minutes),
    notation,
  };
};

const formatIn = (time: MinuteOfDay, notation: Notation): string => {
  const minute = String(time.minute).padStart(2, '0');
  const hour12 = time.hour % 12 || 12;
  const isPm = time.hour >= 12;
  switch (notation.type) {
    case 'ja12':
      return `${isPm ? '午後' : '午前'}${hour12}:${minute}`;
    case 'en12': {
      const suffix = isPm ? 'pm' : 'am';
      return `${hour12}:${minute}${notation.space ? ' ' : ''}${notation.upper ? suffix.toUpperCase() : suffix}`;
    }
    case '24h':
      return `${String(time.hour).padStart(2, '0')}:${minute}`;
  }
};

// 画面に出ている時刻の文字("午後1:30（30 分）"、"1:30 PM" など)。表記は言語設定で変わる。
export class TimeText {
  readonly text: string;
  private readonly parsed: { time: MinuteOfDay; notation: Notation } | null;

  private constructor(text: string) {
    this.text = text;
    this.parsed = parse(text);
  }

  static of(text: string | null | undefined): TimeText {
    return new TimeText(text ?? '');
  }

  get time(): MinuteOfDay | null {
    return this.parsed?.time ?? null;
  }

  // 時刻が読めない文字なら 24 時間表記で書く。
  format(time: MinuteOfDay): string {
    return formatIn(time, this.parsed?.notation ?? DEFAULT_NOTATION);
  }

  // 最初の時刻だけを置き換え、他の文字は残す。
  replaceTime(time: MinuteOfDay): string {
    return this.text.replace(TIME_IN_TEXT, this.format(time));
  }
}
