import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { HostPage } from "@/core/boundary/ports/host_page/host_page";
import { ThemeDefinition } from "@/core/boundary/theme/theme_definition";

export class MemoryHostPage implements HostPage {
  public headerVisible = true;
  public headerSticky = false;
  public colorScheme: ColorScheme = "light";
  public themeDefinition: ThemeDefinition | null = null;
  public chromeColor: string | null = null;
  public searchPageIndex: number | null = null;
  public paginatorVisible = true;
  public sidebarVisible = true;

  constructor(public readonly hasHeader = false) { }

  public setHeaderVisible(visible: boolean): void {
    if (this.hasHeader) {
      this.headerVisible = visible;
    }
  }

  public setHeaderSticky(sticky: boolean): void {
    if (this.hasHeader) {
      this.headerSticky = sticky;
    }
  }

  public setColorScheme(colorScheme: ColorScheme): void {
    this.colorScheme = colorScheme;
  }

  public setTheme(themeDefinition: ThemeDefinition): void {
    this.themeDefinition = themeDefinition;
  }

  public clearTheme(): void {
    this.themeDefinition = null;
  }

  public setChromeColor(color: string): void {
    this.chromeColor = color;
  }

  public reflectSearchPage(pageIndex: number): void {
    this.searchPageIndex = pageIndex;
  }

  public setPaginatorVisible(visible: boolean): void {
    this.paginatorVisible = visible;
  }

  public setSidebarVisible(visible: boolean): void {
    this.sidebarVisible = visible;
  }
}
