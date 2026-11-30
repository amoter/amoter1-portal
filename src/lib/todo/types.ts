export interface TodoItem {
  id: string;
  title: string;
  note?: string;
  url?: string;
  linkLabel?: string;
  done: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface TodoStoreData {
  todos: TodoItem[];
}
