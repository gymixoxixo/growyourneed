import { z } from "zod";
import {
  appearanceSettingKeys,
  appearanceThemeImportKeys,
} from "../../shared/appearance";
import {
  individualFinanceImportCsvMaxLength,
  individualFinanceImportSourceNameMaxLength,
  individualHelpArticleCategoryMaxLength,
  individualHelpArticleQueryMaxLength,
  individualSearchQueryMaxLength,
  individualSupportCategories,
  individualSupportPriorities,
  supportTicketStatuses,
} from "../../shared/individual";
import {
  studentPortfolioCategories,
  studentPortfolioDescriptionMaxLength,
  studentPortfolioFileUrlMaxLength,
  studentPortfolioTitleMaxLength,
  getSafeStudentPortfolioFileUrl,
} from "../../shared/student-portfolio";
import {
  studentGoalDescriptionMaxLength,
  studentGoalStatuses,
  studentGoalTitleMaxLength,
} from "../../shared/student-goals";
import {
  studentCareerDescriptionMaxLength,
  studentCareerMaxSteps,
  studentCareerStatuses,
  studentCareerStepMaxLength,
  studentCareerTargetYearMax,
  studentCareerTargetYearMin,
  studentCareerTitleMaxLength,
} from "../../shared/student-career";
import {
  studentAssignmentSubmissionTextMaxLength,
} from "../../shared/student-assignments";
import {
  adminAssignmentDescriptionMaxLength,
  adminAssignmentMaxScore,
  adminAssignmentMinScore,
  adminAssignmentStatuses,
  adminAssignmentTitleMaxLength,
  adminAssignmentTitleMinLength,
} from "../../shared/admin-assignments";
import {
  adminSkillCategories,
  adminSkillLevels,
  adminStudyPlanStatuses,
  adminWellnessCategories,
  adminWellnessSeverities,
} from "../../shared/admin-student-growth";
import {
  adminGradeCommentsMaxLength,
  adminGradeMaxScore,
  adminGradeMaxWeight,
  adminGradePublishStatuses,
  adminGradesDefaultLimit,
  adminGradesDefaultPage,
  adminGradesMaxLimit,
  adminGradeSemesterMaxLength,
  adminGradeValueMaxLength,
  adminGradeWritablePublishStatuses,
} from "../../shared/admin-grades";
import {
  adminExamResultPublishStatuses,
  adminExamResultStatuses,
  adminExamStatuses,
  adminExamTypes,
  adminReportCardStatuses,
} from "../../shared/admin-exams";
import {
  adminKpiNameMaxLength,
  adminKpiTextMaxLength,
  adminMilestoneStatuses,
  adminObjectiveStatuses,
  adminStrategicDescriptionMaxLength,
  adminStrategicTitleMaxLength,
} from "../../shared/admin-strategic-goals";
import {
  adminActivityLogActionMaxLength,
  adminActivityLogDefaultLimit,
  adminActivityLogDefaultPage,
  adminActivityLogDetailsMaxLength,
  adminActivityLogEntityIdMaxLength,
  adminActivityLogEntityTypeMaxLength,
  adminActivityLogMaxLimit,
  adminActivityLogRecentDefaultLimit,
  adminActivityLogRecentMaxLimit,
  adminActivityLogSearchMaxLength,
} from "../../shared/admin-activity-logs";
import { adminAnalyticsPeriods } from "../../shared/admin-analytics";
import {
  adminIdCardBatchMaxStudents,
  adminIdCardClassNameMaxLength,
  adminIdCardPhotoUrlMaxLength,
  adminIdCardSearchMaxLength,
  adminIdCardStatuses,
} from "../../shared/admin-id-cards";
import {
  adminHostelAllocationStatuses,
  adminHostelMealPlans,
  adminHostelRoomGenders,
  adminHostelRoomStatuses,
  adminHostelRoomTypes,
  adminHostelSearchMaxLength,
  adminHostelTextMaxLength,
} from "../../shared/admin-hostel";
import {
  adminEnrollmentExpectedYearMaxLength,
  adminEnrollmentLeadNameMaxLength,
  adminEnrollmentLeadNotesMaxLength,
  adminEnrollmentLeadSources,
  adminEnrollmentLeadStages,
  adminEnrollmentLeadTextMaxLength,
} from "../../shared/admin-enrollment-funnel";
import {
  adminStandardsConfigDescriptionMaxLength,
  adminStandardsConfigLevelColorMaxLength,
  adminStandardsConfigLevelLabelMaxLength,
  adminStandardsConfigNameMaxLength,
} from "../../shared/admin-standards-config";
import {
  adminAttendanceBulkMaxRecords,
  adminAttendanceStatuses,
} from "../../shared/admin-attendance";
import {
  studentAnnouncementAudiences,
  studentAnnouncementPriorities,
  studentAnnouncementSearchMaxLength,
} from "../../shared/student-announcements";
import {
  studentAttendanceStatuses,
} from "../../shared/student-attendance";
import {
  studentGradeSemesterMaxLength,
} from "../../shared/student-grades";
import {
  studentAiTutorConversationTitleMaxLength,
  studentAiTutorMessageMaxLength,
} from "../../shared/student-ai-tutor";
import {
  studentSupportCategories,
  studentSupportPriorities,
  studentSupportTicketMessageMaxLength,
  studentSupportTicketSubjectMaxLength,
} from "../../shared/student-support";
import {
  teacherSupportCategories,
  teacherSupportPriorities,
  teacherSupportTicketMessageMaxLength,
  teacherSupportTicketSubjectMaxLength,
} from "../../shared/teacher-support";
import {
  studentMessageSubjectMaxLength,
} from "../../shared/student-messages";
import {
  parentMessageSubjectMaxLength,
} from "../../shared/parent-messages";
import {
  studentContentTypes,
} from "../../shared/student-content";
import {
  studentQuizMaxAnswers,
} from "../../shared/student-quizzes";
import {
  studentCollaborationGroupDescriptionMaxLength,
  studentCollaborationGroupNameMaxLength,
  studentCollaborationTaskDescriptionMaxLength,
  studentCollaborationTaskStatuses,
  studentCollaborationTaskTitleMaxLength,
} from "../../shared/student-collaboration";
import {
  studentDiscussionBodyMaxLength,
  studentDiscussionReplyBodyMaxLength,
  studentDiscussionTitleMaxLength,
} from "../../shared/student-discussions";
import {
  studentTranscriptNotesMaxLength,
  studentTranscriptPurposeMaxLength,
} from "../../shared/student-transcript-requests";
import {
  adminLeaveDecisionStatuses,
  adminLeaveReasonMaxLength,
  adminLeaveSearchMaxLength,
  adminLeaveStatuses,
  adminLeaveTypes,
} from "../../shared/admin-leave";
import {
  adminRecruitmentDepartmentMaxLength,
  adminRecruitmentSalaryRangeMaxLength,
  adminRecruitmentSearchMaxLength,
  adminRecruitmentStatuses,
  adminRecruitmentTextMaxLength,
  adminRecruitmentTitleMaxLength,
} from "../../shared/admin-recruitment";
import {
  adminPayrollPayPeriodMaxLength,
  adminPayrollSearchMaxLength,
  adminPayrollStatuses,
} from "../../shared/admin-payroll";
import {
  studentLibraryBookStatuses,
} from "../../shared/student-library";
import {
  studentHelpArticleCategoryMaxLength,
  studentHelpArticleQueryMaxLength,
} from "../../shared/student-help";
import {
  teacherHelpArticleCategoryMaxLength,
  teacherHelpArticleQueryMaxLength,
} from "../../shared/teacher-help";
import {
  teacherMeetingLocationMaxLength,
  teacherMeetingMaxDurationMinutes,
  teacherMeetingMinDurationMinutes,
  teacherMeetingNotesMaxLength,
  teacherMeetingPersonMaxLength,
  teacherMeetingStatuses,
  teacherMeetingTitleMaxLength,
  teacherMeetingTypes,
  teacherMeetingVideoLinkMaxLength,
  teacherOfficeHourDays,
} from "../../shared/teacher-meetings";
import {
  studentNotificationPreferenceDefaults,
  studentProfilePreferenceDefaults,
} from "../../shared/student-profile";
import {
  parentNotificationPreferenceDefaults,
  parentPreferenceDefaults,
} from "../../shared/parent-preferences";
import {
  parentSupportCategories,
  parentSupportTicketMessageMaxLength,
  parentSupportTicketSubjectMaxLength,
} from "../../shared/parent-support";
import {
  documentContentMaxLength,
  documentFileUrlMaxLength,
  documentSearchMaxLength,
  documentStatuses,
  documentTitleMaxLength,
  documentTypeMaxLength,
} from "../../shared/documents";
import { getSafeInternalOrHttpUrl } from "../../shared/platform";
import {
  bulkNotificationAudiences,
  bulkNotificationChannels,
  bulkNotificationMessageMaxLength,
  bulkNotificationStatuses,
  bulkNotificationTitleMaxLength,
} from "../../shared/bulk-notifications";
import {
  notificationLinkMaxLength,
  notificationMessageMaxLength,
  notificationTitleMaxLength,
  notificationTypes,
} from "../../shared/notifications";
import {
  teacherNotificationPreferenceDefaults,
  teacherProfilePreferenceDateFormats,
  teacherProfilePreferenceLanguages,
  teacherProfilePreferenceThemes,
  teacherProfilePreferenceTimezones,
  teacherProfilePreferenceDefaults,
} from "../../shared/teacher-profile";
import {
  teacherAiPreferenceHistoryRetentions,
  teacherAiPreferenceLanguages,
  teacherAiPreferenceTones,
} from "../../shared/teacher-ai-preferences";
import {
  teacherCommentBankCategories,
  teacherCommentBankIdMaxLength,
  teacherCommentBankMaxItems,
  teacherCommentBankTextMaxLength,
  teacherEmailTemplateBodyMaxLength,
  teacherEmailTemplateIdMaxLength,
  teacherEmailTemplateMaxItems,
  teacherEmailTemplateNameMaxLength,
  teacherEmailTemplateSubjectMaxLength,
  teacherLegalTemplateCategories,
  teacherLegalTemplateContentMaxLength,
  teacherLegalTemplateIdMaxLength,
  teacherLegalTemplateMaxItems,
  teacherLegalTemplateNameMaxLength,
  teacherLegalTemplateSubjectMaxLength,
  teacherMessageDefaultReplyDelays,
  teacherMessageDefaultSignatureMaxLength,
  teacherMessageDefaultSubjectMaxLength,
  teacherMessageDefaultTimezones,
  teacherMessageNotificationsPreferenceDefaults,
  teacherMessagesAppearanceAccentColorMaxLength,
  teacherMessagesAppearanceDensities,
  teacherMessagesAppearanceFontSizes,
  teacherMessagesAppearancePreviewModes,
  teacherMessagesAppearanceSignatureMaxLength,
  teacherMessagesAppearanceSortOrders,
  teacherSlaPolicyIdMaxLength,
  teacherSlaPolicyMaxItems,
  teacherSlaPolicyNameMaxLength,
  teacherSlaPolicyPriorities,
  teacherSlaPolicyResponseTimes,
} from "../../shared/teacher-message-preferences";
import type { JsonPreferenceValue } from "../../shared/user-preferences";
import {
  userPreferenceCategories,
} from "../../shared/user-preferences";
import { adminExportTypes, adminImportTypes } from "../../shared/admin-exports";
import {
  adminAtRiskLevels,
  adminAtRiskStatuses,
  adminIepProgramTypes,
  adminIepStatuses,
} from "../../shared/admin-student-support";
import {
  adminBuildingStatuses,
  adminBuildingTypes,
  adminFacilityStatuses,
  adminInventoryStatuses,
} from "../../shared/admin-physical-ops";
import {
  adminTransportationAssignmentStatuses,
  adminTransportationStatuses,
} from "../../shared/admin-transportation";
import {
  adminBudgetCategoryMaxLength,
  adminBudgetDepartmentMaxLength,
  adminBudgetFiscalYearMaxLength,
  adminBudgetStatuses,
} from "../../shared/admin-budget";
import {
  adminFeeStructureAcademicYearMaxLength,
  adminFeeStructureCategories,
  adminFeeStructureFrequencies,
  adminFeeStructureGradeMaxLength,
  adminFeeStructureMaxAmount,
  adminFeeStructureNameMaxLength,
  adminFeeStructureStatuses,
} from "../../shared/admin-fee-structures";
import {
  adminFundraisingCampaignStatuses,
  adminFundraisingDescriptionMaxLength,
  adminFundraisingDonorNameMaxLength,
  adminFundraisingMaxAmount,
  adminFundraisingMessageMaxLength,
  adminFundraisingTitleMaxLength,
} from "../../shared/admin-fundraising";
import {
  adminPaymentCurrencyLength,
  adminPaymentGatewayRefMaxLength,
  adminPaymentMaxAmount,
  adminPaymentMethods,
  adminPaymentStatuses,
} from "../../shared/admin-payments";
import {
  adminInvoiceDefaultPage,
  adminInvoiceDescriptionMaxLength,
  adminInvoiceMaxLimit,
  adminInvoiceStatuses,
  adminInvoiceTypes,
  adminInvoiceVendorNameMaxLength,
} from "../../shared/admin-invoices";
import {
  adminTimetableDays,
  adminTimetableRoomMaxLength,
} from "../../shared/admin-timetable";
import {
  adminCourseCodeMaxLength,
  adminCourseDescriptionMaxLength,
  adminCourseMaxCredits,
  adminCourseNameMaxLength,
  adminCourseSearchMaxLength,
  adminCourseStatuses,
  adminScheduleDays,
  adminScheduleRoomMaxLength,
} from "../../shared/admin-course-schedule";
import {
  adminClassMaxCapacity,
  adminClassMinCapacity,
  adminClassRoomMaxLength,
  adminClassScheduleMaxLength,
} from "../../shared/admin-classes";
import {
  adminSchoolDirectoryRoles,
  adminSchoolUserRoles,
  adminUserNameMaxLength,
  adminUserPhoneMaxLength,
  adminUserSearchMaxLength,
  adminUsersDefaultLimit,
  adminUsersDefaultPage,
  adminUsersMaxLimit,
  adminUserSortColumns,
} from "../../shared/admin-users";
import {
  adminStudentAddressMaxLength,
  adminStudentEmailMaxLength,
  adminStudentGradeMaxLength,
  adminStudentNameMaxLength,
  adminStudentParentNameMaxLength,
  adminStudentParentPhoneMaxLength,
  adminStudentSearchMaxLength,
  adminStudentStatuses,
  adminStudentsDefaultLimit,
  adminStudentsDefaultPage,
  adminStudentsMaxLimit,
} from "../../shared/admin-students";
import {
  adminAssetCategories,
  adminAssetConditions,
  adminAssetNotesMaxLength,
  adminAssetStatuses,
  adminAssetTextMaxLength,
} from "../../shared/admin-assets";
import {
  adminAcademicYearNameMaxLength,
  adminAcademicYearRolloverActions,
  adminAcademicYearStatuses,
} from "../../shared/admin-academic-years";
import {
  adminCustomReportDatasets,
  adminCustomReportDatasetKeys,
  adminCustomReportDefaultLimit,
  adminCustomReportDescriptionMaxLength,
  adminCustomReportMaxColumns,
  adminCustomReportMaxLimit,
  adminCustomReportNameMaxLength,
  adminCustomReportQueryTypes,
  adminCustomReportSortDirections,
} from "../../shared/admin-custom-reports";
import {
  adminReportsDefaultLimit,
  adminReportsDefaultPage,
  adminReportsMaxLimit,
} from "../../shared/admin-reports";
import {
  adminCustomFormAudiences,
  adminCustomFormDescriptionMaxLength,
  adminCustomFormFieldHelpTextMaxLength,
  adminCustomFormFieldLabelMaxLength,
  adminCustomFormFieldPlaceholderMaxLength,
  adminCustomFormFieldTypes,
  adminCustomFormMaxFields,
  adminCustomFormMaxOptions,
  adminCustomFormOptionMaxLength,
  adminCustomFormTitleMaxLength,
  adminCustomFormTypes,
} from "../../shared/admin-custom-forms";
import {
  adminLibraryBookStatuses,
  adminLibraryBorrowerTypes,
  adminLibrarySearchMaxLength,
  adminLibraryTextMaxLength,
  adminLibraryTransactionStatuses,
} from "../../shared/admin-library";
import {
  adminProfessionalDevStatuses,
  adminProfessionalDevTypes,
  adminTeacherReviewStatuses,
} from "../../shared/admin-hr-performance";
import {
  adminComplianceReportStatuses,
  adminComplianceReportTypes,
} from "../../shared/admin-compliance";
import {
  adminServiceHourUserTypes,
  adminServiceHourVerifiedFilters,
} from "../../shared/admin-volunteer-hours";
import {
  adminSubstituteRequestStatuses,
} from "../../shared/admin-substitutes";
import {
  adminSubstitutionStatuses,
} from "../../shared/admin-substitutions";
import {
  adminVisitorIdTypes,
  adminVisitorPurposes,
  adminVisitorStatuses,
} from "../../shared/admin-visitors";
import {
  adminDisciplineCategories,
  adminDisciplineIncidentTypes,
  adminDisciplineStatuses,
} from "../../shared/admin-discipline";
import {
  adminEventTargetAudiences,
  adminEventTypes,
} from "../../shared/admin-events";
import {
  adminCollaborationStatuses,
} from "../../shared/admin-collaboration";
import {
  adminAnnouncementAudiences,
  adminAnnouncementPriorities,
  adminAnnouncementStatuses,
} from "../../shared/admin-announcements";
import {
  adminApplicationSearchMaxLength,
  adminApplicationStatuses,
} from "../../shared/admin-applications";
import {
  adminInquirySearchMaxLength,
  adminInquiryStatuses,
} from "../../shared/admin-inquiries";
import {
  adminAlumniDonationStatuses,
  adminAlumniEmailMaxLength,
  adminAlumniEngagementLevels,
  adminAlumniGraduationYearMax,
  adminAlumniGraduationYearMin,
  adminAlumniNameMaxLength,
  adminAlumniNotesMaxLength,
  adminAlumniPaymentMethods,
  adminAlumniPurposeMaxLength,
  adminAlumniReceiptMaxLength,
  adminAlumniTextMaxLength,
  adminAlumniUrlMaxLength,
} from "../../shared/admin-alumni";
import {
  adminApprovalDecisions,
  adminApprovalStatuses,
  adminApprovalTypes,
} from "../../shared/admin-approvals";
import {
  adminCertificateStatuses,
  adminCertificateTemplateTypes,
  adminCredentialContentMaxLength,
  adminCredentialDescriptionMaxLength,
  adminCredentialSearchMaxLength,
  adminCredentialTextMaxLength,
} from "../../shared/admin-credentials";
import {
  adminEnrollmentDefaultLimit,
  adminEnrollmentPageMaxLimit,
  adminEnrollmentPageMin,
  adminEnrollmentStatuses,
} from "../../shared/admin-enrollment";
import { messageSubjectMaxLength } from "../../shared/platform";
import type { ModuleConfigValue } from "../../shared/modules";
import {
  pluginIdMaxLength,
  pluginIdPattern,
} from "../../shared/plugins";
import {
  webhookNameMaxLength,
  webhookSubscriptionEvents,
  webhookUrlMaxLength,
} from "../../shared/webhooks";

// ── Auth ────────────────────────────────────────────
export const loginSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(6),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, "Token is required"),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, "Refresh token is required"),
  }),
});

export const logoutSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1).optional(),
  }),
});

export const oauthCompleteSchema = z.object({
  body: z.object({
    code: z.string().min(1, "OAuth handoff code is required"),
  }),
});

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, "Name is too short").max(120),
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

// ── Users ───────────────────────────────────────────
export const userSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      email: z.string().trim().email("Invalid email address"),
      password: z.string().min(6, "Password must be at least 6 characters"),
      role: z.enum(adminSchoolUserRoles),
      name: z
        .string()
        .trim()
        .min(2, "Name is too short")
        .max(adminUserNameMaxLength),
      phone: z.string().trim().max(adminUserPhoneMaxLength).optional(),
    })
    .strict(),
});

export const updateUserSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid user ID"),
    })
    .strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      email: z.string().trim().email("Invalid email address").optional(),
      role: z.enum(adminSchoolUserRoles).optional(),
      name: z.string().trim().min(2).max(adminUserNameMaxLength).optional(),
      phone: z.string().trim().max(adminUserPhoneMaxLength).optional(),
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one user field is required",
    }),
});

export const userListQuerySchema = z.object({
  params: z.object({}).strict(),
  body: z.object({}).strict().optional(),
  query: z
    .object({
      role: z.enum(adminSchoolDirectoryRoles).optional(),
      search: z.string().trim().max(adminUserSearchMaxLength).optional(),
      page: z.coerce
        .number()
        .int()
        .min(1)
        .optional()
        .default(adminUsersDefaultPage),
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(adminUsersMaxLimit)
        .optional()
        .default(adminUsersDefaultLimit),
      sortBy: z.enum(adminUserSortColumns).optional().default("created_at"),
      sortDir: z.enum(["asc", "desc"]).optional().default("desc"),
    })
    .strict(),
});

export const userRolePermissionsSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const userIdSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid user ID"),
    })
    .strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const resetUserPasswordSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid user ID"),
    })
    .strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      newPassword: z.string().min(6, "Password must be at least 6 characters"),
    })
    .strict(),
});

// ── Students ────────────────────────────────────────
const studentEmptyParamsSchema = z.object({}).strict().optional();
const studentEmptyQuerySchema = z.object({}).strict().optional();
const studentEmptyBodySchema = z.object({}).strict().optional();
const studentIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid student ID"),
  })
  .strict();
const studentDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid date of birth");
const studentBodyFields = {
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(adminStudentNameMaxLength),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(adminStudentEmailMaxLength)
    .optional(),
  grade: z.string().trim().max(adminStudentGradeMaxLength).optional(),
  status: z.enum(adminStudentStatuses).optional(),
  parent_name: z
    .string()
    .trim()
    .max(adminStudentParentNameMaxLength)
    .optional(),
  parent_email: z
    .string()
    .trim()
    .email("Invalid parent email address")
    .max(adminStudentEmailMaxLength)
    .optional(),
  parent_phone: z
    .string()
    .trim()
    .max(adminStudentParentPhoneMaxLength)
    .optional(),
  date_of_birth: studentDateSchema.optional(),
  address: z.string().trim().max(adminStudentAddressMaxLength).optional(),
} as const;

export const studentListSchema = z
  .object({
    params: studentEmptyParamsSchema,
    query: z
      .object({
        grade: z.string().trim().max(adminStudentGradeMaxLength).optional(),
        status: z.enum(adminStudentStatuses).optional(),
        search: z.string().trim().max(adminStudentSearchMaxLength).optional(),
        page: z.coerce
          .number()
          .int()
          .min(1)
          .optional()
          .default(adminStudentsDefaultPage),
        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(adminStudentsMaxLimit)
          .optional()
          .default(adminStudentsDefaultLimit),
      })
      .strict()
      .optional(),
    body: studentEmptyBodySchema,
  })
  .strict();

export const studentIdSchema = z
  .object({
    params: studentIdParamsSchema,
    query: studentEmptyQuerySchema,
    body: studentEmptyBodySchema,
  })
  .strict();

export const studentCreateSchema = z
  .object({
    params: studentEmptyParamsSchema,
    query: studentEmptyQuerySchema,
    body: z.object(studentBodyFields).strict(),
  })
  .strict();

export const studentUpdateSchema = z
  .object({
    params: studentIdParamsSchema,
    query: studentEmptyQuerySchema,
    body: z
      .object(studentBodyFields)
      .partial()
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one student field is required",
      }),
  })
  .strict();

export const studentDeleteSchema = studentIdSchema;
export const studentSchema = studentCreateSchema;

// ── Courses ─────────────────────────────────────────
const courseEmptyParamsSchema = z.object({}).strict().optional();
const courseEmptyQuerySchema = z.object({}).strict().optional();
const courseEmptyBodySchema = z.object({}).strict().optional();
const courseIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid course ID"),
  })
  .strict();
const courseTextSchema = (max: number) => z.string().trim().max(max);
const courseBodyFields = {
  name: courseTextSchema(adminCourseNameMaxLength).min(
    2,
    "Course name is too short",
  ),
  code: courseTextSchema(adminCourseCodeMaxLength).min(
    2,
    "Course code is too short",
  ),
  teacher_id: z.string().uuid("Invalid teacher ID").optional(),
  description: courseTextSchema(adminCourseDescriptionMaxLength).optional(),
  credits: z
    .number()
    .int()
    .min(0)
    .max(adminCourseMaxCredits)
    .optional(),
  status: z.enum(adminCourseStatuses).optional(),
} as const;

export const courseListSchema = z
  .object({
    params: courseEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminCourseStatuses).optional(),
        search: z.string().trim().max(adminCourseSearchMaxLength).optional(),
      })
      .strict()
      .optional(),
    body: courseEmptyBodySchema,
  })
  .strict();

export const courseIdSchema = z
  .object({
    params: courseIdParamsSchema,
    query: courseEmptyQuerySchema,
    body: courseEmptyBodySchema,
  })
  .strict();

export const courseCreateSchema = z
  .object({
    params: courseEmptyParamsSchema,
    query: courseEmptyQuerySchema,
    body: z.object(courseBodyFields).strict(),
  })
  .strict();

export const courseUpdateSchema = z
  .object({
    params: courseIdParamsSchema,
    query: courseEmptyQuerySchema,
    body: z
      .object({
        name: courseBodyFields.name.optional(),
        code: courseBodyFields.code.optional(),
        teacher_id: courseBodyFields.teacher_id,
        description: courseBodyFields.description,
        credits: courseBodyFields.credits,
        status: courseBodyFields.status,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one course field is required",
      }),
  })
  .strict();

export const courseDeleteSchema = courseIdSchema;
export const courseSchema = courseCreateSchema;

// ── Academics ───────────────────────────────────────
const academicsEmptyParamsSchema = z.object({}).strict().optional();
const academicsEmptyQuerySchema = z.object({}).strict().optional();
const academicsEmptyBodySchema = z.object({}).strict().optional();
const academicsStudentParamsSchema = z
  .object({
    student_id: z.string().uuid("Invalid student ID"),
  })
  .strict();

export const academicsOverviewSchema = z
  .object({
    params: academicsEmptyParamsSchema,
    query: academicsEmptyQuerySchema,
    body: academicsEmptyBodySchema,
  })
  .strict();

export const academicsStudentRecordSchema = z
  .object({
    params: academicsStudentParamsSchema,
    query: academicsEmptyQuerySchema,
    body: academicsEmptyBodySchema,
  })
  .strict();

// ── Classes ─────────────────────────────────────────
const classEmptyParamsSchema = z.object({}).strict().optional();
const classEmptyQuerySchema = z.object({}).strict().optional();
const classEmptyBodySchema = z.object({}).strict().optional();
const classIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid class ID"),
  })
  .strict();
const classOptionalTextSchema = (max: number) =>
  z.string().trim().max(max).optional();
const classCapacitySchema = z
  .number()
  .int()
  .min(adminClassMinCapacity)
  .max(adminClassMaxCapacity)
  .optional();
const classBodyFields = {
  course_id: z.string().uuid("Invalid course ID"),
  room: classOptionalTextSchema(adminClassRoomMaxLength),
  schedule: classOptionalTextSchema(adminClassScheduleMaxLength),
  capacity: classCapacitySchema,
} as const;

export const classListSchema = z
  .object({
    params: classEmptyParamsSchema,
    query: classEmptyQuerySchema,
    body: classEmptyBodySchema,
  })
  .strict();

export const classIdSchema = z
  .object({
    params: classIdParamsSchema,
    query: classEmptyQuerySchema,
    body: classEmptyBodySchema,
  })
  .strict();

export const classCreateSchema = z
  .object({
    params: classEmptyParamsSchema,
    query: classEmptyQuerySchema,
    body: z.object(classBodyFields).strict(),
  })
  .strict();

export const classUpdateSchema = z
  .object({
    params: classIdParamsSchema,
    query: classEmptyQuerySchema,
    body: z
      .object({
        course_id: classBodyFields.course_id.optional(),
        room: classBodyFields.room,
        schedule: classBodyFields.schedule,
        capacity: classBodyFields.capacity,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one class field is required",
      }),
  })
  .strict();

export const classSchema = classCreateSchema;

// ── Assignments ─────────────────────────────────────
const assignmentDateSchema = z
  .string()
  .trim()
  .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), {
    message: "Invalid date format",
  });

const assignmentBodyFields = {
  course_id: z.string().uuid("Invalid course ID"),
  title: z
    .string()
    .trim()
    .min(adminAssignmentTitleMinLength, "Title is too short")
    .max(adminAssignmentTitleMaxLength, "Title is too long"),
  description: z
    .string()
    .trim()
    .max(adminAssignmentDescriptionMaxLength, "Description is too long"),
  due_date: assignmentDateSchema,
  max_score: z
    .number()
    .min(adminAssignmentMinScore)
    .max(adminAssignmentMaxScore),
  status: z.enum(adminAssignmentStatuses),
} satisfies Record<string, z.ZodTypeAny>;

export const assignmentListSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z
      .object({
        course_id: assignmentBodyFields.course_id.optional(),
        status: assignmentBodyFields.status.optional(),
      })
      .strict(),
    body: z.object({}).strict().optional(),
  })
  .strict();

export const assignmentIdSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid assignment ID"),
      })
      .strict(),
    query: z.object({}).strict(),
    body: z.object({}).strict().optional(),
  })
  .strict();

export const assignmentCreateSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z.object({}).strict(),
    body: z
      .object({
        course_id: assignmentBodyFields.course_id,
        title: assignmentBodyFields.title,
        description: assignmentBodyFields.description.optional(),
        due_date: assignmentBodyFields.due_date.optional(),
        max_score: assignmentBodyFields.max_score.optional(),
        status: assignmentBodyFields.status.optional(),
      })
      .strict(),
  })
  .strict();

export const assignmentUpdateSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid assignment ID"),
      })
      .strict(),
    query: z.object({}).strict(),
    body: z
      .object({
        course_id: assignmentBodyFields.course_id.optional(),
        title: assignmentBodyFields.title.optional(),
        description: assignmentBodyFields.description.optional(),
        due_date: assignmentBodyFields.due_date.optional(),
        max_score: assignmentBodyFields.max_score.optional(),
        status: assignmentBodyFields.status.optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one assignment field is required",
      }),
  })
  .strict();

export const assignmentSchema = assignmentCreateSchema;

// ── Grades ──────────────────────────────────────────
const gradeBodyFields = {
  student_id: z.string().uuid("Invalid student ID"),
  course_id: z.string().uuid("Invalid course ID"),
  grade_category_id: z.string().uuid("Invalid grade category ID"),
  grade: z
    .string()
    .trim()
    .min(1, "Grade is required")
    .max(adminGradeValueMaxLength, "Grade is too long"),
  score: z.number().min(0).max(adminGradeMaxScore),
  weight: z
    .number()
    .positive("Grade weight must be greater than zero")
    .max(adminGradeMaxWeight, "Grade weight is too high"),
  publish_status: z.enum(adminGradeWritablePublishStatuses),
  semester: z
    .string()
    .trim()
    .max(
      adminGradeSemesterMaxLength,
      `Semester must be ${adminGradeSemesterMaxLength} characters or fewer`,
    ),
  comments: z
    .string()
    .trim()
    .max(adminGradeCommentsMaxLength, "Comments are too long"),
} satisfies Record<string, z.ZodTypeAny>;

export const gradeListSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z
      .object({
        student_id: gradeBodyFields.student_id.optional(),
        course_id: gradeBodyFields.course_id.optional(),
        publish_status: z.enum(adminGradePublishStatuses).optional(),
        semester: gradeBodyFields.semester.optional(),
        page: z.coerce
          .number()
          .int()
          .min(1)
          .default(adminGradesDefaultPage)
          .optional(),
        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(adminGradesMaxLimit)
          .default(adminGradesDefaultLimit)
          .optional(),
      })
      .strict(),
    body: z.object({}).strict().optional(),
  })
  .strict();

export const gradeSummarySchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z
      .object({
        course_id: gradeBodyFields.course_id.optional(),
        semester: gradeBodyFields.semester.optional(),
      })
      .strict(),
    body: z.object({}).strict().optional(),
  })
  .strict();

export const gradeIdSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid grade ID"),
      })
      .strict(),
    query: z.object({}).strict(),
    body: z.object({}).strict().optional(),
  })
  .strict();

