export class PostListUnavailableError extends Error {
  constructor() {
    super("The post list is unavailable from this source");
    this.name = "PostListUnavailableError";
  }
}
