import { Bundle } from "./bundle";
import { UserscriptMetadata } from "./userscript_metadata";

export interface BuildTarget {
  name: string;
  html?: string;
  defaults?: Record<string, string>;
  userscript?: UserscriptMetadata;
  bundles: Bundle[];
}