export const gradeCreateSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z.object({}).strict(),
    body: z
      .object({
        student_id: gradeBodyFields.student_id,
        course_id: gradeBodyFields.course_id,
        grade_category_id: gradeBodyFields.grade_category_id.optional(),
        grade: gradeBodyFields.grade,
        score: gradeBodyFields.score.optional(),
        weight: gradeBodyFields.weight.optional(),
        publish_status: gradeBodyFields.publish_status.optional(),
        semester: gradeBodyFields.semester.optional(),
        comments: gradeBodyFields.comments.optional(),
      })
      .strict(),
  })
  .strict();

export const gradeUpdateSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid grade ID"),
      })
      .strict(),
    query: z.object({}).strict(),
    body: z
      .object({
        student_id: gradeBodyFields.student_id.optional(),
        course_id: gradeBodyFields.course_id.optional(),
        grade_category_id: gradeBodyFields.grade_category_id.optional(),
        grade: gradeBodyFields.grade.optional(),
        score: gradeBodyFields.score.optional(),
        weight: gradeBodyFields.weight.optional(),
        publish_status: gradeBodyFields.publish_status.optional(),
        semester: gradeBodyFields.semester.optional(),
        comments: gradeBodyFields.comments.optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one grade field is required",
      }),
  })
  .strict();

export const gradeSchema = gradeCreateSchema;

export const studentGradeListQuerySchema = z.object({
  query: z
    .object({
      course_id: z.string().uuid("Invalid grade course ID").optional(),
      semester: z
        .string()
        .trim()
        .max(
          studentGradeSemesterMaxLength,
          `Semester must be ${studentGradeSemesterMaxLength} characters or fewer`,
        )
        .optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const studentStandardsListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentHealthQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentTransportQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentTodayQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentAssignmentListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentAssignmentSubmissionParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid assignment ID"),
    })
    .strict(),
  query: z.object({}).strict(),
});

const studentAssignmentSubmissionTextSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z
    .string()
    .trim()
    .max(
      studentAssignmentSubmissionTextMaxLength,
      `Submission text must be ${studentAssignmentSubmissionTextMaxLength} characters or fewer`,
    )
    .optional(),
);

export const studentAssignmentSubmissionCreateSchema = z.object({
  body: z
    .object({
      text_content: studentAssignmentSubmissionTextSchema,
      notes: studentAssignmentSubmissionTextSchema,
    })
    .strict(),
  query: z.object({}).strict(),
});

// ── Attendance ──────────────────────────────────────
const attendanceEmptyParamsSchema = z.object({}).strict().optional();
const attendanceEmptyQuerySchema = z.object({}).strict().optional();
const attendanceEmptyBodySchema = z.object({}).strict().optional();
const attendanceIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid attendance record ID"),
  })
  .strict();
const attendanceDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid attendance date");
const attendanceListQueryShape = {
  student_id: z.string().uuid("Invalid student ID").optional(),
  date: attendanceDateSchema.optional(),
  date_from: attendanceDateSchema.optional(),
  date_to: attendanceDateSchema.optional(),
  status: z.enum(adminAttendanceStatuses).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
};
const attendanceListQueryBaseSchema = z.object(attendanceListQueryShape);
const attendanceRangeRefinement = (
  query: Pick<
    z.infer<typeof attendanceListQueryBaseSchema>,
    "date_from" | "date_to"
  >,
) =>
  !query.date_from ||
  !query.date_to ||
  query.date_from <= query.date_to;
const attendanceListQuerySchema = attendanceListQueryBaseSchema
  .strict()
  .refine(attendanceRangeRefinement, {
    message: "date_from must be on or before date_to",
  });
const attendanceReportQuerySchema = attendanceListQueryBaseSchema
  .omit({
    page: true,
    limit: true,
  })
  .strict()
  .refine(attendanceRangeRefinement, {
    message: "date_from must be on or before date_to",
  });
const attendanceBodySchema = z
  .object({
    student_id: z.string().uuid("Invalid student ID"),
    date: attendanceDateSchema,
    status: z.enum(adminAttendanceStatuses),
    notes: z.string().trim().max(4000).optional(),
  })
  .strict();

export const attendanceListSchema = z.object({
  params: attendanceEmptyParamsSchema,
  query: attendanceListQuerySchema,
  body: attendanceEmptyBodySchema,
});

export const attendanceReportSchema = z.object({
  params: attendanceEmptyParamsSchema,
  query: attendanceReportQuerySchema,
  body: attendanceEmptyBodySchema,
});

export const attendanceIdSchema = z.object({
  params: attendanceIdParamsSchema,
  query: attendanceEmptyQuerySchema,
  body: attendanceEmptyBodySchema,
});

export const attendanceSchema = z.object({
  params: attendanceEmptyParamsSchema,
  query: attendanceEmptyQuerySchema,
  body: attendanceBodySchema,
});

export const attendanceBulkSchema = z.object({
  params: attendanceEmptyParamsSchema,
  query: attendanceEmptyQuerySchema,
  body: z
    .object({
      records: z
        .array(attendanceBodySchema)
        .min(1, "At least one attendance record is required")
        .max(
          adminAttendanceBulkMaxRecords,
          `Cannot record more than ${adminAttendanceBulkMaxRecords} attendance rows at once`,
        ),
    })
    .strict(),
});

export const attendanceUpdateSchema = z.object({
  params: attendanceIdParamsSchema,
  query: attendanceEmptyQuerySchema,
  body: attendanceBodySchema,
});

export const attendanceDeleteSchema = z.object({
  params: attendanceIdParamsSchema,
  query: attendanceEmptyQuerySchema,
  body: attendanceEmptyBodySchema,
});

// ── Invoices ────────────────────────────────────────
const studentAttendanceDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format")
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Invalid date",
  });

export const studentAttendanceListQuerySchema = z.object({
  query: z
    .object({
      date: studentAttendanceDateSchema.optional(),
      date_from: studentAttendanceDateSchema.optional(),
      date_to: studentAttendanceDateSchema.optional(),
      status: z.enum(studentAttendanceStatuses).optional(),
    })
    .strict()
    .refine(
      (query) =>
        !query.date_from ||
        !query.date_to ||
        query.date_from <= query.date_to,
      {
        message: "date_from must be on or before date_to",
      },
    ),
  body: z.object({}).strict().optional(),
});

const invoiceEmptyParamsSchema = z.object({}).strict().optional();
const invoiceEmptyBodySchema = z.object({}).strict().optional();
const invoiceEmptyQuerySchema = z.object({}).strict().optional();
const invoiceIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid invoice ID"),
  })
  .strict();
const invoiceOptionalTextSchema = (maxLength: number) =>
  z.string().trim().max(maxLength, "Value is too long").optional();
const invoiceDueDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid invoice due date");
const invoiceBodyFields = {
  type: z.enum(adminInvoiceTypes).optional(),
  student_id: z.string().uuid("Invalid student ID").optional(),
  vendor_name: invoiceOptionalTextSchema(adminInvoiceVendorNameMaxLength),
  amount: z.number().positive("Amount must be positive"),
  due_date: invoiceDueDateSchema,
  status: z.enum(adminInvoiceStatuses).optional(),
  description: invoiceOptionalTextSchema(adminInvoiceDescriptionMaxLength),
};

export const invoiceListSchema = z
  .object({
    params: invoiceEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminInvoiceStatuses).optional(),
        student_id: z.string().uuid("Invalid student ID").optional(),
        type: z.enum(adminInvoiceTypes).optional(),
        page: z.coerce
          .number()
          .int()
          .min(adminInvoiceDefaultPage)
          .optional(),
        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(adminInvoiceMaxLimit)
          .optional(),
      })
      .strict()
      .optional(),
    body: invoiceEmptyBodySchema,
  })
  .strict();

export const invoiceIdSchema = z
  .object({
    params: invoiceIdParamsSchema,
    query: invoiceEmptyQuerySchema,
    body: invoiceEmptyBodySchema,
  })
  .strict();

export const invoiceCreateSchema = z
  .object({
    params: invoiceEmptyParamsSchema,
    query: invoiceEmptyQuerySchema,
    body: z
      .object(invoiceBodyFields)
      .strict()
      .refine(
        (body) =>
          (body.type ?? "sent") === "received" ||
          Boolean(body.student_id?.trim()),
        {
          message: "Student is required for sent invoices",
        },
      )
      .refine(
        (body) =>
          (body.type ?? "sent") === "sent" ||
          Boolean(body.vendor_name?.trim()),
        {
          message: "Vendor name is required for received invoices",
        },
      ),
  })
  .strict();

export const invoiceUpdateSchema = z
  .object({
    params: invoiceIdParamsSchema,
    query: invoiceEmptyQuerySchema,
    body: z
      .object({
        type: invoiceBodyFields.type,
        student_id: invoiceBodyFields.student_id,
        vendor_name: invoiceBodyFields.vendor_name,
        amount: invoiceBodyFields.amount.optional(),
        due_date: invoiceBodyFields.due_date.optional(),
        status: invoiceBodyFields.status,
        description: invoiceBodyFields.description,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one invoice field is required",
      }),
  })
  .strict();

export const invoiceSchema = invoiceCreateSchema;

// ── Budget ──────────────────────────────────────────
const budgetEmptyParamsSchema = z.object({}).strict().optional();
const budgetEmptyBodySchema = z.object({}).strict().optional();
const budgetTextSchema = (maxLength: number, message: string) =>
  z.string().trim().min(1, message).max(maxLength, "Value is too long");
const budgetOptionalTextSchema = (maxLength: number) =>
  z.string().trim().max(maxLength, "Value is too long").optional();

const budgetBodyFields = {
  department: budgetTextSchema(
    adminBudgetDepartmentMaxLength,
    "Department is required",
  ),
  category: budgetOptionalTextSchema(adminBudgetCategoryMaxLength),
  allocated: z.number().min(0, "Allocated amount must be non-negative"),
  spent: z.number().min(0, "Spent amount must be non-negative").optional(),
  fiscal_year: budgetTextSchema(
    adminBudgetFiscalYearMaxLength,
    "Fiscal year is required",
  ),
  status: z.enum(adminBudgetStatuses).optional(),
};

export const budgetListSchema = z
  .object({
    params: budgetEmptyParamsSchema,
    query: z
      .object({
        fiscal_year: budgetTextSchema(
          adminBudgetFiscalYearMaxLength,
          "Fiscal year cannot be empty",
        ).optional(),
        department: budgetTextSchema(
          adminBudgetDepartmentMaxLength,
          "Department cannot be empty",
        ).optional(),
        status: z.enum(adminBudgetStatuses).optional(),
      })
      .strict()
      .optional(),
    body: budgetEmptyBodySchema,
  })
  .strict();

export const budgetIdSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid budget item ID"),
      })
      .strict(),
    query: z.object({}).strict().optional(),
    body: budgetEmptyBodySchema,
  })
  .strict();

export const budgetCreateSchema = z
  .object({
    params: budgetEmptyParamsSchema,
    query: z.object({}).strict().optional(),
    body: z.object(budgetBodyFields).strict(),
  })
  .strict();

export const budgetUpdateSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid budget item ID"),
      })
      .strict(),
    query: z.object({}).strict().optional(),
    body: z
      .object({
        department: budgetBodyFields.department.optional(),
        category: budgetBodyFields.category,
        allocated: budgetBodyFields.allocated.optional(),
        spent: budgetBodyFields.spent,
        fiscal_year: budgetBodyFields.fiscal_year.optional(),
        status: budgetBodyFields.status,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one budget field is required",
      }),
  })
  .strict();

export const budgetSchema = budgetCreateSchema;

// ── Payroll ─────────────────────────────────────────
const payrollDateSchema = z
  .union([
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
      .refine((value) => {
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        return (
          date.getUTCFullYear() === year &&
          date.getUTCMonth() === month - 1 &&
          date.getUTCDate() === day
        );
      }, "Invalid payroll date"),
    z.literal(""),
  ])
  .optional();

const payrollBodySchema = z
  .object({
    user_id: z.string().uuid("Invalid user ID"),
    amount: z.coerce.number().positive("Amount must be positive"),
    status: z.enum(adminPayrollStatuses).optional(),
    pay_period: z
      .string()
      .trim()
      .min(1, "Pay period is required")
      .max(adminPayrollPayPeriodMaxLength, "Pay period is too long"),
    pay_date: payrollDateSchema,
    deductions: z.coerce.number().min(0, "Deductions must be non-negative").optional(),
  })
  .strict();

const payrollEmptyParamsSchema = z.object({}).strict().optional();
const payrollEmptyBodySchema = z.object({}).strict().optional();
const payrollIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid payroll record ID"),
  })
  .strict();

export const payrollListSchema = z
  .object({
    params: payrollEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminPayrollStatuses).optional(),
        pay_period: z
          .string()
          .trim()
          .min(1, "Pay period cannot be empty")
          .max(adminPayrollPayPeriodMaxLength, "Pay period is too long")
          .optional(),
        user_id: z.string().uuid("Invalid user ID").optional(),
        search: z
          .string()
          .trim()
          .min(1, "Search cannot be empty")
          .max(adminPayrollSearchMaxLength, "Search is too long")
          .optional(),
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      })
      .strict()
      .optional(),
    body: payrollEmptyBodySchema,
  })
  .strict();

export const payrollIdSchema = z
  .object({
    params: payrollIdParamsSchema,
    query: z.object({}).strict().optional(),
    body: payrollEmptyBodySchema,
  })
  .strict();

export const payrollSchema = z
  .object({
    params: payrollEmptyParamsSchema,
    query: z.object({}).strict().optional(),
    body: payrollBodySchema,
  })
  .strict();

export const payrollUpdateSchema = z
  .object({
    params: payrollIdParamsSchema,
    query: z.object({}).strict().optional(),
    body: payrollBodySchema.partial().strict().refine(
      (body) => Object.keys(body).length > 0,
      {
        message: "At least one payroll field is required",
      },
    ),
  })
  .strict();

// ── Leave Requests ──────────────────────────────────
const leaveDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid leave date");

const leaveBodySchema = z
  .object({
    type: z.enum(adminLeaveTypes),
    start_date: leaveDateSchema,
    end_date: leaveDateSchema,
    reason: z
      .string()
      .trim()
      .max(adminLeaveReasonMaxLength, "Reason is too long")
      .optional(),
  })
  .strict()
  .refine((body) => body.end_date >= body.start_date, {
    message: "End date must be on or after start date",
    path: ["end_date"],
  });

const leaveEmptyParamsSchema = z.object({}).strict().optional();
const leaveEmptyBodySchema = z.object({}).strict().optional();

export const leaveListSchema = z
  .object({
    params: leaveEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminLeaveStatuses).optional(),
        type: z.enum(adminLeaveTypes).optional(),
        user_id: z.string().uuid("Invalid user ID").optional(),
        search: z
          .string()
          .trim()
          .min(1, "Search cannot be empty")
          .max(adminLeaveSearchMaxLength, "Search is too long")
          .optional(),
      })
      .strict()
      .optional(),
    body: leaveEmptyBodySchema,
  })
  .strict();

export const leaveIdSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid leave request ID"),
      })
      .strict(),
    query: z.object({}).strict().optional(),
    body: leaveEmptyBodySchema,
  })
  .strict();

export const leaveSchema = z
  .object({
    params: leaveEmptyParamsSchema,
    query: z.object({}).strict().optional(),
    body: leaveBodySchema,
  })
  .strict();

export const leaveUpdateSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid leave request ID"),
      })
      .strict(),
    query: z.object({}).strict().optional(),
    body: leaveBodySchema,
  })
  .strict();

export const leaveStatusUpdateSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid leave request ID"),
      })
      .strict(),
    query: z.object({}).strict().optional(),
    body: z
      .object({
        status: z.enum(adminLeaveDecisionStatuses),
      })
      .strict(),
  })
  .strict();

// ── Recruitment ─────────────────────────────────────
const recruitmentEmptyParamsSchema = z.object({}).strict().optional();
const recruitmentEmptyQuerySchema = z.object({}).strict().optional();
const recruitmentEmptyBodySchema = z.object({}).strict().optional();
const recruitmentIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid recruitment posting ID"),
  })
  .strict();
const recruitmentOptionalTextSchema = (max: number) =>
  z.string().trim().max(max).optional();
const recruitmentDeadlineSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value),
    "Date must use YYYY-MM-DD",
  )
  .refine((value) => {
    if (value === "") return true;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid recruitment deadline")
  .optional();

const recruitmentBodyFields = {
  department: recruitmentOptionalTextSchema(adminRecruitmentDepartmentMaxLength),
  status: z.enum(adminRecruitmentStatuses).optional(),
  description: recruitmentOptionalTextSchema(adminRecruitmentTextMaxLength),
  requirements: recruitmentOptionalTextSchema(adminRecruitmentTextMaxLength),
  salary_range: recruitmentOptionalTextSchema(
    adminRecruitmentSalaryRangeMaxLength,
  ),
  deadline: recruitmentDeadlineSchema,
} as const;

export const recruitmentListSchema = z
  .object({
    params: recruitmentEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminRecruitmentStatuses).optional(),
        department: z
          .string()
          .trim()
          .max(adminRecruitmentDepartmentMaxLength)
          .optional(),
        search: z
          .string()
          .trim()
          .max(adminRecruitmentSearchMaxLength)
          .optional(),
      })
      .strict()
      .optional(),
    body: recruitmentEmptyBodySchema,
  })
  .strict();

export const recruitmentIdSchema = z
  .object({
    params: recruitmentIdParamsSchema,
    query: recruitmentEmptyQuerySchema,
    body: recruitmentEmptyBodySchema,
  })
  .strict();

export const recruitmentCreateSchema = z
  .object({
    params: recruitmentEmptyParamsSchema,
    query: recruitmentEmptyQuerySchema,
    body: z
      .object({
        job_title: z
          .string()
          .trim()
          .min(2, "Job title is too short")
          .max(adminRecruitmentTitleMaxLength),
        ...recruitmentBodyFields,
      })
      .strict(),
  })
  .strict();

export const recruitmentUpdateSchema = z
  .object({
    params: recruitmentIdParamsSchema,
    query: recruitmentEmptyQuerySchema,
    body: z
      .object({
        job_title: z
          .string()
          .trim()
          .min(2, "Job title is too short")
          .max(adminRecruitmentTitleMaxLength)
          .optional(),
        ...recruitmentBodyFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one recruitment field is required",
      }),
  })
  .strict();

export const recruitmentSchema = recruitmentCreateSchema;

// ── Announcements ───────────────────────────────────
const announcementAudienceSchema = z.enum(adminAnnouncementAudiences);
const announcementPrioritySchema = z.enum(adminAnnouncementPriorities);
const announcementStatusSchema = z.enum(adminAnnouncementStatuses);
const announcementEmptyParamsSchema = z.object({}).strict().optional();
const announcementEmptyQuerySchema = z.object({}).strict().optional();
const announcementEmptyBodySchema = z.object({}).strict().optional();
const announcementUuidParamsSchema = z
  .object({
    id: z.string().uuid("Invalid announcement ID"),
  })
  .strict();
const announcementOptionalDateSchema = z
  .union([
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
      .refine((value) => {
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        return (
          date.getUTCFullYear() === year &&
          date.getUTCMonth() === month - 1 &&
          date.getUTCDate() === day
        );
      }, "Invalid announcement date"),
    z.literal(""),
  ])
  .optional();
const announcementBodySchema = z
  .object({
    title: z.string().trim().min(2, "Title is too short").max(200),
    content: z.string().trim().min(1, "Content is required").max(5000),
    target_audience: announcementAudienceSchema.optional(),
    priority: announcementPrioritySchema.optional(),
    status: announcementStatusSchema.optional(),
    expires_at: announcementOptionalDateSchema,
  })
  .strict();

export const announcementListSchema = z
  .object({
    params: announcementEmptyParamsSchema,
    query: z
      .object({
        target_audience: announcementAudienceSchema.optional(),
        priority: announcementPrioritySchema.optional(),
      })
      .strict()
      .optional(),
    body: announcementEmptyBodySchema,
  })
  .strict();

export const announcementIdSchema = z
  .object({
    params: announcementUuidParamsSchema,
    query: announcementEmptyQuerySchema,
    body: announcementEmptyBodySchema,
  })
  .strict();

export const announcementSchema = z.object({
  params: announcementEmptyParamsSchema,
  query: announcementEmptyQuerySchema,
  body: announcementBodySchema,
}).strict();

export const announcementUpdateSchema = z.object({
  params: announcementUuidParamsSchema,
  query: announcementEmptyQuerySchema,
  body: announcementBodySchema.partial().strict().refine(
    (body) => Object.keys(body).length > 0,
    "At least one announcement field is required",
  ),
}).strict();

// ── Facilities ──────────────────────────────────────
export const studentAnnouncementListQuerySchema = z.object({
  query: z
    .object({
      q: z
        .string()
        .trim()
        .max(
          studentAnnouncementSearchMaxLength,
          `Announcement search must be ${studentAnnouncementSearchMaxLength} characters or fewer`,
        )
        .optional(),
      target_audience: z.enum(studentAnnouncementAudiences).optional(),
      priority: z.enum(studentAnnouncementPriorities).optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

const physicalOpsEmptyParamsSchema = z.object({}).strict().optional();
const physicalOpsEmptyBodySchema = z.object({}).strict().optional();
const physicalOpsUuidParamsSchema = z
  .object({
    id: z.string().uuid("Invalid ID"),
  })
  .strict();

const nullablePhysicalOpsTextSchema = (max: number) =>
  z.string().trim().max(max).optional();

export const facilityListSchema = z
  .object({
    params: physicalOpsEmptyParamsSchema,
    query: z
      .object({
        type: z.string().trim().max(120).optional(),
        status: z.enum(adminFacilityStatuses).optional(),
      })
      .strict()
      .optional(),
    body: physicalOpsEmptyBodySchema,
  })
  .strict();

export const facilityIdSchema = z
  .object({
    params: physicalOpsUuidParamsSchema,
    query: z.object({}).strict().optional(),
    body: physicalOpsEmptyBodySchema,
  })
  .strict();

export const facilityCreateSchema = z
  .object({
    params: physicalOpsEmptyParamsSchema,
    query: z.object({}).strict().optional(),
    body: z
      .object({
        name: z.string().trim().min(2, "Name is too short").max(120),
        type: nullablePhysicalOpsTextSchema(120),
        capacity: z.number().int().min(0).optional(),
        location: nullablePhysicalOpsTextSchema(200),
        status: z.enum(adminFacilityStatuses).optional(),
      })
      .strict(),
  })
  .strict();

export const facilityUpdateSchema = z
  .object({
    params: physicalOpsUuidParamsSchema,
    query: z.object({}).strict().optional(),
    body: z
      .object({
        name: z.string().trim().min(2, "Name is too short").max(120).optional(),
        type: nullablePhysicalOpsTextSchema(120),
        capacity: z.number().int().min(0).optional(),
        location: nullablePhysicalOpsTextSchema(200),
        status: z.enum(adminFacilityStatuses).optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one facility field is required",
      }),
  })
  .strict();

export const facilitySchema = facilityCreateSchema;

// ── Buildings ───────────────────────────────────────
const currentYearWithBuffer = new Date().getFullYear() + 5;
const buildingBodyFields = {
  code: nullablePhysicalOpsTextSchema(20),
  address: nullablePhysicalOpsTextSchema(255),
  floors: z.number().int().min(1).max(200).optional(),
  year_built: z
    .number()
    .int()
    .min(1800)
    .max(currentYearWithBuffer)
    .optional(),
  area_sqft: z.number().min(0).optional(),
  building_type: z.enum(adminBuildingTypes).optional(),
  status: z.enum(adminBuildingStatuses).optional(),
  contact_name: nullablePhysicalOpsTextSchema(100),
  contact_phone: nullablePhysicalOpsTextSchema(20),
  contact_email: z
    .union([z.string().trim().email().max(120), z.literal("")])
    .optional(),
  description: nullablePhysicalOpsTextSchema(500),
} as const;

export const buildingListSchema = z
  .object({
    params: physicalOpsEmptyParamsSchema,
    query: z
      .object({
        building_type: z.enum(adminBuildingTypes).optional(),
        status: z.enum(adminBuildingStatuses).optional(),
      })
      .strict()
      .optional(),
    body: physicalOpsEmptyBodySchema,
  })
  .strict();

export const buildingIdSchema = z
  .object({
    params: physicalOpsUuidParamsSchema,
    query: z.object({}).strict().optional(),
    body: physicalOpsEmptyBodySchema,
  })
  .strict();

export const buildingCreateSchema = z
  .object({
    params: physicalOpsEmptyParamsSchema,
    query: z.object({}).strict().optional(),
    body: z
      .object({
        name: z
          .string()
          .trim()
          .min(2, "Building name is too short")
          .max(100),
        ...buildingBodyFields,
      })
      .strict(),
  })
  .strict();

export const buildingUpdateSchema = z
  .object({
    params: physicalOpsUuidParamsSchema,
    query: z.object({}).strict().optional(),
    body: z
      .object({
        name: z
          .string()
          .trim()
          .min(2, "Building name is too short")
          .max(100)
          .optional(),
        ...buildingBodyFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one building field is required",
      }),
  })
  .strict();

export const buildingSchema = buildingCreateSchema;

// ── Transportation ──────────────────────────────────
const transportationEmptyParamsSchema = z.object({}).strict().optional();
const transportationEmptyBodySchema = z.object({}).strict().optional();
const transportationEmptyQuerySchema = z.object({}).strict().optional();
const transportationRouteIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid transportation route ID"),
  })
  .strict();
const transportationAssignmentIdParamsSchema = z
  .object({
    assignmentId: z.string().uuid("Invalid transport assignment ID"),
  })
  .strict();
const transportationOptionalTextSchema = (max: number) =>
  z.string().trim().max(max).optional();
const transportationTimestampSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(new Date(value).getTime()), {
    message: "Invalid location timestamp",
  });

const transportationRouteBodyFields = {
  driver_name: transportationOptionalTextSchema(120),
  driver_phone: transportationOptionalTextSchema(40),
  vehicle_number: transportationOptionalTextSchema(60),
  capacity: z.number().int().min(0).optional(),
  stops: transportationOptionalTextSchema(5000),
  status: z.enum(adminTransportationStatuses).optional(),
} as const;

export const transportationListQuerySchema = z
  .object({
    params: transportationEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminTransportationStatuses).optional(),
      })
      .strict()
      .optional(),
    body: transportationEmptyBodySchema,
  })
  .strict();

export const transportationIdSchema = z
  .object({
    params: transportationRouteIdParamsSchema,
    query: transportationEmptyQuerySchema,
    body: transportationEmptyBodySchema,
  })
  .strict();

export const transportationSchema = z
  .object({
    params: transportationEmptyParamsSchema,
    query: transportationEmptyQuerySchema,
    body: z
      .object({
        route_name: z
          .string()
          .trim()
          .min(2, "Route name is too short")
          .max(120),
        ...transportationRouteBodyFields,
      })
      .strict(),
  })
  .strict();

export const transportationUpdateSchema = z
  .object({
    params: transportationRouteIdParamsSchema,
    query: transportationEmptyQuerySchema,
    body: z
      .object({
        route_name: z
          .string()
          .trim()
          .min(2, "Route name is too short")
          .max(120)
          .optional(),
        ...transportationRouteBodyFields,
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one transportation field is required",
      }),
  })
  .strict();

export const transportationLocationSchema = z
  .object({
    params: transportationRouteIdParamsSchema,
    query: transportationEmptyQuerySchema,
    body: z
      .object({
        current_latitude: z.number().min(-90).max(90),
        current_longitude: z.number().min(-180).max(180),
        location_accuracy_meters: z.number().min(0).optional(),
        location_source: transportationOptionalTextSchema(80),
        location_updated_at: transportationTimestampSchema.optional(),
      })
      .strict(),
  })
  .strict();

export const transportationAssignmentQuerySchema = z
  .object({
    params: transportationEmptyParamsSchema,
    query: z
      .object({
        student_id: z.string().uuid("Invalid student ID").optional(),
        transport_id: z.string().uuid("Invalid transportation route ID").optional(),
      })
      .strict()
      .optional(),
    body: transportationEmptyBodySchema,
  })
  .strict();

const transportationAssignmentBodyFields = {
  pickup_stop: transportationOptionalTextSchema(200),
  dropoff_stop: transportationOptionalTextSchema(200),
  pickup_time: transportationOptionalTextSchema(40),
  dropoff_time: transportationOptionalTextSchema(40),
  status: z.enum(adminTransportationAssignmentStatuses).optional(),
} as const;

export const transportationAssignmentSchema = z
  .object({
    params: transportationEmptyParamsSchema,
    query: transportationEmptyQuerySchema,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        transport_id: z.string().uuid("Invalid transportation route ID"),
        ...transportationAssignmentBodyFields,
      })
      .strict(),
  })
  .strict();

export const transportationAssignmentUpdateSchema = z
  .object({
    params: transportationAssignmentIdParamsSchema,
    query: transportationEmptyQuerySchema,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID").optional(),
        transport_id: z
          .string()
          .uuid("Invalid transportation route ID")
          .optional(),
        ...transportationAssignmentBodyFields,
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one transport assignment field is required",
      }),
  })
  .strict();

export const transportationAssignmentIdSchema = z
  .object({
    params: transportationAssignmentIdParamsSchema,
    query: transportationEmptyQuerySchema,
    body: transportationEmptyBodySchema,
  })
  .strict();

// ── Inventory ───────────────────────────────────────
const inventoryBodyFields = {
  category: nullablePhysicalOpsTextSchema(120),
  quantity: z.number().int().min(0).optional(),
  minimum_quantity: z.number().int().min(0).optional(),
  unit: nullablePhysicalOpsTextSchema(80),
  location: nullablePhysicalOpsTextSchema(200),
  status: z.enum(adminInventoryStatuses).optional(),
} as const;

export const inventoryListSchema = z
  .object({
    params: physicalOpsEmptyParamsSchema,
    query: z
      .object({
        category: z.string().trim().max(120).optional(),
        status: z.enum(adminInventoryStatuses).optional(),
        search: z.string().trim().max(120).optional(),
      })
      .strict()
      .optional(),
    body: physicalOpsEmptyBodySchema,
  })
  .strict();

export const inventoryIdSchema = z
  .object({
    params: physicalOpsUuidParamsSchema,
    query: z.object({}).strict().optional(),
    body: physicalOpsEmptyBodySchema,
  })
  .strict();

export const inventoryCreateSchema = z
  .object({
    params: physicalOpsEmptyParamsSchema,
    query: z.object({}).strict().optional(),
    body: z
      .object({
        item_name: z
          .string()
          .trim()
          .min(2, "Item name is too short")
          .max(120),
        ...inventoryBodyFields,
      })
      .strict(),
  })
  .strict();

export const inventoryUpdateSchema = z
  .object({
    params: physicalOpsUuidParamsSchema,
    query: z.object({}).strict().optional(),
    body: z
      .object({
        item_name: z
          .string()
          .trim()
          .min(2, "Item name is too short")
          .max(120)
          .optional(),
        ...inventoryBodyFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one inventory field is required",
      }),
  })
  .strict();

export const inventorySchema = inventoryCreateSchema;

// ── Applications ────────────────────────────────────
const applicationEmptyParamsSchema = z.object({}).strict().optional();
const applicationEmptyQuerySchema = z.object({}).strict().optional();
const applicationEmptyBodySchema = z.object({}).strict().optional();
const applicationUuidParamsSchema = z
  .object({
    id: z.string().uuid("Invalid application ID"),
  })
  .strict();

const applicationOptionalTextSchema = (max: number) =>
  z.string().trim().max(max).optional();

const applicationBodySchema = z
  .object({
    student_name: z
      .string()
      .trim()
      .min(2, "Student name is too short")
      .max(120),
    parent_name: z
      .string()
      .trim()
      .min(2, "Parent name is too short")
      .max(120),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(320),
    phone: applicationOptionalTextSchema(40),
    grade_applying_for: applicationOptionalTextSchema(80),
    notes: applicationOptionalTextSchema(4000),
  })
  .strict();

export const applicationListSchema = z
  .object({
    params: applicationEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminApplicationStatuses).optional(),
        search: z
          .string()
          .trim()
          .min(1, "Search is required when provided")
          .max(
            adminApplicationSearchMaxLength,
            `Search must be ${adminApplicationSearchMaxLength} characters or fewer`,
          )
          .optional(),
      })
      .strict()
      .optional(),
    body: applicationEmptyBodySchema,
  })
  .strict();

export const applicationIdSchema = z
  .object({
    params: applicationUuidParamsSchema,
    query: applicationEmptyQuerySchema,
    body: applicationEmptyBodySchema,
  })
  .strict();

export const applicationCreateSchema = z
  .object({
    params: applicationEmptyParamsSchema,
    query: applicationEmptyQuerySchema,
    body: applicationBodySchema,
  })
  .strict();

export const applicationUpdateSchema = z
  .object({
    params: applicationUuidParamsSchema,
    query: applicationEmptyQuerySchema,
    body: applicationBodySchema,
  })
  .strict();

