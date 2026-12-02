import test from "node:test";
import assert from "node:assert/strict";
import { resolveLang, loadAutoShift, saveAutoShift, initPopup } from "./popup.ts";

// startInBrowser・requireElement は document を直接触る起動処理なので、DOM の無い node --test では試さない。

type Items = Record<string, unknown>;

const fakeStorage = (initial: Items = {}) => {
  const data: Items = { ...initial };
  const calls: { set: Items[] } = { set: [] };
  return {
    calls,
    get: async (defaults: Items): Promise<Items> => ({ ...defaults, ...data }),
    set: async (items: Items): Promise<void> => {
      calls.set.push(items);
      Object.assign(data, items);
    },
  };
};

const fakeCheckbox = () => {
  const listeners: Record<string, () => unknown> = {};
  return {
    checked: false,
    disabled: false,
    addEventListener(type: "change", fn: () => unknown): void {
      listeners[type] = fn;
    },
    fire(type: "change") {
      return listeners[type]!();
    },
  };
};

test("resolveLang: ja で始まる言語は ja、それ以外と未指定は en", () => {
  assert.equal(resolveLang("ja"), "ja");
  assert.equal(resolveLang("ja-JP"), "ja");
  assert.equal(resolveLang("en-US"), "en");
  assert.equal(resolveLang(undefined), "en");
  assert.equal(resolveLang(""), "en");
});

test("loadAutoShift: 保存した値を読み、未保存なら false", async () => {
  assert.equal(await loadAutoShift(fakeStorage()), false);
  assert.equal(await loadAutoShift(fakeStorage({ autoShift: true })), true);
  assert.equal(await loadAutoShift(fakeStorage({ autoShift: false })), false);
});

test("saveAutoShift: autoShift のキーで保存する", async () => {
  const storage = fakeStorage();
  await saveAutoShift(storage, true);
  await saveAutoShift(storage, false);
  assert.deepEqual(storage.calls.set, [{ autoShift: true }, { autoShift: false }]);
});

test("initPopup: 言語に合わせて、設定の名前と注意書きを出す", async () => {
  for (const [language, expectedLabel, expectedNote] of [
    ["ja-JP", "自動で5分ずらす", "※ 手動・自動とも、日付をまたぐ予定では使えません"],
    ["en-US", "Auto shift 5min", "* Manual or auto, not available for events that cross midnight"],
  ] as const) {
    const label = { textContent: "" };
    const note = { textContent: "" };
    await initPopup({ checkbox: fakeCheckbox(), label, note, storage: fakeStorage(), language });
    assert.equal(label.textContent, expectedLabel, language);
    assert.equal(note.textContent, expectedNote, language);
  }
});

test("initPopup: 保存した値をチェックボックスに出す", async () => {
  const checkbox = fakeCheckbox();
  await initPopup({ checkbox, label: { textContent: "" }, note: { textContent: "" }, storage: fakeStorage({ autoShift: true }), language: "en" });
  assert.equal(checkbox.checked, true);
});

test("initPopup: チェックボックスを変えたら、その値を保存する", async () => {
  const storage = fakeStorage({ autoShift: true });
  const checkbox = fakeCheckbox();
  await initPopup({ checkbox, label: { textContent: "" }, note: { textContent: "" }, storage, language: "en" });
  checkbox.checked = false;
  await checkbox.fire("change");
  assert.deepEqual(storage.calls.set, [{ autoShift: false }]);
});

test("initPopup: 保存した値を読み終えるまでチェックボックスを操作させない", async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const storage = {
    get: async (): Promise<Items> => {
      await gate;
      return { autoShift: true };
    },
    set: async (): Promise<void> => {},
  };
  const checkbox = fakeCheckbox();
  const pending = initPopup({ checkbox, label: { textContent: "" }, note: { textContent: "" }, storage, language: "en" });
  assert.equal(checkbox.disabled, true);
  release();
  await pending;
  assert.equal(checkbox.disabled, false);
  assert.equal(checkbox.checked, true);
});

test("initPopup: 保存した値を読めなければ失敗を返し、チェックボックスは操作できるように戻す", async () => {
  const storage = {
    get: async (): Promise<Items> => Promise.reject(new Error("storage unavailable")),
    set: async (): Promise<void> => {},
  };
  const checkbox = fakeCheckbox();
  await assert.rejects(initPopup({ checkbox, label: { textContent: "" }, note: { textContent: "" }, storage, language: "en" }), /storage unavailable/);
  assert.equal(checkbox.disabled, false);
});
