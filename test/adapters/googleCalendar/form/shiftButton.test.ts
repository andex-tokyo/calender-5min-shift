import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { EventForm } from "../../../../src/adapters/googleCalendar/form/eventForm.ts";
import { shiftButtonLabel,
  shiftButtonDisabledReason,
  createShiftRow,
  alignRowToTitle,
  placeRowAfter,
  mountShiftButton,
  relabelShiftButton,
  unmountShiftButton,
} from "../../../../src/adapters/googleCalendar/form/shiftButton.ts";
import { at,
  buildLayout,
  closedNames,
  editNames,
  openNames,
  rowSpecOf,
  treeEl,
  type TreeEl,
} from "../../../support/fakeTree.ts";

// 偽物は素のオブジェクト。境界で本体の型に寄せる。
const asElement = (fake: unknown): Element => fake as Element;
const asHtml = (fake: unknown): HTMLElement => fake as HTMLElement;
const asDoc = (fake: unknown): Document => fake as Document;
const asForm = (fake: unknown): EventForm => fake as EventForm;

test("shiftButtonLabel: lang が ja で始まれば日本語、それ以外は英語で、direction で文言が決まる", () => {
  const cases = [
    ["ja", "later", "5分ずらす"],
    ["ja", "earlier", "5分戻す"],
    ["ja-JP", "later", "5分ずらす"],
    ["ja-JP", "earlier", "5分戻す"],
    ["en", "later", "Shift 5min"],
    ["en", "earlier", "Shift back 5min"],
    ["", "later", "Shift 5min"],
    ["", "earlier", "Shift back 5min"],
  ] as const;
  for (const [lang, direction, expected] of cases) {
    assert.equal(shiftButtonLabel(lang, direction), expected, `${lang}/${direction}`);
  }
});

type FakeRect = {
  style: { marginLeft?: string };
  getBoundingClientRect: () => { left: number; width: number };
};

// getBoundingClientRect の left が 基準値 + marginLeft になる偽要素
const fakeRect = (baseLeft: number, width: number): FakeRect => {
  const el: FakeRect = {
    style: {},
    getBoundingClientRect: () => ({
      left: baseLeft + (parseFloat(el.style.marginLeft ?? "") || 0),
      width,
    }),
  };
  return el;
};

const leftOf = (el: FakeRect): number => el.getBoundingClientRect().left;

test("alignRowToTitle: 行の左端がタイトル欄の左端に一致し、2回呼んでも変わらない", () => {
  for (const [rowBase, titleLeft] of [
    [16, 80],
    [40, 120],
  ] as const) {
    const row = fakeRect(rowBase, 300);
    const title = fakeRect(titleLeft, 200);
    alignRowToTitle(asHtml(row), asElement(title));
    assert.equal(leftOf(row), titleLeft);
    const written = row.style.marginLeft;
    alignRowToTitle(asHtml(row), asElement(title));
    assert.equal(row.style.marginLeft, written);
    assert.equal(leftOf(row), titleLeft);
  }
});

test("alignRowToTitle: タイトルか行の width が 0 なら style を書かない", () => {
  const hiddenTitle = fakeRect(80, 0);
  const row = fakeRect(16, 300);
  alignRowToTitle(asHtml(row), asElement(hiddenTitle));
  assert.deepEqual(row.style, {});
  const hiddenRow = fakeRect(16, 0);
  alignRowToTitle(asHtml(hiddenRow), asElement(fakeRect(80, 200)));
  assert.deepEqual(hiddenRow.style, {});
});

test("alignRowToTitle: ずれが 0.5px 未満なら書かず、0.5px 以上なら書く", () => {
  const near = fakeRect(16, 300);
  near.style.marginLeft = "63.6px"; // 合わせるには 64px。差 0.4px
  alignRowToTitle(asHtml(near), asElement(fakeRect(80, 200)));
  assert.equal(near.style.marginLeft, "63.6px");
  const off = fakeRect(16, 300);
  off.style.marginLeft = "63.5px"; // 差 0.5px
  alignRowToTitle(asHtml(off), asElement(fakeRect(80, 200)));
  assert.equal(off.style.marginLeft, "64px");
});

test("alignRowToTitle: marginLeft が空や auto なら 0 とみなして合わせる", () => {
  for (const marginLeft of ["", "auto"]) {
    const row = fakeRect(16, 300);
    row.style.marginLeft = marginLeft;
    alignRowToTitle(asHtml(row), asElement(fakeRect(80, 200)));
    assert.equal(row.style.marginLeft, "64px", marginLeft);
  }
});

