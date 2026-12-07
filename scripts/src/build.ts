import { Bundle, Target, createBuildOptions, readTargets } from "./config";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { build } from "esbuild";
import { filterMetafile } from "./metafile_filter";
import { postProcess } from "./post_process";
import { readEnvironmentFlag } from "./define";

async function buildBundle(target: Target, bundle: Bundle): Promise<void> {
  const result = await build(createBuildOptions(target, bundle));

  if (bundle.platform !== "node") {
    const useUserscriptSandbox = target.userscript === true && readEnvironmentFlag("USE_USERSCRIPT_SANDBOX");

    writeFileSync(bundle.outfile, postProcess(readFileSync(bundle.outfile, "utf8"), useUserscriptSandbox), "utf8");
  }

  if (target.userscript === true) {
    writeFileSync(join(dirname(bundle.outfile), "meta.json"), JSON.stringify(filterMetafile(result.metafile!), null, 2), "utf8");
  }
}

async function buildTarget(name: string): Promise<void> {
  const target = readTargets()[name];

  if (target === undefined) {
    throw new Error(`Unknown build target: ${name}`);
  }

  if (target.optional === true && !target.bundles.every(bundle => existsSync(bundle.entry))) {
    console.log(`- Skipped ${name}: no entry.`);
    return;
  }
  await Promise.all(target.bundles.map(bundle => buildBundle(target, bundle)));

  if (target.html !== undefined) {
    copyFileSync(target.html, join(dirname(target.bundles[0].outfile), "index.html"));
  }
  console.log(`✔ Build completed (${name}).`);
}

const requestedTarget = process.argv[2];

if (requestedTarget === undefined) {
  buildTarget("rule34").then(() => Promise.all(Object.keys(readTargets()).filter(name => name !== "rule34").map(buildTarget)));
} else {
  buildTarget(requestedTarget);
}
