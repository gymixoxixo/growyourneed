export type AdminCollaborationSuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminCollaborationStatuses = [
  "active",
  "archived",
  "closed",
] as const;

export type AdminCollaborationStatus =
  (typeof adminCollaborationStatuses)[number];

export type AdminCollaborationRoom = {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  status: AdminCollaborationStatus;
  max_participants: number;
  participant_ids: string;
  participant_count: number;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminCollaborationFilters = {
  status?: AdminCollaborationStatus;
};

export type AdminCollaborationCreatePayload = {
  name: string;
  description?: string;
  max_participants?: number;
  participant_ids?: string[];
};

export type AdminCollaborationUpdatePayload =
  Partial<AdminCollaborationCreatePayload>;

export type AdminCollaborationDeleteResult = {
  id: string;
};

export type AdminCollaborationListResponse =
  AdminCollaborationSuccessResponse<AdminCollaborationRoom[]>;
export type AdminCollaborationResponse =
  AdminCollaborationSuccessResponse<AdminCollaborationRoom>;
export type AdminCollaborationDeleteResponse =
  AdminCollaborationSuccessResponse<AdminCollaborationDeleteResult>;

export function parseAdminCollaborationParticipantIds(
  participantIds: string,
): string[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(participantIds || "[]");
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }

  if (
    !Array.isArray(parsed) ||
    parsed.some((participantId) => typeof participantId !== "string")
  ) {
    return null;
  }

  return parsed;
}
