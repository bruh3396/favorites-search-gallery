import * as esbuild from "esbuild";
import * as path from "path";

export const inlinePlugin: esbuild.Plugin = {
  name: "inline-plugin",
  setup(build: esbuild.PluginBuild): void {
    build.onResolve({ filter: /\.(css|ts)\?inline$/ }, resolveInlineImport);
    build.onLoad({ filter: /\.(css|ts)$/, namespace: "inline" }, loadBundledText);
  }
};

function resolveInlineImport(args: esbuild.OnResolveArgs): esbuild.OnResolveResult {
  const absolutePath = resolveSpecifier(args.path.replace(/\?inline$/, ""), args.resolveDir);
  return { path: path.relative(process.cwd(), absolutePath).split(path.sep).join("/"), namespace: "inline" };
}

function resolveSpecifier(specifier: string, resolveDir: string): string {
  if (specifier.startsWith("@/")) {
    return path.resolve("src", specifier.slice("@/".length));
  }
  return path.resolve(resolveDir, specifier);
}

async function loadBundledText(args: esbuild.OnLoadArgs): Promise<esbuild.OnLoadResult> {
  const result = await esbuild.build({
    entryPoints: [path.resolve(args.path)],
    bundle: true,
    write: false,
    minify: true,
    metafile: true,
    format: "iife",
    alias: { "@": path.resolve("src") }
  });
  return { contents: result.outputFiles[0].text, loader: "text", watchFiles: Object.keys(result.metafile?.inputs ?? {}) };
}
