import test from "node:test";
import assert from "node:assert/strict";

import { modeFromStorageChange,
  readAutoShiftMode,
  createChromeModeSetting,
  modeFromAutoShiftSetting,
  AUTO_SHIFT_DEFAULT,
} from "../../../src/adapters/chromeStorage/chromeModeSetting.ts";
import type { Mode } from "../../../src/domain/mode.ts";

test("modeFromStorageChange", () => {
  assert.equal(modeFromStorageChange({ autoShift: { newValue: true } }, "sync"), "auto");
  assert.equal(modeFromStorageChange({ autoShift: { newValue: false } }, "sync"), "manual");
  assert.equal(modeFromStorageChange({ autoShift: { newValue: true } }, "local"), null);
  assert.equal(modeFromStorageChange({ other: { newValue: true } }, "sync"), null);
});

test("modeFromStorageChange: autoShift のキーはあるが newValue が無い変更(設定の削除)は manual", () => {
  assert.equal(modeFromStorageChange({ autoShift: { oldValue: true } }, "sync"), "manual");
  assert.equal(modeFromStorageChange({ autoShift: undefined }, "sync"), "manual");
});

test("readAutoShiftMode", async () => {
  assert.equal(await readAutoShiftMode({ get: async () => ({ autoShift: true }) }), "auto");
  assert.equal(await readAutoShiftMode({ get: async () => ({}) }), "manual");
  assert.equal(await readAutoShiftMode({ get: async () => ({ autoShift: false }) }), "manual");
  assert.equal(await readAutoShiftMode({ get: async () => Promise.reject(new Error("x")) }), "manual");
  assert.equal(
    await readAutoShiftMode({
      get: () => {
        throw new Error("x");
      },
    }),
    "manual",
  );
  assert.equal(await readAutoShiftMode(undefined), "manual");
});

test("createChromeModeSetting.load: storage.sync が無ければ manual", async () => {
  assert.equal(await createChromeModeSetting(undefined).load(), "manual");
  assert.equal(await createChromeModeSetting({}).load(), "manual");
  assert.equal(await createChromeModeSetting({ storage: {} }).load(), "manual");
});

test("createChromeModeSetting.load: storage.sync に保存した値で決める", async () => {
  const api = { storage: { sync: { get: async () => ({ autoShift: true }) } } };
  assert.equal(await createChromeModeSetting(api).load(), "auto");
});

test("createChromeModeSetting.load: 既定値 { autoShift: AUTO_SHIFT_DEFAULT } を渡して読む", async () => {
  const requested: Record<string, unknown>[] = [];
  const get = async (defaults: Record<string, unknown>) => {
    requested.push(defaults);
    return defaults;
  };
  await createChromeModeSetting({ storage: { sync: { get } } }).load();
  assert.deepEqual(requested, [{ autoShift: AUTO_SHIFT_DEFAULT }]);
});

test("createChromeModeSetting.onChange: sync の autoShift の変更だけをモードにして知らせる", () => {
  type Listener = (changes: Record<string, { newValue?: unknown }>, areaName: string) => void;
  const listeners: Listener[] = [];
  const api = {
    storage: {
      onChanged: {
        addListener: (listener: Listener) => {
          listeners.push(listener);
        },
      },
    },
  };
  const got: Mode[] = [];
  createChromeModeSetting(api).onChange((mode) => got.push(mode));
  listeners.forEach((listener) => {
    listener({ autoShift: { newValue: true } }, "sync");
    listener({ autoShift: { newValue: true } }, "local");
  });
  assert.deepEqual(got, ["auto"]);
});

test("createChromeModeSetting.onChange は onChanged が無くても例外を出さない", () => {
  assert.doesNotThrow(() => createChromeModeSetting(undefined).onChange(() => {}));
  assert.doesNotThrow(() => createChromeModeSetting({}).onChange(() => {}));
  assert.doesNotThrow(() => createChromeModeSetting({ storage: {} }).onChange(() => {}));
});

test("modeFromAutoShiftSetting: true のときだけ auto", () => {
  assert.equal(modeFromAutoShiftSetting(true), "auto");
  for (const v of [false, undefined, null, "true", 1]) {
    assert.equal(modeFromAutoShiftSetting(v), "manual");
  }
});