// 左端は alignRowToTitle が合わせるので、行に固定の横余白があると二重にずれる。
test("styles.css: ボタン行に固定の横の余白(margin/padding)が無い", () => {
  const css = fs.readFileSync(path.join(import.meta.dirname, "../../../../styles.css"), "utf8");
  const rowBody = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => /\.shift5min-row$/.test((m[1] ?? "").trim()))
    .map((m) => m[2] ?? "")
    .join("\n");
  assert.doesNotMatch(rowBody, /(^|[\s;])(margin|padding)(-left|-right|-inline[\w-]*)?\s*:/);
});

// ===== ボタン行の配置 (日時のまとまりの直後) =====

const mountedEndOf = (names: string[], endIndex: number, lang = "ja") => {
  const { root, els } = buildLayout(names, lang);
  const form = asForm({ root, dateTimeEnd: at(els, endIndex) });
  return { root, els, form };
};

const noop = (): void => {};

const rowOf = (el: HTMLElement): TreeEl => el as unknown as TreeEl;

const shiftRowsOf = (root: TreeEl): TreeEl[] => root.querySelectorAll(".shift5min-row");

const shiftRowNamed = (name: string): TreeEl => {
  const row = treeEl(name);
  row.className = "shift5min-row";
  return row;
};

test("mountShiftButton: まとまりの最後の直後に行を1つ置く", () => {
  const { root, els, form } = mountedEndOf(openNames, 4);
  const row = rowOf(mountShiftButton(form, { onClick: noop, fallbackLang: "en", direction: "later", disabled: false }));
  assert.equal(at(els, 4).nextElementSibling, row);
  assert.equal(row.parentElement, root);
  assert.equal(shiftRowsOf(root).length, 1);
});

test("mountShiftButton: 子が開いた並びに替わったら、行は新しいまとまりの直後へ移る", () => {
  const { root, form } = mountedEndOf(closedNames, 3);
  const row = rowOf(mountShiftButton(form, { onClick: noop, fallbackLang: "en", direction: "later", disabled: false }));
  // 行は古い位置に残したまま、子を開いた状態の並びに差し替える
  const open = openNames.map(rowSpecOf);
  root.children.slice().forEach((c) => {
    if (c !== row) {
      c.remove();
    }
  });
  open.forEach((el) => root.insertBefore(el, row));
  const next = asForm({ ...form, dateTimeEnd: at(open, 4) });
  const moved = rowOf(mountShiftButton(next, { onClick: noop, fallbackLang: "en", direction: "later", disabled: false }));
  assert.equal(moved, row);
  assert.equal(at(open, 4).nextElementSibling, row);
  assert.equal(shiftRowsOf(root).length, 1);
});

test("mountShiftButton: 何度呼んでも行は1つ", () => {
  const { root, form } = mountedEndOf(openNames, 4);
  const opts = { onClick: noop, fallbackLang: "en", direction: "later", disabled: false } as const;
  const first = rowOf(mountShiftButton(form, opts));
  const second = rowOf(mountShiftButton(form, opts));
  assert.equal(second, first);
  assert.deepEqual(shiftRowsOf(root), [first]);
});

test("mountShiftButton: 行が2つ以上あれば、DOM の並びで最初の行を残して他を外す", () => {
  const { root, els, form } = mountedEndOf(openNames, 4);
  const opts = { onClick: noop, fallbackLang: "en", direction: "later", disabled: false } as const;
  const mounted = rowOf(mountShiftButton(form, opts));
  const firstExtra = shiftRowNamed("firstExtra");
  const secondExtra = shiftRowNamed("secondExtra");
  root.insertBefore(firstExtra, at(els, 0));
  root.insertBefore(secondExtra, at(els, 2));
  const row = rowOf(mountShiftButton(form, opts));
  assert.equal(row, firstExtra);
  assert.deepEqual(shiftRowsOf(root), [firstExtra]);
  assert.equal(at(els, 4).nextElementSibling, firstExtra);
  assert.equal(secondExtra.parentElement, null);
  assert.equal(mounted.parentElement, null);
});

