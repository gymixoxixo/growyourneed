export const studentVirtualSessionStatuses = [
  "upcoming",
  "live",
  "ended",
  "cancelled",
] as const;

export type StudentVirtualSessionStatus =
  (typeof studentVirtualSessionStatuses)[number];

export interface StudentVirtualSession {
  id: string;
  course_id: string;
  course_name: string | null;
  teacher_id: string;
  teacher_name: string | null;
  title: string;
  session_url: string | null;
  has_join_url: boolean;
  scheduled_at: string;
  duration_minutes: number;
  status: StudentVirtualSessionStatus;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface StudentVirtualSessionListResponse {
  status: "success";
  data: StudentVirtualSession[];
}

export interface StudentVirtualSessionViewGroups {
  live: StudentVirtualSession[];
  upcoming: StudentVirtualSession[];
  past: StudentVirtualSession[];
}

export function groupStudentVirtualSessionsForView(
  activeSessions: StudentVirtualSession[],
  allSessions: StudentVirtualSession[],
): StudentVirtualSessionViewGroups {
  return {
    live: activeSessions.filter((session) => session.status === "live"),
    upcoming: activeSessions.filter(
      (session) => session.status === "upcoming",
    ),
    past: allSessions.filter(
      (session) =>
        session.status === "ended" || session.status === "cancelled",
    ),
  };
}

export function getSafeStudentVirtualSessionUrl(
  url: string | null | undefined,
): string | null {
  const trimmed = url?.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }

  return null;
}
