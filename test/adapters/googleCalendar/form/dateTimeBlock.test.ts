import test from "node:test";
import assert from "node:assert/strict";
import { findDateTimeBlockEnd,
  findDateTimeBlockEndOf,
  findDateTimeSection,
  findFormRows,
  isDateTimePart,
} from "../../../../src/adapters/googleCalendar/form/dateTimeBlock.ts";
import { asElement, node } from "../../../support/fakeCalendar.ts";
import { appendAll,
  at,
  buildLayout,
  closedNames,
  editNames,
  nestedDialog,
  openNames,
  treeEl,
} from "../../../support/fakeTree.ts";

test("findFormRows returns the title row and the date-time row among siblings", () => {
  const root = node(null, "root");
  const titleRow = node(root, "titleRow");
  const title = node(node(titleRow, "wrap"), "title");
  const timeRow = node(root, "timeRow");
  const time = node(node(timeRow, "wrap"), "time");
  const rows = findFormRows(asElement(title), asElement(time));
  assert.deepEqual(rows, { titleRow, dateTimeRow: timeRow });
});

test("findFormRows returns null when unrelated", () => {
  const a = node(null, "a");
  const b = node(null, "b");
  assert.equal(findFormRows(asElement(a), asElement(b)), null);
});

test("findFormRows returns null when the time is inside the title element (rows cannot be told apart)", () => {
  const root = node(null, "root");
  const title = node(node(root, "row"), "title");
  const time = node(title, "time");
  assert.equal(findFormRows(asElement(title), asElement(time)), null);
});

test("findFormRows: タイトルと時刻が同じ行の子なら、行を見分けられないので null", () => {
  const root = node(null, "root");
  const row = node(root, "row");
  const title = node(row, "title");
  const time = node(row, "time");
  assert.equal(findFormRows(asElement(title), asElement(time)), null);
});

test("findFormRows: 時刻の欄が行に包まれず共通の親の直下にあるなら、時刻の行が分からないので null", () => {
  const root = node(null, "root");
  const titleRow = node(root, "titleRow");
  const title = node(titleRow, "title");
  const time = node(root, "time");
  assert.equal(findFormRows(asElement(title), asElement(time)), null);
});

test("findDateTimeBlockEnd: 閉じたダイアログは タイムゾーン・繰り返さない の行を返す", () => {
  const { els } = buildLayout(closedNames);
  assert.equal(findDateTimeBlockEnd(asElement(at(els, 2))), at(els, 3));
});

test("findDateTimeBlockEnd: 開いたダイアログは 繰り返さない の行を返す", () => {
  const { els } = buildLayout(openNames);
  assert.equal(findDateTimeBlockEnd(asElement(at(els, 2))), at(els, 4));
});

test("findDateTimeBlockEnd: 編集画面は 終日・繰り返さない の行を返し、tablist を含めない", () => {
  const { els } = buildLayout(editNames);
  assert.equal(findDateTimeBlockEnd(asElement(at(els, 1))), at(els, 2));
});

test("findDateTimeBlockEnd: 後ろに日時の部品が無ければ dateTimeRow 自身を返す", () => {
  const { els } = buildLayout(["title", "closedDateTime", "guests"]);
  assert.equal(findDateTimeBlockEnd(asElement(at(els, 1))), at(els, 1));
});

test("findDateTimeBlockEnd: 途中の shift5min-row を飛ばして最後の部品を返す", () => {
  const { root, els } = buildLayout(openNames);
  const stale = treeEl("stale");
  stale.className = "shift5min-row";
  root.insertBefore(stale, at(els, 3));
  assert.equal(findDateTimeBlockEnd(asElement(at(els, 2))), at(els, 4));
});