test("mountShiftButton: 作ったボタンのクリックが onClick を呼ぶ(既存の行を再利用したときの onClick は使わない)", () => {
  const { root, form } = mountedEndOf(editNames, 2);
  const listeners: { type: string; handler: () => void }[] = [];
  const doc = root.ownerDocument;
  if (!doc) {
    throw new Error("no ownerDocument");
  }
  doc.createElement = () => {
    const el = treeEl("created");
    el.addEventListener = (type, handler) => listeners.push({ type, handler });
    return el;
  };
  const calls: string[] = [];
  mountShiftButton(form, { onClick: () => calls.push("first"), fallbackLang: "en", direction: "later", disabled: false });
  assert.equal(listeners.length, 1);
  assert.equal(listeners[0]?.type, "click");
  listeners[0]?.handler();
  assert.deepEqual(calls, ["first"]);
  mountShiftButton(form, { onClick: () => calls.push("second"), fallbackLang: "en", direction: "later", disabled: false });
  assert.equal(listeners.length, 1);
  assert.equal(shiftRowsOf(root).length, 1);
});

test("mountShiftButton: doc の lang が空なら fallbackLang で文言が決まる", () => {
  const empty = mountedEndOf(editNames, 2, "");
  const jaRow = rowOf(mountShiftButton(empty.form, { onClick: noop, fallbackLang: "ja-JP", direction: "later", disabled: false }));
  assert.equal(jaRow.children[0]?.textContent, "5分ずらす");
  const enEmpty = mountedEndOf(editNames, 2, "");
  const enRow = rowOf(mountShiftButton(enEmpty.form, { onClick: noop, fallbackLang: "en-US", direction: "later", disabled: false }));
  assert.equal(enRow.children[0]?.textContent, "Shift 5min");
  // doc の lang があればそちらが優先
  const docJa = mountedEndOf(editNames, 2, "ja");
  const row = rowOf(mountShiftButton(docJa.form, { onClick: noop, fallbackLang: "en-US", direction: "later", disabled: false }));
  assert.equal(row.children[0]?.textContent, "5分ずらす");
});

test("mountShiftButton: direction で文言が決まり、置いてある行も direction に合わせて書き換える", () => {
  const { form } = mountedEndOf(editNames, 2, "ja");
  const row = rowOf(mountShiftButton(form, { onClick: noop, fallbackLang: "en", direction: "earlier", disabled: false }));
  assert.equal(row.children[0]?.textContent, "5分戻す");
  mountShiftButton(form, { onClick: noop, fallbackLang: "en", direction: "later", disabled: false });
  assert.equal(row.children[0]?.textContent, "5分ずらす");
});

test("mountShiftButton: disabled ならボタンを押せなくして理由を title に出し、替わっても行は作り直さず属性だけ合わせる", () => {
  const { root, form } = mountedEndOf(editNames, 2, "ja");
  const doc = root.ownerDocument;
  if (!doc) {
    throw new Error("no ownerDocument");
  }
  doc.createElement = (tag: string) => treeEl(tag);
  const buttonOf = (row: HTMLElement) => rowOf(row).children[0] as unknown as { disabled: boolean; title: string };
  const row = mountShiftButton(form, { onClick: noop, fallbackLang: "en", direction: "later", disabled: true });
  assert.equal(buttonOf(row).disabled, true);
  assert.equal(buttonOf(row).title, "この予定は5分動かせません");
  assert.equal(mountShiftButton(form, { onClick: noop, fallbackLang: "en", direction: "later", disabled: false }), row);
  assert.equal(shiftRowsOf(root).length, 1);
  assert.equal(buttonOf(row).disabled, false);
  assert.equal(buttonOf(row).title, "");
});

test("shiftButtonDisabledReason: lang が ja で始まれば日本語、それ以外は英語", () => {
  assert.equal(shiftButtonDisabledReason("ja-JP"), "この予定は5分動かせません");
  assert.equal(shiftButtonDisabledReason("en-US"), "This event can't be moved by 5 minutes");
});

test("createShiftRow: 行は shift5min-row、ボタンは custom-shift-button で、クリックを束ねる", () => {
  const listeners: { type: string; handler: () => void }[] = [];
  const doc = {
    createElement: () => {
      const el = treeEl("created");
      el.addEventListener = (type, handler) => listeners.push({ type, handler });
      return el;
    },
  };
  const row = rowOf(createShiftRow(asDoc(doc), "ラベル", noop));
  assert.equal(row.className, "shift5min-row");
  const button = row.children[0];
  assert.equal(button?.className, "custom-shift-button");
  assert.equal(button?.type, "button");
  assert.equal(button?.textContent, "ラベル");
  assert.deepEqual(listeners, [{ type: "click", handler: noop }]);
});

