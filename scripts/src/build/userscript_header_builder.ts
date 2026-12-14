import { UserscriptMetadata } from "./userscript_metadata";
import { readFileSync } from "fs";
import { resolveScriptVersion } from "./script_version_resolver";

const HEADER_KEY_ORDER: (keyof UserscriptMetadata | "version")[] = [
  "name", "namespace", "version", "description", "author", "homepageURL", "supportURL", "icon", "compatible", "match", "require", "grant", "connect"
];

export function buildUserscriptHeader(metadata: UserscriptMetadata): string {
  const values: Record<string, string | string[] | undefined> = {
    ...metadata,
    version: resolveScriptVersion(),
    icon: metadata.icon === undefined ? undefined : encodeIcon(metadata.icon),
    grant: metadata.grant.length === 0 ? ["none"] : metadata.grant
  };
  const lines = HEADER_KEY_ORDER.flatMap(key => [values[key] ?? []].flat().map(value => formatLine(key, value)));
  return ["// ==UserScript==", ...lines, "// ==/UserScript=="].join("\n");
}

function formatLine(key: string, value: string): string {
  return `// ${`@${key}`.padEnd(14)}${value}`;
}

function encodeIcon(path: string): string {
  return `data:image/svg+xml;base64,${readFileSync(path).toString("base64")}`;
}
