import { ColorScheme } from "@/core/boundary/environment/color_scheme";
import { ThemeDefinition } from "@/core/ui/theme/theme_definition";

export interface HostPage {
  readonly hasHeader: boolean;
  setHeaderVisible: (visible: boolean) => void;
  setColorScheme: (colorScheme: ColorScheme) => void;
  setTheme: (themeDefinition: ThemeDefinition) => void;
  setChromeColor: (color: string) => void;
  reflectSearchPage: (pageIndex: number) => void;
  setPaginatorVisible: (visible: boolean) => void;
}