export const applicationStatusUpdateSchema = z
  .object({
    params: applicationUuidParamsSchema,
    query: applicationEmptyQuerySchema,
    body: z
      .object({
        status: z.enum(adminApplicationStatuses),
      })
      .strict(),
  })
  .strict();

export const applicationSchema = applicationCreateSchema;

// ── Inquiries ───────────────────────────────────────
const inquiryEmptyParamsSchema = z.object({}).strict().optional();
const inquiryEmptyQuerySchema = z.object({}).strict().optional();
const inquiryEmptyBodySchema = z.object({}).strict().optional();
const inquiryUuidParamsSchema = z
  .object({
    id: z.string().uuid("Invalid inquiry ID"),
  })
  .strict();

const inquiryOptionalTextSchema = (max: number) =>
  z.string().trim().max(max).optional();

const inquiryBodySchema = z
  .object({
    name: z.string().trim().min(2, "Name is too short").max(120),
    email: z.string().trim().email("Invalid email address").max(320),
    phone: inquiryOptionalTextSchema(40),
    message: z
      .string()
      .trim()
      .min(1, "Message is required")
      .max(4000),
    source: inquiryOptionalTextSchema(120),
  })
  .strict();

export const inquiryListSchema = z
  .object({
    params: inquiryEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminInquiryStatuses).optional(),
        search: z
          .string()
          .trim()
          .min(1, "Search is required when provided")
          .max(
            adminInquirySearchMaxLength,
            `Search must be ${adminInquirySearchMaxLength} characters or fewer`,
          )
          .optional(),
      })
      .strict()
      .optional(),
    body: inquiryEmptyBodySchema,
  })
  .strict();

export const inquiryIdSchema = z
  .object({
    params: inquiryUuidParamsSchema,
    query: inquiryEmptyQuerySchema,
    body: inquiryEmptyBodySchema,
  })
  .strict();

export const inquiryCreateSchema = z
  .object({
    params: inquiryEmptyParamsSchema,
    query: inquiryEmptyQuerySchema,
    body: inquiryBodySchema,
  })
  .strict();

export const inquiryUpdateSchema = z
  .object({
    params: inquiryUuidParamsSchema,
    query: inquiryEmptyQuerySchema,
    body: inquiryBodySchema,
  })
  .strict();

export const inquiryStatusUpdateSchema = z
  .object({
    params: inquiryUuidParamsSchema,
    query: inquiryEmptyQuerySchema,
    body: z
      .object({
        status: z.enum(adminInquiryStatuses),
      })
      .strict(),
  })
  .strict();

export const inquirySchema = inquiryCreateSchema;

// ── Certificates ────────────────────────────────────
const credentialEmptyParamsSchema = z.object({}).strict().optional();
const credentialEmptyQuerySchema = z.object({}).strict().optional();
const credentialEmptyBodySchema = z.object({}).strict().optional();
const credentialIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid credential ID"),
  })
  .strict();
const badgeAwardIdParamsSchema = z
  .object({
    awardId: z.string().uuid("Invalid award ID"),
  })
  .strict();
const credentialOptionalTextSchema = z
  .string()
  .trim()
  .max(adminCredentialTextMaxLength)
  .optional();
const credentialOptionalDescriptionSchema = z
  .string()
  .trim()
  .max(adminCredentialDescriptionMaxLength)
  .optional();
const credentialDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid credential date");
const credentialOptionalDateSchema = z
  .string()
  .trim()
  .optional()
  .refine(
    (val) => {
      if (val === undefined || val === "") return true;
      const result = credentialDateSchema.safeParse(val);
      return result.success;
    },
    { message: "Invalid credential date" },
  );
const nonEmptyObject = <T extends z.ZodRawShape>(
  schema: z.ZodObject<T, "strict">,
  message: string,
) =>
  schema.refine((value) => Object.keys(value).length > 0, {
    message,
  });

const badgeBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name is too short")
      .max(adminCredentialTextMaxLength),
    description: credentialOptionalDescriptionSchema,
    icon: credentialOptionalTextSchema,
    criteria: credentialOptionalDescriptionSchema,
  })
  .strict();

export const badgeListSchema = z
  .object({
    params: credentialEmptyParamsSchema,
    query: z
      .object({
        search: z.string().trim().max(adminCredentialSearchMaxLength).optional(),
      })
      .strict()
      .optional(),
    body: credentialEmptyBodySchema,
  })
  .strict();

export const badgeIdSchema = z
  .object({
    params: credentialIdParamsSchema,
    query: credentialEmptyQuerySchema,
    body: credentialEmptyBodySchema,
  })
  .strict();

export const badgeCreateSchema = z
  .object({
    params: credentialEmptyParamsSchema,
    query: credentialEmptyQuerySchema,
    body: badgeBodySchema,
  })
  .strict();

export const badgeUpdateSchema = z
  .object({
    params: credentialIdParamsSchema,
    query: credentialEmptyQuerySchema,
    body: nonEmptyObject(
      badgeBodySchema.partial().strict(),
      "At least one badge field is required",
    ),
  })
  .strict();

export const badgeAwardSchema = z
  .object({
    params: credentialIdParamsSchema,
    query: credentialEmptyQuerySchema,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        note: credentialOptionalDescriptionSchema,
      })
      .strict(),
  })
  .strict();

export const badgeAwardDeleteSchema = z
  .object({
    params: badgeAwardIdParamsSchema,
    query: credentialEmptyQuerySchema,
    body: credentialEmptyBodySchema,
  })
  .strict();

export const badgeLeaderboardSchema = z
  .object({
    params: credentialEmptyParamsSchema,
    query: credentialEmptyQuerySchema,
    body: credentialEmptyBodySchema,
  })
  .strict();

const certificateBodySchema = z
  .object({
    student_id: z.string().uuid("Invalid student ID"),
    title: z
      .string()
      .trim()
      .min(2, "Title is too short")
      .max(adminCredentialTextMaxLength),
    type: z.string().trim().min(1).max(adminCredentialTextMaxLength).optional(),
    issue_date: credentialDateSchema,
    expiry_date: credentialOptionalDateSchema,
    status: z.enum(adminCertificateStatuses).optional(),
  })
  .strict();

export const certificateListSchema = z
  .object({
    params: credentialEmptyParamsSchema,
    query: z
      .object({
        student_id: z.string().uuid("Invalid student ID").optional(),
        type: z.string().trim().max(adminCredentialTextMaxLength).optional(),
        status: z.enum(adminCertificateStatuses).optional(),
      })
      .strict()
      .optional(),
    body: credentialEmptyBodySchema,
  })
  .strict();

export const certificateIdSchema = z
  .object({
    params: credentialIdParamsSchema,
    query: credentialEmptyQuerySchema,
    body: credentialEmptyBodySchema,
  })
  .strict();

export const certificateCreateSchema = z
  .object({
    params: credentialEmptyParamsSchema,
    query: credentialEmptyQuerySchema,
    body: certificateBodySchema,
  })
  .strict();

export const certificateUpdateSchema = z
  .object({
    params: credentialIdParamsSchema,
    query: credentialEmptyQuerySchema,
    body: nonEmptyObject(
      certificateBodySchema.partial().strict(),
      "At least one certificate field is required",
    ),
  })
  .strict();

const certificateTemplateBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name is too short")
      .max(adminCredentialTextMaxLength),
    type: z.enum(adminCertificateTemplateTypes).optional(),
    description: credentialOptionalDescriptionSchema,
    content: z.string().trim().max(adminCredentialContentMaxLength).optional(),
  })
  .strict();

export const certificateTemplateListSchema = z
  .object({
    params: credentialEmptyParamsSchema,
    query: credentialEmptyQuerySchema,
    body: credentialEmptyBodySchema,
  })
  .strict();

export const certificateTemplateCreateSchema = z
  .object({
    params: credentialEmptyParamsSchema,
    query: credentialEmptyQuerySchema,
    body: certificateTemplateBodySchema,
  })
  .strict();

export const certificateTemplateUpdateSchema = z
  .object({
    params: credentialIdParamsSchema,
    query: credentialEmptyQuerySchema,
    body: nonEmptyObject(
      certificateTemplateBodySchema.partial().strict(),
      "At least one certificate template field is required",
    ),
  })
  .strict();

export const certificateVerificationListSchema =
  certificateTemplateListSchema;
export const certificateVerificationIdSchema = certificateIdSchema;

export const certificateSchema = certificateCreateSchema;

// ── Badges ──────────────────────────────────────────
export const badgeSchema = badgeCreateSchema;

// ── Objectives ──────────────────────────────────────
const strategicEmptyParamsSchema = z.object({}).strict().optional();
const strategicEmptyQuerySchema = z.object({}).strict();
const strategicEmptyBodySchema = z.object({}).strict().optional();
const strategicIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid strategic record ID"),
  })
  .strict();

const strategicDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidStrategicDate(value: string) {
  const match = strategicDatePattern.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const strategicDateSchema = z
  .string()
  .trim()
  .regex(strategicDatePattern, "Date must use YYYY-MM-DD")
  .refine(isValidStrategicDate, "Invalid strategic date");

const strategicOptionalDateSchema = z
  .string()
  .trim()
  .optional()
  .refine(
    (value) =>
      value === undefined ||
      value === "" ||
      strategicDateSchema.safeParse(value).success,
    { message: "Invalid strategic date" },
  );
const strategicOptionalDescriptionSchema = z
  .string()
  .trim()
  .max(adminStrategicDescriptionMaxLength, "Description is too long")
  .optional();
const strategicObjectiveBodyFields = {
  title: z
    .string()
    .trim()
    .min(2, "Title is too short")
    .max(adminStrategicTitleMaxLength, "Title is too long"),
  description: strategicOptionalDescriptionSchema,
  target_date: strategicOptionalDateSchema,
  status: z.enum(adminObjectiveStatuses).optional(),
  progress: z.number().finite().min(0).max(100).optional(),
  owner_id: z.string().uuid("Invalid owner ID").optional(),
};

export const objectiveListSchema = z
  .object({
    params: strategicEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminObjectiveStatuses).optional(),
      })
      .strict(),
    body: strategicEmptyBodySchema,
  })
  .strict();

export const objectiveIdSchema = z
  .object({
    params: strategicIdParamsSchema,
    query: strategicEmptyQuerySchema,
    body: strategicEmptyBodySchema,
  })
  .strict();

export const objectiveCreateSchema = z
  .object({
    params: strategicEmptyParamsSchema,
    query: strategicEmptyQuerySchema.optional(),
    body: z.object(strategicObjectiveBodyFields).strict(),
  })
  .strict();

export const objectiveUpdateSchema = z
  .object({
    params: strategicIdParamsSchema,
    query: strategicEmptyQuerySchema.optional(),
    body: nonEmptyObject(
      z
        .object({
          title: strategicObjectiveBodyFields.title.optional(),
          description: strategicObjectiveBodyFields.description,
          target_date: strategicObjectiveBodyFields.target_date,
          status: strategicObjectiveBodyFields.status,
          progress: strategicObjectiveBodyFields.progress,
          owner_id: strategicObjectiveBodyFields.owner_id,
        })
        .strict(),
      "At least one objective field is required",
    ),
  })
  .strict();

export const objectiveSchema = objectiveCreateSchema;

// ── KPIs ────────────────────────────────────────────
const strategicKpiBodyFields = {
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(adminKpiNameMaxLength, "Name is too long"),
  value: z.number().finite().optional(),
  target: z.number().finite().optional(),
  unit: z
    .string()
    .trim()
    .max(adminKpiTextMaxLength, "Unit is too long")
    .optional(),
  category: z
    .string()
    .trim()
    .max(adminKpiTextMaxLength, "Category is too long")
    .optional(),
};

export const kpiListSchema = z
  .object({
    params: strategicEmptyParamsSchema,
    query: z
      .object({
        category: z
          .string()
          .trim()
          .max(adminKpiTextMaxLength, "Category is too long")
          .optional(),
      })
      .strict(),
    body: strategicEmptyBodySchema,
  })
  .strict();

export const kpiIdSchema = z
  .object({
    params: strategicIdParamsSchema,
    query: strategicEmptyQuerySchema,
    body: strategicEmptyBodySchema,
  })
  .strict();

export const kpiCreateSchema = z
  .object({
    params: strategicEmptyParamsSchema,
    query: strategicEmptyQuerySchema.optional(),
    body: z.object(strategicKpiBodyFields).strict(),
  })
  .strict();

export const kpiUpdateSchema = z
  .object({
    params: strategicIdParamsSchema,
    query: strategicEmptyQuerySchema.optional(),
    body: nonEmptyObject(
      z
        .object({
          name: strategicKpiBodyFields.name.optional(),
          value: strategicKpiBodyFields.value,
          target: strategicKpiBodyFields.target,
          unit: strategicKpiBodyFields.unit,
          category: strategicKpiBodyFields.category,
        })
        .strict(),
      "At least one KPI field is required",
    ),
  })
  .strict();

export const kpiSchema = kpiCreateSchema;

// ── Milestones ──────────────────────────────────────
const strategicMilestoneBodyFields = {
  objective_id: z.string().uuid("Invalid objective ID").optional(),
  title: z
    .string()
    .trim()
    .min(2, "Title is too short")
    .max(adminStrategicTitleMaxLength, "Title is too long"),
  description: strategicOptionalDescriptionSchema,
  due_date: strategicOptionalDateSchema,
  status: z.enum(adminMilestoneStatuses).optional(),
};

export const milestoneListSchema = z
  .object({
    params: strategicEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminMilestoneStatuses).optional(),
        objective_id: z.string().uuid("Invalid objective ID").optional(),
      })
      .strict(),
    body: strategicEmptyBodySchema,
  })
  .strict();

export const milestoneIdSchema = z
  .object({
    params: strategicIdParamsSchema,
    query: strategicEmptyQuerySchema,
    body: strategicEmptyBodySchema,
  })
  .strict();

export const milestoneCreateSchema = z
  .object({
    params: strategicEmptyParamsSchema,
    query: strategicEmptyQuerySchema.optional(),
    body: z.object(strategicMilestoneBodyFields).strict(),
  })
  .strict();

export const milestoneUpdateSchema = z
  .object({
    params: strategicIdParamsSchema,
    query: strategicEmptyQuerySchema.optional(),
    body: nonEmptyObject(
      z
        .object({
          objective_id: z
            .union([z.string().uuid("Invalid objective ID"), z.null()])
            .optional(),
          title: strategicMilestoneBodyFields.title.optional(),
          description: strategicMilestoneBodyFields.description,
          due_date: strategicMilestoneBodyFields.due_date,
          status: strategicMilestoneBodyFields.status,
        })
        .strict(),
      "At least one milestone field is required",
    ),
  })
  .strict();

export const milestoneSchema = milestoneCreateSchema;

export const progressListSchema = z
  .object({
    params: strategicEmptyParamsSchema,
    query: z
      .object({
        student_id: z.string().uuid("Invalid student ID").optional(),
      })
      .strict(),
    body: strategicEmptyBodySchema,
  })
  .strict();

// ── Messages ────────────────────────────────────────
const messageEmptyParamsSchema = z.object({}).strict().optional();
const messageEmptyQuerySchema = z.object({}).strict();
const messageEmptyBodySchema = z.object({}).strict().optional();
const messageUuidParam = (key: string, label: string) =>
  z
    .object({
      [key]: z.string().uuid(`Invalid ${label}`),
    })
    .strict();
const messageOptionalSubjectSchema = z
  .string()
  .trim()
  .max(
    messageSubjectMaxLength,
    `Subject must be ${messageSubjectMaxLength} characters or fewer`,
  )
  .optional();
const messageContentSchema = z
  .string()
  .trim()
  .min(1, "Message content is required");
const messageAttachmentIdsSchema = z
  .array(z.string().uuid("Invalid attachment ID"))
  .optional();

export const messageListSchema = z
  .object({
    params: messageEmptyParamsSchema,
    query: z
      .object({
        page: z.coerce.number().int().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
      })
      .strict(),
    body: messageEmptyBodySchema,
  })
  .strict();

export const messageContactsSchema = z
  .object({
    params: messageEmptyParamsSchema,
    query: messageEmptyQuerySchema,
    body: messageEmptyBodySchema,
  })
  .strict();

export const messageThreadListSchema = messageContactsSchema;

export const messageIdSchema = z
  .object({
    params: messageUuidParam("id", "message ID"),
    query: messageEmptyQuerySchema,
    body: messageEmptyBodySchema,
  })
  .strict();

export const messageThreadParamsSchema = z
  .object({
    params: messageUuidParam("threadId", "thread ID"),
    query: messageEmptyQuerySchema,
    body: messageEmptyBodySchema,
  })
  .strict();

export const messageCallParamsSchema = z
  .object({
    params: messageUuidParam("callId", "call ID"),
    query: messageEmptyQuerySchema,
    body: messageEmptyBodySchema,
  })
  .strict();

export const messageSchema = z
  .object({
    params: messageEmptyParamsSchema,
    query: messageEmptyQuerySchema,
    body: z
      .object({
        receiver_id: z.string().uuid("Invalid receiver ID"),
        subject: messageOptionalSubjectSchema,
        content: messageContentSchema,
      })
      .strict(),
  })
  .strict();

export const messageUpdateSchema = z
  .object({
    params: messageUuidParam("id", "message ID"),
    query: messageEmptyQuerySchema,
    body: z
      .object({
        subject: messageOptionalSubjectSchema,
        content: messageContentSchema.optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one message field is required",
      }),
  })
  .strict();

export const messageThreadCreateSchema = z
  .object({
    params: messageEmptyParamsSchema,
    query: messageEmptyQuerySchema,
    body: z
      .object({
        participant_ids: z
          .array(z.string().uuid("Invalid participant ID"))
          .length(1, "A direct conversation requires exactly one recipient"),
        topic: z.string().trim().max(120).optional(),
        subject: messageOptionalSubjectSchema,
        content: messageContentSchema,
        attachment_ids: messageAttachmentIdsSchema,
      })
      .strict(),
  })
  .strict();

export const messageThreadSendSchema = z
  .object({
    params: messageUuidParam("threadId", "thread ID"),
    query: messageEmptyQuerySchema,
    body: z
      .object({
        subject: messageOptionalSubjectSchema,
        content: messageContentSchema,
        attachment_ids: messageAttachmentIdsSchema,
      })
      .strict(),
  })
  .strict();

export const messageCallSchema = z
  .object({
    params: messageUuidParam("threadId", "thread ID"),
    query: messageEmptyQuerySchema,
    body: z
      .object({
        mode: z.enum(["audio", "video"]),
      })
      .strict(),
  })
  .strict();

const studentMessageOptionalSubjectSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z
    .string()
    .trim()
    .max(
      studentMessageSubjectMaxLength,
      `Message subject must be ${studentMessageSubjectMaxLength} characters or fewer`,
    )
    .optional(),
);

export const studentMessageListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentMessageCreateSchema = z.object({
  body: z
    .object({
      receiver_id: z.string().uuid("Invalid receiver ID"),
      subject: studentMessageOptionalSubjectSchema,
      content: z.string().trim().min(1, "Message content is required"),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentMessageReadParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid message ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

const parentMessageOptionalSubjectSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z
    .string()
    .trim()
    .max(
      parentMessageSubjectMaxLength,
      `Message subject must be ${parentMessageSubjectMaxLength} characters or fewer`,
    )
    .optional(),
);

export const parentMessageListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentMessageCreateSchema = z.object({
  body: z
    .object({
      receiver_id: z.string().uuid("Invalid receiver ID"),
      subject: parentMessageOptionalSubjectSchema,
      content: z.string().trim().min(1, "Message content is required"),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const parentMessageReadParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid message ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const parentChildrenListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentGradesListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentAssignmentsListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentExamsListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentExamResultsListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentFeesListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentFeePaymentsListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentAnnouncementsListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentEventsListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentBehaviorListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentAchievementsListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentScheduleListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentAttendanceListQuerySchema = z.object({
  params: z.object({}).strict().optional(),
  query: z
    .object({
      date: studentAttendanceDateSchema.optional(),
      date_from: studentAttendanceDateSchema.optional(),
      date_to: studentAttendanceDateSchema.optional(),
      status: z.enum(studentAttendanceStatuses).optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const parentHealthListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentTransportListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const parentTransportRoutesListSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentVirtualSessionListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

const studentContentOptionalCourseQuerySchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z.string().uuid("Invalid content course ID").optional(),
);

export const studentContentListQuerySchema = z.object({
  query: z
    .object({
      course_id: studentContentOptionalCourseQuerySchema,
      content_type: z.enum(studentContentTypes).optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const studentContentEmptyQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentContentParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid content item ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentCourseListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentScheduleListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentExamListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentExamResultsQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

const studentQuizOptionalCourseQuerySchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z.string().uuid("Invalid quiz course ID").optional(),
);

export const studentQuizListQuerySchema = z.object({
  query: z
    .object({
      course_id: studentQuizOptionalCourseQuerySchema,
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const studentQuizResultsQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentQuizAttemptParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid quiz ID"),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentQuizAttemptCreateSchema = z.object({
  body: z
    .object({
      answers: z
        .array(
          z.number().int("Answer indexes must be whole numbers").nonnegative(),
        )
        .min(1, "At least one answer is required")
        .max(
          studentQuizMaxAnswers,
          `Quiz attempts cannot include more than ${studentQuizMaxAnswers} answers`,
        ),
    })
    .strict(),
  query: z.object({}).strict(),
});

// ── Documents ───────────────────────────────────────
const documentEmptyParamsSchema = z.object({}).strict().optional();
const documentEmptyQuerySchema = z.object({}).strict().optional();
const documentEmptyBodySchema = z.object({}).strict().optional();
const documentParamsSchemaFields = z
  .object({
    id: z.string().uuid("Invalid document ID"),
  })
  .strict();
const documentBodyFields = {
  title: z
    .string()
    .trim()
    .min(2, "Title is too short")
    .max(documentTitleMaxLength),
  content: z.string().max(documentContentMaxLength).optional(),
  type: z.string().trim().max(documentTypeMaxLength).optional(),
  status: z.enum(documentStatuses).optional(),
  file_url: z
    .string()
    .trim()
    .max(documentFileUrlMaxLength)
    .refine(
      (value) => value.length === 0 || Boolean(getSafeInternalOrHttpUrl(value)),
      "File URL must be an internal path or http(s) URL",
    )
    .optional()
    .nullable(),
} as const;

const documentBodySchema = z.object(documentBodyFields).strict();

export const documentListQuerySchema = z
  .object({
    params: documentEmptyParamsSchema,
    query: z
      .object({
        type: z.string().trim().max(documentTypeMaxLength).optional(),
        status: z.enum(documentStatuses).optional(),
        search: z.string().trim().max(documentSearchMaxLength).optional(),
      })
      .strict()
      .optional(),
    body: documentEmptyBodySchema,
  })
  .strict();

export const documentParamsSchema = z
  .object({
    params: documentParamsSchemaFields,
    query: documentEmptyQuerySchema,
    body: documentEmptyBodySchema,
  })
  .strict();

export const documentSchema = z
  .object({
    params: documentEmptyParamsSchema,
    query: documentEmptyQuerySchema,
    body: documentBodySchema,
  })
  .strict();

export const documentUpdateSchema = z
  .object({
    params: documentParamsSchemaFields,
    query: documentEmptyQuerySchema,
    body: documentBodySchema.partial().refine(
      (body) => Object.keys(body).length > 0,
      "At least one document field is required",
    ),
  })
  .strict();

// ── Schedule ────────────────────────────────────────
const scheduleEmptyParamsSchema = z.object({}).strict().optional();
const scheduleEmptyQuerySchema = z.object({}).strict().optional();
const scheduleEmptyBodySchema = z.object({}).strict().optional();
const scheduleIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid schedule entry ID"),
  })
  .strict();
const scheduleTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM format");
const scheduleBodyFields = {
  course_id: z.string().uuid("Invalid course ID").optional(),
  teacher_id: z.string().uuid("Invalid teacher ID").optional(),
  room: z.string().trim().max(adminScheduleRoomMaxLength).optional(),
  day_of_week: z.enum(adminScheduleDays),
  start_time: scheduleTimeSchema,
  end_time: scheduleTimeSchema,
} as const;

export const scheduleListSchema = z
  .object({
    params: scheduleEmptyParamsSchema,
    query: z
      .object({
        day_of_week: z.enum(adminScheduleDays).optional(),
        teacher_id: z.string().uuid("Invalid teacher ID").optional(),
        course_id: z.string().uuid("Invalid course ID").optional(),
        room: z.string().trim().max(adminScheduleRoomMaxLength).optional(),
      })
      .strict()
      .optional(),
    body: scheduleEmptyBodySchema,
  })
  .strict();

export const scheduleIdSchema = z
  .object({
    params: scheduleIdParamsSchema,
    query: scheduleEmptyQuerySchema,
    body: scheduleEmptyBodySchema,
  })
  .strict();

export const scheduleCreateSchema = z
  .object({
    params: scheduleEmptyParamsSchema,
    query: scheduleEmptyQuerySchema,
    body: z.object(scheduleBodyFields).strict(),
  })
  .strict();

export const scheduleUpdateSchema = z
  .object({
    params: scheduleIdParamsSchema,
    query: scheduleEmptyQuerySchema,
    body: z
      .object({
        course_id: scheduleBodyFields.course_id,
        teacher_id: scheduleBodyFields.teacher_id,
        room: scheduleBodyFields.room,
        day_of_week: scheduleBodyFields.day_of_week.optional(),
        start_time: scheduleBodyFields.start_time.optional(),
        end_time: scheduleBodyFields.end_time.optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one schedule field is required",
      }),
  })
  .strict();

export const scheduleDeleteSchema = scheduleIdSchema;
export const scheduleSchema = scheduleCreateSchema;

// ── Enrollment ──────────────────────────────────────
export const enrollmentSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    course_id: z.string().uuid("Invalid course ID"),
    enrollment_date: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format",
      })
      .optional(),
  }),
});

const enrollmentEmptyParamsSchema = z.object({}).strict().optional();
const enrollmentEmptyBodySchema = z.object({}).strict().optional();
const enrollmentEmptyQuerySchema = z.object({}).strict().optional();
const enrollmentIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid enrollment ID"),
  })
  .strict();
const enrollmentDateSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Invalid date format",
  });

export const enrollmentListSchema = z
  .object({
    params: enrollmentEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminEnrollmentStatuses).optional(),
        student_id: z.string().uuid("Invalid student ID").optional(),
        course_id: z.string().uuid("Invalid course ID").optional(),
        page: z.coerce
          .number()
          .int()
          .min(adminEnrollmentPageMin)
          .optional(),
        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(adminEnrollmentPageMaxLimit)
          .default(adminEnrollmentDefaultLimit)
          .optional(),
      })
      .strict()
      .optional(),
    body: enrollmentEmptyBodySchema,
  })
  .strict();

export const enrollmentIdSchema = z
  .object({
    params: enrollmentIdParamsSchema,
    query: enrollmentEmptyQuerySchema,
    body: enrollmentEmptyBodySchema,
  })
  .strict();

export const enrollmentCreateSchema = z
  .object({
    params: enrollmentEmptyParamsSchema,
    query: enrollmentEmptyQuerySchema,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        course_id: z.string().uuid("Invalid course ID"),
        enrollment_date: enrollmentDateSchema.optional(),
      })
      .strict(),
  })
  .strict();

export const enrollmentStatusUpdateSchema = z
  .object({
    params: enrollmentIdParamsSchema,
    query: enrollmentEmptyQuerySchema,
    body: z
      .object({
        status: z.enum(adminEnrollmentStatuses),
      })
      .strict(),
  })
  .strict();

// ── Settings ────────────────────────────────────────
export const schoolSettingsReadSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z.object({}).strict(),
    body: z.object({}).strict().optional(),
  })
  .strict();

const optionalContactEmailSchema = z
  .string()
  .trim()
  .max(254)
  .refine(
    (value) => value.length === 0 || z.string().email().safeParse(value).success,
    "Invalid contact email address",
  )
  .optional();

export const generalSettingsSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z.object({}).strict().optional(),
    body: z
      .object({
        school_name: z.string().trim().min(1).max(160).optional(),
        contact_email: optionalContactEmailSchema,
        phone_number: z.string().trim().max(50).optional(),
        address: z.string().trim().max(500).optional(),
        academic_year: z.string().trim().max(40).optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one setting is required",
      }),
  })
  .strict();

export const localizationSettingsSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z.object({}).strict().optional(),
    body: z
      .object({
        timezone: z.string().trim().max(120).optional(),
        date_format: z.string().trim().max(40).optional(),
        currency: z.string().trim().max(20).optional(),
        language: z.string().trim().max(80).optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one setting is required",
      }),
  })
  .strict();

export const settingsSchema = generalSettingsSchema;

// Admin dashboard overview
const adminDashboardOverviewEmptyParamsSchema = z.object({}).strict();
const adminDashboardOverviewEmptyQuerySchema = z.object({}).strict();
const adminDashboardOverviewEmptyBodySchema = z.object({}).strict().optional();

export const adminDashboardOverviewReadSchema = z
  .object({
    params: adminDashboardOverviewEmptyParamsSchema,
    query: adminDashboardOverviewEmptyQuerySchema,
    body: adminDashboardOverviewEmptyBodySchema,
  })
  .strict();

// Admin gamification
const adminGamificationEmptyParamsSchema = z.object({}).strict();
const adminGamificationEmptyQuerySchema = z.object({}).strict();
const adminGamificationEmptyBodySchema = z.object({}).strict().optional();

export const adminGamificationSummaryReadSchema = z
  .object({
    params: adminGamificationEmptyParamsSchema,
    query: adminGamificationEmptyQuerySchema,
    body: adminGamificationEmptyBodySchema,
  })
  .strict();

// Admin analytics
const adminAnalyticsEmptyParamsSchema = z.object({}).strict();
const adminAnalyticsEmptyBodySchema = z.object({}).strict().optional();
const adminAnalyticsPeriodQuerySchema = z
  .object({
    period: z.enum(adminAnalyticsPeriods).optional(),
  })
  .strict();
const adminAnalyticsEmptyQuerySchema = z.object({}).strict();

export const adminAnalyticsPeriodReadSchema = z
  .object({
    params: adminAnalyticsEmptyParamsSchema,
    query: adminAnalyticsPeriodQuerySchema,
    body: adminAnalyticsEmptyBodySchema,
  })
  .strict();

export const adminAnalyticsAcademicReadSchema = z
  .object({
    params: adminAnalyticsEmptyParamsSchema,
    query: adminAnalyticsEmptyQuerySchema,
    body: adminAnalyticsEmptyBodySchema,
  })
  .strict();

const securitySettingsEmptyParamsSchema = z.object({}).strict();
const securitySettingsEmptyQuerySchema = z.object({}).strict();
const securitySettingsEmptyBodySchema = z.object({}).strict().optional();

export const securitySettingsReadSchema = z
  .object({
    params: securitySettingsEmptyParamsSchema,
    query: securitySettingsEmptyQuerySchema,
    body: securitySettingsEmptyBodySchema,
  })
  .strict();

export const securityLoginHistoryReadSchema = securitySettingsReadSchema;
export const securitySessionListSchema = securitySettingsReadSchema;

export const securitySessionIdSchema = z
  .object({
    params: z
      .object({
        id: z.string().uuid("Invalid session ID"),
      })
      .strict(),
    query: securitySettingsEmptyQuerySchema,
    body: securitySettingsEmptyBodySchema,
  })
  .strict();

export const securitySettingsSchema = z
  .object({
    params: securitySettingsEmptyParamsSchema,
    query: securitySettingsEmptyQuerySchema,
    body: z
      .object({
        session_timeout_minutes: z.number().int().min(5).max(1440).optional(),
        min_password_length: z.number().int().min(8).max(32).optional(),
        require_uppercase: z.boolean().optional(),
        require_numbers: z.boolean().optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one security setting is required",
      }),
  })
  .strict();

// ── Approvals ───────────────────────────────────────
const approvalEmptyParamsSchema = z.object({}).strict().optional();
const approvalEmptyBodySchema = z.object({}).strict().optional();
const approvalEmptyQuerySchema = z.object({}).strict().optional();
const approvalActionParamsSchema = z
  .object({
    type: z.enum(adminApprovalTypes),
    id: z.string().uuid("Invalid approval record ID"),
  })
  .strict();

export const approvalListSchema = z
  .object({
    params: approvalEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminApprovalStatuses).optional(),
        type: z.enum(adminApprovalTypes).optional(),
      })
      .strict()
      .optional(),
    body: approvalEmptyBodySchema,
  })
  .strict();

