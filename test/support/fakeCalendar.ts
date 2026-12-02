import type { EventForm } from "../../src/adapters/googleCalendar/form/eventForm.ts";
import { IcalTime } from "../../src/adapters/googleCalendar/timeFormats/icalTime.ts";
import { TimeText } from "../../src/adapters/googleCalendar/timeFormats/timeText.ts";
import { MinuteOfDay } from "../../src/domain/minuteOfDay.ts";

// 偽物は素のオブジェクト。境界で本体の型に寄せる。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = any;

export const asForm = (fake: unknown): EventForm => fake as EventForm;

export const asElement = (fake: unknown): Element => fake as Element;

export const asDocument = (fake: unknown): Document => fake as Document;

type Texts = { start: string; end: string };

// selectTimeByAddingItem 用の素のオブジェクトで組んだフォーム。appendChild/click の呼び出しを記録する。
// texts は書き込む欄の今の文字(readStartText/readEndText が返す)。
export const fakeForm = (texts: Texts = { start: "10:00", end: "10:30" }) => {
  const calls: { appended: Loose[]; clicked: string[] } = { appended: [], clicked: [] };
  const dropdown = { id: "lb", appendChild: (o: unknown) => calls.appended.push(o) };
  const combobox = {
    click: () => calls.clicked.push("combobox"),
    getAttribute: (name: string) => (name === "aria-controls" ? "lb" : null),
  };
  const doc = {
    getElementById: (id: string) => (id === "lb" ? dropdown : null),
    querySelector: () => null,
    createElement: () => ({
      dataset: {},
      attrs: {} as Record<string, string>,
      setAttribute(name: string, value: string) {
        this.attrs = { ...this.attrs, [name]: value };
      },
      click() {
        calls.clicked.push("item");
      },
    }),
  };
  const root: Loose = {
    ownerDocument: doc,
    isConnected: true,
    querySelector: () => combobox,
    contains: (el: unknown) => el === combobox,
  };
  return {
    form: asForm({
      root,
      readStartText: () => texts.start,
      readEndText: () => texts.end,
    }),
    root,
    calls,
    texts,
  };
};

// 時刻が表示(span)だけの簡易作成ダイアログ。表示をクリックすると(opens が真なら)入力欄が現れる。
export const fakeCollapsedForm = ({ opens }: { opens: boolean }) => {
  const { form, root, calls } = fakeForm();
  const combobox = root.querySelector("input");
  let opened = false;
  const summary = {
    click() {
      calls.clicked.push("summary");
      opened = opens;
    },
  };
  root.querySelector = (sel: string) => {
    if (sel.includes("data-key")) {
      return opened ? null : summary;
    }
    return opened ? combobox : null;
  };
  return { form, calls };
};

export type Node = {
  name: string;
  parentElement: Node | null;
  children: Node[];
  contains(other: Node): boolean;
  [key: string]: Loose;
};

export const node = (parentElement: Node | null, name: string): Node => {
  const n: Node = {
    name,
    parentElement,
    children: [],
    contains(other: Node) {
      for (let c: Node | null = other; c; c = c.parentElement) {
        if (c === n) {
          return true;
        }
      }
      return false;
    },
  };
  if (parentElement) {
    parentElement.children.push(n);
  }
  return n;
};

// detect 系の isNewEvent 用に、木と querySelector だけを持つ偽の画面を組む。
export const fakeDetectScene = (): Document => {
  const root = node(null, "root");
  root.isConnected = true;
  const titleEl = node(node(root, "titleRow"), "title");
  const startEl = node(node(root, "timeRow"), "start");
  const endEl = node(startEl.parentElement, "end");
  startEl.tagName = "INPUT";
  startEl.value = "10:00";
  endEl.tagName = "INPUT";
  endEl.value = "10:30";
  root.querySelector = (sel: string) => {
    if (sel.includes("開始時間")) {
      return startEl;
    }
    if (sel.includes("終了時間")) {
      return endEl;
    }
    if (sel.includes("タイトル")) {
      return titleEl;
    }
    return null;
  };
  return asDocument({
    querySelector: (sel: string) =>
      sel === '[role="main"]' || sel === 'div[role="dialog"]' ? root : null,
    body: root,
  });
};

// 偽の Google: 開始/終了の表示と、項目クリックで開始を変え、長さを保って終了を動かす。
// collapsed が真なら、時刻は表示(span)だけで、表示をクリックするまで入力欄(combobox)が無い。
export const fakeGoogleForm = (
  startMin: number,
  endMin: number,
  { collapsed = false }: { collapsed?: boolean } = {},
) => {
  const state: { start: number; end: number; which: string | null; clicks: string[]; opened: boolean } =
    { start: startMin, end: endMin, which: null, clicks: [], opened: !collapsed };
  const fmt = (m: number) => TimeText.of("00:00").format(MinuteOfDay.of(m));
  const dropdown = { id: "lb", appendChild() {} };
  const summary = {
    click() {
      state.opened = true;
    },
  };
  const combos: Record<string, Loose> = {};
  for (const which of ["start", "end"]) {
    combos[which] = {
      click() {
        state.which = which;
        state.clicks.push(which);
      },
      getAttribute: (n: string) => (n === "aria-controls" ? "lb" : null),
    };
  }
  const doc = {
    getElementById: (id: string) => (id === "lb" ? dropdown : null),
    querySelector: () => null,
    createElement: () => ({
      dataset: {} as Record<string, string>,
      setAttribute() {},
      click() {
        const m = IcalTime.parse(this.dataset.ical)!.minutes;
        if (state.which === "start") {
          const length = state.end - state.start;
          state.start = m;
          state.end = m + length;
        } else if (m > state.start) {
          state.end = m;
        }
      },
    }),
  };
  const root = {
    ownerDocument: doc,
    isConnected: true,
    querySelectorAll: () => [],
    querySelector: (sel: string) => {
      if (sel.includes("data-key")) {
        return state.opened ? null : summary;
      }
      if (!state.opened) {
        return null;
      }
      return sel.includes("開始時間") ? combos.start : sel.includes("終了時間") ? combos.end : null;
    },
    contains: (el: unknown) => el === combos.start || el === combos.end,
  };
  const form = asForm({
    root,
    readStartText: () => fmt(state.start),
    readEndText: () => fmt(state.end),
  });
  return { form, state };
};

export const after = (ms: number) => new Promise((r) => setTimeout(r, ms));

// console.warn を捕まえて fn を実行する。
export const captureWarnings = async <T>(fn: () => T | Promise<T>): Promise<{ result: T; logs: unknown[][] }> => {
  const logs: unknown[][] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]) => logs.push(args);
  try {
    return { result: await fn(), logs };
  } finally {
    console.warn = original;
  }
};
