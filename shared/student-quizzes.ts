export const studentQuizDifficulties = ["easy", "medium", "hard"] as const;

export type StudentQuizDifficulty = (typeof studentQuizDifficulties)[number];

export const studentQuizMaxAnswers = 200;

export interface StudentQuizQuestion {
  question: string;
  options: string[];
  explanation: string | null;
}

export interface StudentQuizStoredQuestion extends StudentQuizQuestion {
  correct_index: number;
}

export interface StudentPracticeQuiz {
  id: string;
  course_id: string;
  course_name: string | null;
  title: string;
  questions: StudentQuizQuestion[];
  question_count: number;
  difficulty: StudentQuizDifficulty;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentQuizAttempt {
  id: string;
  quiz_id: string;
  quiz_title: string | null;
  student_id: string;
  answers_json: string;
  score: number;
  total_questions: number;
  completed_at: string;
  school_id: string;
}

export interface StudentQuizFeedbackItem {
  question: string;
  your_answer: number | null;
  correct_index: number;
  correct: boolean;
  explanation: string | null;
}

export interface StudentQuizAttemptResult extends StudentQuizAttempt {
  percentage: number;
  feedback: StudentQuizFeedbackItem[];
}

export interface StudentQuizListResponse {
  status: "success";
  data: StudentPracticeQuiz[];
}

export interface StudentQuizAttemptListResponse {
  status: "success";
  data: StudentQuizAttempt[];
}

export interface StudentQuizAttemptResponse {
  status: "success";
  data: StudentQuizAttemptResult;
}

export interface StudentQuizAttemptCreatePayload {
  answers: number[];
}
