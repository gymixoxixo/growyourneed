export interface TeacherMessageRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  subject: string | null;
  content: string;
  read: number;
  school_id: string;
  sender_name: string | null;
  sender_email: string | null;
  receiver_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeacherMessageReadRow {
  id: string;
  thread_id: string | null;
  sender_id: string;
  read: number;
}

export interface TeacherMessageListResponse {
  status: "success";
  results: number;
  data: TeacherMessageRow[];
}

export interface TeacherMessageResponse {
  status: "success";
  data: TeacherMessageRow;
}
