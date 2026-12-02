// dateTimeBlock・shiftButton のテストで使う、木の操作だけを持つ偽要素と、フォームの並びの組み立て。

// isDateTimePart が見る中身。labels は aria-label、keys は data-key、tablist はタブを含むか。
export type TreeSpec = { labels?: string[]; keys?: string[]; text?: string; tablist?: boolean };

export type FakeDoc = {
  documentElement: { lang: string };
  createElement: (tag: string) => TreeEl;
};

export type TreeEl = {
  name: string;
  className: string;
  parentElement: TreeEl | null;
  children: TreeEl[];
  insertCount: number;
  textContent: string;
  type?: string;
  ownerDocument?: FakeDoc;
  readonly nextElementSibling: TreeEl | null;
  readonly nextSibling: TreeEl | null;
  appendChild: (child: TreeEl) => TreeEl;
  insertBefore: (child: TreeEl, ref: TreeEl | null) => TreeEl;
  remove: () => void;
  contains: (other: TreeEl) => boolean;
  addEventListener: (type: string, handler: () => void) => void;
  querySelectorAll: (sel: string) => TreeEl[];
  querySelector: (sel: string) => object | null;
};

const detach = (child: TreeEl): void => {
  if (child.parentElement) {
    const list = child.parentElement.children;
    list.splice(list.indexOf(child), 1);
  }
};

export const treeEl = (name: string, spec: TreeSpec = {}): TreeEl => {
  const sibling = (offset: number): TreeEl | null => {
    if (!n.parentElement) {
      return null;
    }
    const list = n.parentElement.children;
    return list[list.indexOf(n) + offset] || null;
  };
  const n: TreeEl = {
    name,
    className: "",
    parentElement: null,
    children: [],
    insertCount: 0,
    textContent: spec.text || "",
    get nextElementSibling() {
      return sibling(1);
    },
    get nextSibling() {
      return sibling(1);
    },
    appendChild: (child) => {
      detach(child);
      n.children.push(child);
      child.parentElement = n;
      return child;
    },
    insertBefore: (child, ref) => {
      n.insertCount += 1;
      detach(child);
      const index = ref ? n.children.indexOf(ref) : n.children.length;
      n.children.splice(index, 0, child);
      child.parentElement = n;
      return child;
    },
    remove: () => {
      detach(n);
      n.parentElement = null;
    },
    contains: (other) => {
      for (let el: TreeEl | null = other; el; el = el.parentElement) {
        if (el === n) {
          return true;
        }
      }
      return false;
    },
    addEventListener: () => {},
    querySelectorAll: (sel) => {
      const found: TreeEl[] = [];
      const walk = (el: TreeEl): void =>
        el.children.forEach((c) => {
          if (sel === ".shift5min-row" && c.className === "shift5min-row") {
            found.push(c);
          }
          walk(c);
        });
      walk(n);
      return found;
    },
    querySelector: (sel) => {
      if (sel === "button") {
        return n.children.find((c) => c.name === "button") ?? null;
      }
      if (sel === '[role="tablist"]') {
        return spec.tablist ? {} : null;
      }
      const hit =
        (spec.labels || []).some((l) => sel.includes(`[aria-label="${l}"]`)) ||
        (spec.keys || []).some((k) => sel.includes(`data-key="${k}"`));
      return hit ? {} : null;
    },
  };
  return n;
};

export const fakeDoc = (lang: string): FakeDoc => ({
  documentElement: { lang },
  createElement: (tag: string) => treeEl(tag),
});

export const appendAll = (parent: TreeEl, children: TreeEl[]): void =>
  children.forEach((c) => parent.appendChild(c));

const rowSpecs: Record<string, () => TreeEl> = {
  title: () => treeEl("title"),
  kindTab: () => treeEl("kindTab", { tablist: true }),
  guests: () => treeEl("guests", { labels: ["ゲストを追加"] }),
  closedDateTime: () => treeEl("dateTime", { keys: ["startTime", "endTime"] }),
  closedMeta: () => treeEl("meta", { text: "タイムゾーン・繰り返さない" }),
  openDates: () => treeEl("dates", { labels: ["開始日", "終了日", "開始時間"] }),
  openAllDay: () => treeEl("allDay", { labels: ["終日"], text: "終日 タイムゾーン" }),
  openRepeat: () => treeEl("repeat", { text: "繰り返さない" }),
  editDateTime: () => treeEl("editDateTime", { labels: ["開始時間", "終了時間"] }),
  editAllDayRepeat: () => treeEl("editAllDay", { labels: ["終日"], text: "終日 繰り返さない" }),
  editTabs: () => treeEl("editTabs", { tablist: true, text: "予定の詳細 時間を探す" }),
};

export const rowSpecOf = (name: string): TreeEl => {
  const make = rowSpecs[name];
  if (!make) {
    throw new Error(`unknown row spec: ${name}`);
  }
  return make();
};

// root の子に names の行を順に並べる。
export const buildLayout = (names: readonly string[], lang = "ja"): { root: TreeEl; els: TreeEl[] } => {
  const root = treeEl("root");
  root.ownerDocument = fakeDoc(lang);
  const els = names.map(rowSpecOf);
  appendAll(root, els);
  return { root, els };
};

export const closedNames = ["title", "kindTab", "closedDateTime", "closedMeta", "guests"];

export const openNames = ["title", "kindTab", "openDates", "openAllDay", "openRepeat", "guests"];

export const editNames = ["title", "editDateTime", "editAllDayRepeat", "editTabs"];

export const at = (els: readonly TreeEl[], index: number): TreeEl => {
  const el = els[index];
  if (!el) {
    throw new Error(`no element at ${index}`);
  }
  return el;
};

// 実機の簡易作成ダイアログ(2026-11-27に確認)は、時計アイコンのまとまりが「ゲストを追加」などの行と
// 同じ入れ物の子で、その入れ物はタブ(tablist)を含む大きな入れ物の中にある。タイトルとは兄弟ではない。
export const nestedDialog = () => {
  const root = treeEl("root");
  root.ownerDocument = fakeDoc("ja");
  const title = treeEl("title");
  const body = treeEl("body", { tablist: true });
  const tabs = treeEl("kindTab", { tablist: true });
  const list = treeEl("list");
  const section = treeEl("clockSection");
  const wrap = treeEl("wrap");
  const start = treeEl("start", { keys: ["startTime"] });
  const divider = treeEl("divider");
  const guests = treeEl("guests", { text: "ゲストを追加" });
  const meet = treeEl("meet", { text: "Google Meet のビデオ会議を追加" });
  appendAll(root, [title, body]);
  appendAll(body, [tabs, list]);
  appendAll(list, [section, divider, guests, meet]);
  section.appendChild(wrap);
  wrap.appendChild(start);
  return { root, title, body, list, section, start, divider, guests };
};