export const approvalActionSchema = z
  .object({
    params: approvalActionParamsSchema,
    query: approvalEmptyQuerySchema,
    body: z
      .object({
        decision: z.enum(adminApprovalDecisions, {
          required_error: "Decision must be approved or rejected",
        }),
        reason: z.string().trim().max(1000).optional(),
      })
      .strict(),
  })
  .strict();

export const approvalSchema = approvalActionSchema;

// ── Grading Bulk ────────────────────────────────────
export const gradingBulkSchema = z.object({
  body: z.object({
    course_id: z.string().uuid("Invalid course ID"),
    semester: z.string().optional(),
    grade_category_id: z.string().uuid("Invalid grade category ID").optional(),
    weight: z.number().positive("Grade weight must be greater than zero").optional(),
    publish_status: z.enum(["draft", "published"]).optional(),
    grades: z
      .array(
        z.object({
          student_id: z.string().uuid("Invalid student ID"),
          grade: z.string().min(1, "Grade is required"),
          score: z.number().min(0).max(100).optional(),
          grade_category_id: z.string().uuid("Invalid grade category ID").optional(),
          weight: z
            .number()
            .positive("Grade weight must be greater than zero")
            .optional(),
          comments: z.string().optional(),
        }),
      )
      .min(1, "At least one grade entry is required"),
  }),
});

// ── Audit Log ───────────────────────────────────────
const auditLogText = (field: string, maxLength: number) =>
  z
    .string({
      invalid_type_error: `${field} must be text`,
    })
    .trim()
    .min(1, `${field} is required`)
    .max(maxLength, `${field} is too long`);

export const adminActivityLogListSchema = z
  .object({
    query: z
      .object({
        page: z.coerce
          .number()
          .int()
          .min(1)
          .optional()
          .default(adminActivityLogDefaultPage),
        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(adminActivityLogMaxLimit)
          .optional()
          .default(adminActivityLogDefaultLimit),
        action: auditLogText("Action", adminActivityLogActionMaxLength)
          .optional(),
        entity_type: auditLogText(
          "Entity type",
          adminActivityLogEntityTypeMaxLength,
        ).optional(),
        entity_id: auditLogText(
          "Entity ID",
          adminActivityLogEntityIdMaxLength,
        ).optional(),
        user_id: z.string().uuid("Invalid user ID").optional(),
        search: auditLogText("Search", adminActivityLogSearchMaxLength)
          .optional(),
      })
      .strict(),
    body: z.object({}).strict().optional(),
    params: z.object({}).strict().optional(),
  })
  .strict();

export const adminRecentActivityLogSchema = z
  .object({
    query: z
      .object({
        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(adminActivityLogRecentMaxLimit)
          .optional()
          .default(adminActivityLogRecentDefaultLimit),
      })
      .strict(),
    body: z.object({}).strict().optional(),
    params: z.object({}).strict().optional(),
  })
  .strict();

export const auditLogSchema = z
  .object({
    body: z
      .object({
        action: auditLogText("Action", adminActivityLogActionMaxLength),
        entity_type: auditLogText(
          "Entity type",
          adminActivityLogEntityTypeMaxLength,
        ).optional(),
        entity_id: auditLogText(
          "Entity ID",
          adminActivityLogEntityIdMaxLength,
        ).optional(),
        details: auditLogText("Details", adminActivityLogDetailsMaxLength)
          .optional(),
      })
      .strict(),
    query: z.object({}).strict().optional(),
    params: z.object({}).strict().optional(),
  })
  .strict();

// ── Skills ──────────────────────────────────────────
const studentGrowthEmptyParamsSchema = z.object({}).strict().optional();
const studentGrowthEmptyQuerySchema = z.object({}).strict().optional();
const studentGrowthEmptyBodySchema = z.object({}).strict().optional();
const studentGrowthUuidParamsSchema = z
  .object({ id: z.string().uuid("Invalid record ID") })
  .strict();
const studentGrowthUuid = z.string().uuid("Invalid student ID");
const studentGrowthText = (fieldName: string, maxLength: number) =>
  z.string().trim().min(1, `${fieldName} is required`).max(maxLength);
const studentGrowthOptionalText = (maxLength: number) =>
  z.string().trim().max(maxLength).optional();
const studentGrowthDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid date");
const studentGrowthOptionalDateSchema = z
  .union([studentGrowthDateSchema, z.literal("")])
  .optional();
const studentGrowthBooleanQuerySchema = z.preprocess((value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}, z.boolean());

const skillBodyFields = {
  student_id: studentGrowthUuid.optional(),
  name: studentGrowthText("Skill name", 120).optional(),
  category: z.enum(adminSkillCategories).optional(),
  level: z.enum(adminSkillLevels).optional(),
  progress: z.number().min(0).max(100).optional(),
  notes: studentGrowthOptionalText(1000),
} as const;

export const skillListSchema = z
  .object({
    params: studentGrowthEmptyParamsSchema,
    query: z
      .object({
        student_id: studentGrowthUuid.optional(),
        category: z.enum(adminSkillCategories).optional(),
        search: z.string().trim().max(120).optional(),
      })
      .strict()
      .optional(),
    body: studentGrowthEmptyBodySchema,
  })
  .strict();

export const skillIdSchema = z
  .object({
    params: studentGrowthUuidParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: studentGrowthEmptyBodySchema,
  })
  .strict();

export const skillCreateSchema = z
  .object({
    params: studentGrowthEmptyParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object({
        ...skillBodyFields,
        student_id: studentGrowthUuid,
        name: studentGrowthText("Skill name", 120),
      })
      .strict(),
  })
  .strict();

export const skillUpdateSchema = z
  .object({
    params: studentGrowthUuidParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object(skillBodyFields)
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one skill field is required",
      }),
  })
  .strict();

export const skillSchema = skillCreateSchema;

// ── Wellness ────────────────────────────────────────
const wellnessBodyFields = {
  student_id: studentGrowthUuid.optional(),
  category: z.enum(adminWellnessCategories).optional(),
  severity: z.enum(adminWellnessSeverities).optional(),
  title: studentGrowthText("Title", 160).optional(),
  description: studentGrowthOptionalText(2000),
  recommendations: studentGrowthOptionalText(2000),
} as const;

export const wellnessListSchema = z
  .object({
    params: studentGrowthEmptyParamsSchema,
    query: z
      .object({
        student_id: studentGrowthUuid.optional(),
        category: z.enum(adminWellnessCategories).optional(),
        severity: z.enum(adminWellnessSeverities).optional(),
        resolved: studentGrowthBooleanQuerySchema.optional(),
      })
      .strict()
      .optional(),
    body: studentGrowthEmptyBodySchema,
  })
  .strict();

export const wellnessIdSchema = z
  .object({
    params: studentGrowthUuidParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: studentGrowthEmptyBodySchema,
  })
  .strict();

export const wellnessCreateSchema = z
  .object({
    params: studentGrowthEmptyParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object({
        ...wellnessBodyFields,
        student_id: studentGrowthUuid,
        title: studentGrowthText("Title", 160),
      })
      .strict(),
  })
  .strict();

export const wellnessUpdateSchema = z
  .object({
    params: studentGrowthUuidParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object(wellnessBodyFields)
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one wellness field is required",
      }),
  })
  .strict();

export const wellnessSchema = wellnessCreateSchema;

// ── Study Plans ─────────────────────────────────────
const studyPlanBodyFields = {
  student_id: studentGrowthUuid.optional(),
  title: studentGrowthText("Title", 180).optional(),
  description: studentGrowthOptionalText(2000),
  goals: studentGrowthText("Goals", 4000).optional(),
  start_date: studentGrowthDateSchema.optional(),
  end_date: studentGrowthOptionalDateSchema,
} as const;

export const studyPlanListSchema = z
  .object({
    params: studentGrowthEmptyParamsSchema,
    query: z
      .object({
        student_id: studentGrowthUuid.optional(),
        status: z.enum(adminStudyPlanStatuses).optional(),
      })
      .strict()
      .optional(),
    body: studentGrowthEmptyBodySchema,
  })
  .strict();

export const studyPlanIdSchema = z
  .object({
    params: studentGrowthUuidParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: studentGrowthEmptyBodySchema,
  })
  .strict();

export const studyPlanCreateSchema = z
  .object({
    params: studentGrowthEmptyParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object({
        ...studyPlanBodyFields,
        student_id: studentGrowthUuid,
        title: studentGrowthText("Title", 180),
        goals: studentGrowthText("Goals", 4000),
        start_date: studentGrowthDateSchema,
      })
      .strict(),
  })
  .strict();

export const studyPlanUpdateSchema = z
  .object({
    params: studentGrowthUuidParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object(studyPlanBodyFields)
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one study plan field is required",
      }),
  })
  .strict();

export const generateStudyPlanSchema = z
  .object({
    params: studentGrowthEmptyParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object({
        student_id: studentGrowthUuid,
        subject: studentGrowthText("Subject", 120),
        goals: studentGrowthText("Goals", 4000),
        duration_weeks: z.number().int().min(1).max(52),
      })
      .strict(),
  })
  .strict();

export const studyPlanSchema = studyPlanCreateSchema;

// ── Collaboration ───────────────────────────────────
const collaborationEmptyParamsSchema = z.object({}).strict().optional();
const collaborationEmptyQuerySchema = z.object({}).strict().optional();
const collaborationEmptyBodySchema = z.object({}).strict().optional();
const collaborationUuidParamsSchema = z
  .object({
    id: z.string().uuid("Invalid collaboration room ID"),
  })
  .strict();

const collaborationBodyFields = {
  description: z.string().trim().max(1000).optional(),
  max_participants: z.number().int().min(2).max(100).optional(),
  participant_ids: z
    .array(z.string().uuid("Invalid participant ID"))
    .max(100)
    .optional(),
} as const;

export const collaborationListSchema = z
  .object({
    params: collaborationEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminCollaborationStatuses).optional(),
      })
      .strict()
      .optional(),
    body: collaborationEmptyBodySchema,
  })
  .strict();

export const collaborationIdSchema = z
  .object({
    params: collaborationUuidParamsSchema,
    query: collaborationEmptyQuerySchema,
    body: collaborationEmptyBodySchema,
  })
  .strict();

export const collaborationCreateSchema = z
  .object({
    params: collaborationEmptyParamsSchema,
    query: collaborationEmptyQuerySchema,
    body: z
      .object({
        name: z.string().trim().min(2, "Room name is too short").max(120),
        ...collaborationBodyFields,
      })
      .strict(),
  })
  .strict();

export const collaborationUpdateSchema = z
  .object({
    params: collaborationUuidParamsSchema,
    query: collaborationEmptyQuerySchema,
    body: z
      .object({
        name: z
          .string()
          .trim()
          .min(2, "Room name is too short")
          .max(120)
          .optional(),
        ...collaborationBodyFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one collaboration room field is required",
      }),
  })
  .strict();

export const collaborationSchema = collaborationCreateSchema;

// ── Status Update (generic) ─────────────────────────
export const statusUpdateSchema = z.object({
  body: z.object({
    status: z.string().min(1, "Status is required"),
  }),
});

// ── Profile Update ──────────────────────────────────
const profileAvatarUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => {
    if (value.length === 0) {
      return true;
    }

    if (/^\/uploads\/avatars\/[^?#]+$/.test(value)) {
      return true;
    }

    return (
      (value.startsWith("https://") || value.startsWith("http://")) &&
      z.string().url().safeParse(value).success
    );
  }, "Avatar URL must be a valid uploaded avatar path or http(s) URL")
  .nullable();

export const profileUpdateSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  body: z
    .object({
      name: z.string().trim().min(2, "Name is too short").optional(),
      email: z.string().trim().email("Invalid email address").optional(),
      phone: z.string().trim().max(40).nullable().optional(),
      avatar_url: profileAvatarUrlSchema.optional(),
    })
    .strict()
    .refine(
      (body) =>
        body.name !== undefined ||
        body.email !== undefined ||
        body.phone !== undefined ||
        body.avatar_url !== undefined,
      "At least one profile field is required",
    ),
});

export const profileReadSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const profileStatsSchema = profileReadSchema;

// ── Invitations ─────────────────────────────────────
const teacherProfilePreferenceKeys = Object.keys(
  teacherProfilePreferenceDefaults,
) as Array<keyof typeof teacherProfilePreferenceDefaults>;

const teacherNotificationPreferenceKeys = Object.keys(
  teacherNotificationPreferenceDefaults,
) as Array<keyof typeof teacherNotificationPreferenceDefaults>;

const studentProfilePreferenceKeys = Object.keys(
  studentProfilePreferenceDefaults,
) as Array<keyof typeof studentProfilePreferenceDefaults>;

const studentNotificationPreferenceKeys = Object.keys(
  studentNotificationPreferenceDefaults,
) as Array<keyof typeof studentNotificationPreferenceDefaults>;

const parentPreferenceKeys = Object.keys(parentPreferenceDefaults) as Array<
  keyof typeof parentPreferenceDefaults
>;

const parentNotificationPreferenceKeys = Object.keys(
  parentNotificationPreferenceDefaults,
) as Array<keyof typeof parentNotificationPreferenceDefaults>;

const teacherMessageNotificationChannelKeys = Object.keys(
  teacherMessageNotificationsPreferenceDefaults.channels,
) as Array<keyof typeof teacherMessageNotificationsPreferenceDefaults.channels>;

const teacherMessageNotificationRuleKeys = Object.keys(
  teacherMessageNotificationsPreferenceDefaults.rules,
) as Array<keyof typeof teacherMessageNotificationsPreferenceDefaults.rules>;

const teacherMessageNotificationQuietKeys = Object.keys(
  teacherMessageNotificationsPreferenceDefaults.quiet,
) as Array<keyof typeof teacherMessageNotificationsPreferenceDefaults.quiet>;

export const teacherProfilePreferencesObjectSchema = z
  .object({
    language: z.enum(teacherProfilePreferenceLanguages),
    theme: z.enum(teacherProfilePreferenceThemes),
    timezone: z.enum(teacherProfilePreferenceTimezones),
    dateFormat: z.enum(teacherProfilePreferenceDateFormats),
    compactView: z.boolean(),
    showAvatars: z.boolean(),
  })
  .strict();

export const teacherProfilePreferencesDataSchema =
  teacherProfilePreferencesObjectSchema.refine(
    (body) =>
      teacherProfilePreferenceKeys.every(
        (key) => typeof body[key] !== "undefined",
      ),
    "All teacher preference values are required",
  );

export const teacherProfilePreferencesStoredSchema =
  teacherProfilePreferencesObjectSchema.partial().strip();

export const teacherNotificationPreferencesObjectSchema = z
  .object({
    newMessage: z.boolean(),
    gradeAlert: z.boolean(),
    attendanceAlert: z.boolean(),
    assignmentDue: z.boolean(),
    announcements: z.boolean(),
    systemUpdates: z.boolean(),
    emailDigest: z.boolean(),
    pushEnabled: z.boolean(),
  })
  .strict();

export const teacherNotificationPreferencesDataSchema =
  teacherNotificationPreferencesObjectSchema.refine(
    (body) =>
      teacherNotificationPreferenceKeys.every(
        (key) => typeof body[key] !== "undefined",
      ),
    "All teacher notification preference values are required",
  );

export const teacherNotificationPreferencesStoredSchema =
  teacherNotificationPreferencesObjectSchema.partial().strip();

export const studentProfilePreferencesObjectSchema = z
  .object({
    assignmentReminders: z.boolean(),
    gradeNotifications: z.boolean(),
    emailAnnouncements: z.boolean(),
  })
  .strict();

export const studentProfilePreferencesDataSchema =
  studentProfilePreferencesObjectSchema.refine(
    (body) =>
      studentProfilePreferenceKeys.every(
        (key) => typeof body[key] === "boolean",
      ),
    "All student preference values are required",
  );

export const studentProfilePreferencesStoredSchema =
  studentProfilePreferencesObjectSchema.partial().strip();

export const studentNotificationPreferencesObjectSchema = z
  .object({
    newMessage: z.boolean(),
    gradeAlert: z.boolean(),
    attendanceAlert: z.boolean(),
    assignmentDue: z.boolean(),
    announcements: z.boolean(),
    emailDigest: z.boolean(),
    pushEnabled: z.boolean(),
  })
  .strict();

export const studentNotificationPreferencesDataSchema =
  studentNotificationPreferencesObjectSchema.refine(
    (body) =>
      studentNotificationPreferenceKeys.every(
        (key) => typeof body[key] === "boolean",
      ),
    "All student notification preference values are required",
  );

export const studentNotificationPreferencesStoredSchema =
  studentNotificationPreferencesObjectSchema.partial().strip();

export const parentPreferencesObjectSchema = z
  .object({
    announcements: z.boolean(),
    feeReminders: z.boolean(),
    gradeAlerts: z.boolean(),
    attendanceAlerts: z.boolean(),
  })
  .strict();

export const parentPreferencesDataSchema =
  parentPreferencesObjectSchema.refine(
    (body) =>
      parentPreferenceKeys.every((key) => typeof body[key] !== "undefined"),
    "All parent preference values are required",
  );

export const parentPreferencesStoredSchema =
  parentPreferencesObjectSchema.partial().strip();

export const parentNotificationPreferencesObjectSchema = z
  .object({
    newMessage: z.boolean(),
    announcements: z.boolean(),
    feeReminders: z.boolean(),
    gradeAlerts: z.boolean(),
    attendanceAlerts: z.boolean(),
    formReminders: z.boolean(),
    conferenceUpdates: z.boolean(),
    emailDigest: z.boolean(),
    pushEnabled: z.boolean(),
  })
  .strict();

export const parentNotificationPreferencesDataSchema =
  parentNotificationPreferencesObjectSchema.refine(
    (body) =>
      parentNotificationPreferenceKeys.every(
        (key) => typeof body[key] === "boolean",
      ),
    "All parent notification preference values are required",
  );

export const parentNotificationPreferencesStoredSchema =
  parentNotificationPreferencesObjectSchema.partial().strip();

export const teacherAiPreferencesObjectSchema = z
  .object({
    language: z.enum(teacherAiPreferenceLanguages),
    tone: z.enum(teacherAiPreferenceTones),
    autoSuggest: z.boolean(),
    contextualHelp: z.boolean(),
    historyRetention: z.enum(teacherAiPreferenceHistoryRetentions),
  })
  .strict();

export const teacherAiPreferencesDataSchema =
  teacherAiPreferencesObjectSchema;

export const teacherAiPreferencesStoredSchema =
  teacherAiPreferencesObjectSchema.partial().strip();

const teacherMessageNotificationTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format");

export const teacherMessageNotificationChannelsSchema = z
  .object({
    email: z.boolean(),
    push: z.boolean(),
    sms: z.boolean(),
  })
  .strict();

export const teacherMessageNotificationRulesSchema = z
  .object({
    newMessage: z.boolean(),
    reply: z.boolean(),
    urgent: z.boolean(),
    unreadReminder: z.boolean(),
  })
  .strict();

export const teacherMessageNotificationQuietHoursSchema = z
  .object({
    enabled: z.boolean(),
    start: teacherMessageNotificationTimeSchema,
    end: teacherMessageNotificationTimeSchema,
  })
  .strict();

export const teacherMessageNotificationsDataSchema = z
  .object({
    channels: teacherMessageNotificationChannelsSchema,
    rules: teacherMessageNotificationRulesSchema,
    quiet: teacherMessageNotificationQuietHoursSchema,
  })
  .strict()
  .refine(
    (body) =>
      teacherMessageNotificationChannelKeys.every(
        (key) => typeof body.channels[key] !== "undefined",
      ) &&
      teacherMessageNotificationRuleKeys.every(
        (key) => typeof body.rules[key] !== "undefined",
      ) &&
      teacherMessageNotificationQuietKeys.every(
        (key) => typeof body.quiet[key] !== "undefined",
      ),
    "All teacher message notification preference values are required",
  );

export const teacherMessageNotificationsStoredSchema = z
  .object({
    channels: teacherMessageNotificationChannelsSchema.partial().optional(),
    rules: teacherMessageNotificationRulesSchema.partial().optional(),
    quiet: teacherMessageNotificationQuietHoursSchema.partial().optional(),
  })
  .strip();

export const teacherMessageDefaultGeneralSchema = z
  .object({
    signature: z
      .string()
      .trim()
      .max(
        teacherMessageDefaultSignatureMaxLength,
        `Message signature must be ${teacherMessageDefaultSignatureMaxLength} characters or fewer`,
      ),
    defaultSubject: z
      .string()
      .trim()
      .max(
        teacherMessageDefaultSubjectMaxLength,
        `Default subject must be ${teacherMessageDefaultSubjectMaxLength} characters or fewer`,
      ),
    autoReply: z.boolean(),
  })
  .strict();

export const teacherMessageDefaultReplySchema = z
  .object({
    replyDelay: z.enum(teacherMessageDefaultReplyDelays),
    includeOriginal: z.boolean(),
  })
  .strict();

export const teacherMessageDefaultSchedulingSchema = z
  .object({
    sendAt: teacherMessageNotificationTimeSchema,
    timezone: z.enum(teacherMessageDefaultTimezones),
  })
  .strict();

export const teacherMessageDefaultsDataSchema = z
  .object({
    general: teacherMessageDefaultGeneralSchema,
    reply: teacherMessageDefaultReplySchema,
    scheduling: teacherMessageDefaultSchedulingSchema,
  })
  .strict();

export const teacherMessageDefaultsStoredSchema = z
  .object({
    general: teacherMessageDefaultGeneralSchema.partial().optional(),
    reply: teacherMessageDefaultReplySchema.partial().optional(),
    scheduling: teacherMessageDefaultSchedulingSchema.partial().optional(),
  })
  .strip();

const teacherMessagesAppearanceAccentColorSchema = z
  .string()
  .trim()
  .max(
    teacherMessagesAppearanceAccentColorMaxLength,
    `Accent color must be ${teacherMessagesAppearanceAccentColorMaxLength} characters or fewer`,
  )
  .regex(/^#[0-9A-Fa-f]{6}$/, "Accent color must use #RRGGBB format");

export const teacherMessagesAppearanceThemeSchema = z
  .object({
    accentColor: teacherMessagesAppearanceAccentColorSchema,
    fontSize: z.enum(teacherMessagesAppearanceFontSizes),
    density: z.enum(teacherMessagesAppearanceDensities),
  })
  .strict();

export const teacherMessagesAppearanceLayoutSchema = z
  .object({
    preview: z.enum(teacherMessagesAppearancePreviewModes),
    sortBy: z.enum(teacherMessagesAppearanceSortOrders),
  })
  .strict();

export const teacherMessagesAppearanceSignatureSchema = z
  .object({
    text: z
      .string()
      .trim()
      .max(
        teacherMessagesAppearanceSignatureMaxLength,
        `Message signature must be ${teacherMessagesAppearanceSignatureMaxLength} characters or fewer`,
      ),
    showAvatar: z.boolean(),
  })
  .strict();

export const teacherMessagesAppearanceDataSchema = z
  .object({
    theme: teacherMessagesAppearanceThemeSchema,
    layout: teacherMessagesAppearanceLayoutSchema,
    signature: teacherMessagesAppearanceSignatureSchema,
  })
  .strict();

export const teacherMessagesAppearanceStoredThemeSchema = z
  .object({
    accentColor: teacherMessagesAppearanceAccentColorSchema.optional(),
    fontSize: z.enum(teacherMessagesAppearanceFontSizes).optional(),
    density: z.enum(teacherMessagesAppearanceDensities).optional(),
  })
  .strip();

export const teacherMessagesAppearanceStoredLayoutSchema = z
  .object({
    preview: z.enum(teacherMessagesAppearancePreviewModes).optional(),
    sortBy: z.enum(teacherMessagesAppearanceSortOrders).optional(),
  })
  .strip();

export const teacherMessagesAppearanceStoredSignatureSchema = z
  .object({
    text: z
      .string()
      .trim()
      .max(
        teacherMessagesAppearanceSignatureMaxLength,
        `Message signature must be ${teacherMessagesAppearanceSignatureMaxLength} characters or fewer`,
      )
      .optional(),
    showAvatar: z.boolean().optional(),
  })
  .strip();

export const teacherMessagesAppearanceStoredSchema = z
  .object({
    theme: teacherMessagesAppearanceStoredThemeSchema.optional(),
    layout: teacherMessagesAppearanceStoredLayoutSchema.optional(),
    signature: teacherMessagesAppearanceStoredSignatureSchema.optional(),
  })
  .strip();

export const teacherSlaPolicyDataSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1, "SLA policy id is required")
      .max(
        teacherSlaPolicyIdMaxLength,
        `SLA policy id must be ${teacherSlaPolicyIdMaxLength} characters or fewer`,
      ),
    name: z
      .string()
      .trim()
      .min(1, "SLA policy name is required")
      .max(
        teacherSlaPolicyNameMaxLength,
        `SLA policy name must be ${teacherSlaPolicyNameMaxLength} characters or fewer`,
      ),
    responseTime: z.enum(teacherSlaPolicyResponseTimes),
    priority: z.enum(teacherSlaPolicyPriorities),
  })
  .strict();

export const teacherSlaEscalationRulesDataSchema = z
  .object({
    escalateDeptHead: z.boolean(),
    autoAssignUrgent: z.boolean(),
  })
  .strict();

export const teacherSlaPoliciesDataSchema = z
  .object({
    policies: z
      .array(teacherSlaPolicyDataSchema)
      .max(
        teacherSlaPolicyMaxItems,
        `SLA policies support up to ${teacherSlaPolicyMaxItems} entries`,
      ),
    escalationRules: teacherSlaEscalationRulesDataSchema,
  })
  .strict();

export const teacherSlaPoliciesStoredSchema = z
  .object({
    policies: z
      .array(teacherSlaPolicyDataSchema)
      .max(
        teacherSlaPolicyMaxItems,
        `SLA policies support up to ${teacherSlaPolicyMaxItems} entries`,
      )
      .optional(),
    escalationRules: teacherSlaEscalationRulesDataSchema.partial().optional(),
  })
  .strip();

export const teacherCommentBankEntryDataSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1, "Comment id is required")
      .max(
        teacherCommentBankIdMaxLength,
        `Comment id must be ${teacherCommentBankIdMaxLength} characters or fewer`,
      ),
    text: z
      .string()
      .trim()
      .min(1, "Comment text is required")
      .max(
        teacherCommentBankTextMaxLength,
        `Comment text must be ${teacherCommentBankTextMaxLength} characters or fewer`,
      ),
    category: z.enum(teacherCommentBankCategories),
  })
  .strict();

export const teacherCommentBankDataSchema = z
  .object({
    comments: z
      .array(teacherCommentBankEntryDataSchema)
      .max(
        teacherCommentBankMaxItems,
        `Comment bank supports up to ${teacherCommentBankMaxItems} entries`,
      ),
  })
  .strict();

export const teacherCommentBankStoredSchema = z
  .object({
    comments: z
      .array(teacherCommentBankEntryDataSchema)
      .max(
        teacherCommentBankMaxItems,
        `Comment bank supports up to ${teacherCommentBankMaxItems} entries`,
      )
      .optional(),
  })
  .strip();

export const teacherEmailTemplateDataSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1, "Email template id is required")
      .max(
        teacherEmailTemplateIdMaxLength,
        `Email template id must be ${teacherEmailTemplateIdMaxLength} characters or fewer`,
      ),
    name: z
      .string()
      .trim()
      .min(1, "Email template name is required")
      .max(
        teacherEmailTemplateNameMaxLength,
        `Email template name must be ${teacherEmailTemplateNameMaxLength} characters or fewer`,
      ),
    subject: z
      .string()
      .trim()
      .min(1, "Email template subject is required")
      .max(
        teacherEmailTemplateSubjectMaxLength,
        `Email template subject must be ${teacherEmailTemplateSubjectMaxLength} characters or fewer`,
      ),
    body: z
      .string()
      .trim()
      .min(1, "Email template body is required")
      .max(
        teacherEmailTemplateBodyMaxLength,
        `Email template body must be ${teacherEmailTemplateBodyMaxLength} characters or fewer`,
      ),
  })
  .strict();

export const teacherEmailTemplatesDataSchema = z
  .object({
    templates: z
      .array(teacherEmailTemplateDataSchema)
      .max(
        teacherEmailTemplateMaxItems,
        `Email templates support up to ${teacherEmailTemplateMaxItems} entries`,
      ),
  })
  .strict();

export const teacherEmailTemplatesStoredSchema = z
  .object({
    templates: z
      .array(teacherEmailTemplateDataSchema)
      .max(
        teacherEmailTemplateMaxItems,
        `Email templates support up to ${teacherEmailTemplateMaxItems} entries`,
      )
      .optional(),
  })
  .strip();

export const teacherLegalTemplateDataSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1, "Legal template id is required")
      .max(
        teacherLegalTemplateIdMaxLength,
        `Legal template id must be ${teacherLegalTemplateIdMaxLength} characters or fewer`,
      ),
    name: z
      .string()
      .trim()
      .min(1, "Legal template name is required")
      .max(
        teacherLegalTemplateNameMaxLength,
        `Legal template name must be ${teacherLegalTemplateNameMaxLength} characters or fewer`,
      ),
    subject: z
      .string()
      .trim()
      .min(1, "Legal template subject is required")
      .max(
        teacherLegalTemplateSubjectMaxLength,
        `Legal template subject must be ${teacherLegalTemplateSubjectMaxLength} characters or fewer`,
      ),
    content: z
      .string()
      .trim()
      .min(1, "Legal template content is required")
      .max(
        teacherLegalTemplateContentMaxLength,
        `Legal template content must be ${teacherLegalTemplateContentMaxLength} characters or fewer`,
      ),
    category: z.enum(teacherLegalTemplateCategories),
  })
  .strict();

export const teacherLegalTemplatesDataSchema = z
  .object({
    templates: z
      .array(teacherLegalTemplateDataSchema)
      .max(
        teacherLegalTemplateMaxItems,
        `Legal templates support up to ${teacherLegalTemplateMaxItems} entries`,
      ),
  })
  .strict();

export const teacherLegalTemplatesStoredSchema = z
  .object({
    templates: z
      .array(teacherLegalTemplateDataSchema)
      .max(
        teacherLegalTemplateMaxItems,
        `Legal templates support up to ${teacherLegalTemplateMaxItems} entries`,
      )
      .optional(),
  })
  .strip();

export const jsonPreferenceValueSchema: z.ZodType<JsonPreferenceValue> = z.lazy(
  () =>
    z.union([
      z.string(),
      z.number().finite(),
      z.boolean(),
      z.null(),
      z.array(jsonPreferenceValueSchema),
      z.record(jsonPreferenceValueSchema),
    ]),
);

export const jsonPreferenceRecordSchema = z.record(jsonPreferenceValueSchema);

const userPreferenceParamsSchema = z
  .object({
    category: z.enum(userPreferenceCategories),
  })
  .strict();

export const userPreferenceReadSchema = z.object({
  params: userPreferenceParamsSchema,
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const userPreferenceUpdateSchema = z.object({
  params: userPreferenceParamsSchema,
  query: z.object({}).strict(),
  body: z
    .object({
      preferences: jsonPreferenceRecordSchema,
    })
    .strict(),
});

export const studentProfileUpdateSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, "Name is too short").optional(),
      email: z.string().trim().email("Invalid email address").optional(),
      phone: z.string().trim().max(40).nullable().optional(),
      avatar_url: profileAvatarUrlSchema.optional(),
    })
    .strict()
    .refine(
      (body) =>
        body.name !== undefined ||
        body.email !== undefined ||
        body.phone !== undefined ||
        body.avatar_url !== undefined,
      "At least one profile field is required",
    ),
  query: z.object({}).strict(),
});

export const studentProfileQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentProfilePreferencesUpdateSchema = z.object({
  body: studentProfilePreferencesDataSchema,
  query: z.object({}).strict(),
});

export const studentProfilePreferencesQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const invitationListSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

const invitationParamsSchema = z
  .object({
    id: z.string().uuid("Invalid invitation ID"),
  })
  .strict();

export const invitationSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      email: z.string().trim().email("Invalid email address"),
      role: z.enum(adminSchoolUserRoles).optional(),
    })
    .strict(),
});

export const invitationIdSchema = z.object({
  params: invitationParamsSchema,
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

// ── Concierge Conversation ──────────────────────────
export const conversationSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      title: z.string().max(200).optional(),
    })
    .strict(),
});

const conciergeConversationParams = z.object({
  id: z.string().uuid("Invalid conversation ID"),
});

const conciergeDocumentParams = z.object({
  id: z
    .string()
    .min(1, "Document ID is required")
    .max(160, "Document ID is too long")
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid document ID"),
});

export const conciergeEmptyRequestSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict(),
});

export const conversationParamsSchema = z.object({
  params: conciergeConversationParams.strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict(),
});

