export interface Bundle {
  entry: string;
  outfile: string;
  platform?: "browser" | "node";
  external?: string[];
}
