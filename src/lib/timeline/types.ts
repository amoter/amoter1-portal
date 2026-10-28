export type Post = {
  id: string;
  content: string;
  createdAt: string; // ISO 8601 或格式化字符串
  replies?: Reply[];
};

export type Reply = {
  id: string;
  postId: string;
  content: string;
  createdAt: string;
};
