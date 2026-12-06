import { describe, expect, test, vi } from "vitest";
import { PostActions } from "@/core/features/post_actions/post_actions";
import { createPost } from "@/testing/post";
import { doNothing } from "@/core/utils/function/function_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

const POST = createPost({ id: "42", media: { kind: "video", locator: "42" } });

function setup(fetchOriginal: () => Promise<File> = () => Promise.resolve(new File([], "a1b2c3.mp4", { type: "video/mp4" }))): {
  postActions: PostActions;
  opened: string[];
  saved: { file: Blob; name: string }[];
  copied: string[];
  announced: string[];
} {
  const opened: string[] = [];
  const saved: { file: Blob; name: string }[] = [];
  const copied: string[] = [];
  const announced: string[] = [];
  const postActions = new PostActions({
    remoteMedia: { resolveOriginalUrl: (media): Promise<string> => Promise.resolve(`original/${media.locator}`), fetchOriginal },
    remotePages: { postUrl: (postId): string => `post/${postId}` },
    navigator: { open: (url): number => opened.push(url) },
    fileSaver: { save: (file, name): number => saved.push({ file, name }) },
    clipboard: {
      write: (text): Promise<void> => {
        copied.push(text);
        return Promise.resolve();
      }
    },
    announce: (message): number => announced.push(message)
  });
  return { postActions, opened, saved, copied, announced };
}

describe("PostActions", () => {
  describe("openPostPage", () => {
    test("opens the post's page", () => {
      const { postActions, opened } = setup();

      postActions.openPostPage(POST);
      expect(opened).toEqual(["post/42"]);
    });
  });

  describe("openOriginal", () => {
    test("opens the post's original file", async() => {
      const { postActions, opened } = setup();

      postActions.openOriginal(POST);
      await flushMicrotasks();
      expect(opened).toEqual(["original/42"]);
    });

    test("logs a url that can't be resolved", async() => {
      const logError = vi.spyOn(console, "error").mockImplementation(doNothing);
      const opened: string[] = [];
      const postActions = new PostActions({
        remoteMedia: {
          resolveOriginalUrl: (): Promise<never> => Promise.reject(new Error("gone")),
          fetchOriginal: (): Promise<never> => Promise.reject(new Error("gone"))
        },
        remotePages: { postUrl: (postId): string => postId },
        navigator: { open: (url): number => opened.push(url) },
        fileSaver: { save: doNothing },
        clipboard: { write: (): Promise<void> => Promise.resolve() },
        announce: doNothing
      });

      postActions.openOriginal(POST);
      await flushMicrotasks();
      expect(opened).toEqual([]);
      expect(logError).toHaveBeenCalledOnce();
      logError.mockRestore();
    });
  });

  describe("download", () => {
    test("saves the original named by the post id and the fetched file's extension", async() => {
      const { postActions, saved } = setup();

      postActions.download(POST);
      await flushMicrotasks();
      expect(saved.map(file => file.name)).toEqual(["42.mp4"]);
    });

    test("names a file with no extension by the post id alone", async() => {
      const { postActions, saved } = setup(() => Promise.resolve(new File([], "a1b2c3")));

      postActions.download(POST);
      await flushMicrotasks();
      expect(saved.map(file => file.name)).toEqual(["42"]);
    });

    test("opens the original instead when it can't be fetched", async() => {
      const { postActions, opened, saved } = setup(() => Promise.reject(new Error("blocked")));

      postActions.download(POST);
      await flushMicrotasks();
      expect(saved).toEqual([]);
      expect(opened).toEqual(["original/42"]);
    });
  });

  describe("copyId", () => {
    test("copies the post id, then announces it", async() => {
      const { postActions, copied, announced } = setup();

      postActions.copyId(POST);
      await flushMicrotasks();
      expect([copied, announced]).toEqual([["42"], ["Copied ID 42"]]);
    });
  });
});
