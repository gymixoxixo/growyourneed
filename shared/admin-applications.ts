export type AdminApplicationSuccessResponse<T> = {
  status: "success";
  data: T;
};

export const adminApplicationStatuses = [
  "submitted",
  "reviewing",
  "interview",
  "accepted",
  "rejected",
  "waitlisted",
] as const;

export type AdminApplicationStatus =
  (typeof adminApplicationStatuses)[number];

export const adminApplicationSearchMaxLength = 120;

export type AdminApplication = {
  id: string;
  student_name: string;
  parent_name: string;
  email: string;
  phone: string | null;
  grade_applying_for: string | null;
  status: AdminApplicationStatus;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

export type AdminApplicationFilters = {
  status?: AdminApplicationStatus;
  search?: string;
};

export type AdminApplicationCreatePayload = {
  student_name: string;
  parent_name: string;
  email: string;
  phone?: string;
  grade_applying_for?: string;
  notes?: string;
};

export type AdminApplicationUpdatePayload =
  AdminApplicationCreatePayload & {
    id: string;
  };

export type AdminApplicationStatusUpdatePayload = {
  id: string;
  status: AdminApplicationStatus;
};

export type AdminApplicationDeleteResult = {
  id: string;
};

export type AdminApplicationListResponse =
  AdminApplicationSuccessResponse<AdminApplication[]>;
export type AdminApplicationResponse =
  AdminApplicationSuccessResponse<AdminApplication>;
export type AdminApplicationDeleteResponse =
  AdminApplicationSuccessResponse<AdminApplicationDeleteResult>;
