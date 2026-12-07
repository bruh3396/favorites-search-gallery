const LOCAL_GLOBALS = [
  "Math", "Map", "Set", "WeakMap", "String", "Number", "Object", "Array", "Error", "Promise", "JSON", "Symbol", "Date", "RegExp", "Boolean", "Reflect",
  "Float64Array", "Uint8Array", "Uint32Array", "Int32Array", "URL", "AbortController", "DOMParser", "DOMException", "HTMLElement", "HTMLImageElement", "Node",
  "window", "document", "navigator", "performance", "localStorage", "console"
].join(", ");
const BUNDLE_OPENING = /^\(\(\) => \{$/m;
const BUNDLE_CLOSING = /^\}\)\(\);\s*$/m;

export function postProcess(content: string, useUserscriptSandbox: boolean): string {
  const stripped = content
    .replace(/^"use strict";\r?\n/m, "")
    .replace(/^\s*\/\/\s*(?:src|ts-raw|inline|node_modules).*\n/gm, "");
  return (useUserscriptSandbox ? localizeGlobals(stripped) : stripped).replace(/\r?\n/g, "\r\n");
}

function localizeGlobals(content: string): string {
  if (!BUNDLE_OPENING.test(content) || !BUNDLE_CLOSING.test(content)) {
    throw new Error("postProcess: the bundle's IIFE wrapper changed shape, so its globals can't be made local");
  }
  return content
    .replace(BUNDLE_OPENING, `((${LOCAL_GLOBALS}) => {`)
    .replace(BUNDLE_CLOSING, `})(${LOCAL_GLOBALS});\n`);
}
