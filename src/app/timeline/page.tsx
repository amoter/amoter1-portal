import type { Metadata } from "next";
import { TimelineSealGate } from "@/components/timeline-seal-gate";

export const metadata: Metadata = {
  title: "动态 · amoter1.com",
  description: "雪泥鸿爪，记些不必记住、但想留下的东西。",
};

export default function TimelinePage() {
  return <TimelineSealGate />;
}
