export interface RemotePages {
  postUrl: (postId: string) => string;
  searchUrl: (query: string) => string;
  wikiUrl: (tag: string) => string;
  accountOptionsUrl: () => string;
  fetchApiCredentials: () => Promise<string | undefined>;
  postExists: (postId: string) => Promise<boolean>;
}
