import { FAVORITES_TOOL_DEFINITIONS } from "@/core/app/favorites/favorites_tool";
import { HELP_LINKS } from "@/core/app/help_links";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { SharedPreferences } from "@/core/app/storage/shared_preferences";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { WelcomeDialog } from "@/core/app/welcome/welcome_dialog";
import { h } from "@/core/ui/h/h";

export interface FavoritesWelcomeDependencies {
  welcomeOpen: Signal<boolean>;
  welcomeSeen: Pick<StoredValue<boolean>, "set">;
  sharedPreferences: Pick<SharedPreferences, "postListEnabled">;
  navigator: Pick<Navigator, "open">;
}

export function composeFavoritesWelcome(dependencies: FavoritesWelcomeDependencies): HTMLElement {
  const { welcomeOpen, welcomeSeen, sharedPreferences, navigator } = dependencies;
  return h(WelcomeDialog, {
    isOpen: welcomeOpen,
    version: "2.0",
    mainFeature: { icon: "imageSearch", label: "Gallery Search" },
    features: [
      { icon: "appWindow", label: "Tabs" },
      { icon: "panelRight", label: "Split View" },
      { icon: "layoutGrid", label: "Categories" },
      { icon: FAVORITES_TOOL_DEFINITIONS.queryExpansion.icon, label: "Expansion" },
      { icon: FAVORITES_TOOL_DEFINITIONS.keyBindings.icon, label: "Commands" },
      { icon: FAVORITES_TOOL_DEFINITIONS.snippets.icon, label: "Snippets" }
    ],
    postListEnabled: sharedPreferences.postListEnabled,
    enablePostList: () => sharedPreferences.postListEnabled.set(true),
    openDemos: () => navigator.open(HELP_LINKS.demos.url),
    openRepository: () => navigator.open(HELP_LINKS.repository.url),
    onClose: (): void => {
      welcomeOpen.value = false;
      welcomeSeen.set(true);
    }
  });
}
