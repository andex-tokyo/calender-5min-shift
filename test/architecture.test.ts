import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// 依存は内向きだけ: adapters → application → domain。main.ts は全部をつなぐので対象外。
const SRC = path.join(import.meta.dirname, "../src");

const sourcesIn = (dir: string): string[] =>
  fs
    .readdirSync(path.join(SRC, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".ts"))
    .map((f) => path.join(dir, f));

const importsOf = (file: string): string[] => {
  const src = fs.readFileSync(path.join(SRC, file), "utf8");
  return [...src.matchAll(/^import\s[^;]*?from\s+["']([^"']+)["']/gm)].map((m) =>
    path.relative(SRC, path.resolve(path.dirname(path.join(SRC, file)), m[1]!)),
  );
};

const assertLayer = (dir: string, allowed: readonly string[], forbiddenWords: RegExp): void => {
  const files = sourcesIn(dir);
  assert.ok(files.length > 0, dir);
  for (const file of files) {
    for (const target of importsOf(file)) {
      assert.ok(
        allowed.some((prefix) => target.startsWith(prefix)),
        `${file} が ${target} を import している`,
      );
    }
    const src = fs.readFileSync(path.join(SRC, file), "utf8");
    assert.doesNotMatch(src, forbiddenWords, file);
  }
};

const BROWSER = /\b(document|window|chrome|navigator|HTMLElement|Element)\b/;

test("domain は domain だけに依存し、画面も chrome も知らない", () => {
  assertLayer("domain", ["domain/"], BROWSER);
});

test("application は domain と application だけに依存し、画面も chrome も知らない", () => {
  assertLayer("application", ["domain/", "application/"], BROWSER);
});

test("adapters/googleCalendar は domain・出力ポートと自分のフォルダだけに依存し、chrome を知らない", () => {
  assertLayer(
    "adapters/googleCalendar",
    ["domain/", "application/ports/external.ts", "adapters/googleCalendar/"],
    /\b(chrome|window|navigator)\b/,
  );
});

test("adapters/chromeStorage は domain・出力ポートと自分のフォルダだけに依存し、グローバルの chrome を直接読まない", () => {
  assertLayer(
    "adapters/chromeStorage",
    ["domain/", "application/ports/external.ts", "adapters/chromeStorage/"],
    /\bchrome\.|typeof chrome\b/,
  );
});

test("googleCalendar/timeFormats は domain と自分のフォルダだけに依存し、フォームも画面も知らない", () => {
  assertLayer(
    "adapters/googleCalendar/timeFormats",
    ["domain/", "adapters/googleCalendar/timeFormats/"],
    BROWSER,
  );
});

test("googleCalendar の外からは form/・timeFormats/ を import しない(外に出すのは上の段のファイルだけ)", () => {
  const outside = sourcesIn(".").filter((file) => !file.startsWith("adapters/googleCalendar/"));
  for (const file of outside) {
    for (const target of importsOf(file)) {
      for (const inner of ["adapters/googleCalendar/form/", "adapters/googleCalendar/timeFormats/"]) {
        assert.ok(!target.startsWith(inner), `${file} が ${target} を import している`);
      }
    }
  }
});

test("Google の aria-label の文字列(開始・終了の時間)は form/calendarDom.ts に閉じ込め、form/ の他のファイルには持たない", () => {
  const files = sourcesIn("adapters/googleCalendar/form").filter(
    (file) => path.basename(file) !== "calendarDom.ts",
  );
  assert.ok(files.some((file) => path.basename(file) === "dropdownMark.ts"));
  for (const file of files) {
    const src = fs.readFileSync(path.join(SRC, file), "utf8");
    assert.doesNotMatch(src, /開始時間|終了時間|Start time|End time/, file);
  }
});
