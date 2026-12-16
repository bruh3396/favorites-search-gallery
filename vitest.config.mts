import { configDefaults, defineConfig } from "vitest/config";
import path from "path";
import { fileURLToPath } from "url";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const EXCLUDED_TESTS = [...configDefaults.exclude, ".*/**", "checks/**"];
const DOM_TESTS = [
  "src/core/app/**/*.test.{ts,tsx}",
  "src/core/ui/**/*.test.{ts,tsx}",
  "src/core/features/**/*.test.tsx",
  "src/core/features/*/{commands,input,ui}/**/*.test.ts",
  "src/core/features/lightbox/**/*.test.ts",
  "src/core/features/bulk_download/view/*.test.ts",
  "src/core/features/autocomplete/tag_suggester.test.ts",
  "src/core/features/favorites/workspace/favorites_workspace.test.ts",
  "src/adapters/browser/document/body_content_claimer.test.ts",
  "src/adapters/browser/image/image_element_loader.test.ts",
  "src/adapters/browser/ports/history/browser_history.test.ts",
  "src/adapters/browser/ports/viewport/browser_viewport.test.ts",
  "src/adapters/browser/ports/morpher/morpher.test.ts",
  "src/adapters/browser/ports/local_keyed_values/browser_local_keyed_values.test.ts",
  "src/adapters/memory/ports/host_page/memory_host_page.test.ts",
  "src/adapters/memory/ports/morpher/morpher.test.ts",
  "src/adapters/memory/ports/remote_media/memory_remote_media.test.ts",
  "src/adapters/rule34/client/{rule34_client,rule34_account_options_parser,rule34_favorites_page_parser,rule34_post_list_page_parser,rule34_post_page_parser,rule34_profile_favorite_count_parser,rule34_thumb_parser,rule34_user_id_parser}.test.ts",
  "src/adapters/rule34/document/rule34_document.test.ts",
  "src/adapters/rule34_api/client/{rule34_api_client,rule34_api_post_batch_parser}.test.ts",
  "src/adapters/rule34_cdn/client/{rule34_cdn_client,rule34_cdn_video_duration_prober}.test.ts",
  "src/adapters/rule34_cdn/ports/remote_media/rule34_cdn_remote_media.test.ts",
  "src/adapters/userscript/gm_fetch.test.ts",
  "src/targets/lab/**/*.test.tsx"
];

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(dirname, "src")
    }
  },
  define: {
    USE_LOCAL_SERVER: "false",
    SCRIPT_VERSION: JSON.stringify("test")
  },
  test: {
    exclude: EXCLUDED_TESTS,
    projects: [
      { extends: true, test: { name: "node", exclude: [...EXCLUDED_TESTS, ...DOM_TESTS] } },
      {
        extends: true,
        test: {
          name: "dom",
          include: DOM_TESTS,
          environment: "happy-dom",
          environmentOptions: { happyDOM: { settings: { disableCSSFileLoading: true, handleDisabledFileLoadingAsSuccess: true } } },
          setupFiles: ["src/testing/dom_setup.ts"],
          css: { include: [/src\/(core|targets\/lab)\/.+\.css/] }
        }
      }
    ],
    isolate: false,
    pool: "threads",
    minWorkers: 4,
    maxWorkers: 4,
    fsModuleCache: true,
    coverage: {
      provider: "v8",
      reporter: [["text", { skipFull: true }], "html"],
      thresholds: { 100: true },
      watermarks: {
        statements: [80, 100],
        branches: [80, 100],
        functions: [80, 100],
        lines: [80, 100]
      },
      all: true,
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        ...(configDefaults.coverage?.exclude ?? []),
        "src/**/testing/**",
        "src/targets/**",
        "scripts/**",
        "src/**/*.test.{ts,tsx}",
        "src/**/*.d.ts",
        // TODO: cover once the post list grid gets posts and the favorites pane gets add/remove actions (then test the favorites gate).
        "src/core/app/post_list/desktop/post_list_app_composer.ts",
        "src/core/app/favorites/desktop/favorites_app_composer.ts"
      ]
    }
  }
});

