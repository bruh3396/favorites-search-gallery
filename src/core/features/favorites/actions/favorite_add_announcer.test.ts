import { Mock, describe, expect, test, vi } from "vitest";
import { FavoriteAddResult } from "@/core/features/favorites/actions/favorite_add_result";
import { announceFavoriteAdd } from "@/core/features/favorites/actions/favorite_add_announcer";
import { flushMicrotasks } from "@/testing/microtask_utilities";

function setup({ isFavorited = false, favoriteAddResult = "added" }: { isFavorited?: boolean; favoriteAddResult?: FavoriteAddResult } = {}): {
  add: Mock<(postId: string) => Promise<FavoriteAddResult>>;
  announce: Mock<(message: string) => void>;
} {
  const add = vi.fn<(postId: string) => Promise<FavoriteAddResult>>(() => Promise.resolve(favoriteAddResult));
  const announce = vi.fn<(message: string) => void>();

  announceFavoriteAdd("1", { favoritesActions: { add, isFavorited: () => isFavorited }, announce });
  return { add, announce };
}

describe("announceFavoriteAdd", () => {
  test.each<[FavoriteAddResult, string]>([
    ["added", "Favorite added"],
    ["loggedOut", "Log in to add favorites"],
    ["failed", "Couldn't add to favorites"],
    ["blocked", "Wait for favorites to finish loading"]
  ])("announces %s once the add settles", async(favoriteAddResult, message) => {
    const { add, announce } = setup({ favoriteAddResult });

    expect(add).toHaveBeenCalledWith("1");
    expect(announce).not.toHaveBeenCalled();
    await flushMicrotasks();
    expect(announce).toHaveBeenCalledWith(message);
  });

  test("announces a post already favorited without adding it", () => {
    const { add, announce } = setup({ isFavorited: true });

    expect(add).not.toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith("Already in favorites");
  });
});
