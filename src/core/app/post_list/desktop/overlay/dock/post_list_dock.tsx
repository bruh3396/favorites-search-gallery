import { Child, h } from "@/core/ui/h/h";
import { Readable, Signal, computed, effect } from "@/core/utils/reactive/signal";
import { HistoryNavigator } from "@/core/ui/components/desktop/search_box/history_navigator";
import { IconButton } from "@/core/ui/components/shared/icon_button/icon_button";
import { SearchBoxTextSpan } from "@/core/ui/components/shared/search_box/search_box_text_span";
import { TextAssist } from "@/core/ui/components/shared/text_assist/text_assist";
import { bindHistoryRecall } from "@/core/ui/components/desktop/search_box/history_recall_binder";
import { bindTextAssist } from "@/core/ui/components/shared/text_assist/text_assist_binder";
import { createIcon } from "@/core/ui/components/shared/icon/icon";
import { createSearchBoxInput } from "@/core/ui/components/shared/search_box/search_box_input";
import { fitSearchBox } from "@/core/ui/components/shared/search_box/search_box_fitter";
import { onCleanup } from "@/core/utils/reactive/scope";

export const PostListDockClass = {
  root: "fsg-PostListDock",
  bar: "fsg-PostListDock-bar",
  field: "fsg-PostListDock-field",
  fieldIcon: "fsg-PostListDock-fieldIcon",
  separator: "fsg-PostListDock-separator",
  popup: "fsg-PostListDock-popup",
  expandButton: "fsg-PostListDock-expandButton",
  settings: "fsg-PostListDock-settings",
  settingsTiles: "fsg-PostListDock-settingsTiles",
  settingsView: "fsg-PostListDock-settingsView",
  credit: "fsg-PostListDock-credit",
  creditLogo: "fsg-PostListDock-creditLogo",
  creditVersion: "fsg-PostListDock-creditVersion"
} as const;

const MAX_LINE_COUNT = 6;

export interface PostListDockProps {
  scriptVersion: string;
  query: Readable<string>;
  submittedQueries: Readable<readonly string[]>;
  collapsed: Readable<boolean>;
  settingsChild: Child;
  settingsViewChild: Child;
  settingsViewOpen: Readable<boolean>;
  fieldPopupChild: Child;
  textAssist: TextAssist;
  activeDescendantElement: Readable<HTMLElement | null>;
  getTextSpans: (text: string) => readonly SearchBoxTextSpan[];
  search: (query: string) => void;
  closeSettingsView: () => void;
  collapse: () => void;
  expand: () => void;
  addColumn: () => void;
  removeColumn: () => void;
  onFocusedChange: (focused: boolean) => void;
}

export function PostListDock({
  scriptVersion, query, submittedQueries, collapsed, settingsChild, settingsViewChild, settingsViewOpen, fieldPopupChild, textAssist,
  activeDescendantElement, getTextSpans, search, closeSettingsView, collapse, expand, addColumn, removeColumn, onFocusedChange
}: PostListDockProps): HTMLElement {
  const text = new Signal("");
  const settingsOpen = new Signal(false);
  const searchBoxInput = createSearchBoxInput({ label: "Search Rule34", text, getTextSpans });
  const settingsButton = <IconButton icon="settings" label="Settings" onClick={() => (settingsOpen.value = !settingsOpen.peek())} />;
  const expandButton = (
    <IconButton
      className={PostListDockClass.expandButton}
      icon="search"
      label="Search Rule34"
      onClick={() => {
        expand();
        searchBoxInput.textarea.focus();
      }}
    />
  );
  const root = (
    <div className={PostListDockClass.root}>
      <div className={PostListDockClass.settings} role="group" aria-label="Settings" hidden={computed(() => !settingsOpen.value)}>
        <div
          className={PostListDockClass.settingsTiles}
          inert={settingsViewOpen}
          data-covered={computed(() => (settingsViewOpen.value ? "" : null))}
        >
          {settingsChild}
          <div className={PostListDockClass.credit}>
            {createIcon("logo", PostListDockClass.creditLogo)}
            Favorites Search Gallery
            <span className={PostListDockClass.creditVersion}>{scriptVersion.split("-")[0]}</span>
          </div>
        </div>
        <div
          className={PostListDockClass.settingsView}
          inert={computed(() => !settingsViewOpen.value)}
          data-covered={computed(() => (settingsViewOpen.value ? null : ""))}
        >
          {settingsViewChild}
        </div>
      </div>
      <div className={PostListDockClass.popup}>{fieldPopupChild}</div>
      <div className={PostListDockClass.bar} role="toolbar" aria-label="Posts Page" hidden={collapsed}>
        <div className={PostListDockClass.field}>
          {createIcon("search", PostListDockClass.fieldIcon)}
          {searchBoxInput.root}
        </div>
        <span className={PostListDockClass.separator} />
        <IconButton icon="grid3x3" label="Shrink Tiles" onClick={addColumn} />
        <IconButton icon="grid2x2" label="Enlarge Tiles" onClick={removeColumn} />
        {settingsButton}
      </div>
      {expandButton}
    </div>
  );
  const closeOnOutsidePress = (event: PointerEvent): void => {
    if (!event.composedPath().includes(root)) {
      settingsOpen.value = false;
    }
  };

  effect(() => {
    text.value = query.value;
  });
  effect(() => {
    if (collapsed.value) {
      settingsOpen.value = false;
    }
    expandButton.hidden = !collapsed.value;
  });
  effect(() => {
    if (settingsViewOpen.value) {
      settingsOpen.value = true;
    }
  });
  effect(() => {
    if (!settingsOpen.value && settingsViewOpen.peek()) {
      closeSettingsView();
    }
  });
  effect(() => {
    settingsButton.setAttribute("aria-expanded", String(settingsOpen.value));

    if (settingsOpen.value) {
      root.ownerDocument.addEventListener("pointerdown", closeOnOutsidePress, true);
    } else {
      root.ownerDocument.removeEventListener("pointerdown", closeOnOutsidePress, true);
    }
  });
  onCleanup(() => root.ownerDocument.removeEventListener("pointerdown", closeOnOutsidePress, true));

  const { textarea } = searchBoxInput;
  const historyNavigator = new HistoryNavigator({ submittedQueries });
  const fitField = (): void => fitSearchBox(textarea, root, MAX_LINE_COUNT);

  bindTextAssist(textarea, { textAssist, activeDescendantElement });
  bindHistoryRecall(textarea, { historyNavigator, text, onRecall: fitField });
  textarea.addEventListener("input", fitField);
  textarea.addEventListener("focus", fitField);
  textarea.addEventListener("keydown", event => {
    if (event.isComposing || event.defaultPrevented) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      historyNavigator.stopRecalling();
      search(text.peek());
    } else if (event.key === "Escape") {
      event.preventDefault();
      searchBoxInput.textarea.blur();
      collapse();
    }
  });
  const reportFocus = (focusedTarget: EventTarget | null): void => {
    onFocusedChange(focusedTarget instanceof Node && root.contains(focusedTarget) && !expandButton.contains(focusedTarget));
  };

  root.addEventListener("focusin", event => reportFocus(event.target));
  root.addEventListener("focusout", event => reportFocus(event.relatedTarget));
  root.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || !settingsOpen.peek()) {
      return;
    }
    event.preventDefault();

    if (settingsViewOpen.peek()) {
      closeSettingsView();
    } else {
      settingsOpen.value = false;
      settingsButton.focus();
    }
  });
  return root;
}
