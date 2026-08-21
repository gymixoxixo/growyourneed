export const studentDiscussionTitleMaxLength = 200;
export const studentDiscussionBodyMaxLength = 5000;
export const studentDiscussionReplyBodyMaxLength = 3000;

export interface StudentDiscussionPost {
  id: string;
  course_id: string;
  course_name: string | null;
  student_id: string;
  author_name: string;
  title: string;
  body: string;
  parent_id: string | null;
  likes: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentDiscussionPostCreatePayload {
  course_id: string;
  title: string;
  body: string;
}

export interface StudentDiscussionReplyCreatePayload {
  body: string;
}

export interface StudentDiscussionPostUpdatePayload {
  title?: string;
  body?: string;
}

export interface StudentDiscussionPostListResponse {
  status: "success";
  data: StudentDiscussionPost[];
}

export interface StudentDiscussionPostResponse {
  status: "success";
  data: StudentDiscussionPost;
}

export interface StudentDiscussionMutationResponse {
  status: "success";
  data: StudentDiscussionPost;
}

export interface StudentDiscussionEmptyResponse {
  status: "success";
  data: null;
}