test("isDateTimePart: 終日/タイムゾーン/繰り返しは真、ゲスト・説明・tablist は偽(日英)", () => {
  const truthy = [
    treeEl("a", { labels: ["終日"] }),
    treeEl("b", { labels: ["All day"] }),
    treeEl("c", { text: "タイムゾーン" }),
    treeEl("d", { text: "Time zone" }),
    treeEl("e", { text: "繰り返さない" }),
    treeEl("f", { text: "Does not repeat" }),
    treeEl("g", { labels: ["Start date"] }),
  ];
  const falsy = [
    treeEl("guests", { labels: ["ゲストを追加"], text: "ゲストを追加" }),
    treeEl("desc", { text: "説明を追加" }),
    treeEl("guestsEn", { text: "Add guests" }),
    treeEl("tabs", { tablist: true, text: "Event details Find a time" }),
    treeEl("tabsWithTz", { tablist: true, labels: ["終日"], text: "タイムゾーン" }),
  ];
  truthy.forEach((el) => assert.equal(isDateTimePart(asElement(el)), true, el.name));
  falsy.forEach((el) => assert.equal(isDateTimePart(asElement(el)), false, el.name));
});

test("isDateTimePart: aria-label が「繰り返し」なだけ(文言なし)の行も真", () => {
  assert.equal(isDateTimePart(asElement(treeEl("repeat", { labels: ["繰り返し"] }))), true);
});

test("isDateTimePart: 時刻の表示(data-key)や時刻の入力欄(combobox)を含む行は真", () => {
  for (const el of [
    treeEl("startSummary", { keys: ["startTime"] }),
    treeEl("endSummary", { keys: ["endTime"] }),
    treeEl("startCombobox", { labels: ["開始時間"] }),
    treeEl("endCombobox", { labels: ["End time"] }),
  ]) {
    assert.equal(isDateTimePart(asElement(el)), true, el.name);
  }
});

test("findDateTimeSection: 入れ子のダイアログでは、ゲストの行と兄弟の時計アイコンのまとまりを返す", () => {
  const { body, section, start } = nestedDialog();
  assert.equal(findDateTimeSection(asElement(start), asElement(body)), section);
});

test("findDateTimeSection: 英語表示でも Add guests の行を目印にする", () => {
  const { body, section, start, guests } = nestedDialog();
  guests.textContent = "Add guests";
  assert.equal(findDateTimeSection(asElement(start), asElement(body)), section);
});

test("findDateTimeSection: 後ろにゲストの行が無い(編集画面)なら null", () => {
  const { els } = buildLayout(editNames);
  const start = treeEl("start", { labels: ["開始時間"] });
  at(els, 1).appendChild(start);
  assert.equal(findDateTimeSection(asElement(start), asElement(at(els, 1))), null);
});

test("findDateTimeSection: ゲストの行が stopAt 自身の兄弟でしかないなら null(stopAt より上は見ない)", () => {
  const list = treeEl("list");
  const stopAt = treeEl("section");
  const guests = treeEl("guests", { text: "ゲストを追加" });
  appendAll(list, [stopAt, guests]);
  const start = treeEl("start", { keys: ["startTime"] });
  stopAt.appendChild(start);
  assert.equal(findDateTimeSection(asElement(start), asElement(stopAt)), null);
});

test("findDateTimeBlockEndOf: タイトルと時刻の行が分けられなければ null", () => {
  const title = treeEl("title");
  const start = treeEl("start", { keys: ["startTime"] });
  assert.equal(findDateTimeBlockEndOf(asElement(title), asElement(start)), null);
});

test("findDateTimeBlockEndOf: 入れ子のダイアログでは、時計アイコンのまとまり(ゲストの上)を返す", () => {
  const { title, start, section } = nestedDialog();
  assert.equal(findDateTimeBlockEndOf(asElement(title), asElement(start)), section);
});

test("findDateTimeBlockEndOf: タイトルと時刻の行が兄弟なら、時刻の行に続く最後の部品を返す", () => {
  const { els } = buildLayout(openNames);
  const start = treeEl("start", { labels: ["開始時間"] });
  at(els, 2).appendChild(start);
  assert.equal(findDateTimeBlockEndOf(asElement(at(els, 0)), asElement(start)), at(els, 4));
});
