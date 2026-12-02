import { DEFAULT_MODE, type Mode } from "./domain/mode.ts";
import type { TimeFields } from "./application/ports/external.ts";
import type { RefreshForm } from "./application/ports/useCases.ts";
import { keepEndUnshiftedUntilChangesDone } from "./application/keepEndUnshiftedUntilChangesDone.ts";
import { refreshAutoForm } from "./application/refreshAutoForm.ts";
import { refreshManualForm } from "./application/refreshManualForm.ts";
import { toggleStartShiftKeepingEnd } from "./application/toggleStartShiftKeepingEnd.ts";
import { createChromeModeSetting, type ChromeStorageApi } from "./adapters/chromeStorage/chromeModeSetting.ts";
import { findFormPartsOnPage, type Page } from "./adapters/googleCalendar/formParts.ts";
import { startTimePickedBy } from "./adapters/googleCalendar/startDropdownPick.ts";

// Google が利用者の選択を反映する前の開始・終了を読みたいので、キャプチャフェーズで受ける。
const BEFORE_GOOGLE_HANDLES_CLICK = true;

// 開始のずらし(ボタン・自動)と終了の補正はどちらも時刻を書き換えるので、同じロックで一つずつ動かす(Web Locks API)。
const TIME_CHANGE_LOCK = "shift5min-time-change";

const REFRESH_FORM_BY_MODE: Record<Mode, RefreshForm> = { manual: refreshManualForm, auto: refreshAutoForm };

export type BrowserWindow = Pick<
  Window,
  "document" | "location" | "navigator" | "addEventListener"
> & { MutationObserver: typeof MutationObserver };

export const main = (win: BrowserWindow, chromeApi?: ChromeStorageApi): void => {
  const modeSetting = createChromeModeSetting(chromeApi);
  const locks = win.navigator.locks;
  const page: Page = { doc: win.document, location: win.location };
  // 言語は利用者が途中で変えることがあるので、見つけ直すたびに読む。
  const findFormParts = () => findFormPartsOnPage(page, win.navigator.language);
  const runInTurn = (job: () => Promise<void>): Promise<void> => locks.request(TIME_CHANGE_LOCK, job);
  let refreshForm: RefreshForm = REFRESH_FORM_BY_MODE[DEFAULT_MODE];

  // 読み込みの途中で設定が変わったら、変わった値の方が新しいので、読み込みの値は捨てる。
  let changedBeforeLoad = false;
  modeSetting.onChange((changed) => {
    changedBeforeLoad = true;
    onModeChanged(changed);
  });
  modeSetting.load().then((loaded) => {
    if (!changedBeforeLoad) {
      onModeChanged(loaded);
    }
  });
  new win.MutationObserver(onPageChanged).observe(win.document.body, { childList: true, subtree: true });
  win.addEventListener("resize", onPageChanged);
  win.document.addEventListener("click", onClick, BEFORE_GOOGLE_HANDLES_CLICK);

  function onModeChanged(changed: Mode): void {
    refreshForm = REFRESH_FORM_BY_MODE[changed];
    onPageChanged();
  }

  // 自動のフォームは、新しい予定なら開始もずらす。
  function onPageChanged(): void {
    refreshForm({ findFormParts, shiftStart: shiftStartOrSkipIfChanging });
  }

  // 連打で二重にずらさないよう、書き換えの途中なら待たずに飛ばす。
  function shiftStartOrSkipIfChanging(timeFields: TimeFields): void {
    locks.request(TIME_CHANGE_LOCK, { ifAvailable: true }, (lock) =>
      lock ? toggleStartShiftKeepingEnd({ timeFields }) : undefined,
    );
  }

  // ページ全体のクリックのうち、開始時刻の候補のクリックだけを拾う。
  function onClick(event: Event): void {
    const pickedStart = startTimePickedBy(event);
    if (pickedStart === null) {
      return;
    }
    keepEndUnshiftedUntilChangesDone({
      pickedStart,
      findFormParts,
      runInTurn,
    });
  }
};
