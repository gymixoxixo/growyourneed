import { describe, expect, it } from "vitest";
import { studentAITutorViewKeys } from "../apps/web/src/pages/student/AITutor";
import { studentAnnouncementsViewKeys } from "../apps/web/src/pages/student/Announcements";
import { studentAssignmentsViewKeys } from "../apps/web/src/pages/student/Assignments";
import { studentAttendanceViewKeys } from "../apps/web/src/pages/student/Attendance";
import { studentCareerViewKeys } from "../apps/web/src/pages/student/Career";
import { studentCollaborateViewKeys } from "../apps/web/src/pages/student/Collaborate";
import { studentContentViewKeys } from "../apps/web/src/pages/student/Content";
import { studentDiscussionsViewKeys } from "../apps/web/src/pages/student/Discussions";
import { studentExamsViewKeys } from "../apps/web/src/pages/student/Exams";
import { studentGoalsViewKeys } from "../apps/web/src/pages/student/Goals";
import { studentGradesViewKeys } from "../apps/web/src/pages/student/Grades";
import { studentHealthViewKeys } from "../apps/web/src/pages/student/Health";
import { studentLibraryViewKeys } from "../apps/web/src/pages/student/Library";
import { studentMessagesViewKeys } from "../apps/web/src/pages/student/Messages";
import { studentMyCoursesViewKeys } from "../apps/web/src/pages/student/MyCourses";
import { studentPortfolioViewKeys } from "../apps/web/src/pages/student/Portfolio";
import { studentProfileViewKeys } from "../apps/web/src/pages/student/Profile";
import { studentQuizzesViewKeys } from "../apps/web/src/pages/student/Quizzes";
import { studentStandardsViewKeys } from "../apps/web/src/pages/student/Standards";
import { studentHeaderButtonsConfig } from "../apps/web/src/pages/student/StudentApp";
import { studentSupportViewKeys } from "../apps/web/src/pages/student/Support";
import { studentTimetableViewKeys } from "../apps/web/src/pages/student/Timetable";
import { studentTodayViewKeys } from "../apps/web/src/pages/student/Today";
import { studentTransportViewKeys } from "../apps/web/src/pages/student/Transport";
import { studentVirtualClassViewKeys } from "../apps/web/src/pages/student/VirtualClass";

describe("student shell routes", () => {
  it("routes Today tabs only to implemented Today views", () => {
    const supportedViews = new Set<string>(studentTodayViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Today.map((tab) => tab.key);

    expect(tabKeys).toEqual(["command-center"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes My Courses tabs only to implemented My Courses views", () => {
    const supportedViews = new Set<string>(studentMyCoursesViewKeys);
    const tabKeys = studentHeaderButtonsConfig["My Courses"].map((tab) => tab.key);

    expect(tabKeys).toEqual(["enrolled", "resources"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
    expect(tabKeys).not.toContain("course-detail");
  });

  it("routes Content tabs only to implemented Content views", () => {
    const supportedViews = new Set<string>(studentContentViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Content.map((tab) => tab.key);

    expect(tabKeys).toEqual(["browse", "recent"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Support tabs only to implemented Support views", () => {
    const supportedViews = new Set<string>(studentSupportViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Support.map((tab) => tab.key);

    expect(tabKeys).toEqual(["help-center", "submit-ticket"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Collaboration tabs only to implemented Collaboration views", () => {
    const supportedViews = new Set<string>(studentCollaborateViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Collaborate.map((tab) => tab.key);

    expect(tabKeys).toEqual(["groups", "tasks"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes AI Tutor tabs only to implemented AI Tutor views", () => {
    const supportedViews = new Set<string>(studentAITutorViewKeys);
    const tabKeys = studentHeaderButtonsConfig["AI Tutor"].map((tab) => tab.key);

    expect(tabKeys).toEqual(["chat", "history"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Discussions tabs only to implemented Discussion views", () => {
    const supportedViews = new Set<string>(studentDiscussionsViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Discussions.map((tab) => tab.key);

    expect(tabKeys).toEqual(["all", "my-posts"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Portfolio tabs only to implemented Portfolio views", () => {
    const supportedViews = new Set<string>(studentPortfolioViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Portfolio.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-work", "add"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Career tabs only to implemented Career views", () => {
    const supportedViews = new Set<string>(studentCareerViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Career.map((tab) => tab.key);

    expect(tabKeys).toEqual(["explore", "tracker"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Goals tabs only to implemented Goals views", () => {
    const supportedViews = new Set<string>(studentGoalsViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Goals.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-goals", "progress"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Messages tabs only to implemented Messages views", () => {
    const supportedViews = new Set<string>(studentMessagesViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Messages.map((tab) => tab.key);

    expect(tabKeys).toEqual(["inbox", "compose"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Assignments tabs only to implemented Assignments views", () => {
    const supportedViews = new Set<string>(studentAssignmentsViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Assignments.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-assignments", "submit"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Attendance tabs only to implemented Attendance views", () => {
    const supportedViews = new Set<string>(studentAttendanceViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Attendance.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-attendance", "history"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Grades tabs only to implemented Grades views", () => {
    const supportedViews = new Set<string>(studentGradesViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Grades.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-grades", "transcript"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Exams tabs only to implemented Exams views", () => {
    const supportedViews = new Set<string>(studentExamsViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Exams.map((tab) => tab.key);

    expect(tabKeys).toEqual(["schedule", "results"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Timetable tabs only to implemented Timetable views", () => {
    const supportedViews = new Set<string>(studentTimetableViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Timetable.map((tab) => tab.key);

    expect(tabKeys).toEqual(["week-view", "class-schedule"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Announcements tabs only to implemented Announcement views", () => {
    const supportedViews = new Set<string>(studentAnnouncementsViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Announcements.map((tab) => tab.key);

    expect(tabKeys).toEqual(["feed"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Library tabs only to implemented Library views", () => {
    const supportedViews = new Set<string>(studentLibraryViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Library.map((tab) => tab.key);

    expect(tabKeys).toEqual(["books", "borrowed"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Profile tabs only to implemented Profile views", () => {
    const supportedViews = new Set<string>(studentProfileViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Profile.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-profile", "preferences", "notifications"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Quizzes tabs only to implemented Quiz views", () => {
    const supportedViews = new Set<string>(studentQuizzesViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Quizzes.map((tab) => tab.key);

    expect(tabKeys).toEqual(["available", "results"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Health tabs only to implemented Health views", () => {
    const supportedViews = new Set<string>(studentHealthViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Health.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-health"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Transport tabs only to implemented Transport views", () => {
    const supportedViews = new Set<string>(studentTransportViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Transport.map((tab) => tab.key);

    expect(tabKeys).toEqual(["my-route"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Standards tabs only to implemented Standards views", () => {
    const supportedViews = new Set<string>(studentStandardsViewKeys);
    const tabKeys = studentHeaderButtonsConfig.Standards.map((tab) => tab.key);

    expect(tabKeys).toEqual(["mastery"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });

  it("routes Virtual Class tabs only to implemented Virtual Class views", () => {
    const supportedViews = new Set<string>(studentVirtualClassViewKeys);
    const tabKeys = studentHeaderButtonsConfig["Virtual Class"].map((tab) => tab.key);

    expect(tabKeys).toEqual(["sessions"]);
    expect(tabKeys.every((key) => supportedViews.has(key))).toBe(true);
  });
});
