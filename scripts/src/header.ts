const SANDBOX_GRANTS = `// @grant        GM_xmlhttpRequest
// @connect      ahrimp4.rule34.xxx`;

export function buildHeader(scriptVersion: string, useUserscriptSandbox: boolean): string {
  return `// ==UserScript==
// @name         Rule34 Favorites Search Gallery
// @namespace    bruh3396
// @version      ${scriptVersion}
// @description  Search, View, and Play Rule34 Favorites (Desktop/Android/iOS)
// @author       bruh3396
// @homepageURL  https://github.com/bruh3396/favorites-search-gallery
// @supportURL   https://github.com/bruh3396/favorites-search-gallery/issues
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjYjBlMGIwIiBzdHJva2Utd2lkdGg9IjEuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMjAuNiA1Ljk4QTEwLjUgMTAuNSAwIDEgMCAyMi41IDEySDE5LjVNNy4xMyAxNS43NVY4LjI1SDEwLjg4TTcuMTMgMTJIMTAuMTNNMTYuMiA5LjZDMTUuOSA4LjcgMTUuMTUgOC4yNSAxNC4yNSA4LjI1QzEzLjA1IDguMjUgMTIuMyA4LjkzIDEyLjMgMTAuMTNDMTIuMyAxMS4zMiAxMy4yOCAxMS43IDE0LjMyIDEyQzE1LjUzIDEyLjMgMTYuMzUgMTIuNzUgMTYuMzUgMTMuOTVDMTYuMzUgMTUuMTUgMTUuNDUgMTUuNzUgMTQuMjUgMTUuNzVDMTMuMiAxNS43NSAxMi40NSAxNS4zIDEyLjE1IDE0LjQiLz48L3N2Zz4=
// @compatible   Chrome
// @compatible   Edge
// @compatible   Firefox
// @compatible   Safari
// @compatible   Opera
// @match        https://rule34.xxx/index.php?page=favorites&s=view&id=*
// @match        https://rule34.xxx/index.php?page=post&s=list*
${useUserscriptSandbox ? SANDBOX_GRANTS : "// @grant        none"}

// ==/UserScript==`;
}
