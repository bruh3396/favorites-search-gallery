import { Navigator } from "@/core/boundary/ports/navigator/navigator";

export class BrowserNavigator implements Navigator {
  public open(url: string): void {
    window.open(url, "_blank");
  }

  public navigate(url: string): void {
    window.location.assign(url);
  }
}
