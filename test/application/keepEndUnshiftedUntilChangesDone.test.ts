import test from "node:test";
import assert from "node:assert/strict";
import { keepEndUnshiftedUntilChangesDone } from "../../src/application/keepEndUnshiftedUntilChangesDone.ts";
import type { FormParts } from "../../src/application/ports/external.ts";
import { fakeTimeFields, t, unreadableTimeFields } from "../support/fakeTimeFields.ts";

const finderOf = (timeFields: FormParts["timeFields"] | null) => () =>
  timeFields ? ({ timeFields } as FormParts) : null;

test("keepEndUnshiftedUntilChangesDone: 選び直す前の範囲は、順番待ちに入れる前(呼ばれた時点)に読む", async () => {
  const { timeFields, state } = fakeTimeFields(600, 630);
  const jobs: (() => Promise<void>)[] = [];
  keepEndUnshiftedUntilChangesDone({
    pickedStart: t(605),
    findFormParts: finderOf(timeFields),
    runInTurn: (job) => {
      jobs.push(job);
      return Promise.resolve();
    },
  });
  assert.equal(jobs.length, 1);
  // Google が開始を 10:05 にし、長さを保って終了も 10:35 に動かしたあとで順番が来る。
  state.start = 605;
  state.end = 635;
  await jobs[0]!();
  assert.equal(state.start, 605);
  assert.equal(state.end, 630);
});

test("keepEndUnshiftedUntilChangesDone: 順番待ちに入れたら、runInTurn が返した Promise をそのまま返す", () => {
  const { timeFields } = fakeTimeFields(600, 630);
  const turn = Promise.resolve();
  const queued = keepEndUnshiftedUntilChangesDone({
    pickedStart: t(605),
    findFormParts: finderOf(timeFields),
    runInTurn: () => turn,
  });
  assert.equal(queued, turn);
});

test("keepEndUnshiftedUntilChangesDone: 予定のフォームが無い・時刻が読めないなら、順番待ちに入れない", () => {
  const runInTurn = () => assert.fail("queued");
  assert.equal(keepEndUnshiftedUntilChangesDone({ pickedStart: t(605), findFormParts: finderOf(null), runInTurn }), undefined);
  const { timeFields } = unreadableTimeFields();
  assert.equal(keepEndUnshiftedUntilChangesDone({ pickedStart: t(605), findFormParts: finderOf(timeFields), runInTurn }), undefined);
});
