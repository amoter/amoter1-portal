import { Suspense } from "react";
import { SnowCanvas } from "@/components/snow-canvas";
import { getPosts } from "@/lib/timeline/store";
import { TimelineView } from "@/components/timeline-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "动态 · amoter1.com",
  description: "雪泥鸿爪，记些不必记住、但想留下的东西。",
};

async function TimelineContent() {
  const initialPosts = await getPosts();
  return <TimelineView initialPosts={initialPosts} />;
}

export default function TimelinePage() {
  return (
    <Suspense
      fallback={
        <div className="relative min-h-dvh bg-(--bg-paper)">
          <SnowCanvas />
        </div>
      }
    >
      <TimelineContent />
    </Suspense>
  );
}
