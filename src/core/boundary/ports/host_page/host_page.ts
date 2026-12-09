import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { ThemeDefinition } from "@/core/boundary/theme/theme_definition";

export interface HostPage {
  readonly hasHeader: boolean;
  setHeaderVisible: (visible: boolean) => void;
  setHeaderSticky: (sticky: boolean) => void;
  setColorScheme: (colorScheme: ColorScheme) => void;
  setTheme: (themeDefinition: ThemeDefinition) => void;
  clearTheme: () => void;
  setChromeColor: (color: string) => void;
  reflectSearchPage: (pageIndex: number) => void;
  setPaginatorVisible: (visible: boolean) => void;
  setSidebarVisible: (visible: boolean) => void;
}
