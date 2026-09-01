export type TimelineImage = {
  id: string;
  storagePath: string;
  signedUrl: string;
  width: number;
  height: number;
  byteSize: number;
  sortOrder: number;
};

export type TimelineReply = {
  id: string;
  postId: string;
  body: string;
  publishedAt: string;
  updatedAt: string;
  deletedAt: string | null;
  image: TimelineImage | null;
};

export type TimelinePost = {
  id: string;
  body: string;
  publishedAt: string;
  updatedAt: string;
  deletedAt: string | null;
  images: TimelineImage[];
  recentReplies: TimelineReply[];
  replyCount: number;
};

export type TimelinePage = {
  posts: TimelinePost[];
  nextCursor: string | null;
};

export type UploadDescriptor = {
  id: string;
  storagePath: string;
  width: number;
  height: number;
  byteSize: number;
  sortOrder: number;
};
