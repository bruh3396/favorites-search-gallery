import { BUILD_TARGETS } from "./build_targets";
import { BuildTarget } from "./build_target";
import { Bundle } from "./bundle";
import { UserscriptMetadata } from "./userscript_metadata";
import { Metafile, build } from "esbuild";
import { copyFileSync, readFileSync, writeFileSync } from "fs";
import { dirname, join, resolve } from "path";
import { buildUserscriptHeader } from "./userscript_header_builder";
import { createBuildOptions } from "./build_options_creator";
import { pathToFileURL } from "url";

const EXCLUDED_FROM_METAFILE = /node_modules/;

async function main(): Promise<void> {
  const [firstBuildTarget, ...otherBuildTargets] = BUILD_TARGETS;

  for (const buildTargets of [[firstBuildTarget], otherBuildTargets]) {
    await Promise.all(buildTargets.map(async buildTarget => {
      const outputDirectory = dirname(buildTarget.bundles[0].outfile);

      await Promise.all(buildTarget.bundles.map(bundle => buildBundle(buildTarget, bundle)));

      if (buildTarget.html !== undefined) {
        copyFileSync(buildTarget.html, join(outputDirectory, "index.html"));
      }

      if (buildTarget.userscript !== undefined) {
        writeFileSync(join(outputDirectory, `${buildTarget.name}.dev.user.js`), buildDevStub(buildTarget, buildTarget.userscript), "utf8");
      }
      console.log(`✔ Build completed (${buildTarget.name}).`);
    }));
  }
}

async function buildBundle(buildTarget: BuildTarget, bundle: Bundle): Promise<void> {
  const result = await build(createBuildOptions(buildTarget, bundle));

  if (bundle.platform !== "node") {
    writeFileSync(bundle.outfile, normalizeBundleText(readFileSync(bundle.outfile, "utf8")), "utf8");
  }

  if (buildTarget.userscript !== undefined) {
    writeFileSync(join(dirname(bundle.outfile), "meta.json"), JSON.stringify(filterMetafile(result.metafile!), null, 2), "utf8");
  }
}

function buildDevStub(buildTarget: BuildTarget, userscriptMetadata: UserscriptMetadata): string {
  const require = buildTarget.bundles.filter(bundle => bundle.platform !== "node").map(bundle => pathToFileURL(resolve(bundle.outfile)).href);
  return normalizeBundleText(`${buildUserscriptHeader({ ...userscriptMetadata, require })}\n`);
}

function normalizeBundleText(content: string): string {
  return content
    .replace(/^"use strict";\r?\n/m, "")
    .replace(/^\s*\/\/\s*(?:src|ts-raw|inline|node_modules).*\n/gm, "")
    .replace(/\r?\n/g, "\r\n");
}

function filterMetafile(metafile: Metafile): Metafile {
  const outputs = Object.entries(metafile.outputs).map(([path, output]) => [path, { ...output, inputs: omitExcluded(output.inputs) }]);
  return { inputs: omitExcluded(metafile.inputs), outputs: Object.fromEntries(outputs) };
}

function omitExcluded<T>(entries: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(entries).filter(([path]) => !EXCLUDED_FROM_METAFILE.test(path)));
}

void main();
