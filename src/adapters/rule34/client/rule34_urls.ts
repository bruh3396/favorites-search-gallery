import { RULE34_PAGE_SIZE } from "@/adapters/rule34/client/rule34_page_size";

const RULE34_ORIGIN = "https://rule34.xxx";
const INDEX_URL = `${RULE34_ORIGIN}/index.php?page=`;
const AUTOCOMPLETE_URL = "https://ac.rule34.xxx/public/autocomplete.php";

export const RULE34_URLS = {
  favoritesPage: (userId: string, pageIndex: number): string => `${INDEX_URL}favorites&s=view&id=${userId}&pid=${pageIndex * RULE34_PAGE_SIZE.favorites}`,
  postList: (searchQuery: string, pageIndex = 0): string => {
    const searchUrl = `${INDEX_URL}post&s=list&tags=${encodeURIComponent(searchQuery)}`;
    return pageIndex === 0 ? searchUrl : `${searchUrl}&pid=${pageIndex * RULE34_PAGE_SIZE.postList}`;
  },
  post: (postId: string): string => `${INDEX_URL}post&s=view&id=${postId}`,
  wiki: (tag: string): string => `${INDEX_URL}wiki&s=list&search=${encodeURIComponent(tag)}`,
  profile: (userId: string): string => `${INDEX_URL}account&s=profile&id=${userId}`,
  accountHome: (): string => `${INDEX_URL}account&s=home`,
  accountOptions: (): string => `${INDEX_URL}account&s=options`,
  poolList: (): string => `${INDEX_URL}pool&s=list`,
  forum: (): string => `${INDEX_URL}forum&s=list`,
  addFavorite: (postId: string): string => `${RULE34_ORIGIN}/public/addfav.php?id=${postId}`,
  postVote: (postId: string): string => `${INDEX_URL}post&s=vote&type=up&id=${postId}`,
  removeFavorite: (postId: string): string => `${INDEX_URL}favorites&s=delete&id=${postId}`,
  autocomplete: (query: string): string => `${AUTOCOMPLETE_URL}?q=${encodeURIComponent(escapeHtml(query))}`
} as const;

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" } as const;

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, character => HTML_ESCAPES[character as keyof typeof HTML_ESCAPES]);
}
