export interface UserscriptMetadata {
  name: string;
  namespace: string;
  description?: string;
  author?: string;
  homepageURL?: string;
  supportURL?: string;
  icon?: string;
  compatible?: string[];
  match: string[];
  grant: string[];
  connect?: string[];
  require?: string[];
}
