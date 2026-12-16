import { Signal, effect } from "@/core/utils/reactive/signal";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { WelcomeDialog } from "@/core/app/shared/welcome/welcome_dialog";
import { h } from "@/core/ui/h/h";

export interface FavoritesWelcomeDependencies {
  welcomeOpen: Signal<boolean>;
  welcomeSeen: Pick<StoredValue<boolean>, "set">;
  navigator: Pick<Navigator, "open">;
}

export function composeFavoritesWelcome(dependencies: FavoritesWelcomeDependencies): HTMLElement {
  const { welcomeOpen, welcomeSeen, navigator } = dependencies;

  effect(() => {
    if (welcomeOpen.value) {
      welcomeSeen.set(true);
    }
  });
  return h(WelcomeDialog, {
    isOpen: welcomeOpen,
    version: "2.0",
    mainFeature: { icon: "imageSearch", label: "Gallery Search" },
    features: [
      { icon: "layers", label: "Tabs" },
      { icon: "columns2", label: "Split View" },
      { icon: "layoutGrid", label: "Categories" },
      { icon: FAVORITES_SIDE_PANEL_DEFINITIONS.queryExpansion.icon, label: "Expansion" },
      { icon: FAVORITES_SIDE_PANEL_DEFINITIONS.keyBindings.icon, label: "Commands" },
      { icon: FAVORITES_SIDE_PANEL_DEFINITIONS.snippets.icon, label: "Snippets" },
      { icon: "image", label: "Posts Page" }
    ],
    openDemos: () => navigator.open(HELP_LINKS.demos.url),
    openRepository: () => navigator.open(HELP_LINKS.repository.url),
    onClose: (): void => {
      welcomeOpen.value = false;
    }
  });
}
