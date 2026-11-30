export type KbSource = "agy" | "gemini" | "manual";

export interface KbEntryMeta {
  slug: string;
  title: string;
  category: string;
  source: KbSource;
  summary: string;
  tags: string[];
  externalUrl?: string;
  conversationId?: string;
  conversationTitle?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KbEntry extends KbEntryMeta {
  body: string;
}

export interface KbIndexData {
  docs: KbEntryMeta[];
}