test("placeRowAfter: 同じ親の離れた位置にある行を、基準の直後へ動かす", () => {
  const { root, els } = buildLayout(["title", "kindTab", "guests"]);
  const row = treeEl("row");
  root.appendChild(row);
  const placed = placeRowAfter(asElement(row), asElement(at(els, 0)));
  assert.equal(placed, row);
  assert.equal(at(els, 0).nextElementSibling, row);
});

test("placeRowAfter: 別の親にある行も、基準の直後へ移す", () => {
  const { root, els } = buildLayout(["title", "kindTab", "guests"]);
  const row = treeEl("row");
  at(els, 2).appendChild(row);
  placeRowAfter(asElement(row), asElement(at(els, 0)));
  assert.equal(row.parentElement, root);
  assert.equal(at(els, 0).nextElementSibling, row);
  assert.deepEqual(at(els, 2).children, []);
});

test("placeRowAfter: 既に基準の直後なら insertBefore を呼ばない(DOM に触れない)", () => {
  const { root, els } = buildLayout(["title", "kindTab", "guests"]);
  const row = treeEl("row");
  root.insertBefore(row, at(els, 1));
  const before = root.insertCount;
  placeRowAfter(asElement(row), asElement(at(els, 0)));
  placeRowAfter(asElement(row), asElement(at(els, 0)));
  assert.equal(root.insertCount, before);
  assert.equal(at(els, 0).nextElementSibling, row);
});

test("placeRowAfter: 基準に親が無ければ動かさずに行を返す", () => {
  const { root, els } = buildLayout(["title", "guests"]);
  const row = treeEl("row");
  root.appendChild(row);
  const orphan = treeEl("orphan");
  const placed = placeRowAfter(asElement(row), asElement(orphan));
  assert.equal(placed, row);
  assert.equal(row.parentElement, root);
  assert.deepEqual(root.children, [at(els, 0), at(els, 1), row]);
});

test("unmountShiftButton: root 内の .shift5min-row を全部外す", () => {
  const { root, els } = buildLayout(["title", "guests"]);
  for (const target of [at(els, 0), at(els, 1)]) {
    target.appendChild(shiftRowNamed("r"));
  }
  unmountShiftButton(asForm({ root }));
  assert.equal(shiftRowsOf(root).length, 0);
});

// ===== 文言の切り替え =====

type FakeButton = { textContent: string; writes: number };

const fakeButtonRow = (text: string) => {
  let value = text;
  const button: FakeButton = {
    get textContent() {
      return value;
    },
    set textContent(v: string) {
      value = v;
      button.writes += 1;
    },
    writes: 0,
  };
  return {
    row: asElement({ querySelector: (sel: string) => (sel === "button" ? button : null) }),
    button,
  };
};

test("relabelShiftButton: 文言を書き換え、同じ文言なら textContent に書かない(DOM に触れない)", () => {
  const { row, button } = fakeButtonRow("5分ずらす");
  relabelShiftButton(row, "5分ずらす");
  assert.equal(button.writes, 0);
  relabelShiftButton(row, "5分戻す");
  relabelShiftButton(row, "5分戻す");
  assert.equal(button.textContent, "5分戻す");
  assert.equal(button.writes, 1);
});

test("relabelShiftButton: ボタンが無ければ何もしない", () => {
  assert.doesNotThrow(() => relabelShiftButton(asElement({ querySelector: () => null }), "5分ずらす"));
});

// 実機(2026-12-02): 行を div にすると、Google が日時のまとまりを描き直すたびに自分の要素として使い回し、
// 約0.4秒ごとに消しては作り直す状態が続いた(ホバーの色がちらつく)。div 以外の要素なら使い回されない。
test("createShiftRow: 行は Google が使い回さないよう、div ではなく独自のタグ shift5min-row で作る", () => {
  const tags: string[] = [];
  const doc = {
    createElement: (tag: string) => {
      tags.push(tag);
      return treeEl(tag);
    },
  };
  createShiftRow(asDoc(doc), "ラベル", noop);
  assert.deepEqual(tags, ["button", "shift5min-row"]);
});
