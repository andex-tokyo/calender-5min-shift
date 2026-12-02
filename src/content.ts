import { main } from "./main.ts";
import type { ChromeStorageApi } from "./adapters/chromeStorage/chromeModeSetting.ts";

declare const chrome: ChromeStorageApi | undefined;

main(window, typeof chrome !== "undefined" ? chrome : undefined);
