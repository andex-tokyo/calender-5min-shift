export const asDropdownItem = (fake: unknown): HTMLElement => fake as HTMLElement;

export type FakeDropdownItem = {
  textContent: string;
  id: string;
  closest: (selector: string) => unknown;
  dataset: { ical?: string };
  getAttribute: (name: string) => string | null;
  setAttribute: (name: string, value: unknown) => void;
  removeAttribute: (name: string) => void;
};

export const fakeDropdownItem = (
  text: string,
  ical: string | undefined,
  id: string,
  dropdownLabel = "開始時間",
): FakeDropdownItem => {
  const attrs = new Map<string, string>();
  const dropdown = { getAttribute: (n: string) => (n === "aria-label" ? dropdownLabel : null) };
  return {
    textContent: text,
    id,
    closest: (sel) => (sel.includes("listbox") ? dropdown : null),
    dataset: ical === undefined ? {} : { ical },
    getAttribute: (n) => (attrs.has(n) ? (attrs.get(n) as string) : null),
    setAttribute: (n, v) => attrs.set(n, String(v)),
    removeAttribute: (n) => attrs.delete(n),
  };
};

export const asDropdownItems = (...fakes: FakeDropdownItem[]): HTMLElement[] => fakes.map(asDropdownItem);

// 利用者が項目をクリックしたときのイベント。item が null なら項目の外のクリック。
export const userClickOn = (item: FakeDropdownItem | null): Event =>
  ({ isTrusted: true, target: { closest: () => item } }) as unknown as Event;
