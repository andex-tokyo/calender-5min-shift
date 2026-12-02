import test from "node:test";
import assert from "node:assert/strict";
import { detectEventEditPage,
  detectEventForm,
  detectQuickCreateDialog,
} from "../../../../src/adapters/googleCalendar/form/eventForm.ts";
import { asDocument, fakeDetectScene, node, type Loose, type Node } from "../../../support/fakeCalendar.ts";

const EDIT_PATH = { pathname: "/calendar/u/0/r/eventedit/abc" };

type FormParts = { title?: boolean; start?: Loose; end?: Loose; sameTree?: boolean };

// タイトル行と時刻の行を持つフォームの入れ物。querySelector は aria-label の文字で要素を返す。
// sameTree が偽なら、時刻の要素をタイトルと別の木に置く(行を分けられない)。
const formRoot = (
  name: string,
  { title = true, start = { tagName: "INPUT", value: "10:00" }, end = null, sameTree = true }: FormParts = {},
): Node => {
  const root = node(null, name);
  const titleEl = title ? node(node(root, "titleRow"), "title") : null;
  const timeRow = node(sameTree ? root : null, "timeRow");
  const startEl = start ? Object.assign(node(timeRow, "start"), start) : null;
  const endEl = end ? Object.assign(node(timeRow, "end"), end) : null;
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
  return root;
};

const docWith = ({ dialog = null, main = null, body = null }: { dialog?: Node | null; main?: Node | null; body?: Node | null }) =>
  asDocument({
    querySelector: (sel: string) =>
      sel === 'div[role="dialog"]' ? dialog : sel === '[role="main"]' ? main : null,
    body,
  });

test("detectEventEditPage: 新規かどうかはパスで決まる(予定IDの無い /r/eventedit だけ新規)", () => {
  const doc = fakeDetectScene();
  const edit = (pathname: string) => detectEventEditPage(doc, { pathname });
  assert.equal(edit("/calendar/u/0/r/eventedit")?.isNewEvent, true);
  assert.equal(edit("/calendar/u/0/r/eventedit/")?.isNewEvent, true);
  assert.equal(edit("/calendar/u/0/r/eventedit/abc")?.isNewEvent, false);
  assert.equal(edit("/calendar/u/0/r/eventedit/duplicate/abc")?.isNewEvent, false);
  assert.equal(edit("/calendar/r/eventedit/duplicate/xxx")?.isNewEvent, false);
  assert.equal(edit("/calendar/u/0/r/week"), null);
});

test("detectQuickCreateDialog: 簡易作成ダイアログはパスによらず常に新規", () => {
  const doc = fakeDetectScene();
  assert.equal(detectQuickCreateDialog(doc, EDIT_PATH)?.isNewEvent, true);
  assert.equal(detectQuickCreateDialog(doc, { pathname: "/calendar/u/0/r/week" })?.isNewEvent, true);
});

test("detect 系: 見つけたフォームは、取り直しに使う自分の検出関数を持つ", () => {
  const doc = fakeDetectScene();
  assert.equal(detectQuickCreateDialog(doc, EDIT_PATH)?.detectAgain, detectQuickCreateDialog);
  assert.equal(detectEventEditPage(doc, EDIT_PATH)?.detectAgain, detectEventEditPage);
});

test("detectQuickCreateDialog: ダイアログが無ければ null", () => {
  assert.equal(detectQuickCreateDialog(docWith({}), EDIT_PATH), null);
});

test("detectQuickCreateDialog: ダイアログにタイトルか開始の欄が無ければ null", () => {
  for (const [label, parts] of [
    ["タイトル無し", { title: false }],
    ["開始無し", { start: null }],
  ] as const) {
    const dialog = formRoot("dialog", parts);
    assert.equal(detectQuickCreateDialog(docWith({ dialog }), EDIT_PATH), null, label);
  }
});

test("detectQuickCreateDialog: タイトルと時刻の行を分けられない(日時のまとまりが無い)なら null", () => {
  const dialog = formRoot("dialog", { sameTree: false });
  assert.equal(detectQuickCreateDialog(docWith({ dialog }), EDIT_PATH), null);
});

test("detectEventEditPage: [role=\"main\"] が無ければ doc.body をフォームの入れ物にする", () => {
  const body = formRoot("body");
  const form = detectEventEditPage(docWith({ body }), EDIT_PATH);
  assert.equal(form?.root, body);
});

test("detectEventForm: ダイアログと編集ページの両方があれば、ダイアログを返す", () => {
  const dialog = formRoot("dialog");
  const main = formRoot("main");
  const form = detectEventForm(docWith({ dialog, main }), EDIT_PATH);
  assert.equal(form?.root, dialog);
  assert.equal(form?.detectAgain, detectQuickCreateDialog);
});

test("detectEventForm: ダイアログが無ければ、編集ページを返す", () => {
  const main = formRoot("main");
  const form = detectEventForm(docWith({ main }), EDIT_PATH);
  assert.equal(form?.root, main);
  assert.equal(form?.detectAgain, detectEventEditPage);
});

test("readStartText: 入力欄(input)は value の前後の空白を除いて読む", () => {
  const main = formRoot("main", { start: { tagName: "INPUT", value: "  10:00 " } });
  assert.equal(detectEventEditPage(docWith({ main }), EDIT_PATH)?.readStartText(), "10:00");
});

test("readStartText: 表示(span)は innerText を前後の空白を除いて読む", () => {
  const main = formRoot("main", { start: { tagName: "SPAN", innerText: " 午前10:00 ", textContent: "x" } });
  assert.equal(detectEventEditPage(docWith({ main }), EDIT_PATH)?.readStartText(), "午前10:00");
});

test("readStartText: 表示(span)に innerText が無ければ textContent を読む", () => {
  const main = formRoot("main", { start: { tagName: "SPAN", textContent: " 午前10:00 " } });
  assert.equal(detectEventEditPage(docWith({ main }), EDIT_PATH)?.readStartText(), "午前10:00");
});

test("readEndText: 終了の欄が無ければ空文字", () => {
  const main = formRoot("main", { end: null });
  assert.equal(detectEventEditPage(docWith({ main }), EDIT_PATH)?.readEndText(), "");
});
