export interface RemotePages {
  postUrl: (postId: string) => string;
  searchUrl: (query: string) => string;
  wikiUrl: (tag: string) => string;
  postExists: (postId: string) => Promise<boolean>;
}
