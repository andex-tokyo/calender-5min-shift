import { fakeDropdownItem } from "./fakeDropdownItem.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = any;

export const flush = () => new Promise((r: Loose) => setImmediate(r));

export const fakeModeForm = ({ withRow, isNewEvent = false, start = "09:00", end = "11:00" }: Loose): Loose => {
  const startItems: Loose[] = [fakeDropdownItem("09:00", "T090000", "sT090000")];
  const endItems: Loose[] = [fakeDropdownItem("10:00", "T100000", "eT100000")];
  const state: Loose = { row: null };
  if (withRow) {
    state.row = {
      removed: false,
      remove() {
        this.removed = true;
        state.row = null;
      },
    };
  }
  const dropdownOf = (items: Loose) => ({ id: "x", querySelectorAll: () => items });
  const startDropdown = dropdownOf(startItems);
  const endDropdown = dropdownOf(endItems);
  const doc: Loose = { getElementById: () => null, querySelector: () => null };
  const root: Loose = {
    ownerDocument: doc,
    querySelector: (sel: Loose) => {
      if (sel.includes("開始時間") && sel.includes("listbox")) {
        return startDropdown;
      }
      if (sel.includes("終了時間") && sel.includes("listbox")) {
        return endDropdown;
      }
      return null;
    },
    querySelectorAll: (sel: Loose) => (sel === ".shift5min-row" && state.row ? [state.row] : []),
  };
  const form: Loose = {
    root,
    isNewEvent,
    readStartText: () => start,
    readEndText: () => end,
  };
  return { form, startItems, endItems, state, startDropdown };
};

// 木と querySelector だけを持つ偽の編集ページ。ボタン行の生成・配置・文言まで動く。
export const fakeEditPage = ({ start = "10:00", end = "10:30", lang = "ja", path: pathname }: Loose = {}): Loose => {
  const makeEl = (name: Loose) => {
    const n: Loose = {
      name,
      className: "",
      textContent: "",
      parentElement: null,
      children: [],
      style: {},
    };
    const sibling = (offset: Loose) => {
      if (!n.parentElement) {
        return null;
      }
      const list = n.parentElement.children;
      return list[list.indexOf(n) + offset] || null;
    };
    Object.defineProperty(n, "nextElementSibling", { get: () => sibling(1) });
    Object.defineProperty(n, "nextSibling", { get: () => sibling(1) });
    const detach = (child: Loose) => {
      if (child.parentElement) {
        const list = child.parentElement.children;
        list.splice(list.indexOf(child), 1);
      }
    };
    n.appendChild = (child: Loose) => {
      detach(child);
      n.children.push(child);
      child.parentElement = n;
      return child;
    };
    n.insertBefore = (child: Loose, ref: Loose) => {
      detach(child);
      const index = ref ? n.children.indexOf(ref) : n.children.length;
      n.children.splice(index, 0, child);
      child.parentElement = n;
      return child;
    };
    n.remove = () => {
      detach(n);
      n.parentElement = null;
    };
    n.contains = (el: Loose) => {
      for (let cur = el; cur; cur = cur.parentElement) {
        if (cur === n) {
          return true;
        }
      }
      return false;
    };
    n.addEventListener = (type: Loose, handler: Loose) => {
      n.listeners = { ...(n.listeners || {}), [type]: handler };
    };
    n.getBoundingClientRect = () => ({ left: 0, width: 0 });
    n.getAttribute = () => null;
    n.querySelectorAll = (sel: Loose) => {
      const found: Loose[] = [];
      const walk = (el: Loose) =>
        el.children.forEach((c: Loose) => {
          if (sel === ".shift5min-row" && c.className === "shift5min-row") {
            found.push(c);
          }
          walk(c);
        });
      walk(n);
      return found;
    };
    n.querySelector = (sel: Loose) => {
      if (sel === "button") {
        return n.children.find((c: Loose) => c.type === "button") || null;
      }
      return null;
    };
    return n;
  };
  const touches: Loose = { query: 0 };
  const root = makeEl("root");
  const titleRow = makeEl("titleRow");
  const titleEl = makeEl("title");
  const timeRow = makeEl("timeRow");
  const startEl = makeEl("start");
  const endEl = makeEl("end");
  const tabs = makeEl("tabs");
  tabs.textContent = "予定の詳細 時間を探す";
  root.appendChild(titleRow);
  titleRow.appendChild(titleEl);
  root.appendChild(timeRow);
  timeRow.appendChild(startEl);
  timeRow.appendChild(endEl);
  root.appendChild(tabs);
  startEl.tagName = "INPUT";
  startEl.value = start;
  endEl.tagName = "INPUT";
  endEl.value = end;
  const startItems: Loose[] = [fakeDropdownItem("09:00", "T090000", "sT090000")];
  const endItems: Loose[] = [fakeDropdownItem("10:00", "T100000", "eT100000", "終了時間")];
  const startDropdown: Loose = { id: "x", querySelectorAll: () => startItems };
  const endDropdown: Loose = { id: "y", querySelectorAll: () => endItems };
  root.querySelector = (sel: Loose) => {
    if (sel.includes("listbox")) {
      return sel.includes("開始時間") ? startDropdown : sel.includes("終了時間") ? endDropdown : null;
    }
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
  const doc: Loose = {
    documentElement: { lang },
    body: root,
    getElementById: () => null,
    createElement: () => makeEl("created"),
    querySelector: (sel: Loose) => {
      touches.query += 1;
      return sel === '[role="main"]' ? root : null;
    },
  };
  root.ownerDocument = doc;
  const location: Loose = { pathname: pathname || "/calendar/u/0/r/eventedit/abc" };
  const rows = () => root.querySelectorAll(".shift5min-row").length;
  return { doc, location, root, touches, startItems, endItems, startEl, rows };
};

// main に渡す偽の window。登録を記録する。
export const fakeWin = (page: Loose, { language = "en-US" }: Loose = {}): Loose => {
  const winListeners: Loose[] = [];
  const docListeners: Loose[] = [];
  const observers: Loose[] = [];
  class FakeMutationObserver {
    callback: Loose;
    target: Loose;
    options: Loose;
    constructor(callback: Loose) {
      this.callback = callback;
      observers.push(this);
    }
    observe(target: Loose, options: Loose) {
      this.target = target;
      this.options = options;
    }
  }
  page.doc.addEventListener = (type: Loose, handler: Loose, capture: Loose) => docListeners.push({ type, handler, capture });
  const win: Loose = {
    document: page.doc,
    location: page.location,
    navigator: { language, locks: navigator.locks },
    addEventListener: (type: Loose, handler: Loose) => winListeners.push({ type, handler }),
    MutationObserver: FakeMutationObserver,
  };
  return { win, winListeners, docListeners, observers };
};

// 読み込みの完了を手で進められる偽の chrome。
export const fakeChrome = (stored: Loose): Loose => {
  let release: Loose;
  const gate = new Promise((resolve: Loose) => {
    release = resolve;
  });
  const changeListeners: Loose[] = [];
  const chromeApi: Loose = {
    storage: {
      sync: {
        get: async () => {
          await gate;
          return { autoShift: stored };
        },
      },
      onChanged: { addListener: (cb: Loose) => changeListeners.push(cb) },
    },
  };
  const change = (autoShift: Loose) => changeListeners.forEach((cb: Loose) => cb({ autoShift: { newValue: autoShift } }, "sync"));
  return { chromeApi, release, change };
};

export const resizeOf = (fake: Loose) => fake.winListeners.find((l: Loose) => l.type === "resize").handler;

