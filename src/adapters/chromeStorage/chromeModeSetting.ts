import { DEFAULT_MODE, type Mode } from "../../domain/mode.ts";
import type { ModeSetting } from "../../application/ports/external.ts";

export const AUTO_SHIFT_KEY = "autoShift";
export const AUTO_SHIFT_DEFAULT = DEFAULT_MODE === "auto";
export const SYNC_AREA = "sync";

type StorageChange = { readonly oldValue?: unknown; readonly newValue?: unknown };
type StorageChanges = Readonly<Record<string, StorageChange | undefined>>;

export type SyncStorage = {
  get(defaults: Record<string, unknown>): Promise<Record<string, unknown>>;
};

export type ChromeStorageApi = {
  storage?: {
    sync?: SyncStorage;
    onChanged?: {
      addListener(listener: (changes: StorageChanges, areaName: string) => void): void;
    };
  };
};

export const modeFromAutoShiftSetting = (value: unknown): Mode =>
  value === true ? "auto" : "manual";

export const modeFromStorageChange = (
  changes: StorageChanges,
  areaName: string,
): Mode | null => {
  if (areaName !== SYNC_AREA) {
    return null;
  }
  if (!Object.prototype.hasOwnProperty.call(changes, AUTO_SHIFT_KEY)) {
    return null;
  }
  return modeFromAutoShiftSetting(changes[AUTO_SHIFT_KEY]?.newValue);
};

export const readAutoShiftMode = async (storage: SyncStorage | undefined): Promise<Mode> => {
  try {
    if (!storage) {
      return DEFAULT_MODE;
    }
    const items = await storage.get({ [AUTO_SHIFT_KEY]: AUTO_SHIFT_DEFAULT });
    return modeFromAutoShiftSetting(items[AUTO_SHIFT_KEY]);
  } catch {
    return DEFAULT_MODE;
  }
};

export const createChromeModeSetting = (api: ChromeStorageApi | undefined): ModeSetting => {
  const storage = api?.storage;
  return {
    load: () => readAutoShiftMode(storage?.sync),
    onChange: (listener) => {
      storage?.onChanged?.addListener((changes, areaName) => {
        const mode = modeFromStorageChange(changes, areaName);
        if (mode !== null) {
          listener(mode);
        }
      });
    },
  };
};
