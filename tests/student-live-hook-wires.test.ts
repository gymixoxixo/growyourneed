import { describe, expect, it } from "vitest";

import {
  STUDENT_EXAM_LIVE_EVENTS,
  STUDENT_EXAM_RESULT_LIVE_EVENTS,
} from "../apps/web/src/hooks/student/useStudentExams";
import { STUDENT_TODAY_LIVE_EVENTS } from "../apps/web/src/hooks/student/useStudentToday";

describe("student live hook wires", () => {
  it("refreshes student exam schedules when attendees or exams change", () => {
    expect(Array.from(STUDENT_EXAM_LIVE_EVENTS)).toEqual(
      expect.arrayContaining([
        "exam:created",
        "exam:updated",
        "exam:deleted",
        "exam-attendees:updated",
      ]),
    );
  });

  it("refreshes student exam results from result publication events", () => {
    expect(Array.from(STUDENT_EXAM_RESULT_LIVE_EVENTS)).toEqual(
      expect.arrayContaining([
        "exam-result:created",
        "exam-result:updated",
        "exam-result:published",
        "exam-result:withheld",
      ]),
    );
  });

  it("refreshes the today dashboard when exam attendee visibility changes", () => {
    expect(Array.from(STUDENT_TODAY_LIVE_EVENTS)).toContain("exam-attendees:updated");
  });
});
