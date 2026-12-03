export function getFileExtension(file: File): string {
  const dotIndex = file.name.lastIndexOf(".");
  return dotIndex <= 0 ? "" : file.name.slice(dotIndex + 1);
}
