import { existsSync, readFileSync } from "fs";
import { BuildOptions } from "esbuild";
import { BuildTarget } from "./build_target";
import { Bundle } from "./bundle";
import { buildUserscriptHeader } from "./userscript_header_builder";
import { inlinePlugin } from "./inline_plugin";
import { resolve } from "path";
import { resolveScriptVersion } from "./script_version_resolver";

const ENVIRONMENT_FILE = ".env";
const SHARED_DEFAULTS: Record<string, string> = { USE_LOCAL_SERVER: "false" };

const BROWSER_BUILD_OPTIONS: BuildOptions = {
  bundle: true,
  format: "iife",
  target: ["esnext"],
  legalComments: "none",
  alias: {
    "@": resolve("src")
  },
  plugins: [inlinePlugin],
  loader: {
    ".svg": "text",
    ".css": "text",
    ".html": "text"
  }
};
const NODE_BUILD_OPTIONS: BuildOptions = {
  bundle: true,
  platform: "node",
  format: "cjs",
  target: ["node22"]
};
const LOCAL_GLOBALS = [
  "Math", "Map", "Set", "WeakMap", "String", "Number", "Object", "Array", "Error", "Promise", "JSON", "Symbol", "Date", "RegExp", "Boolean", "Reflect",
  "Float64Array", "Uint8Array", "Uint32Array", "Int32Array", "URL", "AbortController", "DOMParser", "DOMException", "HTMLElement", "HTMLImageElement", "Node",
  "window", "document", "navigator", "performance", "localStorage", "console"
].join(", ");

export function createBuildOptions(buildTarget: BuildTarget, bundle: Bundle): BuildOptions {
  const common = { entryPoints: [bundle.entry], outfile: bundle.outfile, external: bundle.external };

  if (bundle.platform === "node") {
    return { ...NODE_BUILD_OPTIONS, ...common };
  }
  const options: BuildOptions = {
    ...BROWSER_BUILD_OPTIONS,
    ...common,
    define: buildDefine(readEnvironment(buildTarget.defaults ?? {})),
    ...(buildTarget.userscript === undefined ? {} : { metafile: true, banner: { js: buildUserscriptHeader(buildTarget.userscript) } })
  };
  return (buildTarget.userscript?.grant.length ?? 0) > 0 ? applyUserscriptSandbox(options) : options;
}

function buildDefine(environment: Record<string, boolean | string>): Record<string, string> {
  const definedEnvironment = Object.fromEntries(Object.entries(environment).map(([key, value]) => [key, JSON.stringify(value)]));
  return { ...definedEnvironment, SCRIPT_VERSION: JSON.stringify(resolveScriptVersion()) };
}

function readEnvironment(defaults: Record<string, string>): Record<string, boolean | string> {
  const values = { ...SHARED_DEFAULTS, ...defaults, ...loadEnvironmentFile() };
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, parseValue(value)]));
}

function loadEnvironmentFile(): Record<string, string> {
  if (!existsSync(ENVIRONMENT_FILE)) {
    return {};
  }
  const entries = readFileSync(ENVIRONMENT_FILE, "utf8").split("\n").filter(line => line.includes("="));
  return Object.fromEntries(entries.map(line => line.trim().split("=")).filter(([, value]) => value !== ""));
}

function parseValue(value: string): boolean | string {
  const lowered = value.toLowerCase();
  return lowered === "true" || lowered === "false" ? lowered === "true" : value;
}

function applyUserscriptSandbox(options: BuildOptions): BuildOptions {
  const header = options.banner?.["js"] ?? "";
  return {
    ...options,
    banner: { js: `${header}\n((${LOCAL_GLOBALS}) => {` },
    footer: { js: `})(${LOCAL_GLOBALS});` }
  };
}
