import test from "node:test";
import assert from "node:assert/strict";
import { main } from "../src/main.ts";
import { IcalTime } from "../src/adapters/googleCalendar/timeFormats/icalTime.ts";
import { TimeText } from "../src/adapters/googleCalendar/timeFormats/timeText.ts";
import { MinuteOfDay } from "../src/domain/minuteOfDay.ts";
import { type Loose,
  flush,
  fakeEditPage,
  fakeWin,
  fakeChrome,
  resizeOf,
} from "./support/fakePage.ts";
import { userClickOn } from "./support/fakeDropdownItem.ts";
import { LABEL_ATTR } from "../src/adapters/googleCalendar/form/dropdownMark.ts";

// main と同じ名前のロック。テストで先に取って「時刻の書き換えの途中」を作る。
const LOCK = "shift5min-time-change";

const holdTimeChangeLock = () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const held = navigator.locks.request(LOCK, () => gate);
  return {
    release: () => {
      release();
      return held;
    },
  };
};

// 先に順番待ちに入った時刻の書き換えがすべて終わるまで待つ。
const afterTimeChanges = () => navigator.locks.request(LOCK, async () => {});

const lockRequestCount = async () => {
  const { held = [], pending = [] } = await navigator.locks.query();
  return [...held, ...pending].filter((lock) => lock.name === LOCK).length;
};

const formatTime = (minutes: number) => TimeText.of("00:00").format(MinuteOfDay.of(minutes));

// 偽の編集ページに Google の時刻の選び方を足す。開始を選ぶと長さを保って終了も動かし、終了を選ぶと終了だけ動かす。
const withGoogleTimes = (page: Loose) => {
  const selected: string[] = [];
  let opened: string | null = null;
  const startEl = page.startEl;
  // fakeEditPage は終了の欄を返さないので、フォームと同じく aria-label で探す。
  const endEl = page.root.querySelector('[aria-label="終了時間"]');
  const minutesOf = (el: Loose): number => TimeText.of(el.value).time!.minutes;
  const pickStart = (minutes: number) => {
    const length = minutesOf(endEl) - minutesOf(startEl);
    startEl.value = formatTime(minutes);
    endEl.value = formatTime(minutes + length);
  };
  const pickEnd = (minutes: number) => {
    endEl.value = formatTime(minutes);
  };
  page.root.isConnected = true;
  const dropdowns: Record<string, Loose> = {};
  for (const [field, el, items] of [["start", startEl, page.startItems], ["end", endEl, page.endItems]]) {
    dropdowns[field] = { id: field, querySelectorAll: () => items, appendChild() {} };
    el.click = () => {
      opened = field;
    };
    el.getAttribute = (name: string) => (name === "aria-controls" ? field : null);
  }
  page.doc.getElementById = (id: string) => dropdowns[id] ?? null;
  const createElement = page.doc.createElement;
  page.doc.createElement = (tag: string) => {
    if (tag !== "div") {
      return createElement(tag);
    }
    const item: Loose = {
      dataset: {},
      setAttribute() {},
      click() {
        const minutes = IcalTime.parse(item.dataset.ical)!.minutes;
        selected.push(opened!);
        if (opened === "start") {
          pickStart(minutes);
        } else {
          pickEnd(minutes);
        }
      },
    };
    return item;
  };
  return { selected, pickStart, times: () => [startEl.value, endEl.value] };
};

const shiftButtonOf = (page: Loose) => page.root.querySelectorAll(".shift5min-row")[0].children[0];

// ===== 登録と出し直し =====

test("main: resize・click(capture)・body の MutationObserver を登録する", () => {
  const page = fakeEditPage();
  const fake = fakeWin(page);
  main(fake.win, fakeChrome(false).chromeApi);
  const types = fake.winListeners.map((l: Loose) => l.type);
  assert.deepEqual(types, ["resize"]);
  assert.equal(fake.docListeners.length, 1);
  assert.equal(fake.docListeners[0].type, "click");
  assert.equal(fake.docListeners[0].capture, true);
  assert.equal(fake.observers.length, 1);
  assert.equal(fake.observers[0].target, page.doc.body);
  assert.deepEqual(fake.observers[0].options, { childList: true, subtree: true });
});

test("main: 画面が変わったと MutationObserver が知らせたら、フォームを出し直す", () => {
  const page = fakeEditPage();
  const fake = fakeWin(page);
  main(fake.win, fakeChrome(false).chromeApi);
  assert.equal(page.rows(), 0);
  fake.observers[0].callback([]);
  assert.equal(page.rows(), 1);
});

test("main: 設定を読み込む前は手動モードで出し、読み込んだ値(自動)で出し直す", async () => {
  const page = fakeEditPage();
  const fake = fakeWin(page);
  const chrome = fakeChrome(true);
  main(fake.win, chrome.chromeApi);
  resizeOf(fake)();
  assert.equal(page.rows(), 1);
  chrome.release();
  await flush();
  assert.equal(page.rows(), 0);
  assert.equal(page.startItems[0].getAttribute(LABEL_ATTR), "09:00 (+5m)");
});

