import { z } from "zod";
import { adminPaymentMaxAmount } from "../../shared/admin-payments";
import {
  PROVIDER_ACTIVITY_ENTITY_FILTERS,
  providerBillingPlans,
  providerLifecycleStatuses,
  providerTicketPriorities,
  providerTicketStatuses,
} from "../../shared/provider";

const providerPlanSchema = z.enum(providerBillingPlans);
const providerLifecycleSchema = z.enum(providerLifecycleStatuses);
const providerTicketStatusSchema = z.enum(providerTicketStatuses);
const providerTicketPrioritySchema = z.enum(providerTicketPriorities);
const providerBroadcastAudienceSchema = z.enum(["schools", "individuals", "all"]);
const providerBroadcastTargetModeSchema = z.enum(["all", "selected"]);
const providerBroadcastTypeSchema = z.enum(["info", "warning", "success", "error"]);
const providerIntegrationKeySchema = z.enum([
  "jwt",
  "database",
  "redis",
  "storage",
  "smtp",
  "stripe",
  "livekit",
  "analytics",
  "google_oauth",
  "microsoft_oauth",
  "gemini",
  "ollama",
  "sentry",
  "webhooks",
]);

const providerIdParams = z.object({
  id: z.string().trim().min(1, "An id is required"),
});

const providerSchoolTransportParams = z.object({
  id: z.string().trim().min(1, "A school id is required"),
  routeId: z.string().trim().min(1, "A route id is required"),
});
const providerBroadcastTargetIdsSchema = z.array(z.string().trim().min(1).max(120)).max(500);

export const providerStatsQuerySchema = z.object({
  query: z.object({}).optional().default({}),
});

export const providerAlertsQuerySchema = z.object({
  query: z.object({}).optional().default({}),
});

export const providerActivityQuerySchema = z.object({
  query: z.object({
    q: z.string().trim().max(120).optional(),
    entity_type: z.enum(PROVIDER_ACTIVITY_ENTITY_FILTERS).optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(25),
  }),
});

export const providerListSchoolsQuerySchema = z.object({
  query: z.object({
    q: z.string().trim().max(120).optional(),
    plan: providerPlanSchema.optional(),
    status: providerLifecycleSchema.optional(),
  }),
});

export const providerSchoolParamsSchema = z.object({
  params: providerIdParams,
});

export const providerIndividualParamsSchema = z.object({
  params: providerIdParams,
});

export const providerSchoolTransportLocationSchema = z.object({
  params: providerSchoolTransportParams,
  body: z.object({
    current_latitude: z.number().min(-90).max(90),
    current_longitude: z.number().min(-180).max(180),
    location_accuracy_meters: z.number().min(0).optional(),
    location_source: z.string().trim().max(80).optional(),
    location_updated_at: z.string().trim().optional(),
  }),
});

export const providerCreateSchoolSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, "School name must be at least 2 characters"),
    email: z.string().trim().email("Invalid billing email").optional(),
    phone: z.string().trim().max(40).optional(),
    address: z.string().trim().max(255).optional(),
    plan: providerPlanSchema.optional(),
    admin_name: z.string().trim().min(2).max(120).optional(),
    admin_email: z.string().trim().email("Invalid admin email"),
    admin_password: z.string().trim().min(8).max(120).optional(),
    timezone: z.string().trim().min(1).max(80).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    trial_ends_at: z
      .string()
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "Invalid trial_ends_at date",
      })
      .optional()
      .nullable(),
  }),
});

export const providerUpdateSchoolSchema = z.object({
  params: providerIdParams,
  body: z.object({
    name: z.string().trim().min(2).max(160).optional(),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().max(40).optional(),
    address: z.string().trim().max(255).optional(),
    admin_email: z.string().trim().email().optional(),
    timezone: z.string().trim().min(1).max(80).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    max_students: z.number().int().positive().optional(),
    max_teachers: z.number().int().positive().optional(),
    trial_ends_at: z
      .string()
      .refine((value) => !Number.isNaN(Date.parse(value)), {
        message: "Invalid trial_ends_at date",
      })
      .optional()
      .nullable(),
  }),
});

export const providerLifecycleActionSchema = z.object({
  params: providerIdParams,
  body: z.object({
    notes: z.string().trim().max(500).optional(),
  }),
});

export const providerChangePlanSchema = z.object({
  params: providerIdParams,
  body: z.object({
    plan: providerPlanSchema,
    max_students: z.number().int().positive().optional(),
    max_teachers: z.number().int().positive().optional(),
    notes: z.string().trim().max(500).optional(),
  }),
});

export const providerChangeIndividualPlanSchema = z.object({
  params: providerIdParams,
  body: z
    .object({
      plan: providerPlanSchema,
      notes: z.string().trim().max(500).optional(),
    })
    .strict(),
});

export const providerExtendTrialSchema = z.object({
  params: providerIdParams,
  body: z.object({
    trial_ends_at: z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Invalid trial_ends_at date",
    }),
    notes: z.string().trim().max(500).optional(),
  }),
});

export const providerRecordBillingEventSchema = z.object({
  params: providerIdParams,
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
    currency: z.string().trim().length(3).optional(),
    notes: z.string().trim().max(1000).optional(),
    old_value: z.string().trim().max(255).optional(),
    new_value: z.string().trim().max(255).optional(),
  }),
});

export const providerListClientsQuerySchema = z.object({
  query: z.object({
    q: z.string().trim().max(120).optional(),
    audience: z.enum(["provider", "school", "individual"]).optional(),
    role: z
      .enum(["provider", "admin", "teacher", "parent", "student", "staff", "individual"])
      .optional(),
  }),
});

