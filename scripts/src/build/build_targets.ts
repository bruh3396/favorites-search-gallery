import { BuildTarget } from "./build_target";

const SHARED_USERSCRIPT_METADATA = {
  namespace: "bruh3396",
  author: "bruh3396",
  icon: "src/targets/rule34/icon.svg",
  grant: ["GM_xmlhttpRequest"],
  connect: ["ahrimp4.rule34.xxx"]
};

export const BUILD_TARGETS = [
  {
    name: "rule34",
    userscript: {
      ...SHARED_USERSCRIPT_METADATA,
      name: "Rule34 Favorites Search Gallery",
      description: "Search, View, and Play Rule34 Favorites (Desktop/Android/iOS)",
      homepageURL: "https://github.com/bruh3396/favorites-search-gallery",
      supportURL: "https://github.com/bruh3396/favorites-search-gallery/issues",
      compatible: ["Chrome", "Edge", "Firefox", "Safari", "Opera"],
      match: ["https://rule34.xxx/index.php?page=favorites&s=view&id=*", "https://rule34.xxx/index.php?page=post&s=list*"]
    },
    bundles: [{ entry: "src/targets/rule34/main.ts", outfile: "dist/rule34/favorites_search_gallery.js" }]
  },
  {
    name: "lab",
    userscript: {
      ...SHARED_USERSCRIPT_METADATA,
      name: "Rule34 Favorites Search Gallery Lab",
      match: ["https://rule34.xxx/index.php?page=account&s=home*lab*"]
    },
    bundles: [{ entry: "src/targets/lab/main.ts", outfile: "dist/lab/lab.js" }]
  },
  {
    name: "demo",
    html: "src/targets/demo/index.html",
    bundles: [{ entry: "src/targets/demo/main.ts", outfile: "dist/demo/demo.js" }]
  },
  {
    name: "electron",
    html: "src/targets/electron/index.html",
    defaults: { FAVORITES_OWNER_ID: "6" },
    bundles: [
      { entry: "src/targets/electron/main.ts", outfile: "dist/electron/app.js" },
      { entry: "src/targets/electron/launcher.ts", outfile: "dist/electron/launcher.js", platform: "node", external: ["electron"] }
    ]
  }
] satisfies BuildTarget[];
