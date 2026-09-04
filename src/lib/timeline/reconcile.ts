import type { TimelinePost, TimelineReply } from "./types";

function uniqueById<T extends { id: string }>(items: T[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function mergeTimelinePosts(authoritative: TimelinePost[], retained: TimelinePost[]) {
  const authoritativeIds = new Set(authoritative.map((post) => post.id));
  return uniqueById([
    ...authoritative,
    ...retained.filter((post) => !authoritativeIds.has(post.id)),
  ]).sort((left, right) => {
    const timeDifference =
      new Date(right.publishedAt).getTime() - new Date(left.publishedAt).getTime();
    return timeDifference || right.id.localeCompare(left.id);
  });
}

export function mergeTimelineReplies(authoritative: TimelineReply[], retained: TimelineReply[]) {
  const authoritativeIds = new Set(authoritative.map((reply) => reply.id));
  return uniqueById([
    ...authoritative,
    ...retained.filter((reply) => !authoritativeIds.has(reply.id)),
  ]).sort((left, right) => {
    const timeDifference =
      new Date(left.publishedAt).getTime() - new Date(right.publishedAt).getTime();
    return timeDifference || left.id.localeCompare(right.id);
  });
}