export const conversationUpdateSchema = z.object({
  params: conciergeConversationParams.strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      title: z.string().max(200).optional(),
    })
    .strict(),
});

export const conciergeDocumentParamsSchema = z.object({
  params: conciergeDocumentParams.strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict(),
});

// ── Concierge Chat ──────────────────────────────────
export const chatSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      message: z.string().min(1, "Message is required").max(5000),
      conversationId: z.string().uuid().nullish(),
    })
    .strict(),
});

// ── Concierge Ingest ────────────────────────────────
export const ingestDocSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      title: z.string().min(2, "Title is too short"),
      content: z.string().min(1, "Content is required"),
      type: z.string().max(80).optional(),
    })
    .strict(),
});

// ── Concierge Feedback ──────────────────────────────
export const feedbackSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      messageId: z.string().uuid("Invalid message ID"),
      conversationId: z.string().uuid("Invalid conversation ID").nullish(),
      rating: z.enum(["up", "down"]),
      comment: z.string().max(2000).optional(),
    })
    .strict(),
});

// ── Training Sources ────────────────────────────────
const allSupportCategories = [
  ...individualSupportCategories,
  ...parentSupportCategories,
  ...studentSupportCategories,
  ...teacherSupportCategories,
] as const;

const supportTicketSubjectMaxLength = Math.min(
  parentSupportTicketSubjectMaxLength,
  teacherSupportTicketSubjectMaxLength,
);

const supportTicketMessageMaxLength = Math.min(
  parentSupportTicketMessageMaxLength,
  teacherSupportTicketMessageMaxLength,
);

export const supportTicketCreateSchema = z.object({
  body: z
    .object({
      subject: z
        .string()
        .trim()
        .min(3, "Subject is required")
        .max(supportTicketSubjectMaxLength),
      category: z.enum(allSupportCategories).optional(),
      priority: z
        .union([
          z.enum(individualSupportPriorities),
          z.enum(teacherSupportPriorities),
          z.enum(["Low", "Medium", "High", "Urgent"]),
        ])
        .optional(),
      message: z
        .string()
        .trim()
        .min(5)
        .max(supportTicketMessageMaxLength)
        .optional(),
      description: z
        .string()
        .trim()
        .min(5)
        .max(supportTicketMessageMaxLength)
        .optional(),
    })
    .strict()
    .refine(
      (body) => body.message !== undefined || body.description !== undefined,
      { message: "Message is required" },
    ),
  query: z.object({}).strict(),
});

export const supportTicketUpdateSchema = z.object({
  params: z.object({ id: z.string().min(1, "Ticket id is required") }).strict(),
  body: z
    .object({
      subject: z
        .string()
        .trim()
        .min(3)
        .max(supportTicketSubjectMaxLength)
        .optional(),
      category: z.enum(allSupportCategories).optional(),
      priority: z
        .union([
          z.enum(individualSupportPriorities),
          z.enum(teacherSupportPriorities),
          z.enum(["Low", "Medium", "High", "Urgent"]),
        ])
        .optional(),
      message: z
        .string()
        .trim()
        .min(5)
        .max(supportTicketMessageMaxLength)
        .optional(),
      status: z.enum(supportTicketStatuses).optional(),
    })
    .strict()
    .refine(
      (body) =>
        body.subject !== undefined ||
        body.category !== undefined ||
        body.priority !== undefined ||
        body.message !== undefined ||
        body.status !== undefined,
      { message: "At least one support ticket field is required" },
    ),
  query: z.object({}).strict(),
});

export const supportTicketParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Ticket id is required"),
  }).strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const supportTicketListQuerySchema = z.object({
  query: z
    .object({
      status: z.enum(supportTicketStatuses).optional(),
      page: z.coerce.number().int().min(1).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const trainingSourceSchema = z.object({
  body: z
    .object({
      source_type: z.enum(["document", "url", "text", "qa_pair"]),
      title: z.string().min(2, "Title is required"),
      content: z.string().optional(),
      url: z.string().url().optional(),
      question: z.string().optional(),
      answer: z.string().optional(),
    })
    .refine(
      (data) => {
        if (data.source_type === "qa_pair")
          return !!data.question && !!data.answer;
        if (data.source_type === "document" || data.source_type === "text")
          return !!data.content;
        if (data.source_type === "url") return !!data.url;
        return true;
      },
      { message: "Required fields missing for this source type" },
    ),
});

export const trainingSourceParamSchema = z.object({
  params: z.object({
    id: z.string().uuid("Invalid training source ID"),
  }),
});

export const trainingSourceUpdateSchema = trainingSourceParamSchema.extend({
  body: z
    .object({
      title: z.string().min(2, "Title is required").optional(),
      content: z.string().optional(),
      url: z.string().url("URL must be valid").optional(),
      question: z.string().optional(),
      answer: z.string().optional(),
      status: z.enum(["active", "archived"]).optional(),
    })
    .strict()
    .refine(
      (body) =>
        body.title !== undefined ||
        body.content !== undefined ||
        body.url !== undefined ||
        body.question !== undefined ||
        body.answer !== undefined ||
        body.status !== undefined,
      { message: "At least one training source field is required" },
    ),
});

export const trainingJobSchema = z.object({
  body: z.object({}).optional(),
});

// ── Legacy Reports ──────────────────────────────────
const adminReportEmptyParamsSchema = z.object({}).strict().optional();
const adminReportEmptyQuerySchema = z.object({}).strict().optional();
const adminReportEmptyBodySchema = z.object({}).strict().optional();

export const adminReportReadSchema = z
  .object({
    params: adminReportEmptyParamsSchema,
    query: adminReportEmptyQuerySchema,
    body: adminReportEmptyBodySchema,
  })
  .strict();

export const adminReportAuditLogListSchema = z
  .object({
    params: adminReportEmptyParamsSchema,
    query: z
      .object({
        page: z.coerce
          .number()
          .int()
          .min(1)
          .default(adminReportsDefaultPage),
        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(adminReportsMaxLimit)
          .default(adminReportsDefaultLimit),
      })
      .strict()
      .optional(),
    body: adminReportEmptyBodySchema,
  })
  .strict();

// ── Custom Reports ──────────────────────────────────
const customReportEmptyParamsSchema = z.object({}).strict().optional();
const customReportEmptyQuerySchema = z.object({}).strict().optional();
const customReportEmptyBodySchema = z.object({}).strict().optional();
const customReportIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid report ID"),
  })
  .strict();

export const customReportConfigSchema = z
  .object({
    dataset: z.enum(adminCustomReportDatasetKeys),
    columns: z
      .array(z.string().trim().min(1, "Column is required"))
      .min(1, "At least one column required")
      .max(adminCustomReportMaxColumns),
    filters: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
    group_by: z.string().trim().min(1).optional(),
    sort_by: z.string().trim().min(1).optional(),
    sort_dir: z.enum(adminCustomReportSortDirections).optional(),
    limit: z
      .number()
      .int()
      .min(1)
      .max(adminCustomReportMaxLimit)
      .optional()
      .default(adminCustomReportDefaultLimit),
  })
  .strict()
  .superRefine((config, ctx) => {
    const dataset = adminCustomReportDatasets[config.dataset];
    const hasColumn = (column: string) =>
      Object.prototype.hasOwnProperty.call(dataset.columns, column);

    for (const column of config.columns) {
      if (!hasColumn(column)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["columns"],
          message: `Column '${column}' not allowed on dataset '${config.dataset}'`,
        });
      }
    }

    if (config.filters) {
      for (const key of Object.keys(config.filters)) {
        if (!(dataset.filterColumns as readonly string[]).includes(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["filters", key],
            message: `Filter key '${key}' not allowed on dataset '${config.dataset}'`,
          });
        }
      }
    }

    if (
      config.group_by &&
      !(dataset.groupByColumns as readonly string[]).includes(config.group_by)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["group_by"],
        message: `group_by '${config.group_by}' not allowed on dataset '${config.dataset}'`,
      });
    }

    if (config.sort_by && !hasColumn(config.sort_by)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sort_by"],
        message: `sort_by '${config.sort_by}' not allowed on dataset '${config.dataset}'`,
      });
    }
  });

export const customReportListSchema = z
  .object({
    params: customReportEmptyParamsSchema,
    query: customReportEmptyQuerySchema,
    body: customReportEmptyBodySchema,
  })
  .strict();

export const customReportIdSchema = z
  .object({
    params: customReportIdParamsSchema,
    query: customReportEmptyQuerySchema,
    body: customReportEmptyBodySchema,
  })
  .strict();

const customReportBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Report name is too short")
      .max(adminCustomReportNameMaxLength),
    description: z
      .string()
      .trim()
      .max(adminCustomReportDescriptionMaxLength)
      .optional(),
    query_type: z.enum(adminCustomReportQueryTypes).default("tabular"),
    config_json: customReportConfigSchema,
  })
  .strict();

export const customReportSchema = z
  .object({
    params: customReportEmptyParamsSchema,
    query: customReportEmptyQuerySchema,
    body: customReportBodySchema,
  })
  .strict();

export const customReportUpdateSchema = z
  .object({
    params: customReportIdParamsSchema,
    query: customReportEmptyQuerySchema,
    body: customReportBodySchema,
  })
  .strict();

export const runReportSchema = z
  .object({
    params: customReportIdParamsSchema,
    query: z
      .object({
        limit: z.coerce.number().int().min(1).max(adminCustomReportMaxLimit).optional(),
        use_cache: z.coerce.boolean().optional(),
      })
      .strict(),
    body: customReportEmptyBodySchema,
  })
  .strict();

export const customReportExportSchema = customReportIdSchema;

// ── Activity Log Exports ─────────────────────────────────────
export const adminExportHistoryQuerySchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  body: z.object({}).strict().optional(),
});

export const adminExportTypeParamSchema = z.object({
  params: z
    .object({
      type: z.enum(adminExportTypes),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  body: z.object({}).strict().optional(),
});

export const adminCsvImportSchema = z.object({
  params: z
    .object({
      type: z.enum(adminImportTypes),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  body: z
    .object({
      csv: z.string().min(1, "CSV content is required").max(1_000_000),
    })
    .strict(),
});

// ── Data / Settings Key-Value ───────────────────────
export const dataKeyValueSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  body: z.object({
    key: z.string().min(1, "Key is required").max(120),
    value: z.string().min(1, "Value is required").max(4000),
  }).strict(),
});

export const dataEmptyRequestSchema = z.object({
  params: z.object({}).strict().optional(),
  query: z.object({}).strict().optional(),
  body: z.object({}).strict().optional(),
});

export const dataBackupParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Backup id must be a valid UUID"),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  body: z.object({}).strict().optional(),
});

// ── System Bulk Settings ────────────────────────────
export const systemSettingsSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z.object({}).strict().optional(),
    body: z
      .object({
        settings: z
          .array(
            z
              .object({
                key: z.string().trim().min(1, "Key is required").max(120),
                value: z.string().min(1, "Value is required").max(4000),
              })
              .strict(),
          )
          .min(1, "At least one setting is required"),
      })
      .strict(),
  })
  .strict();

// ── Study Plan Progress ─────────────────────────────
export const studyPlanProgressSchema = z
  .object({
    params: studentGrowthUuidParamsSchema,
    query: studentGrowthEmptyQuerySchema,
    body: z
      .object({
        progress: z.number().min(0).max(100).optional(),
        status: z.enum(adminStudyPlanStatuses).optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one study plan progress field is required",
      }),
  })
  .strict();

// ── Exams ───────────────────────────────────────────
// ── Report Cards ────────────────────────────────────
const adminExamEmptyParamsSchema = z.object({}).strict().optional();
const adminExamEmptyQuerySchema = z.object({}).strict().optional();
const adminExamEmptyBodySchema = z.object({}).strict().optional();
const adminExamIdParamsSchema = z
  .object({ id: z.string().uuid("Invalid exam ID") })
  .strict();
const adminExamNestedParamsSchema = z
  .object({ examId: z.string().uuid("Invalid exam ID") })
  .strict();
const adminExamResultIdParamsSchema = z
  .object({ id: z.string().uuid("Invalid exam result ID") })
  .strict();
const adminExamListQuerySchema = z
  .object({
    course_id: z.string().uuid("Invalid course ID").optional(),
    status: z.enum(adminExamStatuses).optional(),
    exam_type: z.enum(adminExamTypes).optional(),
  })
  .strict();
const adminExamDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)), {
    message: "Invalid exam date",
  });
const adminExamTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm time format");
const adminExamOptionalTextSchema = (fieldName: string, maxLength = 1000) =>
  z
    .string()
    .trim()
    .max(maxLength, `${fieldName} must be ${maxLength} characters or fewer`)
    .optional();
const adminExamMarksSchema = z.number().finite().positive();
const adminExamPassingMarksSchema = z.number().finite().min(0);

const adminExamBaseBodySchema = z
  .object({
    title: z.string().trim().min(2, "Title is too short").max(180),
    course_id: z.string().uuid("Invalid course ID").optional(),
    exam_type: z.enum(adminExamTypes).optional(),
    date: adminExamDateSchema,
    start_time: adminExamTimeSchema,
    end_time: adminExamTimeSchema,
    room: adminExamOptionalTextSchema("Room", 120),
    max_marks: adminExamMarksSchema.optional(),
    passing_marks: adminExamPassingMarksSchema.optional(),
    instructions: adminExamOptionalTextSchema("Instructions", 4000),
    invigilator_id: z.string().uuid("Invalid invigilator ID").optional(),
    status: z.enum(adminExamStatuses).optional(),
  })
  .strict();

const adminExamCreateBodySchema = adminExamBaseBodySchema
  .refine(
    (body) =>
      body.max_marks === undefined ||
      body.passing_marks === undefined ||
      body.passing_marks <= body.max_marks,
    { message: "Passing marks cannot exceed max marks" },
  );

const adminExamUpdateBodySchema = adminExamBaseBodySchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one exam field is required",
  });

const adminExamResultCreateBodySchema = z
  .object({
    student_id: z.string().uuid("Invalid student ID"),
    marks_obtained: z.number().finite().min(0, "Marks must be non-negative"),
    grade: adminExamOptionalTextSchema("Grade", 40),
    remarks: adminExamOptionalTextSchema("Remarks", 2000),
    status: z.enum(adminExamResultStatuses).optional(),
    publish_status: z.enum(adminExamResultPublishStatuses).optional(),
  })
  .strict();

const adminExamResultUpdateBodySchema = adminExamResultCreateBodySchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one exam result field is required",
  });

export const examListSchema = z
  .object({
    params: adminExamEmptyParamsSchema,
    query: adminExamListQuerySchema,
    body: adminExamEmptyBodySchema,
  })
  .strict();

export const examIdSchema = z
  .object({
    params: adminExamIdParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: adminExamEmptyBodySchema,
  })
  .strict();

export const examNestedIdSchema = z
  .object({
    params: adminExamNestedParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: adminExamEmptyBodySchema,
  })
  .strict();

export const examResultIdSchema = z
  .object({
    params: adminExamResultIdParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: adminExamEmptyBodySchema,
  })
  .strict();

export const examCreateSchema = z
  .object({
    params: adminExamEmptyParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: adminExamCreateBodySchema,
  })
  .strict();

export const examUpdateSchema = z
  .object({
    params: adminExamIdParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: adminExamUpdateBodySchema,
  })
  .strict();

export const examAttendeesCreateSchema = z
  .object({
    params: adminExamNestedParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: z
      .object({
        student_ids: z
          .array(z.string().uuid("Invalid student ID"))
          .min(1, "student_ids array is required"),
      })
      .strict(),
  })
  .strict();

export const examResultCreateSchema = z
  .object({
    params: adminExamNestedParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: adminExamResultCreateBodySchema,
  })
  .strict();

export const examResultUpdateSchema = z
  .object({
    params: adminExamResultIdParamsSchema,
    query: adminExamEmptyQuerySchema,
    body: adminExamResultUpdateBodySchema,
  })
  .strict();

export const examSchema = z.object({ body: adminExamCreateBodySchema });
export const examResultSchema = z.object({
  body: adminExamResultCreateBodySchema,
});

const reportCardEmptyParamsSchema = z.object({}).strict().optional();
const reportCardEmptyQuerySchema = z.object({}).strict().optional();
const reportCardEmptyBodySchema = z.object({}).strict().optional();
const reportCardIdParamsSchema = z
  .object({ id: z.string().uuid("Invalid report card ID") })
  .strict();
const reportCardQuerySchema = z
  .object({
    student_id: z.string().uuid("Invalid student ID").optional(),
    term: z.string().trim().min(1).max(80).optional(),
    academic_year: z.string().trim().min(1).max(40).optional(),
    status: z.enum(adminReportCardStatuses).optional(),
  })
  .strict();
const reportCardBodySchema = z
  .object({
    student_id: z.string().uuid("Invalid student ID"),
    term: z.string().trim().min(1, "Term is required").max(80),
    academic_year: z
      .string()
      .trim()
      .min(1, "Academic year is required")
      .max(40),
    gpa: z.number().finite().min(0).max(5).optional(),
    total_marks: z.number().finite().min(0).optional(),
    percentage: z.number().finite().min(0).max(100).optional(),
    rank: z.number().int().positive().optional(),
    attendance_percentage: z.number().finite().min(0).max(100).optional(),
    remarks: z.string().trim().max(4000).optional(),
    status: z.enum(adminReportCardStatuses).optional(),
  })
  .strict();

export const reportCardListSchema = z
  .object({
    params: reportCardEmptyParamsSchema,
    query: reportCardQuerySchema,
    body: reportCardEmptyBodySchema,
  })
  .strict();

export const reportCardIdSchema = z
  .object({
    params: reportCardIdParamsSchema,
    query: reportCardEmptyQuerySchema,
    body: reportCardEmptyBodySchema,
  })
  .strict();

export const reportCardCreateSchema = z
  .object({
    params: reportCardEmptyParamsSchema,
    query: reportCardEmptyQuerySchema,
    body: reportCardBodySchema,
  })
  .strict();

export const reportCardUpdateSchema = z
  .object({
    params: reportCardIdParamsSchema,
    query: reportCardEmptyQuerySchema,
    body: reportCardBodySchema.partial().refine(
      (body) => Object.keys(body).length > 0,
      { message: "At least one report card field is required" },
    ),
  })
  .strict();

export const reportCardGenerateSchema = z
  .object({
    params: reportCardEmptyParamsSchema,
    query: reportCardEmptyQuerySchema,
    body: z
      .object({
        term: z.string().trim().min(1, "Term is required").max(80),
        academic_year: z
          .string()
          .trim()
          .min(1, "Academic year is required")
          .max(40),
        student_ids: z
          .array(z.string().uuid("Invalid student ID"))
          .min(1)
          .optional(),
      })
      .strict(),
  })
  .strict();

export const reportCardSchema = reportCardCreateSchema;

// ── Visitors ────────────────────────────────────────
const visitorEmptyParams = z.object({}).strict();
const visitorEmptyQuery = z.object({}).strict();
const visitorEmptyBody = z.object({}).strict().optional();
const visitorIdParams = z
  .object({ id: z.string().uuid("Invalid visitor ID") })
  .strict();
const visitorDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid visitor date");
const visitorText = (fieldName: string, maxLength = 200) =>
  z
    .string()
    .trim()
    .max(maxLength, `${fieldName} must be ${maxLength} characters or fewer`)
    .optional();
const visitorEmail = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z.string().trim().email("Invalid visitor email").max(254).optional(),
);
const visitorBody = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name is too short")
      .max(160, "Name must be 160 characters or fewer"),
    phone: visitorText("Phone", 40),
    email: visitorEmail,
    purpose: z.enum(adminVisitorPurposes).optional(),
    visiting_whom: visitorText("Visiting whom", 160),
    id_type: z.enum(adminVisitorIdTypes).optional(),
    id_number: visitorText("ID number", 120),
    badge_number: visitorText("Badge number", 80),
    vehicle_number: visitorText("Vehicle number", 80),
    notes: visitorText("Notes", 1000),
  })
  .strict();
const visitorUpdateBody = visitorBody
  .partial()
  .extend({
    email: visitorEmail.nullable().optional(),
    id_type: z.enum(adminVisitorIdTypes).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one visitor field is required",
  });

export const visitorListSchema = z
  .object({
    params: visitorEmptyParams,
    query: z
      .object({
        status: z.enum(adminVisitorStatuses).optional(),
        date: visitorDate.optional(),
        purpose: z.enum(adminVisitorPurposes).optional(),
      })
      .strict(),
    body: visitorEmptyBody,
  })
  .strict();

export const visitorStatsSchema = z
  .object({
    params: visitorEmptyParams,
    query: visitorEmptyQuery,
    body: visitorEmptyBody,
  })
  .strict();

export const visitorIdSchema = z
  .object({
    params: visitorIdParams,
    query: visitorEmptyQuery,
    body: visitorEmptyBody,
  })
  .strict();

export const visitorCreateSchema = z
  .object({
    params: visitorEmptyParams,
    query: visitorEmptyQuery,
    body: visitorBody,
  })
  .strict();

export const visitorUpdateSchema = z
  .object({
    params: visitorIdParams,
    query: visitorEmptyQuery,
    body: visitorUpdateBody,
  })
  .strict();

export const visitorSchema = visitorCreateSchema;

// ── Substitutions ───────────────────────────────────
const substitutionEmptyParams = z.object({}).strict();
const substitutionEmptyQuery = z.object({}).strict();
const substitutionEmptyBody = z.object({}).strict().optional();
const substitutionIdParams = z
  .object({ id: z.string().uuid("Invalid substitution ID") })
  .strict();
const substitutionDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)), {
    message: "Invalid date format",
  });
const substitutionTime = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM time format");
const substitutionOptionalText = z.string().trim().max(1000).optional();
const substitutionBody = z
  .object({
    original_teacher_id: z.string().uuid("Invalid original teacher ID"),
    substitute_teacher_id: z.string().uuid("Invalid substitute teacher ID"),
    course_id: z.string().uuid("Invalid course ID").optional(),
    date: substitutionDate,
    start_time: substitutionTime,
    end_time: substitutionTime,
    reason: substitutionOptionalText,
    status: z.enum(adminSubstitutionStatuses).optional(),
  })
  .strict();

export const substitutionListSchema = z
  .object({
    params: substitutionEmptyParams,
    query: z
      .object({
        date: substitutionDate.optional(),
        status: z.enum(adminSubstitutionStatuses).optional(),
        original_teacher_id: z
          .string()
          .uuid("Invalid original teacher ID")
          .optional(),
        substitute_teacher_id: z
          .string()
          .uuid("Invalid substitute teacher ID")
          .optional(),
      })
      .strict(),
    body: substitutionEmptyBody,
  })
  .strict();

export const substitutionIdSchema = z
  .object({
    params: substitutionIdParams,
    query: substitutionEmptyQuery,
    body: substitutionEmptyBody,
  })
  .strict();

export const substitutionCreateSchema = z
  .object({
    params: substitutionEmptyParams,
    query: substitutionEmptyQuery,
    body: substitutionBody,
  })
  .strict();

export const substitutionUpdateSchema = z
  .object({
    params: substitutionIdParams,
    query: substitutionEmptyQuery,
    body: substitutionBody
      .partial()
      .extend({
        course_id: z
          .string()
          .uuid("Invalid course ID")
          .nullable()
          .optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one substitution field is required",
      }),
  })
  .strict();

export const substitutionSchema = substitutionCreateSchema;

// ── Fee Structures ──────────────────────────────────
const feeStructureEmptyParamsSchema = z.object({}).strict().optional();
const feeStructureEmptyQuerySchema = z.object({}).strict().optional();
const feeStructureEmptyBodySchema = z.object({}).strict().optional();
const feeStructureIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid fee structure ID"),
  })
  .strict();
const feeStructureOptionalTextSchema = (max: number) =>
  z.string().trim().max(max, "Value is too long").optional();
const feeStructureBodyFields = {
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(adminFeeStructureNameMaxLength, "Name is too long"),
  grade: feeStructureOptionalTextSchema(adminFeeStructureGradeMaxLength),
  amount: z
    .number()
    .min(0, "Amount must be zero or greater")
    .max(adminFeeStructureMaxAmount, "Amount is too large"),
  frequency: z.enum(adminFeeStructureFrequencies).optional(),
  category: z.enum(adminFeeStructureCategories).optional(),
  academic_year: feeStructureOptionalTextSchema(
    adminFeeStructureAcademicYearMaxLength,
  ),
  status: z.enum(adminFeeStructureStatuses).optional(),
} as const;

export const feeStructureListSchema = z
  .object({
    params: feeStructureEmptyParamsSchema,
    query: z
      .object({
        grade: feeStructureOptionalTextSchema(adminFeeStructureGradeMaxLength),
        category: z.enum(adminFeeStructureCategories).optional(),
        academic_year: feeStructureOptionalTextSchema(
          adminFeeStructureAcademicYearMaxLength,
        ),
        status: z.enum(adminFeeStructureStatuses).optional(),
      })
      .strict(),
    body: feeStructureEmptyBodySchema,
  })
  .strict();

export const feeStructureIdSchema = z
  .object({
    params: feeStructureIdParamsSchema,
    query: feeStructureEmptyQuerySchema,
    body: feeStructureEmptyBodySchema,
  })
  .strict();

export const feeStructureCreateSchema = z
  .object({
    params: feeStructureEmptyParamsSchema,
    query: feeStructureEmptyQuerySchema,
    body: z.object(feeStructureBodyFields).strict(),
  })
  .strict();

export const feeStructureUpdateSchema = z
  .object({
    params: feeStructureIdParamsSchema,
    query: feeStructureEmptyQuerySchema,
    body: z
      .object({
        name: feeStructureBodyFields.name.optional(),
        grade: feeStructureBodyFields.grade,
        amount: feeStructureBodyFields.amount.optional(),
        frequency: feeStructureBodyFields.frequency,
        category: feeStructureBodyFields.category,
        academic_year: feeStructureBodyFields.academic_year,
        status: feeStructureBodyFields.status,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one fee structure field is required",
      }),
  })
  .strict();

export const feeStructureSchema = feeStructureCreateSchema;

// ── Timetable ───────────────────────────────────────
const timetableEmptyParamsSchema = z.object({}).strict().optional();
const timetableEmptyQuerySchema = z.object({}).strict().optional();
const timetableEmptyBodySchema = z.object({}).strict().optional();
const timetableIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid timetable slot ID"),
  })
  .strict();
const timetableDayBodySchema = z.union([
  z.enum(adminTimetableDays),
  z.number().int().min(0).max(6),
]);
const timetableDayQuerySchema = z.union([
  z.enum(adminTimetableDays),
  z.string().regex(/^[0-6]$/, "Invalid day of week"),
]);
const timetableTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Use HH:MM time format");
const timetableRoomSchema = z
  .string()
  .trim()
  .max(adminTimetableRoomMaxLength)
  .optional();
const timetableBodyFields = {
  course_id: z.string().uuid("Invalid course ID").optional(),
  teacher_id: z.string().uuid("Invalid teacher ID").optional(),
  room: timetableRoomSchema,
  day_of_week: timetableDayBodySchema,
  period: z.number().int().min(1),
  start_time: timetableTimeSchema,
  end_time: timetableTimeSchema,
} as const;

export const timetableListSchema = z
  .object({
    params: timetableEmptyParamsSchema,
    query: z
      .object({
        day_of_week: timetableDayQuerySchema.optional(),
        teacher_id: z.string().uuid("Invalid teacher ID").optional(),
        room: z.string().trim().max(adminTimetableRoomMaxLength).optional(),
      })
      .strict()
      .optional(),
    body: timetableEmptyBodySchema,
  })
  .strict();

export const timetableGridSchema = z
  .object({
    params: timetableEmptyParamsSchema,
    query: timetableEmptyQuerySchema,
    body: timetableEmptyBodySchema,
  })
  .strict();

export const timetableIdSchema = z
  .object({
    params: timetableIdParamsSchema,
    query: timetableEmptyQuerySchema,
    body: timetableEmptyBodySchema,
  })
  .strict();

export const timetableCreateSchema = z
  .object({
    params: timetableEmptyParamsSchema,
    query: timetableEmptyQuerySchema,
    body: z.object(timetableBodyFields).strict(),
  })
  .strict();

export const timetableUpdateSchema = z
  .object({
    params: timetableIdParamsSchema,
    query: timetableEmptyQuerySchema,
    body: z
      .object({
        course_id: timetableBodyFields.course_id,
        teacher_id: timetableBodyFields.teacher_id,
        room: timetableBodyFields.room,
        day_of_week: timetableDayBodySchema.optional(),
        period: timetableBodyFields.period.optional(),
        start_time: timetableBodyFields.start_time.optional(),
        end_time: timetableBodyFields.end_time.optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one timetable field is required",
      }),
  })
  .strict();

export const timetableSchema = timetableCreateSchema;

// Notifications
const notificationEmptyParamsSchema = z.object({}).strict().optional();
const notificationEmptyQuerySchema = z.object({}).strict().optional();
const notificationEmptyBodySchema = z.object({}).strict().optional();
const notificationIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid notification ID"),
  })
  .strict();

const isSafeNotificationLink = (link: string) => {
  if (link.startsWith("/") && !link.startsWith("//")) {
    return true;
  }

  try {
    const parsed = new URL(link);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const notificationLinkSchema = z
  .string()
  .trim()
  .max(notificationLinkMaxLength)
  .refine(
    (link) => link.length === 0 || isSafeNotificationLink(link),
    "Notification link must be an internal path or http(s) URL",
  )
  .transform((link) => (link.length > 0 ? link : undefined));

export const notificationCreateBodySchema = z
  .object({
    title: z.string().trim().min(1).max(notificationTitleMaxLength),
    message: z.string().trim().min(1).max(notificationMessageMaxLength),
    type: z.enum(notificationTypes).default("info"),
    user_id: z.string().uuid("Invalid notification recipient ID").optional(),
    link: notificationLinkSchema.optional(),
  })
  .strict();

export const notificationListSchema = z
  .object({
    params: notificationEmptyParamsSchema,
    query: notificationEmptyQuerySchema,
    body: notificationEmptyBodySchema,
  })
  .strict();

export const notificationIdParamSchema = z
  .object({
    params: notificationIdParamsSchema,
    query: notificationEmptyQuerySchema,
    body: notificationEmptyBodySchema,
  })
  .strict();

export const notificationReadAllSchema = z
  .object({
    params: notificationEmptyParamsSchema,
    query: notificationEmptyQuerySchema,
    body: notificationEmptyBodySchema,
  })
  .strict();

export const createNotificationSchema = z
  .object({
    params: notificationEmptyParamsSchema,
    query: notificationEmptyQuerySchema,
    body: notificationCreateBodySchema,
  })
  .strict();

// ── Bulk Notifications ──────────────────────────────
const bulkNotificationEmptyParamsSchema = z.object({}).strict().optional();
const bulkNotificationEmptyQuerySchema = z.object({}).strict().optional();
const bulkNotificationEmptyBodySchema = z.object({}).strict().optional();
const bulkNotificationIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid notification ID"),
  })
  .strict();
function isValidBulkNotificationScheduledAt(value: string): boolean {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(
      value,
    );
  if (!match) {
    return false;
  }

  const [, yearValue, monthValue, dayValue, hourValue, minuteValue, secondValue] =
    match;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const date = new Date(Date.UTC(year, month - 1, day));
  const validCalendarDate =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!validCalendarDate) {
    return false;
  }

  if (hourValue !== undefined) {
    const hour = Number(hourValue);
    const minute = Number(minuteValue);
    const second = secondValue === undefined ? 0 : Number(secondValue);
    if (hour > 23 || minute > 59 || second > 59) {
      return false;
    }
  }

  return !Number.isNaN(Date.parse(value));
}
const bulkNotificationScheduledAtSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || isValidBulkNotificationScheduledAt(value),
    {
      message: "Invalid scheduled_at date",
    },
  );

const bulkNotificationBodyFields = {
  title: z
    .string()
    .trim()
    .min(2, "Title is too short")
    .max(bulkNotificationTitleMaxLength),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(bulkNotificationMessageMaxLength),
  channel: z.enum(bulkNotificationChannels).optional(),
  target_audience: z.enum(bulkNotificationAudiences).optional(),
  scheduled_at: bulkNotificationScheduledAtSchema.optional(),
} as const;

export const bulkNotificationSchema = z
  .object({
    params: bulkNotificationEmptyParamsSchema,
    query: bulkNotificationEmptyQuerySchema,
    body: z.object(bulkNotificationBodyFields).strict(),
  })
  .strict();

export const bulkNotificationUpdateSchema = z
  .object({
    params: bulkNotificationIdParamsSchema,
    query: bulkNotificationEmptyQuerySchema,
    body: z
      .object({
        ...bulkNotificationBodyFields,
        title: bulkNotificationBodyFields.title.optional(),
        message: bulkNotificationBodyFields.message.optional(),
        status: z.enum(["draft", "cancelled"]).optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one bulk notification field is required",
      }),
  })
  .strict();

