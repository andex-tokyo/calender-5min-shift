import {
  AUTO_SHIFT_DEFAULT,
  AUTO_SHIFT_KEY,
  modeFromAutoShiftSetting,
} from '../src/adapters/chromeStorage/chromeModeSetting.ts';

type Lang = 'ja' | 'en';
type Messages = { readonly label: string; readonly note: string };
type Items = Record<string, unknown>;

export type PopupStorage = {
  get(defaults: Items): Promise<Items>;
  set(items: Items): Promise<void>;
};

export type PopupCheckbox = {
  checked: boolean;
  disabled: boolean;
  addEventListener(type: 'change', listener: () => unknown): void;
};

export type PopupLabel = { textContent: string | null };

const MESSAGES: Readonly<Record<Lang, Messages>> = {
  ja: { label: '自動で5分ずらす', note: '※ 手動・自動とも、日付をまたぐ予定では使えません' },
  en: { label: 'Auto shift 5min', note: '* Manual or auto, not available for events that cross midnight' },
};

export const resolveLang = (languageTag: string | undefined): Lang =>
  languageTag?.startsWith('ja') ? 'ja' : 'en';

export const messagesFor = (lang: Lang): Messages => MESSAGES[lang];

export const loadAutoShift = async (storage: Pick<PopupStorage, 'get'>): Promise<boolean> => {
  const items = await storage.get({ [AUTO_SHIFT_KEY]: AUTO_SHIFT_DEFAULT });
  return modeFromAutoShiftSetting(items[AUTO_SHIFT_KEY]) === 'auto';
};

export const saveAutoShift = (
  storage: Pick<PopupStorage, 'set'>,
  enabled: boolean,
): Promise<void> => storage.set({ [AUTO_SHIFT_KEY]: enabled });

export const initPopup = async ({
  checkbox,
  label,
  note,
  storage,
  language,
}: {
  readonly checkbox: PopupCheckbox;
  readonly label: PopupLabel;
  readonly note: PopupLabel;
  readonly storage: PopupStorage;
  readonly language: string | undefined;
}): Promise<void> => {
  const messages = messagesFor(resolveLang(language));
  label.textContent = messages.label;
  note.textContent = messages.note;
  checkbox.addEventListener('change', () => saveAutoShift(storage, checkbox.checked));
  // 古い保存値での上書きを防ぐため、読み込み完了まで操作させない
  checkbox.disabled = true;
  try {
    checkbox.checked = await loadAutoShift(storage);
  } finally {
    checkbox.disabled = false;
  }
};

type BrowserGlobal = {
  readonly chrome?: { readonly storage: { readonly sync: PopupStorage } };
};

const requireElement = <T extends HTMLElement>(
  id: string,
  type: abstract new () => T,
): T => {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`#${id} not found`);
  }
  return element;
};

const startInBrowser = (chrome: NonNullable<BrowserGlobal['chrome']>): void => {
  document.addEventListener('DOMContentLoaded', () => {
    const language = navigator.language;
    document.documentElement.lang = resolveLang(language);
    initPopup({
      checkbox: requireElement('auto-shift', HTMLInputElement),
      label: requireElement('auto-shift-label', HTMLElement),
      note: requireElement('auto-shift-note', HTMLElement),
      storage: chrome.storage.sync,
      language,
    });
  });
};

const browserChrome = (globalThis as BrowserGlobal).chrome;
if (typeof document !== 'undefined' && browserChrome !== undefined) {
  startInBrowser(browserChrome);
}
