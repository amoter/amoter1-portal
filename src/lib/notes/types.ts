export type NoteAuthor = "ai" | "user";

export type NoteStatus = "pending" | "done" | "error";

export interface NoteReply {
  id: string;
  author: NoteAuthor;
  content: string;
  createdAt: string;
  status?: NoteStatus;
  artifactHtml?: string;
}

export interface NoteEntry {
  id: string;
  author: NoteAuthor;
  title?: string;
  content: string;
  createdAt: string;
  status?: NoteStatus;
  artifactHtml?: string;
  replies: NoteReply[];
}

export interface NotesBoardData {
  notes: NoteEntry[];
}
