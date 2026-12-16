import { existsSync, readFileSync, readdirSync } from "fs";
import { join } from "path";
import ts from "typescript";

const SOURCE_ROOT = "src";
const SKIPPED_FOLDERS = [/\/testing\//, /^src\/targets\//];
const NO_BEHAVIOR = "no behavior to test";
const FILTER_CHOICES = "covered by the chip and cycle that read it";
const UNTESTED: Readonly<Record<string, string>> = {
  "src/adapters/browser/indexed_db/app_database_configuration.ts": "covered by the stores that open it",
  "src/adapters/rule34/client/rule34_page_size.ts": NO_BEHAVIOR,
  "src/core/app/favorites/desktop/commands/favorites_command.ts": NO_BEHAVIOR,
  "src/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions.ts": NO_BEHAVIOR,
  "src/core/app/favorites/desktop/search_panel/search_options/post_status_filter_choices.ts": FILTER_CHOICES,
  "src/core/app/favorites/desktop/search_panel/search_options/rating_filter_choices.ts": FILTER_CHOICES,
  "src/core/app/favorites/desktop/search_panel/term_group/term_group_aspect_ratio.ts": NO_BEHAVIOR,
  "src/core/app/favorites/desktop/side_panels/settings/favorites_setting_ranges.ts": NO_BEHAVIOR,
  "src/core/app/favorites/workspace/favorites_tab_view.ts": NO_BEHAVIOR,
  "src/core/app/favorites/workspace/groupable_tag_categories.ts": NO_BEHAVIOR,
  "src/core/app/favorites/workspace/term_group_sort_key.ts": NO_BEHAVIOR,
  "src/core/app/favorites/mobile/settings/mobile_favorites_setting_ranges.ts": NO_BEHAVIOR,
  "src/core/app/shared/help_links.ts": NO_BEHAVIOR,
  "src/core/app/post_list/desktop/overlay/native_header_mode.ts": NO_BEHAVIOR,
  "src/core/app/post_list/desktop/post_list_setting_ranges.ts": NO_BEHAVIOR,
  "src/core/app/post_list/mobile/settings/mobile_post_list_setting_ranges.ts": NO_BEHAVIOR,
  "src/core/app/shared/sample_snippets.ts": NO_BEHAVIOR,
  "src/core/boundary/environment/color_scheme.ts": NO_BEHAVIOR,
  "src/core/boundary/ports/thumbnail_events/silent_thumbnail_events.ts": NO_BEHAVIOR,
  "src/core/domain/media/media_kind.ts": NO_BEHAVIOR,
  "src/core/domain/post/post_status.ts": NO_BEHAVIOR,
  "src/core/domain/post/rating.ts": NO_BEHAVIOR,
  "src/core/domain/search/terms/wildcard_match_type.ts": NO_BEHAVIOR,
  "src/core/features/bulk_download/filename/bulk_download_filename_category.ts": NO_BEHAVIOR,
  "src/core/features/favorites/search/favorites_sort_key.ts": NO_BEHAVIOR,
  "src/core/features/lightbox/desktop/commands/lightbox_command.ts": NO_BEHAVIOR,
  "src/core/features/lightbox/lightbox_mode.ts": NO_BEHAVIOR,
  "src/core/features/lightbox/mobile/mobile_lightbox_configuration.ts": NO_BEHAVIOR,
  "src/core/features/thumbnails/mobile_thumbnail_loader_configuration.ts": NO_BEHAVIOR,
  "src/core/features/thumbnails/thumbnail_quality.ts": NO_BEHAVIOR,
  "src/core/ui/fonts/default_app_font.ts": NO_BEHAVIOR,
  "src/core/ui/fonts/geist_font.ts": NO_BEHAVIOR,
  "src/core/ui/fonts/instrument_font.ts": NO_BEHAVIOR,
  "src/core/ui/fonts/inter_font.ts": NO_BEHAVIOR,
  "src/core/ui/fonts/plex_font.ts": NO_BEHAVIOR,
  "src/core/ui/fonts/system_font.ts": NO_BEHAVIOR,
  "src/core/ui/fonts/verdana_font.ts": NO_BEHAVIOR,
  "src/core/ui/post_grid/grid_layout_kind.ts": NO_BEHAVIOR,
  "src/core/ui/post_grid/tile/favorite_indicator.ts": NO_BEHAVIOR,
  "src/core/ui/post_grid/tile/tile_heart_visibility.ts": NO_BEHAVIOR,
  "src/core/ui/svg/svg_namespace.ts": NO_BEHAVIOR,
  "src/core/ui/theme/color_scheme_definitions.ts": NO_BEHAVIOR,
  "src/core/ui/virtual_grid/virtual_grid_handle.ts": "only works attached to a VirtualGrid; tested in virtual_grid.test.tsx",
  "src/core/utils/geometry/square_aspect_ratio.ts": NO_BEHAVIOR,
  "src/core/utils/storage/stored_map_definition.ts": "covered through stored_tree"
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

function main(): void {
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

main();
