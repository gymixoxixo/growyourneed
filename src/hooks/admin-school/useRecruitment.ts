export {
  useCreateJob as useCreateRecruitment,
  useDeleteJob as useDeleteRecruitment,
  useHRRecruitment as useRecruitment,
  useUpdateJob as useUpdateRecruitment,
} from "./useHR";

export type {
  AdminRecruitmentCreatePayload as CreateRecruitmentPayload,
  AdminRecruitmentFilters as RecruitmentFilters,
  AdminRecruitmentPosting as Recruitment,
  AdminRecruitmentStatus as RecruitmentStatus,
  AdminRecruitmentUpdatePayload as UpdateRecruitmentPayload,
} from "../../../shared/admin-recruitment";
