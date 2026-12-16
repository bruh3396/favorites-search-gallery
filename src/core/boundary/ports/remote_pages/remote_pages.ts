export interface RemotePages {
  postUrl: (postId: string) => string;
  searchUrl: (query: string) => string;
  wikiUrl: (tag: string) => string;
  accountOptionsUrl: () => string;
  accountUrl: () => string;
  postsUrl: () => string;
  favoritesUrl: (userId: string) => string;
  poolsUrl: () => string;
  forumUrl: () => string;
  fetchApiCredentials: () => Promise<string | undefined>;
  postExists: (postId: string) => Promise<boolean>;
}
