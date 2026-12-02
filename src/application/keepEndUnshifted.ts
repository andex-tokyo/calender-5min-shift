import type { KeepEndUnshifted } from "./ports/useCases.ts";

export const keepEndUnshifted: KeepEndUnshifted = async ({ timeFields, startTimePick }) => {
  const now = await timeFields.readAfterStartShows(startTimePick.newStart);
  if (now === "unreadable") {
    return;
  }
  const end = startTimePick.observe(now).endFix();
  if (end === "keep") {
    return;
  }
  await timeFields.setIfUnchangedFrom(now, "end", end);
};
