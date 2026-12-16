import { Readable, effect } from "@/core/utils/reactive/signal";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { MobileWelcome } from "@/core/app/shared/welcome/mobile_welcome";
import { Navigator } from "@/core/boundary/ports/navigator/navigator";
import { Scheduler } from "@/core/utils/time/scheduler";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { h } from "@/core/ui/h/h";

export interface MobileFavoritesWelcomeDependencies {
  welcomeOpen: Readable<boolean>;
  welcomeSeen: Pick<StoredValue<boolean>, "set">;
  backStack: Pick<BackStack, "back">;
  navigator: Pick<Navigator, "open">;
  scheduler: Pick<Scheduler, "requestFrame">;
}

export function composeMobileFavoritesWelcome(dependencies: MobileFavoritesWelcomeDependencies): HTMLElement {
  const { welcomeOpen, welcomeSeen, backStack, navigator, scheduler } = dependencies;
  const close = (): void => backStack.back();

  effect(() => {
    if (welcomeOpen.value) {
      welcomeSeen.set(true);
    }
  });
  return h(BottomSheet, { label: "Welcome", material: "solid", open: welcomeOpen, close, scheduler }, h(MobileWelcome, {
    open: welcomeOpen,
    version: "2.0",
    mainFeature: { icon: "imageSearch", label: "Gallery Search" },
    features: [
      { icon: "history", label: "Saved Searches" },
      { icon: "arrowDownUp", label: "Sorting" },
      { icon: "image", label: "Posts Page" },
      { icon: "search", label: "Search Bar" },
      { icon: "download", label: "Bulk Download" }
    ],
    openDemos: () => navigator.open(HELP_LINKS.demos.url),
    openRepository: () => navigator.open(HELP_LINKS.repository.url),
    close
  }));
}