export const providerListIndividualsQuerySchema = z.object({
  query: z.object({
    q: z.string().trim().max(120).optional(),
    plan: providerPlanSchema.optional(),
    status: providerLifecycleSchema.optional(),
  }),
});

export const providerCreateIndividualSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email(),
    plan: providerPlanSchema.optional(),
    onboarding_mode: z.enum(["invite", "temp_password"]).optional(),
    billing_email: z.string().trim().email().optional(),
    timezone: z.string().trim().min(1).max(80).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    temporary_password: z.string().trim().min(8).max(120).optional(),
  }),
});

export const providerUpdateIndividualSchema = z.object({
  params: providerIdParams,
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().optional(),
    phone: z.string().trim().max(40).optional(),
    display_name: z.string().trim().min(2).max(160).optional(),
    billing_email: z.string().trim().email().optional(),
    timezone: z.string().trim().min(1).max(80).optional(),
    country: z.string().trim().min(2).max(80).optional(),
    marketing_opt_in: z.boolean().optional(),
  }),
});

export const providerBillingInvoicesQuerySchema = z.object({
  query: z.object({
    limit: z.coerce.number().int().min(1).max(500).optional().default(200),
  }),
});

export const providerPaymentRefundSchema = z.object({
  params: z.object({
    paymentId: z.string().uuid("Invalid payment transaction ID"),
  }),
  query: z.object({}).strict().optional(),
  body: z
    .object({
      amount: z
        .number()
        .positive("Refund amount must be positive")
        .max(adminPaymentMaxAmount, "Refund amount is too large")
        .optional(),
      reason: z.string().trim().max(500, "Refund reason is too long").optional(),
    })
    .strict()
    .optional(),
});

export const providerBroadcastsQuerySchema = z.object({
  query: z.object({
    limit: z.coerce.number().int().min(1).max(300).optional().default(100),
  }),
});

export const providerBroadcastTargetsQuerySchema = z.object({
  query: z.object({
    q: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(500).optional().default(200),
  }),
});

export const providerBroadcastPreviewSchema = z.object({
  body: z.object({
    audience: providerBroadcastAudienceSchema.optional(),
    target_mode: providerBroadcastTargetModeSchema.optional(),
    school_ids: providerBroadcastTargetIdsSchema.optional(),
    individual_account_ids: providerBroadcastTargetIdsSchema.optional(),
  }),
});

export const providerCreateBroadcastSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(160),
    message: z.string().trim().min(5).max(2000),
    type: providerBroadcastTypeSchema.optional(),
    audience: providerBroadcastAudienceSchema.optional(),
    target_mode: providerBroadcastTargetModeSchema.optional(),
    school_ids: providerBroadcastTargetIdsSchema.optional(),
    individual_account_ids: providerBroadcastTargetIdsSchema.optional(),
  }),
});

export const providerSupportTicketsQuerySchema = z.object({
  query: z.object({
    q: z.string().trim().max(120).optional(),
    audience: z.enum(["school", "individual"]).optional(),
    school_id: z.string().trim().min(1).optional(),
    status: providerTicketStatusSchema.optional(),
    priority: providerTicketPrioritySchema.optional(),
  }),
});

export const providerUpdateSupportTicketSchema = z.object({
  params: providerIdParams,
  body: z.object({
    status: providerTicketStatusSchema.optional(),
    priority: providerTicketPrioritySchema.optional(),
    assigned_provider_id: z.string().trim().min(1).nullable().optional(),
    resolution_notes: z.string().max(1000).nullable().optional(),
  }),
});

export const providerComplianceReportsQuerySchema = z.object({
  query: z.object({
    report_type: z.string().trim().max(80).optional(),
    status: z.string().trim().max(40).optional(),
    year: z
      .string()
      .regex(/^\d{4}$/, "year must be a 4-digit value")
      .optional(),
  }),
});

export const providerUpdateMarketplaceModuleSchema = z.object({
  params: z.object({
    key: z.string().min(1, "A module key is required"),
  }),
  body: z.object({
    featured: z.boolean().optional(),
    badge: z.string().max(80).nullable().optional(),
    tagline: z.string().max(160).nullable().optional(),
    marketing_copy: z.string().max(1000).nullable().optional(),
    accent: z.string().max(32).nullable().optional(),
    plan_availability: z.array(providerPlanSchema).optional(),
    sort_order: z.number().int().min(0).optional(),
  }),
});

export const providerSettingsProfileSchema = z.object({
  body: z.object({
    display_name: z.string().trim().min(2).max(120).optional(),
    company_name: z.string().trim().min(2).max(120).optional(),
    support_email: z.string().trim().email().optional(),
  }),
});

export const providerSettingsThemeSchema = z.object({
  body: z.object({
    primary: z.string().max(32).optional(),
    primaryGlow: z.string().max(64).optional(),
    pageBg: z.string().max(32).optional(),
    headerBg: z.string().max(64).optional(),
    sidebarBg: z.string().max(64).optional(),
    sidebarAccent: z.string().max(32).optional(),
    text: z.string().max(32).optional(),
    textMuted: z.string().max(32).optional(),
    border: z.string().max(64).optional(),
    glassBorder: z.string().max(64).optional(),
    glassShadow: z.string().max(128).optional(),
    subnavBg: z.string().max(64).optional(),
    subnavText: z.string().max(32).optional(),
    footerBg: z.string().max(64).optional(),
    footerText: z.string().max(32).optional(),
    radius: z.number().int().min(0).max(48).optional(),
    accent: z.string().max(32).optional(),
    chrome: z.string().max(32).optional(),
  }),
});

export const providerIntegrationParamsSchema = z.object({
  params: z.object({
    key: providerIntegrationKeySchema,
  }),
});
