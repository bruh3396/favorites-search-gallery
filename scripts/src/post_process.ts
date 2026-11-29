export function postProcess(content: string): string {
  return content
    .replace(/^\s*\/\/\s*(?:src|ts-raw|inline|node_modules).*\n/gm, "")
    .replace(/\r?\n/g, "\r\n");
}