export const bulkNotificationFilterSchema = z
  .object({
    params: bulkNotificationEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(bulkNotificationStatuses).optional(),
        channel: z.enum(bulkNotificationChannels).optional(),
      })
      .strict()
      .optional(),
    body: bulkNotificationEmptyBodySchema,
  })
  .strict();

export const bulkNotificationIdParamSchema = z
  .object({
    params: bulkNotificationIdParamsSchema,
    query: bulkNotificationEmptyQuerySchema,
    body: bulkNotificationEmptyBodySchema,
  })
  .strict();

// ── Hostel ──────────────────────────────────────────
const hostelOptionalTextSchema = z
  .string()
  .trim()
  .max(adminHostelTextMaxLength)
  .optional();

const hostelDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Invalid date format");

const hostelRoomBodySchema = z
  .object({
    building_name: z
      .string()
      .trim()
      .min(1, "Building name is required")
      .max(adminHostelTextMaxLength),
    room_number: z
      .string()
      .trim()
      .min(1, "Room number is required")
      .max(adminHostelTextMaxLength),
    floor: z.number().int().min(0).optional(),
    room_type: z.enum(adminHostelRoomTypes).optional(),
    capacity: z.number().int().min(1).optional(),
    gender: z.enum(adminHostelRoomGenders).optional(),
    amenities: hostelOptionalTextSchema,
    monthly_fee: z.number().min(0).optional(),
    status: z.enum(adminHostelRoomStatuses).optional(),
  })
  .strict();

const hostelRoomUpdateBodySchema = hostelRoomBodySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one room field is required",
  });

export const hostelRoomListSchema = z.object({
  query: z
    .object({
      building_name: z
        .string()
        .trim()
        .min(1)
        .max(adminHostelTextMaxLength)
        .optional(),
      status: z.enum(adminHostelRoomStatuses).optional(),
      gender: z.enum(adminHostelRoomGenders).optional(),
      search: z
        .string()
        .trim()
        .min(1)
        .max(adminHostelSearchMaxLength)
        .optional(),
    })
    .strict(),
});

export const hostelRoomIdSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid room ID"),
    })
    .strict(),
});

export const hostelRoomCreateSchema = z.object({
  body: hostelRoomBodySchema,
});

export const hostelRoomUpdateSchema = z.object({
  params: hostelRoomIdSchema.shape.params,
  body: hostelRoomUpdateBodySchema,
});

export const hostelAllocationListSchema = z.object({
  query: z
    .object({
      room_id: z.string().uuid("Invalid room ID").optional(),
      student_id: z.string().uuid("Invalid student ID").optional(),
      status: z.enum(adminHostelAllocationStatuses).optional(),
    })
    .strict(),
});

export const hostelAllocationCreateSchema = z.object({
  body: z
    .object({
      room_id: z.string().uuid("Invalid room ID"),
      student_id: z.string().uuid("Invalid student ID"),
      bed_number: hostelOptionalTextSchema,
      check_in: hostelDateSchema,
      meal_plan: z.enum(adminHostelMealPlans).optional(),
    })
    .strict(),
});

export const hostelAllocationVacateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid allocation ID"),
    })
    .strict(),
  query: z.object({}).strict().optional(),
  body: z.object({}).strict().optional(),
});

export const hostelStatsSchema = z.object({
  query: z.object({}).strict(),
});

// ── Custom Forms ────────────────────────────────────
type JsonPrimitive = string | number | boolean | null;
type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

const jsonPrimitiveSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    jsonPrimitiveSchema,
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ]),
);

