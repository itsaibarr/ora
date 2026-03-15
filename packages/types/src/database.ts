export interface EntryRow {
  id: string;
  user_id: string;
  created_at: string;
  transcript: string | null;
  summary: string | null;
  raw_prompt: string | null;
  processed_at: string | null;
}

export interface TaskRow {
  id: string;
  user_id: string;
  entry_id: string;
  content: string;
  due_date: string | null;
  confirmed: boolean;
  completed: boolean;
}

export interface EventRow {
  id: string;
  user_id: string;
  entry_id: string;
  title: string;
  event_date: string | null;
  event_time: string | null;
  confirmed: boolean;
}

export interface IdeaRow {
  id: string;
  user_id: string;
  entry_id: string;
  content: string;
  created_at: string;
}

export interface ReflectionRow {
  id: string;
  user_id: string;
  entry_id: string;
  content: string;
}