test("main: 設定が変わるたびに出し直す", async () => {
  const page = fakeEditPage();
  const fake = fakeWin(page);
  const chrome = fakeChrome(false);
  main(fake.win, chrome.chromeApi);
  chrome.release();
  await flush();
  chrome.change(true);
  assert.equal(page.rows(), 0);
  assert.equal(page.startItems[0].getAttribute(LABEL_ATTR), "09:00 (+5m)");
  chrome.change(false);
  assert.equal(page.rows(), 1);
  assert.equal(page.startItems[0].getAttribute(LABEL_ATTR), null);
});

test("main: 設定の読み込みが終わる前に変わったら、変わった値を使い、あとから届いた読み込みの値で戻さない", async () => {
  const page = fakeEditPage();
  const fake = fakeWin(page);
  const chrome = fakeChrome(false);
  main(fake.win, chrome.chromeApi);
  chrome.change(true);
  chrome.release();
  await flush();
  assert.equal(page.rows(), 0);
  assert.equal(page.startItems[0].getAttribute(LABEL_ATTR), "09:00 (+5m)");
});

test("main: chromeApi が無ければ manual", async () => {
  const page = fakeEditPage();
  const fake = fakeWin(page);
  main(fake.win, undefined);
  await flush();
  assert.equal(page.rows(), 1);
});

test("main: 言語が変わったら、次に画面が変わったときの文言に反映する", async () => {
  const page = fakeEditPage({ lang: "" });
  const fake = fakeWin(page, { language: "en-US" });
  main(fake.win, undefined);
  await flush();
  assert.equal(shiftButtonOf(page).textContent, "Shift 5min");
  fake.win.navigator.language = "ja-JP";
  resizeOf(fake)();
  assert.equal(shiftButtonOf(page).textContent, "5分ずらす");
});

// ===== 時刻の書き換えの順番 =====

test("main: 開始の候補をクリックすると、Google が長さを保って動かした終了を直す", async () => {
  const page = fakeEditPage({ start: "10:05", end: "10:30" });
  const google = withGoogleTimes(page);
  const fake = fakeWin(page);
  main(fake.win, undefined);
  await flush();
  fake.docListeners[0].handler(userClickOn(page.startItems[0]));
  google.pickStart(540);
  await afterTimeChanges();
  assert.deepEqual(google.times(), ["09:00", "09:30"]);
});

test("main: 開始の候補でない項目のクリックでは、時刻の書き換えを順番待ちに入れない", async () => {
  const page = fakeEditPage({ start: "10:05", end: "10:30" });
  withGoogleTimes(page);
  const fake = fakeWin(page);
  main(fake.win, undefined);
  await flush();
  fake.docListeners[0].handler(userClickOn(page.endItems[0]));
  assert.equal(await lockRequestCount(), 0);
});

test("main: 時刻の書き換えの途中で印のある開始を選ぶと、選んだ開始を上書きせず終了だけ5分戻す", async () => {
  const page = fakeEditPage({ start: "10:00", end: "10:30" });
  const google = withGoogleTimes(page);
  const fake = fakeWin(page);
  const chrome = fakeChrome(true);
  main(fake.win, chrome.chromeApi);
  chrome.release();
  await flush();
  const lock = holdTimeChangeLock();
  fake.docListeners[0].handler(userClickOn(page.startItems[0]));
  google.pickStart(545);
  await lock.release();
  await afterTimeChanges();
  assert.deepEqual(google.times(), ["09:05", "09:30"]);
});

test("main: 「5分ずらす」を押すと、終了を保って開始を5分ずらす", async () => {
  const page = fakeEditPage({ start: "10:00", end: "10:30" });
  const google = withGoogleTimes(page);
  const fake = fakeWin(page);
  main(fake.win, undefined);
  await flush();
  shiftButtonOf(page).listeners.click();
  await afterTimeChanges();
  assert.deepEqual(google.times(), ["10:05", "10:30"]);
});

test("main: 時刻の書き換えの途中で押した「5分ずらす」は、順番を待たずに飛ばす", async () => {
  const page = fakeEditPage({ start: "10:00", end: "10:30" });
  const google = withGoogleTimes(page);
  const fake = fakeWin(page);
  main(fake.win, undefined);
  await flush();
  const lock = holdTimeChangeLock();
  shiftButtonOf(page).listeners.click();
  const requestsWhileHeld = await lockRequestCount();
  await lock.release();
  await afterTimeChanges();
  assert.equal(requestsWhileHeld, 1);
  assert.deepEqual(google.selected, []);
});

test("main: 自動モードで開始をずらしている途中に画面が変わっても、二重にずらさない", async () => {
  const page = fakeEditPage({ start: "10:00", end: "10:30", path: "/calendar/u/0/r/eventedit" });
  const google = withGoogleTimes(page);
  const fake = fakeWin(page);
  const chrome = fakeChrome(true);
  main(fake.win, chrome.chromeApi);
  chrome.release();
  await flush();
  fake.observers[0].callback([]);
  await afterTimeChanges();
  assert.deepEqual(google.selected, ["start", "end"]);
  assert.deepEqual(google.times(), ["10:05", "10:30"]);
});