const jsonStringMatching = (schema: z.ZodType<JsonValue>, label: string) =>
  z.string().superRefine((value, ctx) => {
    let parsed: JsonValue;
    try {
      parsed = jsonValueSchema.parse(JSON.parse(value));
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          error instanceof Error
            ? `${label} must be valid JSON: ${error.message}`
            : `${label} must be valid JSON`,
      });
      return;
    }

    const result = schema.safeParse(parsed);
    if (!result.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${label} must match the expected structure`,
      });
    }
  });

const customFormEmptyParamsSchema = z.object({}).strict().optional();
const customFormEmptyQuerySchema = z.object({}).strict().optional();
const customFormEmptyBodySchema = z.object({}).strict().optional();
const customFormIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid custom form ID"),
  })
  .strict();

const customFormOptionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const customFormOptionSchema = z.union([
  z.string().trim().min(1).max(adminCustomFormOptionMaxLength),
  z
    .object({
      label: z.string().trim().min(1).max(adminCustomFormOptionMaxLength),
      value: jsonPrimitiveSchema,
    })
    .strict(),
]);

const customFormFieldSchema = z
  .object({
    id: customFormOptionalTextSchema(120),
    name: customFormOptionalTextSchema(120),
    label: z
      .string()
      .trim()
      .min(1, "Field label is required")
      .max(adminCustomFormFieldLabelMaxLength),
    type: z.enum(adminCustomFormFieldTypes),
    required: z.boolean().optional(),
    placeholder: customFormOptionalTextSchema(
      adminCustomFormFieldPlaceholderMaxLength,
    ),
    help_text: customFormOptionalTextSchema(
      adminCustomFormFieldHelpTextMaxLength,
    ),
    options: z
      .array(customFormOptionSchema)
      .max(adminCustomFormMaxOptions)
      .optional(),
    validation: z.record(jsonValueSchema).optional(),
    metadata: z.record(jsonValueSchema).optional(),
  })
  .strict()
  .superRefine((field, ctx) => {
    if (
      ["select", "radio", "checkbox"].includes(field.type) &&
      (!field.options || field.options.length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Choice fields require at least one option",
      });
    }
  });

export const customFormFieldsSchema = z
  .array(customFormFieldSchema)
  .min(1, "At least one form field is required")
  .max(adminCustomFormMaxFields);

const customFormAnswerValueSchema = z.union([
  jsonPrimitiveSchema,
  z.array(jsonPrimitiveSchema).max(adminCustomFormMaxOptions),
]);

export const customFormAnswersObjectSchema = z
  .record(customFormAnswerValueSchema)
  .refine(
    (answers) =>
      Object.keys(answers).every((fieldKey) => fieldKey.trim().length > 0),
    { message: "Answer field keys cannot be empty" },
  );

const customFormActiveSchema = z.union([
  z.boolean(),
  z.literal(0),
  z.literal(1),
]);

const customFormDateSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Invalid date format",
    })
    .optional(),
);

const customFormBodyFields = {
  title: z
    .string()
    .trim()
    .min(2, "Title is too short")
    .max(adminCustomFormTitleMaxLength),
  description: customFormOptionalTextSchema(adminCustomFormDescriptionMaxLength),
  form_type: z.enum(adminCustomFormTypes).optional(),
  fields: z.union([
    customFormFieldsSchema,
    jsonStringMatching(customFormFieldsSchema, "fields"),
  ]),
  target_audience: z.enum(adminCustomFormAudiences).optional(),
  is_active: customFormActiveSchema.optional(),
  starts_at: customFormDateSchema,
  ends_at: customFormDateSchema,
} satisfies Record<string, z.ZodTypeAny>;

export const customFormListSchema = z
  .object({
    params: customFormEmptyParamsSchema,
    query: z
      .object({
        form_type: z.enum(adminCustomFormTypes).optional(),
        is_active: z.coerce.boolean().optional(),
      })
      .strict(),
    body: customFormEmptyBodySchema,
  })
  .strict();

export const customFormIdSchema = z
  .object({
    params: customFormIdParamsSchema,
    query: customFormEmptyQuerySchema,
    body: customFormEmptyBodySchema,
  })
  .strict();

export const customFormSchema = z
  .object({
    params: customFormEmptyParamsSchema,
    query: customFormEmptyQuerySchema,
    body: z.object(customFormBodyFields).strict(),
  })
  .strict();

export const customFormUpdateSchema = z
  .object({
    params: customFormIdParamsSchema,
    query: customFormEmptyQuerySchema,
    body: z
      .object({
        title: customFormBodyFields.title.optional(),
        description: customFormBodyFields.description,
        form_type: customFormBodyFields.form_type,
        fields: customFormBodyFields.fields.optional(),
        target_audience: customFormBodyFields.target_audience,
        is_active: customFormBodyFields.is_active,
        starts_at: customFormBodyFields.starts_at,
        ends_at: customFormBodyFields.ends_at,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one custom form field is required",
      }),
  })
  .strict();

const customFormResponseBodySchema = z
  .object({
    answers: z.union([
      customFormAnswersObjectSchema,
      jsonStringMatching(customFormAnswersObjectSchema, "answers"),
    ]),
    respondent_name: customFormOptionalTextSchema(160),
    respondent_email: z
      .union([z.string().trim().email().max(254), z.literal("")])
      .optional(),
  })
  .strict();

export const customFormResponseSchema = z
  .object({
    params: customFormEmptyParamsSchema,
    query: customFormEmptyQuerySchema,
    body: customFormResponseBodySchema,
  })
  .strict();

export const customFormResponseRouteSchema = z
  .object({
    params: customFormIdParamsSchema,
    query: customFormEmptyQuerySchema,
    body: customFormResponseBodySchema,
  })
  .strict();

// ── Alumni ──────────────────────────────────────────
const alumniEmptyParamsSchema = z.object({}).strict().optional();
const alumniEmptyQuerySchema = z.object({}).strict().optional();
const alumniEmptyBodySchema = z.object({}).strict().optional();
const alumniIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid alumni ID"),
  })
  .strict();
const alumniOptionalTextSchema = (max: number) =>
  z.string().trim().max(max, "Value is too long").optional();
const alumniEmailSchema = z
  .union([
    z
      .string()
      .trim()
      .email("Invalid email address")
      .max(adminAlumniEmailMaxLength),
    z.literal(""),
  ])
  .optional();
const alumniLinkedInSchema = z
  .union([
    z
      .string()
      .trim()
      .url("Invalid LinkedIn URL")
      .max(adminAlumniUrlMaxLength),
    z.literal(""),
  ])
  .optional();
const alumniGraduationYearSchema = z
  .number()
  .int()
  .min(adminAlumniGraduationYearMin)
  .max(adminAlumniGraduationYearMax);
const alumniDateSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Invalid date format",
  });
const alumniBodyFields = {
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(adminAlumniNameMaxLength),
  email: alumniEmailSchema,
  phone: alumniOptionalTextSchema(adminAlumniTextMaxLength),
  graduation_year: alumniGraduationYearSchema,
  degree: alumniOptionalTextSchema(adminAlumniTextMaxLength),
  department: alumniOptionalTextSchema(adminAlumniTextMaxLength),
  current_company: alumniOptionalTextSchema(adminAlumniTextMaxLength),
  current_position: alumniOptionalTextSchema(adminAlumniTextMaxLength),
  location: alumniOptionalTextSchema(adminAlumniTextMaxLength),
  linkedin_url: alumniLinkedInSchema,
  engagement_level: z.enum(adminAlumniEngagementLevels).optional(),
  notes: alumniOptionalTextSchema(adminAlumniNotesMaxLength),
} as const;

export const alumniListSchema = z
  .object({
    params: alumniEmptyParamsSchema,
    query: z
      .object({
        graduation_year: z.coerce
          .number()
          .int()
          .min(adminAlumniGraduationYearMin)
          .max(adminAlumniGraduationYearMax)
          .optional(),
        engagement_level: z.enum(adminAlumniEngagementLevels).optional(),
        department: z.string().trim().max(adminAlumniTextMaxLength).optional(),
      })
      .strict(),
    body: alumniEmptyBodySchema,
  })
  .strict();

export const alumniStatsSchema = z
  .object({
    params: alumniEmptyParamsSchema,
    query: alumniEmptyQuerySchema,
    body: alumniEmptyBodySchema,
  })
  .strict();

export const alumniIdSchema = z
  .object({
    params: alumniIdParamsSchema,
    query: alumniEmptyQuerySchema,
    body: alumniEmptyBodySchema,
  })
  .strict();

export const alumniCreateSchema = z
  .object({
    params: alumniEmptyParamsSchema,
    query: alumniEmptyQuerySchema,
    body: z.object(alumniBodyFields).strict(),
  })
  .strict();

export const alumniUpdateSchema = z
  .object({
    params: alumniIdParamsSchema,
    query: alumniEmptyQuerySchema,
    body: z
      .object({
        name: alumniBodyFields.name.optional(),
        email: alumniBodyFields.email,
        phone: alumniBodyFields.phone,
        graduation_year: alumniBodyFields.graduation_year.optional(),
        degree: alumniBodyFields.degree,
        department: alumniBodyFields.department,
        current_company: alumniBodyFields.current_company,
        current_position: alumniBodyFields.current_position,
        location: alumniBodyFields.location,
        linkedin_url: alumniBodyFields.linkedin_url,
        engagement_level: alumniBodyFields.engagement_level,
        notes: alumniBodyFields.notes,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one alumni field is required",
      }),
  })
  .strict();

export const alumniDonationCreateSchema = z
  .object({
    params: alumniIdParamsSchema,
    query: alumniEmptyQuerySchema,
    body: z
      .object({
        amount: z.number().positive("Amount must be positive"),
        purpose: alumniOptionalTextSchema(adminAlumniPurposeMaxLength),
        date: alumniDateSchema,
        payment_method: z.enum(adminAlumniPaymentMethods).optional(),
        receipt_number: alumniOptionalTextSchema(adminAlumniReceiptMaxLength),
        status: z.enum(adminAlumniDonationStatuses).optional(),
      })
      .strict(),
  })
  .strict();

export const alumniDonationListSchema = alumniIdSchema;
export const alumniSchema = alumniCreateSchema;
export const alumniDonationSchema = alumniDonationCreateSchema;

// ── ID Cards ────────────────────────────────────────
const idCardEmptyParamsSchema = z.object({}).strict().optional();
const idCardEmptyQuerySchema = z.object({}).strict().optional();
const idCardEmptyBodySchema = z.object({}).strict().optional();

const idCardIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid ID card ID"),
  })
  .strict();

const idCardDateSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Invalid date format",
  });

const idCardOptionalTextSchema = (maxLength: number) =>
  z.string().trim().max(maxLength).optional();

const idCardWritableFields = {
  class_name: idCardOptionalTextSchema(adminIdCardClassNameMaxLength),
  photo_url: idCardOptionalTextSchema(adminIdCardPhotoUrlMaxLength),
  issue_date: idCardDateSchema.optional(),
  expiry_date: idCardDateSchema.optional(),
  status: z.enum(adminIdCardStatuses).optional(),
};

export const idCardListSchema = z
  .object({
    params: idCardEmptyParamsSchema,
    body: idCardEmptyBodySchema,
    query: z
      .object({
        status: z.enum(adminIdCardStatuses).optional(),
        class_name: idCardOptionalTextSchema(adminIdCardClassNameMaxLength),
        search: idCardOptionalTextSchema(adminIdCardSearchMaxLength),
      })
      .strict()
      .optional(),
  })
  .strict();

export const idCardIdSchema = z
  .object({
    params: idCardIdParamsSchema,
    body: idCardEmptyBodySchema,
    query: idCardEmptyQuerySchema,
  })
  .strict();

export const idCardSchema = z
  .object({
    params: idCardEmptyParamsSchema,
    query: idCardEmptyQuerySchema,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        ...idCardWritableFields,
      })
      .strict(),
  })
  .strict();

export const idCardUpdateSchema = z
  .object({
    params: idCardIdParamsSchema,
    query: idCardEmptyQuerySchema,
    body: z
      .object(idCardWritableFields)
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one ID card field is required",
      }),
  })
  .strict();

export const idCardBatchSchema = z
  .object({
    params: idCardEmptyParamsSchema,
    query: idCardEmptyQuerySchema,
    body: z
      .object({
        student_ids: z
          .array(z.string().uuid("Invalid student ID"))
          .max(adminIdCardBatchMaxStudents)
          .optional(),
        issue_date: idCardDateSchema.optional(),
        expiry_date: idCardDateSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

// ── Assets ──────────────────────────────────────────
const assetEmptyParamsSchema = z.object({}).strict().optional();
const assetEmptyQuerySchema = z.object({}).strict().optional();
const assetEmptyBodySchema = z.object({}).strict().optional();
const assetIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid asset ID"),
  })
  .strict();
const assetDateSchema = z
  .union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD"),
    z.literal(""),
  ])
  .optional();
const assetOptionalTextSchema = (max = adminAssetTextMaxLength) =>
  z.string().trim().max(max).optional();
const assetBodyFields = {
  asset_tag: assetOptionalTextSchema(80),
  brand: assetOptionalTextSchema(120),
  model: assetOptionalTextSchema(120),
  serial_number: assetOptionalTextSchema(160),
  purchase_date: assetDateSchema,
  purchase_cost: z.coerce.number().min(0).optional(),
  warranty_expiry: assetDateSchema,
  condition: z.enum(adminAssetConditions).optional(),
  location: assetOptionalTextSchema(200),
  status: z.enum(adminAssetStatuses).optional(),
  notes: assetOptionalTextSchema(adminAssetNotesMaxLength),
} as const;

export const assetListSchema = z
  .object({
    params: assetEmptyParamsSchema,
    query: z
      .object({
        category: z.enum(adminAssetCategories).optional(),
        status: z.enum(adminAssetStatuses).optional(),
        condition: z.enum(adminAssetConditions).optional(),
        search: z.string().trim().min(1).max(100).optional(),
      })
      .strict()
      .optional(),
    body: assetEmptyBodySchema,
  })
  .strict();

export const assetIdSchema = z
  .object({
    params: assetIdParamsSchema,
    query: assetEmptyQuerySchema,
    body: assetEmptyBodySchema,
  })
  .strict();

export const assetStatsSchema = z
  .object({
    params: assetEmptyParamsSchema,
    query: assetEmptyQuerySchema,
    body: assetEmptyBodySchema,
  })
  .strict();

export const assetSchema = z
  .object({
    params: assetEmptyParamsSchema,
    query: assetEmptyQuerySchema,
    body: z
      .object({
        name: z.string().trim().min(2, "Name is too short").max(160),
        category: z.enum(adminAssetCategories),
        ...assetBodyFields,
      })
      .strict(),
  })
  .strict();

export const assetUpdateSchema = z
  .object({
    params: assetIdParamsSchema,
    query: assetEmptyQuerySchema,
    body: z
      .object({
        name: z.string().trim().min(2, "Name is too short").max(160).optional(),
        category: z.enum(adminAssetCategories).optional(),
        ...assetBodyFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one asset field is required",
      }),
  })
  .strict();

export const assetAssignSchema = z
  .object({
    params: assetIdParamsSchema,
    query: assetEmptyQuerySchema,
    body: z
      .object({
        assigned_to: z.string().uuid("Invalid user ID"),
        assigned_to_name: z.string().trim().min(1, "Name is required").max(160),
        location: assetOptionalTextSchema(200),
      })
      .strict(),
  })
  .strict();

// ── Academic Years ──────────────────────────────────
const academicYearEmptyParamsSchema = z.object({}).strict().optional();
const academicYearEmptyQuerySchema = z.object({}).strict().optional();
const academicYearEmptyBodySchema = z.object({}).strict().optional();
const academicYearIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid academic year ID"),
  })
  .strict();
const academicYearDateValueSchema = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), { message });
const academicYearCurrentValueSchema = z
  .union([z.boolean(), z.number().int().min(0).max(1)])
  .optional();
const academicYearBodyFields = {
  name: z
    .string()
    .trim()
    .min(2, "Name is too short")
    .max(adminAcademicYearNameMaxLength, "Name is too long"),
  start_date: academicYearDateValueSchema("Invalid start date"),
  end_date: academicYearDateValueSchema("Invalid end date"),
  is_current: academicYearCurrentValueSchema,
  status: z.enum(adminAcademicYearStatuses).optional(),
} as const;

function academicYearDatesAreOrdered(body: {
  start_date?: string;
  end_date?: string;
}) {
  if (!body.start_date || !body.end_date) {
    return true;
  }
  return Date.parse(body.end_date) >= Date.parse(body.start_date);
}

export const academicYearListSchema = z
  .object({
    params: academicYearEmptyParamsSchema,
    query: academicYearEmptyQuerySchema,
    body: academicYearEmptyBodySchema,
  })
  .strict();

export const academicYearCurrentSchema = academicYearListSchema;

export const academicYearIdSchema = z
  .object({
    params: academicYearIdParamsSchema,
    query: academicYearEmptyQuerySchema,
    body: academicYearEmptyBodySchema,
  })
  .strict();

export const academicYearCreateSchema = z
  .object({
    params: academicYearEmptyParamsSchema,
    query: academicYearEmptyQuerySchema,
    body: z
      .object(academicYearBodyFields)
      .strict()
      .refine(academicYearDatesAreOrdered, {
        message: "End date must be on or after start date",
      }),
  })
  .strict();

export const academicYearUpdateSchema = z
  .object({
    params: academicYearIdParamsSchema,
    query: academicYearEmptyQuerySchema,
    body: z
      .object({
        name: academicYearBodyFields.name.optional(),
        start_date: academicYearBodyFields.start_date.optional(),
        end_date: academicYearBodyFields.end_date.optional(),
        is_current: academicYearBodyFields.is_current,
        status: academicYearBodyFields.status,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one academic year field is required",
      })
      .refine(academicYearDatesAreOrdered, {
        message: "End date must be on or after start date",
      }),
  })
  .strict();

export const academicYearRolloverSchema = z
  .object({
    params: academicYearEmptyParamsSchema,
    query: academicYearEmptyQuerySchema,
    body: z
      .object({
        from_year_id: z.string().uuid("Invalid source year ID"),
        to_year_id: z.string().uuid("Invalid target year ID"),
        action: z.enum(adminAcademicYearRolloverActions).optional(),
      })
      .strict(),
  })
  .strict();

export const academicYearRolloverLogsSchema = academicYearListSchema;
export const academicYearSchema = academicYearCreateSchema;

// ── Discipline ──────────────────────────────────────
export const disciplineSchema = z.object({
  body: z.object({
    student_id: z.string().uuid("Invalid student ID"),
    incident_type: z
      .enum(["behavioral", "academic", "attendance", "other"])
      .optional(),
    category: z.enum(["minor", "moderate", "major", "severe"]).optional(),
    title: z.string().min(2, "Title is too short"),
    description: z.string().optional(),
    action_taken: z.string().optional(),
    reported_by: z.string().optional(),
    date: z.string().optional(),
    parent_notified: z.boolean().optional(),
    status: z.enum(["open", "resolved", "escalated"]).optional(),
  }),
});

const adminDisciplineEmptyParams = z.object({}).strict();
const adminDisciplineEmptyQuery = z.object({}).strict();
const adminDisciplineEmptyBody = z.object({}).strict().optional();
const adminDisciplineIdParams = z
  .object({ id: z.string().uuid("Invalid discipline record ID") })
  .strict();
const adminDisciplineDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)), {
    message: "Invalid discipline date",
  });
const adminDisciplineOptionalText = (fieldName: string, maxLength = 2000) =>
  z
    .string()
    .trim()
    .max(maxLength, `${fieldName} must be ${maxLength} characters or fewer`)
    .optional();
const adminDisciplineBody = z
  .object({
    student_id: z.string().uuid("Invalid student ID"),
    incident_type: z.enum(adminDisciplineIncidentTypes).optional(),
    category: z.enum(adminDisciplineCategories).optional(),
    title: z
      .string()
      .trim()
      .min(2, "Title is too short")
      .max(240, "Title must be 240 characters or fewer"),
    description: adminDisciplineOptionalText("Description"),
    action_taken: adminDisciplineOptionalText("Action taken"),
    reported_by: z.string().uuid("Invalid reporter ID").optional(),
    date: adminDisciplineDate.optional(),
    parent_notified: z.boolean().optional(),
    status: z.enum(adminDisciplineStatuses).optional(),
  })
  .strict();

export const adminDisciplineListSchema = z
  .object({
    params: adminDisciplineEmptyParams,
    query: z
      .object({
        student_id: z.string().uuid("Invalid student ID").optional(),
        category: z.enum(adminDisciplineCategories).optional(),
        status: z.enum(adminDisciplineStatuses).optional(),
        incident_type: z.enum(adminDisciplineIncidentTypes).optional(),
      })
      .strict(),
    body: adminDisciplineEmptyBody,
  })
  .strict();

export const adminDisciplineStatsSchema = z
  .object({
    params: adminDisciplineEmptyParams,
    query: adminDisciplineEmptyQuery,
    body: adminDisciplineEmptyBody,
  })
  .strict();

export const adminDisciplineIdSchema = z
  .object({
    params: adminDisciplineIdParams,
    query: adminDisciplineEmptyQuery,
    body: adminDisciplineEmptyBody,
  })
  .strict();

export const adminDisciplineCreateSchema = z
  .object({
    params: adminDisciplineEmptyParams,
    query: adminDisciplineEmptyQuery,
    body: adminDisciplineBody,
  })
  .strict();

export const adminDisciplineUpdateSchema = z
  .object({
    params: adminDisciplineIdParams,
    query: adminDisciplineEmptyQuery,
    body: adminDisciplineBody
      .partial()
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one discipline field is required",
      }),
  })
  .strict();

// ── Events ──────────────────────────────────────────
const eventEmptyParamsSchema = z.object({}).strict().optional();
const eventEmptyQuerySchema = z.object({}).strict().optional();
const eventEmptyBodySchema = z.object({}).strict().optional();
const eventUuidParamsSchema = z
  .object({
    id: z.string().uuid("Invalid event ID"),
  })
  .strict();

const eventDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid date");

const eventOptionalTextSchema = (maxLength: number) =>
  z.string().trim().max(maxLength).optional();

const eventOptionalTimeSchema = z
  .union([
    z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm"),
    z.literal(""),
  ])
  .optional();

const eventOptionalDateSchema = z.union([eventDateSchema, z.literal("")]).optional();

const eventBooleanQuerySchema = z.preprocess((value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}, z.boolean());

const eventBodyFields = {
  description: eventOptionalTextSchema(1000),
  event_type: z.enum(adminEventTypes).optional(),
  start_time: eventOptionalTimeSchema,
  end_date: eventOptionalDateSchema,
  end_time: eventOptionalTimeSchema,
  location: eventOptionalTextSchema(255),
  organizer_id: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? ""
        : value,
    z.union([z.string().uuid("Invalid organizer ID"), z.literal("")]).optional(),
  ),
  target_audience: z.enum(adminEventTargetAudiences).optional(),
  is_holiday: z.boolean().optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex value")
    .optional(),
} as const;

export const eventListSchema = z
  .object({
    params: eventEmptyParamsSchema,
    query: z
      .object({
        event_type: z.enum(adminEventTypes).optional(),
        month: z.coerce.number().int().min(1).max(12).optional(),
        year: z.coerce.number().int().min(1900).max(9999).optional(),
        is_holiday: eventBooleanQuerySchema.optional(),
      })
      .strict()
      .optional(),
    body: eventEmptyBodySchema,
  })
  .strict()
  .refine((value) => !value.query?.month || value.query.year !== undefined, {
    message: "Event year is required when filtering by month",
    path: ["query", "year"],
  });

export const eventIdSchema = z
  .object({
    params: eventUuidParamsSchema,
    query: eventEmptyQuerySchema,
    body: eventEmptyBodySchema,
  })
  .strict();

export const eventCreateSchema = z
  .object({
    params: eventEmptyParamsSchema,
    query: eventEmptyQuerySchema,
    body: z
      .object({
        title: z.string().trim().min(2, "Title is too short").max(200),
        ...eventBodyFields,
        start_date: eventDateSchema,
      })
      .strict(),
  })
  .strict();

export const eventUpdateSchema = z
  .object({
    params: eventUuidParamsSchema,
    query: eventEmptyQuerySchema,
    body: z
      .object({
        title: z
          .string()
          .trim()
          .min(2, "Title is too short")
          .max(200)
          .optional(),
        ...eventBodyFields,
        start_date: eventDateSchema.optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one event field is required",
      }),
  })
  .strict();

export const eventUpcomingSchema = z
  .object({
    params: eventEmptyParamsSchema,
    query: eventEmptyQuerySchema,
    body: eventEmptyBodySchema,
  })
  .strict();

export const eventSchema = eventCreateSchema;

// ── Library ─────────────────────────────────────────
const libraryEmptyParamsSchema = z.object({}).strict().optional();
const libraryEmptyQuerySchema = z.object({}).strict().optional();
const libraryEmptyBodySchema = z.object({}).strict().optional();
const libraryIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid library ID"),
  })
  .strict();
const libraryDateSchema = z
  .union([
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD"),
    z.literal(""),
  ])
  .optional();
const libraryOptionalTextSchema = (max = adminLibraryTextMaxLength) =>
  z.string().trim().max(max).optional();

const libraryBookBodyFields = {
  isbn: libraryOptionalTextSchema(40),
  category: libraryOptionalTextSchema(100),
  publisher: libraryOptionalTextSchema(160),
  year_published: z.coerce
    .number()
    .int()
    .min(1400)
    .max(new Date().getFullYear() + 2)
    .optional(),
  total_copies: z.coerce.number().int().min(1).optional(),
  available_copies: z.coerce.number().int().min(0).optional(),
  location: libraryOptionalTextSchema(160),
  status: z.enum(adminLibraryBookStatuses).optional(),
} as const;

const libraryBookCopyRange = (body: {
  total_copies?: number;
  available_copies?: number;
}) =>
  body.available_copies === undefined ||
  body.total_copies === undefined ||
  body.available_copies <= body.total_copies;

export const libraryBookListSchema = z
  .object({
    params: libraryEmptyParamsSchema,
    query: z
      .object({
        category: z
          .string()
          .trim()
          .min(1)
          .max(adminLibraryTextMaxLength)
          .optional(),
        status: z.enum(adminLibraryBookStatuses).optional(),
        search: z
          .string()
          .trim()
          .min(1)
          .max(adminLibrarySearchMaxLength)
          .optional(),
      })
      .strict()
      .optional(),
    body: libraryEmptyBodySchema,
  })
  .strict();

export const libraryBookIdSchema = z
  .object({
    params: libraryIdParamsSchema,
    query: libraryEmptyQuerySchema,
    body: libraryEmptyBodySchema,
  })
  .strict();

export const libraryBookSchema = z
  .object({
    params: libraryEmptyParamsSchema,
    query: libraryEmptyQuerySchema,
    body: z
      .object({
        title: z.string().trim().min(2, "Title is too short").max(200),
        author: z.string().trim().min(2, "Author is too short").max(160),
        ...libraryBookBodyFields,
      })
      .strict()
      .refine(libraryBookCopyRange, {
        message: "Available copies cannot exceed total copies",
        path: ["available_copies"],
      }),
  })
  .strict();

export const libraryBookUpdateSchema = z
  .object({
    params: libraryIdParamsSchema,
    query: libraryEmptyQuerySchema,
    body: z
      .object({
        title: z.string().trim().min(2, "Title is too short").max(200).optional(),
        author: z
          .string()
          .trim()
          .min(2, "Author is too short")
          .max(160)
          .optional(),
        ...libraryBookBodyFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one library book field is required",
      })
      .refine(libraryBookCopyRange, {
        message: "Available copies cannot exceed total copies",
        path: ["available_copies"],
      }),
  })
  .strict();

export const libraryTransactionListSchema = z
  .object({
    params: libraryEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminLibraryTransactionStatuses).optional(),
        borrower_id: z.string().uuid("Invalid borrower ID").optional(),
        borrower_type: z.enum(adminLibraryBorrowerTypes).optional(),
        search: z
          .string()
          .trim()
          .min(1)
          .max(adminLibrarySearchMaxLength)
          .optional(),
      })
      .strict()
      .optional(),
    body: libraryEmptyBodySchema,
  })
  .strict();

export const libraryIssueSchema = z
  .object({
    params: libraryEmptyParamsSchema,
    query: libraryEmptyQuerySchema,
    body: z
      .object({
        book_id: z.string().uuid("Invalid book ID"),
        borrower_id: z.string().uuid("Invalid borrower ID"),
        borrower_type: z.enum(adminLibraryBorrowerTypes).optional(),
        due_date: libraryDateSchema,
      })
      .strict(),
  })
  .strict();

export const libraryTransactionReturnSchema = z
  .object({
    params: libraryIdParamsSchema,
    query: libraryEmptyQuerySchema,
    body: libraryEmptyBodySchema,
  })
  .strict();

export const libraryStatsSchema = z
  .object({
    params: libraryEmptyParamsSchema,
    query: libraryEmptyQuerySchema,
    body: libraryEmptyBodySchema,
  })
  .strict();

// ── Certificate Templates ───────────────────────────
export const certificateTemplateSchema = certificateTemplateCreateSchema;

// ── Appearance Settings ─────────────────────────────
const appearanceEmptyParamsSchema = z.object({}).strict();
const appearanceEmptyQuerySchema = z.object({}).strict();
const appearanceEmptyBodySchema = z.object({}).strict().optional();
const appearanceValueSchema = z.string().max(10000);

export const appearanceReadSchema = z
  .object({
    params: appearanceEmptyParamsSchema,
    query: appearanceEmptyQuerySchema,
    body: appearanceEmptyBodySchema,
  })
  .strict();

export const appearanceSchema = z
  .object({
    params: appearanceEmptyParamsSchema,
    query: appearanceEmptyQuerySchema,
    body: z
      .record(z.enum(appearanceSettingKeys), appearanceValueSchema)
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one appearance setting is required",
      }),
  })
  .strict();

export const appearanceAssetUploadSchema = z
  .object({
    params: appearanceEmptyParamsSchema,
    query: appearanceEmptyQuerySchema,
    body: appearanceEmptyBodySchema,
  })
  .strict();

export const appearanceDeleteLogoSchema = appearanceReadSchema;

export const appearanceExportSchema = appearanceReadSchema;

export const appearanceImportSchema = z
  .object({
    params: appearanceEmptyParamsSchema,
    query: appearanceEmptyQuerySchema,
    body: z
      .record(z.enum(appearanceThemeImportKeys), appearanceValueSchema)
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one theme setting is required",
      }),
  })
  .strict();

export const appearanceResetSchema = appearanceReadSchema;

// ── User Preferences ────────────────────────────────
export const preferencesSchema = z.object({
  body: z.object({
    notifications: z.boolean().optional(),
    compact_mode: z.boolean().optional(),
    theme: z.enum(["light", "dark", "system"]).optional(),
  }),
});

// ── Admin: At-Risk ──────────────────────────────────
const emptyRouteParams = z.object({}).strict();
const emptyRouteQuery = z.object({}).strict();
const emptyRouteBody = z.object({}).strict().optional();
const routeIdParams = z
  .object({ id: z.string().uuid("Invalid record ID") })
  .strict();
const studentIdParams = z
  .object({ studentId: z.string().uuid("Invalid student ID") })
  .strict();

export const atRiskListSchema = z
  .object({
    params: emptyRouteParams,
    query: z
      .object({
        status: z.enum(adminAtRiskStatuses).optional(),
        risk_level: z.enum(adminAtRiskLevels).optional(),
      })
      .strict(),
    body: emptyRouteBody,
  })
  .strict();

export const atRiskStatsSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

export const atRiskStudentSchema = z
  .object({
    params: studentIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

export const atRiskCreateSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        risk_level: z.enum(adminAtRiskLevels),
        factors: z.array(z.string().trim().min(1)).max(25).optional(),
        notes: z.string().max(2000).optional(),
      })
      .strict(),
  })
  .strict();

export const atRiskUpdateSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: z
      .object({
        status: z.enum(adminAtRiskStatuses).optional(),
        risk_level: z.enum(adminAtRiskLevels).optional(),
        notes: z.string().max(2000).optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one at-risk field is required",
      }),
  })
  .strict();

// ── Admin: Compliance ───────────────────────────────
export const complianceListSchema = z
  .object({
    params: emptyRouteParams,
    query: z
      .object({
        report_type: z.enum(adminComplianceReportTypes).optional(),
        status: z.enum(adminComplianceReportStatuses).optional(),
      })
      .strict(),
    body: emptyRouteBody,
  })
  .strict();

export const complianceReportTypesSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

export const complianceGenerateSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: z
      .object({
        report_type: z.enum(adminComplianceReportTypes),
        report_year: z
          .string()
          .regex(/^\d{4}$/, "report_year must be a 4-digit year"),
        notes: z.string().trim().max(2000).optional(),
      })
      .strict(),
  })
  .strict();

export const complianceSubmitSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

// ── Admin: Enrollment Funnel ────────────────────────
const enrollmentFunnelEmptyParamsSchema = z.object({}).strict().optional();
const enrollmentFunnelEmptyQuerySchema = z.object({}).strict().optional();
const enrollmentFunnelEmptyBodySchema = z.object({}).strict().optional();
const enrollmentLeadIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid lead ID"),
  })
  .strict();
const enrollmentLeadOptionalTextSchema = (maxLength: number) =>
  z.string().trim().max(maxLength, "Value is too long").optional();
const enrollmentLeadOptionalEmailSchema = z
  .string()
  .trim()
  .email("Invalid email")
  .optional()
  .or(z.literal(""));

const enrollmentLeadCreateBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(adminEnrollmentLeadNameMaxLength, "Name is too long"),
    email: enrollmentLeadOptionalEmailSchema,
    phone: enrollmentLeadOptionalTextSchema(adminEnrollmentLeadTextMaxLength),
    grade_level: enrollmentLeadOptionalTextSchema(
      adminEnrollmentLeadTextMaxLength,
    ),
    source: z.enum(adminEnrollmentLeadSources).optional(),
    stage: z.enum(adminEnrollmentLeadStages).optional(),
    notes: enrollmentLeadOptionalTextSchema(adminEnrollmentLeadNotesMaxLength),
    assigned_to: z.string().uuid("Invalid assigned user ID").optional(),
    expected_year: enrollmentLeadOptionalTextSchema(
      adminEnrollmentExpectedYearMaxLength,
    ),
  })
  .strict();

export const enrollmentLeadListSchema = z
  .object({
    params: enrollmentFunnelEmptyParamsSchema,
    query: z
      .object({
        stage: z.enum(adminEnrollmentLeadStages).optional(),
        source: z.enum(adminEnrollmentLeadSources).optional(),
      })
      .strict(),
    body: enrollmentFunnelEmptyBodySchema,
  })
  .strict();

export const enrollmentFunnelStatsSchema = z
  .object({
    params: enrollmentFunnelEmptyParamsSchema,
    query: enrollmentFunnelEmptyQuerySchema,
    body: enrollmentFunnelEmptyBodySchema,
  })
  .strict();

export const enrollmentLeadIdSchema = z
  .object({
    params: enrollmentLeadIdParamsSchema,
    query: enrollmentFunnelEmptyQuerySchema,
    body: enrollmentFunnelEmptyBodySchema,
  })
  .strict();

export const enrollmentLeadCreateSchema = z
  .object({
    params: enrollmentFunnelEmptyParamsSchema,
    query: enrollmentFunnelEmptyQuerySchema,
    body: enrollmentLeadCreateBodySchema,
  })
  .strict();

export const enrollmentLeadUpdateSchema = z
  .object({
    params: enrollmentLeadIdParamsSchema,
    query: enrollmentFunnelEmptyQuerySchema,
    body: enrollmentLeadCreateBodySchema.partial().refine(
      (body) => Object.keys(body).length > 0,
      {
        message: "At least one lead field is required",
      },
    ),
  })
  .strict();

// ── Admin: Fundraising ──────────────────────────────
const fundraisingEmptyParamsSchema = z.object({}).strict().optional();
const fundraisingEmptyQuerySchema = z.object({}).strict().optional();
const fundraisingEmptyBodySchema = z.object({}).strict().optional();
const fundraisingCampaignIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid campaign ID"),
  })
  .strict();
const fundraisingDateSchema = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: `Invalid ${label}`,
    });
const fundraisingOptionalTextSchema = (max: number) =>
  z.string().trim().max(max, "Value is too long").optional();
const fundraisingOptionalEmailSchema = z
  .string()
  .trim()
  .email("Invalid email")
  .optional()
  .or(z.literal(""));

const fundraisingCampaignBodyFields = {
  title: z
    .string()
    .trim()
    .min(2, "Title is too short")
    .max(adminFundraisingTitleMaxLength, "Title is too long"),
  description: fundraisingOptionalTextSchema(
    adminFundraisingDescriptionMaxLength,
  ),
  goal_amount: z
    .number()
    .positive("Goal amount must be positive")
    .max(adminFundraisingMaxAmount, "Goal amount is too large"),
  start_date: fundraisingDateSchema("start_date"),
  end_date: fundraisingDateSchema("end_date").optional(),
  status: z.enum(adminFundraisingCampaignStatuses).optional(),
} as const;

export const fundraisingCampaignListSchema = z
  .object({
    params: fundraisingEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminFundraisingCampaignStatuses).optional(),
      })
      .strict(),
    body: fundraisingEmptyBodySchema,
  })
  .strict();

export const fundraisingCampaignIdSchema = z
  .object({
    params: fundraisingCampaignIdParamsSchema,
    query: fundraisingEmptyQuerySchema,
    body: fundraisingEmptyBodySchema,
  })
  .strict();

export const fundraisingCampaignCreateSchema = z
  .object({
    params: fundraisingEmptyParamsSchema,
    query: fundraisingEmptyQuerySchema,
    body: z.object(fundraisingCampaignBodyFields).strict(),
  })
  .strict();

export const fundraisingCampaignUpdateSchema = z
  .object({
    params: fundraisingCampaignIdParamsSchema,
    query: fundraisingEmptyQuerySchema,
    body: z
      .object({
        title: fundraisingCampaignBodyFields.title.optional(),
        description: fundraisingCampaignBodyFields.description,
        goal_amount: fundraisingCampaignBodyFields.goal_amount.optional(),
        start_date: fundraisingCampaignBodyFields.start_date.optional(),
        end_date: fundraisingCampaignBodyFields.end_date,
        status: fundraisingCampaignBodyFields.status,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one fundraising campaign field is required",
      }),
  })
  .strict();

export const fundraisingDonationListSchema = fundraisingCampaignIdSchema;

export const fundraisingDonationSchema = z
  .object({
    params: fundraisingCampaignIdParamsSchema,
    query: fundraisingEmptyQuerySchema,
    body: z
      .object({
        donor_name: z
          .string()
          .trim()
          .min(1, "donor_name is required")
          .max(adminFundraisingDonorNameMaxLength, "Donor name is too long"),
        donor_email: fundraisingOptionalEmailSchema,
        amount: z
          .number()
          .positive("Amount must be positive")
          .max(adminFundraisingMaxAmount, "Amount is too large"),
        is_anonymous: z.boolean().optional(),
        message: fundraisingOptionalTextSchema(
          adminFundraisingMessageMaxLength,
        ),
      })
      .strict(),
  })
  .strict();

// ── Admin: IEP ──────────────────────────────────────
export const iepListSchema = z
  .object({
    params: emptyRouteParams,
    query: z
      .object({
        status: z.enum(adminIepStatuses).optional(),
        program_type: z.enum(adminIepProgramTypes).optional(),
      })
      .strict(),
    body: emptyRouteBody,
  })
  .strict();

export const iepStudentSchema = z
  .object({
    params: studentIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

export const iepCreateSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        program_type: z.enum(adminIepProgramTypes),
        start_date: z.string().refine((v) => !isNaN(Date.parse(v)), {
          message: "Invalid start_date",
        }),
        review_date: z
          .string()
          .refine((v) => !isNaN(Date.parse(v)), {
            message: "Invalid review_date",
          })
          .optional(),
        goals: z.array(jsonValueSchema).optional(),
        accommodations: z.array(jsonValueSchema).optional(),
        case_manager: z.string().max(200).optional(),
        status: z.enum(adminIepStatuses).optional(),
        notes: z.string().max(4000).optional(),
      })
      .strict(),
  })
  .strict();

export const iepUpdateSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: z
      .object({
        program_type: z.enum(adminIepProgramTypes).optional(),
        start_date: z
          .string()
          .refine((v) => !isNaN(Date.parse(v)), {
            message: "Invalid start_date",
          })
          .optional(),
        review_date: z
          .string()
          .refine((v) => !isNaN(Date.parse(v)), {
            message: "Invalid review_date",
          })
          .optional(),
        goals: z.array(jsonValueSchema).optional(),
        accommodations: z.array(jsonValueSchema).optional(),
        case_manager: z.string().max(200).optional(),
        status: z.enum(adminIepStatuses).optional(),
        compliance_flag: z.boolean().optional(),
        notes: z.string().max(4000).optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one IEP field is required",
      }),
  })
  .strict();

export const iepDeleteSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

// ── Admin: Medical ──────────────────────────────────
const optionalMedicalText = z.string().max(1000).optional();
const optionalMedicalShortText = z.string().max(200).optional();
const optionalMedicalDate = z
  .string()
  .refine((value) => !value.trim() || !isNaN(Date.parse(value)), {
    message: "Invalid clinic visit date",
  })
  .optional();
const optionalMedicalJson = z
  .string()
  .max(10000)
  .refine(
    (value) => {
      if (!value.trim()) return true;
      try {
        JSON.parse(value);
        return true;
      } catch (error) {
        if (error instanceof Error) {
          return false;
        }
        return false;
      }
    },
    { message: "Immunizations must be valid JSON" },
  )
  .optional();

export const medicalListSchema = z
  .object({
    params: emptyRouteParams,
    query: z
      .object({
        search: z.string().trim().max(120).optional(),
      })
      .strict(),
    body: emptyRouteBody,
  })
  .strict();

export const medicalStudentSchema = z
  .object({
    params: studentIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

export const medicalCreateSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        allergies: optionalMedicalText,
        medications: optionalMedicalText,
        conditions: optionalMedicalText,
        immunizations_json: optionalMedicalJson,
        emergency_contact: optionalMedicalShortText,
        insurance_provider: optionalMedicalShortText,
        insurance_number: optionalMedicalShortText,
        blood_type: z.string().max(20).optional(),
        last_clinic_visit: optionalMedicalDate,
        notes: optionalMedicalText,
      })
      .strict(),
  })
  .strict();

export const medicalUpdateSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: z
      .object({
        allergies: optionalMedicalText,
        medications: optionalMedicalText,
        conditions: optionalMedicalText,
        immunizations_json: optionalMedicalJson,
        emergency_contact: optionalMedicalShortText,
        insurance_provider: optionalMedicalShortText,
        insurance_number: optionalMedicalShortText,
        blood_type: z.string().max(20).optional(),
        last_clinic_visit: optionalMedicalDate,
        notes: optionalMedicalText,
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one medical field is required",
      }),
  })
  .strict();

export const medicalDeleteSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

export const schoolRoleStudentQuerySchema = z.object({
  query: z
    .object({
      student_id: z.string().uuid("Invalid student ID").optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

// ── Admin: Payments ─────────────────────────────────
const paymentEmptyParamsSchema = z.object({}).strict().optional();
const paymentEmptyQuerySchema = z.object({}).strict().optional();
const paymentEmptyBodySchema = z.object({}).strict().optional();
const paymentIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid payment transaction ID"),
  })
  .strict();
const paymentCurrencySchema = z
  .string()
  .trim()
  .length(adminPaymentCurrencyLength, "Currency must be a 3-letter code")
  .regex(/^[A-Za-z]{3}$/, "Currency must use letters only")
  .optional();

export const paymentListSchema = z
  .object({
    params: paymentEmptyParamsSchema,
    query: z
      .object({
        status: z.enum(adminPaymentStatuses).optional(),
        method: z.enum(adminPaymentMethods).optional(),
        student_id: z.string().uuid("Invalid student ID").optional(),
      })
      .strict(),
    body: paymentEmptyBodySchema,
  })
  .strict();

export const paymentSummarySchema = z
  .object({
    params: paymentEmptyParamsSchema,
    query: paymentEmptyQuerySchema,
    body: paymentEmptyBodySchema,
  })
  .strict();

export const paymentRefundSchema = z
  .object({
    params: paymentIdParamsSchema,
    query: paymentEmptyQuerySchema,
    body: paymentEmptyBodySchema,
  })
  .strict();

export const paymentRecordSchema = z
  .object({
    params: paymentEmptyParamsSchema,
    query: paymentEmptyQuerySchema,
    body: z
      .object({
        student_id: z.string().uuid("Invalid student ID"),
        invoice_id: z.string().uuid("Invalid invoice ID").optional(),
        amount: z
          .number()
          .positive("Amount must be positive")
          .max(adminPaymentMaxAmount, "Amount is too large"),
        currency: paymentCurrencySchema,
        method: z.enum(adminPaymentMethods),
        gateway_ref: z
          .string()
          .trim()
          .max(adminPaymentGatewayRefMaxLength, "Gateway reference is too long")
          .optional(),
        is_autopay: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();

// ── Admin: Professional Development ─────────────────
const adminHrText = (max: number) => z.string().trim().max(max).optional();
const adminHrDate = (fieldName: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), {
      message: `Invalid ${fieldName}`,
    })
    .optional();

const professionalDevMutableFields = {
  pd_type: z.enum(adminProfessionalDevTypes).optional(),
  provider: adminHrText(160),
  hours: z.number().min(0).optional(),
  completed_date: adminHrDate("completed_date"),
  certificate_url: z.union([z.string().trim().url().max(500), z.literal("")]).optional(),
  status: z.enum(adminProfessionalDevStatuses).optional(),
  notes: adminHrText(1000),
} as const;

export const professionalDevListSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z
      .object({
        teacher_id: z.string().uuid("Invalid teacher ID").optional(),
        status: z.enum(adminProfessionalDevStatuses).optional(),
        pd_type: z.enum(adminProfessionalDevTypes).optional(),
      })
      .strict()
      .optional(),
    body: emptyRouteBody,
  })
  .strict();

export const professionalDevSummarySchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: emptyRouteQuery.optional(),
    body: emptyRouteBody,
  })
  .strict();

export const professionalDevIdSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery.optional(),
    body: emptyRouteBody,
  })
  .strict();

export const professionalDevCreateSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: emptyRouteQuery.optional(),
    body: z
      .object({
        teacher_id: z.string().uuid("Invalid teacher ID"),
        title: z.string().trim().min(2, "Title is too short").max(160),
        pd_type: z.enum(adminProfessionalDevTypes),
        ...professionalDevMutableFields,
      })
      .strict(),
  })
  .strict();

export const professionalDevUpdateSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery.optional(),
    body: z
      .object({
        title: z.string().trim().min(2, "Title is too short").max(160).optional(),
        ...professionalDevMutableFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one professional development field is required",
      }),
  })
  .strict();

// ── Admin: Teacher Reviews ──────────────────────────
const teacherReviewMutableFields = {
  categories: z.record(z.string().trim().min(1), z.number().min(0).max(5)).optional(),
  overall_score: z.number().min(1).max(5).optional(),
  strengths: adminHrText(2000),
  areas_for_growth: adminHrText(2000),
  goals: z.array(jsonValueSchema).optional(),
  status: z.enum(adminTeacherReviewStatuses).optional(),
} as const;

export const teacherReviewListSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: z
      .object({
        teacher_id: z.string().uuid("Invalid teacher ID").optional(),
        status: z.enum(adminTeacherReviewStatuses).optional(),
        period: z.string().trim().max(80).optional(),
      })
      .strict()
      .optional(),
    body: emptyRouteBody,
  })
  .strict();

export const teacherReviewIdSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery.optional(),
    body: emptyRouteBody,
  })
  .strict();

export const teacherReviewCreateSchema = z
  .object({
    params: z.object({}).strict().optional(),
    query: emptyRouteQuery.optional(),
    body: z
      .object({
        teacher_id: z.string().uuid("Invalid teacher ID"),
        review_period: z
          .string()
          .trim()
          .min(1, "review_period is required")
          .max(80),
        ...teacherReviewMutableFields,
      })
      .strict(),
  })
  .strict();

export const teacherReviewUpdateSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery.optional(),
    body: z
      .object({
        review_period: z.string().trim().min(1).max(80).optional(),
        ...teacherReviewMutableFields,
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one teacher review field is required",
      }),
  })
  .strict();

// ── Admin: Grading Standards Config ─────────────────
const standardsConfigEmptyParamsSchema = z.object({}).strict().optional();
const standardsConfigEmptyQuerySchema = z.object({}).strict().optional();
const standardsConfigEmptyBodySchema = z.object({}).strict().optional();
const standardsConfigIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid config ID"),
  })
  .strict();
const standardsConfigLevelSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, "Level label is required")
      .max(adminStandardsConfigLevelLabelMaxLength, "Level label is too long"),
    min_score: z.number().min(0).max(100),
    max_score: z.number().min(0).max(100),
    color: z
      .string()
      .trim()
      .max(adminStandardsConfigLevelColorMaxLength, "Level color is too long")
      .optional(),
  })
  .strict()
  .refine((level) => level.min_score <= level.max_score, {
    message: "Level min_score must be less than or equal to max_score",
  });
const standardsConfigBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name is too short")
      .max(adminStandardsConfigNameMaxLength, "Name is too long"),
    levels: z
      .array(standardsConfigLevelSchema)
      .min(1, "At least one level is required"),
    description: z
      .string()
      .trim()
      .max(
        adminStandardsConfigDescriptionMaxLength,
        "Description is too long",
      )
      .optional(),
    is_default: z.boolean().optional(),
  })
  .strict();

export const standardsConfigListSchema = z
  .object({
    params: standardsConfigEmptyParamsSchema,
    query: standardsConfigEmptyQuerySchema,
    body: standardsConfigEmptyBodySchema,
  })
  .strict();

export const standardsConfigIdSchema = z
  .object({
    params: standardsConfigIdParamsSchema,
    query: standardsConfigEmptyQuerySchema,
    body: standardsConfigEmptyBodySchema,
  })
  .strict();

export const standardsConfigCreateSchema = z
  .object({
    params: standardsConfigEmptyParamsSchema,
    query: standardsConfigEmptyQuerySchema,
    body: standardsConfigBodySchema,
  })
  .strict();

export const standardsConfigUpdateSchema = z
  .object({
    params: standardsConfigIdParamsSchema,
    query: standardsConfigEmptyQuerySchema,
    body: standardsConfigBodySchema.partial().refine(
      (body) => Object.keys(body).length > 0,
      {
        message: "At least one standards config field is required",
      },
    ),
  })
  .strict();

// ── Admin: Substitutes ──────────────────────────────
const substituteDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid date");

export const substituteListSchema = z
  .object({
    params: emptyRouteParams,
    query: z
      .object({
        status: z.enum(adminSubstituteRequestStatuses).optional(),
        date: substituteDateSchema.optional(),
      })
      .strict(),
    body: emptyRouteBody,
  })
  .strict();

export const substituteAvailableSchema = z
  .object({
    params: emptyRouteParams,
    query: z
      .object({
        date: substituteDateSchema.optional(),
      })
      .strict(),
    body: emptyRouteBody,
  })
  .strict();

export const substituteCreateSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: z
      .object({
        teacher_id: z.string().uuid("Invalid teacher ID"),
        request_date: substituteDateSchema,
        class_ids: z
          .array(z.string().uuid("Invalid class ID"))
          .min(1, "At least one class is required")
          .max(20),
        reason: z.string().trim().max(1000).optional(),
        notes: z.string().trim().max(2000).optional(),
      })
      .strict(),
  })
  .strict();

export const substituteAssignSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: z
      .object({
        substitute_id: z.string().uuid("Invalid substitute user ID"),
      })
      .strict(),
  })
  .strict();

export const substituteIdSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

// ── Admin: Volunteer / Service Hours ────────────────
export const serviceHourListSchema = z
  .object({
    params: emptyRouteParams,
    query: z
      .object({
        user_type: z.enum(adminServiceHourUserTypes).optional(),
        user_id: z.string().uuid("Invalid user ID").optional(),
        verified: z.enum(adminServiceHourVerifiedFilters).optional(),
      })
      .strict(),
    body: emptyRouteBody,
  })
  .strict();

export const serviceHourLeaderboardSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

const serviceHourDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Invalid activity_date");

export const serviceHourCreateSchema = z
  .object({
    params: emptyRouteParams,
    query: emptyRouteQuery,
    body: z
      .object({
        user_id: z.string().uuid("Invalid user ID"),
        user_type: z.enum(adminServiceHourUserTypes),
        activity: z
          .string()
          .trim()
          .min(2, "Activity description is too short")
          .max(200),
        hours: z.number().positive("hours must be positive").max(10000),
        activity_date: serviceHourDateSchema,
        notes: z.string().trim().max(2000).optional(),
      })
      .strict(),
  })
  .strict();

export const serviceHourIdSchema = z
  .object({
    params: routeIdParams,
    query: emptyRouteQuery,
    body: emptyRouteBody,
  })
  .strict();

// -- SaaS Admin: School management -----------------------------------------
export const createSchoolSchema = z.object({
  body: z.object({
    name: z.string().min(2, "School name must be at least 2 characters"),
    slug: z
      .string()
      .min(2, "Slug must be at least 2 characters")
      .regex(
        /^[a-z0-9-]+$/,
        "Slug must be lowercase letters, numbers, and hyphens only",
      ),
    plan: z.enum(["starter", "professional", "enterprise"]).default("starter"),
    admin_email: z.string().email("Invalid admin email"),
    max_students: z
      .number()
      .int()
      .min(1, "max_students must be at least 1")
      .default(500),
    max_teachers: z
      .number()
      .int()
      .min(1, "max_teachers must be at least 1")
      .default(50),
    timezone: z.string().min(1).default("UTC"),
    country: z.string().optional(),
    trial_ends_at: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), {
        message: "Invalid trial_ends_at date",
      })
      .optional(),
  }),
});

export const updateSchoolSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    plan: z.enum(["starter", "professional", "enterprise"]).optional(),
    status: z.enum(["trial", "active", "suspended", "cancelled"]).optional(),
    admin_email: z.string().email().optional(),
    max_students: z.number().int().min(1).optional(),
    max_teachers: z.number().int().min(1).optional(),
    timezone: z.string().min(1).optional(),
    country: z.string().optional(),
    logo_url: z.string().url().optional().nullable(),
    trial_ends_at: z
      .string()
      .refine((v) => !isNaN(Date.parse(v)), {
        message: "Invalid trial_ends_at date",
      })
      .optional()
      .nullable(),
  }),
});

// ── Individual: Finance (clients, invoices, line items) ───────────────────────
const financeBillingAddressSchema = z.object({
  company: z.string().max(200).optional().nullable(),
  contact_name: z.string().max(200).optional().nullable(),
  address_line1: z.string().max(200).optional().nullable(),
  address_line2: z.string().max(200).optional().nullable(),
  city: z.string().max(120).optional().nullable(),
  region: z.string().max(120).optional().nullable(),
  postal_code: z.string().max(40).optional().nullable(),
  country: z.string().max(120).optional().nullable(),
});

const optionalNullableTemplateText = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0 ? null : value,
    z.string().max(maxLength).optional().nullable(),
  );

const optionalNullableTemplateEmail = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0 ? null : value,
  z.string().email("Invalid reply-to email").optional().nullable(),
);

const financeTemplateConfigSchema = z.object({
  placeholders: z.array(z.string().min(1).max(80)).max(20).optional(),
  tone: z.enum(["professional", "friendly", "direct"]).optional(),
  footer_note: optionalNullableTemplateText(1000),
  payment_instructions: optionalNullableTemplateText(1500),
  reply_to: optionalNullableTemplateEmail,
  cta_label: optionalNullableTemplateText(120),
});

const financeClientRouteParamsSchema = z.object({
  id: z.string().uuid("Invalid client ID"),
});

export const financeClientParamsSchema = z.object({
  params: financeClientRouteParamsSchema,
});

export const financeClientCreateSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Client name is required"),
    email: z.string().email("Invalid email address").optional().nullable(),
    phone: z.string().optional().nullable(),
    billing_address_json: z.string().optional().default("{}"),
    billing_address: financeBillingAddressSchema.optional(),
  }),
});

export const financeClientUpdateSchema = z.object({
  params: financeClientRouteParamsSchema,
  body: z
    .object({
      name: z.string().min(1).optional(),
      email: z.string().email("Invalid email address").optional().nullable(),
      phone: z.string().optional().nullable(),
      billing_address_json: z.string().optional(),
      billing_address: financeBillingAddressSchema.optional(),
    })
    .refine(
      (body) =>
        body.name !== undefined ||
        body.email !== undefined ||
        body.phone !== undefined ||
        body.billing_address_json !== undefined ||
        body.billing_address !== undefined,
      "At least one client field is required",
    ),
});

export const financeClientListQuerySchema = z.object({
  query: z.object({
    search: z.string().max(100).optional(),
    view: z
      .enum(["all", "attention", "uninvoiced"])
      .optional()
      .default("all"),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(12),
    sortBy: z
      .enum([
        "updated_at",
        "created_at",
        "name",
        "outstanding_total",
        "total_billed",
        "invoice_count",
      ])
      .optional()
      .default("updated_at"),
    sortDir: z.enum(["asc", "desc"]).optional().default("desc"),
  }),
});

const financeInvoiceRouteParamsSchema = z.object({
  id: z.string().uuid("Invalid invoice ID"),
});

export const financeInvoiceParamsSchema = z.object({
  params: financeInvoiceRouteParamsSchema,
});

export const financeInvoiceCreateSchema = z.object({
  body: z.object({
    client_id: z.string().uuid("Invalid client ID").optional().nullable(),
    currency: z.string().length(3).optional().default("USD"),
    total_amount: z.number().nullable().optional(),
    due_date: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format",
      })
      .optional()
      .nullable(),
    status: z.enum(["draft", "sent", "paid", "cancelled"]).optional(),
    metadata_json: z.string().optional(),
  }),
});

export const financeInvoiceUpdateSchema = z.object({
  params: financeInvoiceRouteParamsSchema,
  body: z
    .object({
      client_id: z.string().uuid("Invalid client ID").optional().nullable(),
      status: z.enum(["draft", "sent", "paid", "cancelled"]).optional(),
      currency: z.string().length(3).optional(),
      due_date: z
        .string()
        .refine((val) => !isNaN(Date.parse(val)), {
          message: "Invalid date format",
        })
        .optional()
        .nullable(),
      metadata_json: z.string().optional(),
    })
    .refine(
      (body) =>
        body.client_id !== undefined ||
        body.status !== undefined ||
        body.currency !== undefined ||
        body.due_date !== undefined ||
        body.metadata_json !== undefined,
      "At least one invoice field is required",
    ),
});

export const financeInvoiceListQuerySchema = z.object({
  query: z.object({
    search: z.string().max(100).optional(),
    status: z
      .enum(["all", "draft", "sent", "paid", "cancelled", "overdue"])
      .optional()
      .default("all"),
    client_id: z.string().uuid("Invalid client ID").optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(12),
    sortBy: z
      .enum([
        "created_at",
        "updated_at",
        "due_date",
        "total_amount",
        "invoice_number",
        "status",
      ])
      .optional()
      .default("created_at"),
    sortDir: z.enum(["asc", "desc"]).optional().default("desc"),
  }),
});

export const financeInvoiceSendSchema = z.object({
  params: financeInvoiceRouteParamsSchema,
  body: z
    .object({
      template_id: z.string().uuid("Invalid template ID").optional().nullable(),
    })
    .optional(),
});

export const financeInvoicePaymentCreateSchema = z.object({
  params: financeInvoiceRouteParamsSchema,
  body: z.object({
    entry_type: z.enum(["payment", "refund"]).optional().default("payment"),
    amount: z.coerce.number().positive("Amount must be greater than zero."),
    payment_date: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid payment date format",
      })
      .optional()
      .nullable(),
    reference: z.string().max(200).optional().nullable(),
    note: z.string().max(2000).optional().nullable(),
  }),
});

const financeInvoicePaymentParamsSchema = financeInvoiceRouteParamsSchema.extend({
  paymentId: z.string().uuid("Invalid payment ID"),
});

const financeInvoicePaymentUpdateBodySchema = z.object({
  entry_type: z.enum(["payment", "refund"]).optional(),
  amount: z.coerce.number().positive("Amount must be greater than zero.").optional(),
  payment_date: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid payment date format",
    })
    .optional()
    .nullable(),
  reference: z.string().max(200).optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
});

export const financeInvoicePaymentUpdateSchema = z.object({
  params: financeInvoicePaymentParamsSchema,
  body: financeInvoicePaymentUpdateBodySchema.refine(
    (body) => Object.keys(body).length > 0,
    "At least one payment field is required",
  ),
});

export const financeInvoicePaymentDeleteSchema = z.object({
  params: financeInvoicePaymentParamsSchema,
});

const financeInvoiceLineItemParamsSchema = financeInvoiceRouteParamsSchema.extend({
  itemId: z.string().uuid("Invalid line item ID"),
});

const financeLineItemBodySchema = z.object({
  description: z.string().trim().min(1, "Description is required"),
  quantity: z.coerce.number().positive().optional().default(1),
  unit_amount: z.coerce.number().min(0).optional().default(0),
  tax_amount: z.coerce.number().min(0).optional().default(0),
});

const financeLineItemUpdateBodySchema = z.object({
  description: z.string().trim().min(1, "Description is required").optional(),
  quantity: z.coerce.number().positive().optional(),
  unit_amount: z.coerce.number().min(0).optional(),
  tax_amount: z.coerce.number().min(0).optional(),
});

export const financeLineItemCreateSchema = z.object({
  params: financeInvoiceRouteParamsSchema,
  body: financeLineItemBodySchema,
});

export const financeLineItemUpdateSchema = z.object({
  params: financeInvoiceLineItemParamsSchema,
  body: financeLineItemUpdateBodySchema.refine(
    (body) => Object.keys(body).length > 0,
    "At least one line item field is required",
  ),
});

export const financeLineItemDeleteSchema = z.object({
  params: financeInvoiceLineItemParamsSchema,
});

const financeTemplateRouteParamsSchema = z.object({
  id: z.string().uuid("Invalid template ID"),
});

export const financeTemplateParamsSchema = z.object({
  params: financeTemplateRouteParamsSchema,
});

export const financeTemplateCreateSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Template name is required"),
    subject: z.string().optional().nullable(),
    body_html: z.string().optional().nullable(),
    template_json: z.string().optional().nullable(),
    config: financeTemplateConfigSchema.optional(),
  }),
});

export const financeTemplatePreviewSchema = z.object({
  body: z
    .object({
      template_id: z.string().uuid("Invalid template ID").optional().nullable(),
      invoice_id: z.string().uuid("Invalid invoice ID").optional().nullable(),
      subject: z.string().optional().nullable(),
      body_html: z.string().optional().nullable(),
      config: financeTemplateConfigSchema.optional(),
    })
    .strict(),
});

export const financeTemplateUpdateSchema = z.object({
  params: financeTemplateRouteParamsSchema,
  body: z
    .object({
      name: z.string().min(1).optional(),
      subject: z.string().optional().nullable(),
      body_html: z.string().optional().nullable(),
      template_json: z.string().optional().nullable(),
      config: financeTemplateConfigSchema.optional(),
    })
    .refine(
      (body) =>
        body.name !== undefined ||
        body.subject !== undefined ||
        body.body_html !== undefined ||
        body.template_json !== undefined ||
        body.config !== undefined,
      "At least one template field is required",
    ),
});

const financeImportModeSchema = z
  .enum(["skip_existing", "upsert"])
  .optional()
  .default("skip_existing");

const financeImportCsvSchema = z
  .string()
  .trim()
  .min(1, "CSV content is required")
  .max(
    individualFinanceImportCsvMaxLength,
    `CSV content must be ${individualFinanceImportCsvMaxLength} characters or fewer`,
  );

const financeImportSourceNameSchema = z
  .string()
  .trim()
  .max(
    individualFinanceImportSourceNameMaxLength,
    `Source name must be ${individualFinanceImportSourceNameMaxLength} characters or fewer`,
  )
  .optional()
  .nullable();

export const financeImportPreviewSchema = z.object({
  body: z.object({
    csv: financeImportCsvSchema,
    delimiter: z.string().min(1).max(1).optional().default(","),
    mode: financeImportModeSchema,
    source_name: financeImportSourceNameSchema,
  }),
});

export const financeImportCommitSchema = z.object({
  body: z.object({
    csv: financeImportCsvSchema,
    delimiter: z.string().min(1).max(1).optional().default(","),
    mode: financeImportModeSchema,
    source_name: financeImportSourceNameSchema,
  }),
});

export const financeImportHistoryQuerySchema = z.object({
  query: z.object({
    limit: z.coerce.number().int().min(1).max(50).optional().default(12),
  }),
});

export const financeReportQuerySchema = z.object({
  query: z
    .object({
      start_date: z
        .string()
        .refine((val) => !isNaN(Date.parse(val)), {
          message: "Invalid start date format",
        })
        .optional(),
      end_date: z
        .string()
        .refine((val) => !isNaN(Date.parse(val)), {
          message: "Invalid end date format",
        })
        .optional(),
      client_id: z.string().uuid("Invalid client ID").optional(),
      status: z
        .enum(["all", "draft", "sent", "paid", "cancelled", "overdue"])
        .optional()
        .default("all"),
    })
    .refine(
      (query) =>
        !query.start_date ||
        !query.end_date ||
        new Date(query.start_date).getTime() <= new Date(query.end_date).getTime(),
      {
        message: "start_date must be before or equal to end_date",
      },
    ),
});

// ── Webhook events ───────────────────────────────────────────────────────────
export type WebhookEventValue = (typeof webhookSubscriptionEvents)[number];

const webhookEmptyParamsSchema = z.object({}).strict().optional();
const webhookEmptyQuerySchema = z.object({}).strict().optional();
const webhookEmptyBodySchema = z.object({}).strict().optional();
const webhookIdParamsSchema = z
  .object({
    id: z.string().uuid("Invalid webhook ID"),
  })
  .strict();
const webhookUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .max(webhookUrlMaxLength)
  .refine(
    (url) => url.startsWith("https://") || url.startsWith("http://"),
    "URL must start with http:// or https://",
  );
const webhookEventsSchema = z
  .array(z.enum(webhookSubscriptionEvents))
  .min(1, "Select at least one event");

export const webhookListSchema = z
  .object({
    params: webhookEmptyParamsSchema,
    query: z.object({}).strict(),
    body: webhookEmptyBodySchema,
  })
  .strict();

export const webhookCreateSchema = z
  .object({
    params: webhookEmptyParamsSchema,
    query: webhookEmptyQuerySchema,
    body: z
      .object({
        name: z
          .string()
          .trim()
          .min(2, "Name must be at least 2 characters")
          .max(webhookNameMaxLength),
        url: webhookUrlSchema,
        events: webhookEventsSchema,
        is_active: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();

export const webhookUpdateSchema = z
  .object({
    params: webhookIdParamsSchema,
    query: webhookEmptyQuerySchema,
    body: z
      .object({
        name: z.string().trim().min(2).max(webhookNameMaxLength).optional(),
        url: webhookUrlSchema.optional(),
        events: webhookEventsSchema.optional(),
        is_active: z.boolean().optional(),
      })
      .strict()
      .refine((body) => Object.keys(body).length > 0, {
        message: "At least one webhook field is required",
      }),
  })
  .strict();

export const webhookParamsSchema = z
  .object({
    params: webhookIdParamsSchema,
    query: z.object({}).strict().optional(),
    body: webhookEmptyBodySchema,
  })
  .strict();

export const webhookDeliveriesQuerySchema = z
  .object({
    params: webhookIdParamsSchema,
    query: z
      .object({
        page: z.coerce.number().int().min(1).optional().default(1),
      })
      .strict(),
    body: webhookEmptyBodySchema,
  })
  .strict();

// ── Module config ────────────────────────────────────────────────────────────
const moduleConfigValueSchema: z.ZodType<ModuleConfigValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(moduleConfigValueSchema),
    z.record(moduleConfigValueSchema),
  ]),
);

export const moduleConfigJsonSchema = z.record(moduleConfigValueSchema);

const moduleConfigEmptyParamsSchema = z.object({}).strict().optional();
const moduleConfigEmptyQuerySchema = z.object({}).strict().optional();
const moduleConfigEmptyBodySchema = z.object({}).strict().optional();
const moduleConfigKeyParamSchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1, "Module key is required")
      .max(120, "Module key is too long")
      .regex(/^[a-z][a-z0-9_-]*$/, "Module key format is invalid"),
  })
  .strict();

export const moduleConfigReadSchema = z.object({
  params: moduleConfigEmptyParamsSchema,
  query: moduleConfigEmptyQuerySchema,
  body: moduleConfigEmptyBodySchema,
});

export const moduleConfigUpdateSchema = z.object({
  params: moduleConfigKeyParamSchema,
  query: moduleConfigEmptyQuerySchema,
  body: z
    .object({
      is_enabled: z.boolean(),
      config_json: moduleConfigJsonSchema.optional(),
    })
    .strict(),
});

const pluginEmptyParamsSchema = z.object({}).strict().optional();
const pluginEmptyQuerySchema = z.object({}).strict().optional();
const pluginEmptyBodySchema = z.object({}).strict().optional();
const pluginIdParamsSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1, "Plugin ID is required")
      .max(pluginIdMaxLength, "Plugin ID is too long")
      .regex(pluginIdPattern, "Plugin ID format is invalid"),
  })
  .strict();

export const pluginListSchema = z.object({
  params: pluginEmptyParamsSchema,
  query: pluginEmptyQuerySchema,
  body: pluginEmptyBodySchema,
});

export const pluginToggleSchema = z.object({
  params: pluginIdParamsSchema,
  query: pluginEmptyQuerySchema,
  body: z
    .object({
      active: z.boolean(),
    })
    .strict(),
});

const analyticsEventNames = [
  "page_view",
  "search.performed",
  "upload.completed",
  "message.sent",
  "message.read",
  "notification.opened",
  "broadcast.sent",
  "support.ticket_created",
  "support.ticket_updated",
  "call.started",
  "call.joined",
  "call.ended",
  "quick_action.clicked",
] as const;

export const analyticsEventSchema = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z
    .object({
      event_name: z.enum(analyticsEventNames),
      event_source: z.enum(["web", "server", "worker"]).optional(),
      route: z.string().max(255).optional(),
      entity_type: z.string().max(120).optional(),
      entity_id: z.string().max(120).optional(),
      metadata: z
        .record(z.union([z.string(), z.number(), z.boolean(), z.null()]))
        .optional(),
    })
    .strict(),
});

// ── SaaS Billing schemas ──────────────────────────────────────────────────────

export const changePlanSchema = z.object({
  body: z.object({
    plan: z.enum(["starter", "professional", "enterprise"]),
    max_students: z.number().int().positive().optional(),
    max_teachers: z.number().int().positive().optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const extendTrialSchema = z.object({
  body: z.object({
    trial_ends_at: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/,
        "Must be an ISO 8601 date or datetime string",
      ),
    notes: z.string().max(500).optional(),
  }),
});

export const recordBillingEventSchema = z.object({
  body: z.object({
    event_type: z.enum([
      "payment",
      "refund",
      "note",
      "plan_change",
      "trial_extension",
      "suspension",
      "reactivation",
      "cancellation",
    ]),
    amount: z.number().positive().optional(),
    currency: z.string().length(3).optional().default("USD"),
    notes: z.string().max(1000).optional(),
  }),
});

export const individualCheckoutSessionSchema = z.object({
  body: z.object({
    price_id: z.string().min(1, "price_id is required"),
    success_path: z.string().max(255).optional(),
    cancel_path: z.string().max(255).optional(),
  }),
});

export const individualPortalSessionSchema = z.object({
  body: z.object({
    return_path: z.string().max(255).optional(),
  }),
});

export const individualHelpArticleQuerySchema = z.object({
  query: z.object({
    q: z
      .string()
      .trim()
      .max(
        individualHelpArticleQueryMaxLength,
        `Help search query must be ${individualHelpArticleQueryMaxLength} characters or fewer`,
      )
      .optional(),
    category: z
      .string()
      .trim()
      .max(
        individualHelpArticleCategoryMaxLength,
        `Help category must be ${individualHelpArticleCategoryMaxLength} characters or fewer`,
      )
      .optional(),
  }),
});

export const individualHelpArticleSlugParamSchema = z.object({
  params: z.object({
    slug: z
      .string()
      .trim()
      .min(1, "Help article slug is required")
      .regex(
        /^[a-z0-9-]+$/,
        "Help article slug must contain lowercase letters, numbers, and hyphens only",
      ),
  }),
});

export const studentLibraryBooksQuerySchema = z.object({
  query: z
    .object({
      search: z
        .string()
        .trim()
        .max(120, "Library search must be 120 characters or fewer")
        .optional(),
      category: z
        .string()
        .trim()
        .max(80, "Library category must be 80 characters or fewer")
        .optional(),
      status: z.enum(studentLibraryBookStatuses).optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const studentLibraryTransactionsQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentHelpCategoriesQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentHelpArticleQuerySchema = z.object({
  query: z
    .object({
      q: z
        .string()
        .trim()
        .max(
          studentHelpArticleQueryMaxLength,
          `Help search query must be ${studentHelpArticleQueryMaxLength} characters or fewer`,
        )
        .optional(),
      category: z
        .string()
        .trim()
        .max(
          studentHelpArticleCategoryMaxLength,
          `Help category must be ${studentHelpArticleCategoryMaxLength} characters or fewer`,
        )
        .optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const studentHelpArticleSlugParamSchema = z.object({
  params: z
    .object({
      slug: z
        .string()
        .trim()
        .min(1, "Help article slug is required")
        .regex(
          /^[a-z0-9-]+$/,
          "Help article slug must contain lowercase letters, numbers, and hyphens only",
        ),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const teacherHelpCategoriesQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const teacherHelpArticleQuerySchema = z.object({
  query: z
    .object({
      q: z
        .string()
        .trim()
        .max(
          teacherHelpArticleQueryMaxLength,
          `Help search query must be ${teacherHelpArticleQueryMaxLength} characters or fewer`,
        )
        .optional(),
      category: z
        .string()
        .trim()
        .max(
          teacherHelpArticleCategoryMaxLength,
          `Help category must be ${teacherHelpArticleCategoryMaxLength} characters or fewer`,
        )
        .optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const teacherHelpArticleSlugParamSchema = z.object({
  params: z
    .object({
      slug: z
        .string()
        .trim()
        .min(1, "Help article slug is required")
        .regex(
          /^[a-z0-9-]+$/,
          "Help article slug must contain lowercase letters, numbers, and hyphens only",
        ),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

const teacherMeetingDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Meeting date must use YYYY-MM-DD format");

const teacherMeetingTimeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}$/, "Meeting time must use HH:mm format");

const teacherMeetingOptionalTextSchema = (maxLength: number, label: string) =>
  z.string().trim().max(maxLength, `${label} is too long`).optional();

const teacherMeetingBodySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Meeting title is required")
    .max(
      teacherMeetingTitleMaxLength,
      `Meeting title must be ${teacherMeetingTitleMaxLength} characters or fewer`,
    ),
  with_name: teacherMeetingOptionalTextSchema(
    teacherMeetingPersonMaxLength,
    "Meeting participant",
  ),
  meeting_type: z.enum(teacherMeetingTypes).optional(),
  meeting_date: teacherMeetingDateSchema.optional(),
  start_time: teacherMeetingTimeSchema.optional(),
  duration_minutes: z
    .number()
    .int("Meeting duration must be a whole number")
    .min(
      teacherMeetingMinDurationMinutes,
      `Meeting duration must be at least ${teacherMeetingMinDurationMinutes} minutes`,
    )
    .max(
      teacherMeetingMaxDurationMinutes,
      `Meeting duration must be ${teacherMeetingMaxDurationMinutes} minutes or fewer`,
    )
    .optional(),
  location: teacherMeetingOptionalTextSchema(
    teacherMeetingLocationMaxLength,
    "Meeting location",
  ),
  video_link: teacherMeetingOptionalTextSchema(
    teacherMeetingVideoLinkMaxLength,
    "Meeting video link",
  ),
  notes: teacherMeetingOptionalTextSchema(
    teacherMeetingNotesMaxLength,
    "Meeting notes",
  ),
});

export const teacherMeetingListQuerySchema = z.object({
  query: z
    .object({
      status: z.enum(teacherMeetingStatuses).optional(),
      upcoming: z.enum(["true", "false"]).optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const teacherMeetingIdParamSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Meeting id must be a valid UUID"),
    })
    .strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const teacherMeetingCreateSchema = z.object({
  query: z.object({}).strict(),
  body: teacherMeetingBodySchema.strict(),
});

export const teacherMeetingUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Meeting id must be a valid UUID"),
    })
    .strict(),
  query: z.object({}).strict(),
  body: teacherMeetingBodySchema
    .partial()
    .extend({
      status: z.enum(teacherMeetingStatuses).optional(),
    })
    .strict()
    .refine((value) => Object.keys(value).length > 0, {
      message: "At least one meeting field is required",
    }),
});

const teacherOfficeHourSlotSchema = z
  .object({
    day_of_week: z.enum(teacherOfficeHourDays),
    start_time: z.string().trim(),
    end_time: z.string().trim(),
    location: teacherMeetingOptionalTextSchema(
      teacherMeetingLocationMaxLength,
      "Office-hours location",
    ),
    enabled: z.boolean(),
  })
  .strict()
  .superRefine((slot, context) => {
    if (!slot.enabled) {
      return;
    }

    const validTime = /^\d{2}:\d{2}$/;
    if (!validTime.test(slot.start_time)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["start_time"],
        message: "Enabled office hours require a valid start time",
      });
    }
    if (!validTime.test(slot.end_time)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["end_time"],
        message: "Enabled office hours require a valid end time",
      });
    }
    if (
      validTime.test(slot.start_time) &&
      validTime.test(slot.end_time) &&
      slot.start_time >= slot.end_time
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["end_time"],
        message: "Office-hours end time must be after the start time",
      });
    }
  });

export const teacherOfficeHoursSaveSchema = z.object({
  query: z.object({}).strict(),
  body: z
    .object({
      slots: z
        .array(teacherOfficeHourSlotSchema)
        .max(
          teacherOfficeHourDays.length,
          "Office hours can include each day once",
        )
        .refine(
          (slots) =>
            new Set(slots.map((slot) => slot.day_of_week)).size ===
            slots.length,
          "Office hours cannot include duplicate days",
        ),
    })
    .strict(),
});

export const studentAiTutorConversationCreateSchema = z.object({
  body: z
    .object({
      title: z
        .string()
        .trim()
        .max(
          studentAiTutorConversationTitleMaxLength,
          `Conversation title must be ${studentAiTutorConversationTitleMaxLength} characters or fewer`,
        )
        .optional(),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentAiTutorConversationUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid conversation ID"),
    })
    .strict(),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Conversation title is required")
        .max(
          studentAiTutorConversationTitleMaxLength,
          `Conversation title must be ${studentAiTutorConversationTitleMaxLength} characters or fewer`,
        ),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentAiTutorConversationListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentAiTutorConversationParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid conversation ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentAiTutorChatSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid conversation ID"),
    })
    .strict(),
  body: z
    .object({
      message: z
        .string()
        .trim()
        .min(1, "Message is required")
        .max(
          studentAiTutorMessageMaxLength,
          `Message must be ${studentAiTutorMessageMaxLength} characters or fewer`,
        ),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentSupportTicketListQuerySchema = z.object({
  query: z
    .object({
      status: z.enum(supportTicketStatuses).optional(),
      page: z.coerce.number().int().min(1).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const studentSupportTicketParamSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid support ticket ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentSupportTicketCreateSchema = z.object({
  body: z
    .object({
      subject: z
        .string()
        .trim()
        .min(3, "Support ticket subject is required")
        .max(
          studentSupportTicketSubjectMaxLength,
          `Support ticket subject must be ${studentSupportTicketSubjectMaxLength} characters or fewer`,
        ),
      category: z.enum(studentSupportCategories),
      priority: z.enum(studentSupportPriorities),
      message: z
        .string()
        .trim()
        .min(5, "Support ticket message is required")
        .max(
          studentSupportTicketMessageMaxLength,
          `Support ticket message must be ${studentSupportTicketMessageMaxLength} characters or fewer`,
        ),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentSupportTicketUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid support ticket ID"),
    })
    .strict(),
  body: z
    .object({
      subject: z
        .string()
        .trim()
        .min(3, "Support ticket subject is required")
        .max(
          studentSupportTicketSubjectMaxLength,
          `Support ticket subject must be ${studentSupportTicketSubjectMaxLength} characters or fewer`,
        )
        .optional(),
      category: z.enum(studentSupportCategories).optional(),
      priority: z.enum(studentSupportPriorities).optional(),
      message: z
        .string()
        .trim()
        .min(5, "Support ticket message is required")
        .max(
          studentSupportTicketMessageMaxLength,
          `Support ticket message must be ${studentSupportTicketMessageMaxLength} characters or fewer`,
        )
        .optional(),
      status: z.enum(supportTicketStatuses).optional(),
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one support ticket field is required",
    }),
  query: z.object({}).strict(),
});

const studentDiscussionOptionalCourseQuerySchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z.string().uuid("Invalid discussion course ID").optional(),
);

export const studentDiscussionListQuerySchema = z.object({
  query: z
    .object({
      course_id: studentDiscussionOptionalCourseQuerySchema,
    })
    .strict(),
  body: z.object({}).strict().optional(),
});

export const studentDiscussionEmptyQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentDiscussionPostCreateSchema = z.object({
  body: z
    .object({
      course_id: z.string().uuid("Invalid discussion course ID"),
      title: z
        .string()
        .trim()
        .min(1, "Discussion title is required")
        .max(
          studentDiscussionTitleMaxLength,
          `Discussion title must be ${studentDiscussionTitleMaxLength} characters or fewer`,
        ),
      body: z
        .string()
        .trim()
        .min(1, "Discussion body is required")
        .max(
          studentDiscussionBodyMaxLength,
          `Discussion body must be ${studentDiscussionBodyMaxLength} characters or fewer`,
        ),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentDiscussionPostParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid discussion post ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentDiscussionReplyCreateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid discussion post ID"),
    })
    .strict(),
  body: z
    .object({
      body: z
        .string()
        .trim()
        .min(1, "Reply body is required")
        .max(
          studentDiscussionReplyBodyMaxLength,
          `Reply body must be ${studentDiscussionReplyBodyMaxLength} characters or fewer`,
        ),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentDiscussionPostUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid discussion post ID"),
    })
    .strict(),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Discussion title is required")
        .max(
          studentDiscussionTitleMaxLength,
          `Discussion title must be ${studentDiscussionTitleMaxLength} characters or fewer`,
        )
        .optional(),
      body: z
        .string()
        .trim()
        .min(1, "Discussion body is required")
        .max(
          studentDiscussionBodyMaxLength,
          `Discussion body must be ${studentDiscussionBodyMaxLength} characters or fewer`,
        )
        .optional(),
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one discussion field is required",
    }),
  query: z.object({}).strict(),
});

const studentPortfolioOptionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const studentPortfolioClearableTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0 ? null : value,
    z.union([z.string().trim().max(maxLength), z.null()]).optional(),
  );

const studentPortfolioOptionalFileUrlSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0 ? undefined : value,
  z
    .string()
    .trim()
    .max(
      studentPortfolioFileUrlMaxLength,
      `Portfolio file URL must be ${studentPortfolioFileUrlMaxLength} characters or fewer`,
    )
    .refine((value) => getSafeStudentPortfolioFileUrl(value) !== null, {
      message:
        "Portfolio file URL must be an http(s) URL or internal file path",
    })
    .optional(),
);

const studentPortfolioClearableFileUrlSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0 ? null : value,
  z
    .union([
      z
        .string()
        .trim()
        .max(
          studentPortfolioFileUrlMaxLength,
          `Portfolio file URL must be ${studentPortfolioFileUrlMaxLength} characters or fewer`,
        )
        .refine((text) => getSafeStudentPortfolioFileUrl(text) !== null, {
          message:
            "Portfolio file URL must be an http(s) URL or internal file path",
        }),
      z.null(),
    ])
    .optional(),
);

const studentPortfolioOptionalDateSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0 ? undefined : value,
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Invalid achievement date",
    })
    .optional(),
);

const studentPortfolioClearableDateSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0 ? null : value,
  z
    .union([
      z.string().trim().refine((text) => !Number.isNaN(Date.parse(text)), {
        message: "Invalid achievement date",
      }),
      z.null(),
    ])
    .optional(),
);

export const studentPortfolioCreateSchema = z.object({
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Portfolio title is required")
        .max(
          studentPortfolioTitleMaxLength,
          `Portfolio title must be ${studentPortfolioTitleMaxLength} characters or fewer`,
        ),
      description: studentPortfolioOptionalTextSchema(
        studentPortfolioDescriptionMaxLength,
      ),
      category: z.enum(studentPortfolioCategories, {
        errorMap: () => ({ message: "Invalid portfolio category" }),
      }),
      file_url: studentPortfolioOptionalFileUrlSchema,
      achievement_date: studentPortfolioOptionalDateSchema,
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentPortfolioListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentPortfolioItemParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid portfolio item ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentPortfolioUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid portfolio item ID"),
    })
    .strict(),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Portfolio title is required")
        .max(
          studentPortfolioTitleMaxLength,
          `Portfolio title must be ${studentPortfolioTitleMaxLength} characters or fewer`,
        )
        .optional(),
      description: studentPortfolioClearableTextSchema(
        studentPortfolioDescriptionMaxLength,
      ),
      category: z
        .enum(studentPortfolioCategories, {
          errorMap: () => ({ message: "Invalid portfolio category" }),
        })
        .optional(),
      file_url: studentPortfolioClearableFileUrlSchema,
      achievement_date: studentPortfolioClearableDateSchema,
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one portfolio field is required",
    }),
  query: z.object({}).strict(),
});

const studentGoalOptionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const studentGoalOptionalDateSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Invalid goal target date",
    })
    .optional(),
);

const studentGoalClearableTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0 ? null : value,
    z.union([z.string().trim().max(maxLength), z.null()]).optional(),
  );

const studentGoalClearableDateSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0 ? null : value,
  z
    .union([
      z.string().trim().refine((text) => !Number.isNaN(Date.parse(text)), {
        message: "Invalid goal target date",
      }),
      z.null(),
    ])
    .optional(),
);

export const studentGoalCreateSchema = z.object({
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Goal title is required")
        .max(
          studentGoalTitleMaxLength,
          `Goal title must be ${studentGoalTitleMaxLength} characters or fewer`,
        ),
      description: studentGoalOptionalTextSchema(
        studentGoalDescriptionMaxLength,
      ),
      target_date: studentGoalOptionalDateSchema,
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentGoalListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentGoalUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid goal ID"),
    })
    .strict(),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Goal title is required")
        .max(
          studentGoalTitleMaxLength,
          `Goal title must be ${studentGoalTitleMaxLength} characters or fewer`,
        )
        .optional(),
      description: studentGoalClearableTextSchema(
        studentGoalDescriptionMaxLength,
      ),
      target_date: studentGoalClearableDateSchema,
      progress: z.coerce.number().int().min(0).max(100).optional(),
      status: z.enum(studentGoalStatuses).optional(),
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one goal field is required",
    }),
  query: z.object({}).strict(),
});

export const studentGoalItemParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid goal ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

const studentCareerOptionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const studentCareerNullableTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0 ? null : value,
    z.string().trim().max(maxLength).nullable().optional(),
  );

const studentCareerStepsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "Career step cannot be empty")
      .max(
        studentCareerStepMaxLength,
        `Career step must be ${studentCareerStepMaxLength} characters or fewer`,
      ),
  )
  .max(
    studentCareerMaxSteps,
    `Career goals support up to ${studentCareerMaxSteps} steps`,
  );

const studentCareerTargetYearSchema = z
  .number()
  .int("Target year must be a whole year")
  .min(
    studentCareerTargetYearMin,
    `Target year must be ${studentCareerTargetYearMin} or later`,
  )
  .max(
    studentCareerTargetYearMax,
    `Target year must be ${studentCareerTargetYearMax} or earlier`,
  );

export const studentCareerGoalCreateSchema = z.object({
  body: z
    .object({
      career_title: z
        .string()
        .trim()
        .min(1, "Career title is required")
        .max(
          studentCareerTitleMaxLength,
          `Career title must be ${studentCareerTitleMaxLength} characters or fewer`,
        ),
      description: studentCareerOptionalTextSchema(
        studentCareerDescriptionMaxLength,
      ),
      steps: studentCareerStepsSchema.optional(),
      target_year: studentCareerTargetYearSchema.optional(),
      status: z.enum(studentCareerStatuses).optional(),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentCareerGoalListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentCareerGoalUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid career goal ID"),
    })
    .strict(),
  body: z
    .object({
      career_title: z
        .string()
        .trim()
        .min(1, "Career title is required")
        .max(
          studentCareerTitleMaxLength,
          `Career title must be ${studentCareerTitleMaxLength} characters or fewer`,
        )
        .optional(),
      description: studentCareerNullableTextSchema(
        studentCareerDescriptionMaxLength,
      ),
      steps: studentCareerStepsSchema.nullable().optional(),
      target_year: studentCareerTargetYearSchema.nullable().optional(),
      status: z.enum(studentCareerStatuses).optional(),
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one career goal field is required",
    }),
  query: z.object({}).strict(),
});

export const studentCareerGoalItemParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid career goal ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

const studentCollaborationOptionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

const studentCollaborationOptionalUuidSchema = (label: string) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().uuid(`Invalid ${label}`).optional(),
  );

const studentCollaborationClearableTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0 ? null : value,
    z.string().trim().max(maxLength).nullable().optional(),
  );

const studentCollaborationClearableUuidSchema = (label: string) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0 ? null : value,
    z.string().uuid(`Invalid ${label}`).nullable().optional(),
  );

const studentCollaborationOptionalDateSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0
      ? undefined
      : value,
  z
    .string()
    .trim()
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Invalid collaboration task due date",
    })
    .optional(),
);

const studentCollaborationClearableDateSchema = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim().length === 0 ? null : value,
  z
    .string()
    .trim()
    .refine((dateValue) => !Number.isNaN(Date.parse(dateValue)), {
      message: "Invalid collaboration task due date",
    })
    .nullable()
    .optional(),
);

export const studentCollaborationGroupCreateSchema = z.object({
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Group name is required")
        .max(
          studentCollaborationGroupNameMaxLength,
          `Group name must be ${studentCollaborationGroupNameMaxLength} characters or fewer`,
        ),
      description: studentCollaborationOptionalTextSchema(
        studentCollaborationGroupDescriptionMaxLength,
      ),
      course_id: studentCollaborationOptionalUuidSchema("course ID"),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentCollaborationGroupUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid collaboration group ID"),
    })
    .strict(),
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(1, "Group name is required")
        .max(
          studentCollaborationGroupNameMaxLength,
          `Group name must be ${studentCollaborationGroupNameMaxLength} characters or fewer`,
        )
        .optional(),
      description: studentCollaborationClearableTextSchema(
        studentCollaborationGroupDescriptionMaxLength,
      ),
      course_id: studentCollaborationClearableUuidSchema("course ID"),
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one collaboration group field is required",
    }),
  query: z.object({}).strict(),
});

export const studentCollaborationGroupListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const studentCollaborationGroupParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid collaboration group ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentCollaborationGroupJoinSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid collaboration group ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentCollaborationTaskCreateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid collaboration group ID"),
    })
    .strict(),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Task title is required")
        .max(
          studentCollaborationTaskTitleMaxLength,
          `Task title must be ${studentCollaborationTaskTitleMaxLength} characters or fewer`,
        ),
      description: studentCollaborationOptionalTextSchema(
        studentCollaborationTaskDescriptionMaxLength,
      ),
      assigned_to: studentCollaborationOptionalUuidSchema("assigned student ID"),
      due_date: studentCollaborationOptionalDateSchema,
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentCollaborationTaskStatusSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid collaboration task ID"),
    })
    .strict(),
  body: z
    .object({
      status: z.enum(studentCollaborationTaskStatuses),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentCollaborationTaskParamsSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid collaboration task ID"),
    })
    .strict(),
  body: z.object({}).strict().optional(),
  query: z.object({}).strict(),
});

export const studentCollaborationTaskUpdateSchema = z.object({
  params: z
    .object({
      id: z.string().uuid("Invalid collaboration task ID"),
    })
    .strict(),
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, "Task title is required")
        .max(
          studentCollaborationTaskTitleMaxLength,
          `Task title must be ${studentCollaborationTaskTitleMaxLength} characters or fewer`,
        )
        .optional(),
      description: studentCollaborationClearableTextSchema(
        studentCollaborationTaskDescriptionMaxLength,
      ),
      assigned_to: studentCollaborationClearableUuidSchema(
        "assigned student ID",
      ),
      due_date: studentCollaborationClearableDateSchema,
      status: z.enum(studentCollaborationTaskStatuses).optional(),
    })
    .strict()
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one collaboration task field is required",
    }),
  query: z.object({}).strict(),
});

const studentTranscriptOptionalTextSchema = (maxLength: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );

export const studentTranscriptRequestCreateSchema = z.object({
  body: z
    .object({
      purpose: z
        .string()
        .trim()
        .min(1, "Transcript request purpose is required")
        .max(
          studentTranscriptPurposeMaxLength,
          `Transcript request purpose must be ${studentTranscriptPurposeMaxLength} characters or fewer`,
        ),
      notes: studentTranscriptOptionalTextSchema(
        studentTranscriptNotesMaxLength,
      ),
    })
    .strict(),
  query: z.object({}).strict(),
});

export const studentTranscriptRequestListQuerySchema = z.object({
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export const searchQuerySchema = z.object({
  query: z.object({
    q: z
      .string()
      .trim()
      .max(
        individualSearchQueryMaxLength,
        `Search query must be ${individualSearchQueryMaxLength} characters or fewer`,
      )
      .optional(),
  }),
});
