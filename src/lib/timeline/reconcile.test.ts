import { describe, expect, it } from "vitest";
import type { TimelinePost, TimelineReply } from "./types";
import { mergeTimelinePosts, mergeTimelineReplies } from "./reconcile";

function post(id: string, publishedAt: string, body = id): TimelinePost {
  return {
    id,
    body,
    publishedAt,
    updatedAt: publishedAt,
    deletedAt: null,
    images: [],
    recentReplies: [],
    replyCount: 0,
  };
}

function reply(id: string, publishedAt: string, body = id): TimelineReply {
  return {
    id,
    postId: "post-1",
    body,
    publishedAt,
    updatedAt: publishedAt,
    deletedAt: null,
    image: null,
  };
}

describe("timeline reconciliation", () => {
  it("keeps loaded older posts while authoritative posts win", () => {
    const updated = post("new", "2026-09-03T00:00:00Z", "updated");
    const result = mergeTimelinePosts(
      [updated],
      [post("new", "2026-09-03T00:00:00Z"), post("old", "2026-09-01T00:00:00Z")],
    );

    expect(result.map((item) => item.id)).toEqual(["new", "old"]);
    expect(result[0].body).toBe("updated");
  });

  it("deduplicates and sorts replies from oldest to newest", () => {
    const result = mergeTimelineReplies(
      [reply("one", "2026-09-01T00:00:00Z")],
      [reply("two", "2026-09-02T00:00:00Z"), reply("one", "2026-09-01T00:00:00Z")],
    );
    expect(result.map((item) => item.id)).toEqual(["one", "two"]);
  });
});
