import { existsSync, readFileSync, readdirSync } from "fs";
import { join } from "path";
import ts from "typescript";

const SOURCE_ROOT = "src";
const SKIPPED_FOLDERS = [/\/testing\//, /^src\/targets\//];
const OPTION_LIST = "an `as const` option list and its type; no behavior to test";
const FONT = "a font definition object; no behavior to test";
const COMMAND_LIST = "a command definition table and its union; no behavior to test";
const DATABASE_CONFIGURATION = "an IndexedDB schema object; covered by the stores that open it";
const UNTESTED: Readonly<Record<string, string>> = {
  "src/adapters/browser/indexed_db/app_database_configuration.ts": DATABASE_CONFIGURATION,
  "src/adapters/rule34/client/rule34_page_size.ts": "two page size constants; no behavior to test",
  "src/core/app/favorites/commands/favorites_command.ts": COMMAND_LIST,
  "src/core/app/favorites/favorites_tool.ts": "a tool definition table and its union; no behavior to test",
  "src/core/app/favorites/search_options/post_status_filter_choices.ts": "a list of filter choices; covered by the chip and cycle that read it",
  "src/core/app/favorites/search_options/rating_filter_choices.ts": "a list of filter choices; covered by the chip and cycle that read it",
  "src/core/app/favorites/search_panel/term_group_aspect_ratio.ts": "one constant; no behavior to test",
  "src/core/app/favorites/settings/favorites_grid_layout_kinds.ts": "a list of layouts; no behavior to test",
  "src/core/app/favorites/settings/favorites_setting_ranges.ts": "range constants; no behavior to test",
  "src/core/app/favorites/workspace/favorites_tab_view.ts": "a view shape and its default; no behavior to test",
  "src/core/app/favorites/workspace/groupable_tag_categories.ts": "a list of categories; no behavior to test",
  "src/core/app/favorites/workspace/term_group_sort_key.ts": OPTION_LIST,
  "src/core/app/help_links.ts": "a table of help links; no behavior to test",
  "src/core/app/one_time_actions/one_time_action.ts": OPTION_LIST,
  "src/core/app/post_list/native_header_mode.ts": OPTION_LIST,
  "src/core/app/post_list/post_list_setting_ranges.ts": "range constants; no behavior to test",
  "src/core/app/samples/sample_snippets.ts": "a list of sample snippets; no behavior to test",
  "src/core/boundary/environment/color_scheme.ts": OPTION_LIST,
  "src/core/boundary/ports/thumbnail_events/silent_thumbnail_events.ts": "a port implementation where every event does nothing; no behavior to test",
  "src/core/domain/media/media_kind.ts": OPTION_LIST,
  "src/core/domain/post/post_status.ts": OPTION_LIST,
  "src/core/domain/post/rating.ts": OPTION_LIST,
  "src/core/domain/search/terms/wildcard_match_type.ts": "an enum; no behavior to test",
  "src/core/features/bulk_download/filename/bulk_download_filename_category.ts": OPTION_LIST,
  "src/core/features/favorites/search/favorites_sort_key.ts": OPTION_LIST,
  "src/core/features/lightbox/commands/lightbox_command.ts": COMMAND_LIST,
  "src/core/features/lightbox/lightbox_mode.ts": OPTION_LIST,
  "src/core/ui/fonts/default_app_font.ts": "an alias of another font; no behavior to test",
  "src/core/ui/fonts/geist_font.ts": FONT,
  "src/core/ui/fonts/instrument_font.ts": FONT,
  "src/core/ui/fonts/inter_font.ts": FONT,
  "src/core/ui/fonts/plex_font.ts": FONT,
  "src/core/ui/fonts/system_font.ts": FONT,
  "src/core/ui/fonts/verdana_font.ts": FONT,
  "src/core/features/thumbnails/thumbnail_quality.ts": OPTION_LIST,
  "src/core/ui/post_grid/tile/favorite_indicator.ts": OPTION_LIST,
  "src/core/ui/post_grid/tile/tile_heart_visibility.ts": OPTION_LIST,
  "src/core/ui/post_grid/grid_layout_kind.ts": OPTION_LIST,
  "src/core/ui/virtual_grid/virtual_grid_handle.ts": "only works attached to a VirtualGrid; tested in virtual_grid.test.tsx",
  "src/core/utils/geometry/square_aspect_ratio.ts": "one constant; no behavior to test",
  "src/core/utils/storage/stored_map_definition.ts": "a marker class holding its entry; covered through stored_tree"
};

function findSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name).replaceAll("\\", "/");

    if (entry.isDirectory()) {
      return findSourceFiles(path);
    }
    return /\.tsx?$/.test(path) && !/\.(test|d)\.tsx?$/.test(path) ? [path] : [];
  });
}

function hasRuntimeCode(file: string): boolean {
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.Preserve }
  });
  return outputText
    .replace(/^\s*import\s[^;]*;\s*$/gm, "")
    .replace(/export\s*\{\s*\};?/g, "")
    .replace(/\/\/.*$/gm, "")
    .trim() !== "";
}

function hasSiblingTest(file: string): boolean {
  return [".test.ts", ".test.tsx"].some(extension => existsSync(file.replace(/\.tsx?$/, extension)));
}

function report(files: readonly string[], problem: string): void {
  for (const file of files) {
    console.error(`✘ ${file} ${problem}`);
  }
}

function checkTestSiblings(): void {
  const missing = findSourceFiles(SOURCE_ROOT).filter(file =>
    !SKIPPED_FOLDERS.some(folder => folder.test(file)) && !(file in UNTESTED) && hasRuntimeCode(file) && !hasSiblingTest(file));
  const stale = Object.keys(UNTESTED).filter(file => !existsSync(file) || hasSiblingTest(file));

  report(missing, "has no sibling test");
  report(stale, "is listed as untested but no longer needs to be");

  if (missing.length + stale.length > 0) {
    process.exitCode = 1;
  } else {
    console.log("✔ Every source file has a sibling test.");
  }
}

checkTestSiblings();
