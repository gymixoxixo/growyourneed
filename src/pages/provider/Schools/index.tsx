import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Bus,
  CreditCard,
  HeartPulse,
  LifeBuoy,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import type { TFunction } from "i18next";
import { z } from "zod";
import { TRANSPORT_LIVE_REFETCH_INTERVAL_MS } from "../../../hooks/transport-live";
import {
  getProviderErrorMessage,
  providerGet,
  providerPatch,
  providerPost,
  providerPut,
} from "../api";
import { useProviderSubroute } from "../routing";
import { useProviderRealtime } from "../useProviderRealtime";
import {
  EmptyState,
  InlineErrorState,
  InlineLoadingState,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
} from "../ui";
import type {
  ProviderBillingPlan,
  ProviderCreateSchoolRequest,
  ProviderCreatedSchool,
  ProviderSchoolBilling,
  ProviderSchoolDetail,
  ProviderSchoolRow,
  ProviderSchoolTransportRoute,
  ProviderUpdateSchoolRequest,
  ProviderUpdateTransportLocationRequest,
} from "../../../types/provider";

const schoolViews = ["all", "lifecycle", "usage"] as const;
const providerBillingPlans = [
  "starter",
  "professional",
  "enterprise",
] as const satisfies readonly ProviderBillingPlan[];

function isProviderBillingPlan(value: string): value is ProviderBillingPlan {
  return providerBillingPlans.some((plan) => plan === value);
}

const createSchoolSchema = (t: TFunction) => z.object({
  name: z
    .string()
    .trim()
    .min(
      2,
      t(
        "provider.schools.validation.schoolNameMin",
        "School name must be at least 2 characters",
      ),
    ),
  email: z
    .string()
    .trim()
    .refine(
      (value) =>
        value.length === 0 || z.string().email().safeParse(value).success,
      {
        message: t(
          "provider.schools.validation.validBillingEmail",
          "Enter a valid billing email",
        ),
      },
    ),
  admin_name: z
    .string()
    .trim()
    .min(
      2,
      t(
        "provider.schools.validation.adminNameMin",
        "Admin name must be at least 2 characters",
      ),
    ),
  admin_email: z
    .string()
    .trim()
    .email(
      t(
        "provider.schools.validation.validAdminEmail",
        "Enter a valid admin email",
      ),
    ),
  plan: z.enum(providerBillingPlans),
});

const positiveIntegerInputSchema = (t: TFunction, label: string) =>
  z
    .string()
    .trim()
    .min(
      1,
      t("provider.schools.validation.positiveIntegerRequired", {
        defaultValue: "{{label}} is required",
        label,
      }),
    )
    .refine((value) => Number.isInteger(Number(value)) && Number(value) > 0, {
      message: t("provider.schools.validation.positiveInteger", {
        defaultValue: "{{label}} must be a positive whole number",
        label,
      }),
    });

const updateSchoolProfileSchema = (t: TFunction) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(
        2,
        t(
          "provider.schools.validation.schoolNameMin",
          "School name must be at least 2 characters",
        ),
      )
      .max(
        160,
        t(
          "provider.schools.validation.schoolNameMax",
          "School name must be 160 characters or fewer",
        ),
      ),
    email: z
      .string()
      .trim()
      .refine(
        (value) =>
          value.length === 0 || z.string().email().safeParse(value).success,
        {
          message: t(
            "provider.schools.validation.validBillingEmail",
            "Enter a valid billing email",
          ),
        },
      ),
    phone: z
      .string()
      .trim()
      .max(
        40,
        t(
          "provider.schools.validation.phoneMax",
          "Phone must be 40 characters or fewer",
        ),
      ),
    address: z
      .string()
      .trim()
      .max(
        255,
        t(
          "provider.schools.validation.addressMax",
          "Address must be 255 characters or fewer",
        ),
      ),
    admin_email: z
      .string()
      .trim()
      .email(
        t(
          "provider.schools.validation.validAdminEmail",
          "Enter a valid admin email",
        ),
      ),
    timezone: z
      .string()
      .trim()
      .min(
        1,
        t(
          "provider.schools.validation.timezoneRequired",
          "Timezone is required",
        ),
      )
      .max(
        80,
        t(
          "provider.schools.validation.timezoneMax",
          "Timezone must be 80 characters or fewer",
        ),
      ),
    country: z
      .string()
      .trim()
      .refine((value) => value.length === 0 || value.length >= 2, {
        message: t(
          "provider.schools.validation.countryMin",
          "Country must be at least 2 characters",
        ),
      })
      .refine((value) => value.length <= 80, {
        message: t(
          "provider.schools.validation.countryMax",
          "Country must be 80 characters or fewer",
        ),
      }),
    max_students: positiveIntegerInputSchema(
      t,
      t("provider.schools.maxStudents", "Max students"),
    ),
    max_teachers: positiveIntegerInputSchema(
      t,
      t("provider.schools.maxTeachers", "Max teachers"),
    ),
  });

const extendTrialSchema = (t: TFunction) =>
  z.object({
    trial_ends_at: z
      .string()
      .min(
        1,
        t(
          "provider.schools.validation.trialEndDateRequired",
          "Choose a trial end date",
        ),
      ),
  });

const coordinateSchema = (
  t: TFunction,
  label: string,
  minimum: number,
  maximum: number,
) =>
  z
    .string()
    .trim()
    .min(
      1,
      t("provider.schools.validation.coordinateRequired", {
        defaultValue: "{{label}} is required",
        label,
      }),
    )
    .refine((value) => Number.isFinite(Number(value)), {
      message: t("provider.schools.validation.coordinateNumber", {
        defaultValue: "{{label}} must be a valid number",
        label,
      }),
    })
    .refine(
      (value) => {
        const coordinate = Number(value);
        return coordinate >= minimum && coordinate <= maximum;
      },
      {
        message: t("provider.schools.validation.coordinateRange", {
          defaultValue: "{{label}} must be between {{minimum}} and {{maximum}}",
          label,
          maximum,
          minimum,
        }),
      },
    );

const updateTransportLocationSchema = (t: TFunction) =>
  z.object({
    current_latitude: coordinateSchema(
      t,
      t("provider.schools.latitude", "Latitude"),
      -90,
      90,
    ),
    current_longitude: coordinateSchema(
      t,
      t("provider.schools.longitude", "Longitude"),
      -180,
      180,
    ),
    location_accuracy_meters: z
      .string()
      .trim()
      .refine((value) => value.length === 0 || Number.isFinite(Number(value)), {
        message: t(
          "provider.schools.validation.accuracyNumber",
          "Accuracy must be a valid number",
        ),
      })
      .refine(
        (value) => value.length === 0 || Number(value) >= 0,
        t(
          "provider.schools.validation.accuracyNonNegative",
          "Accuracy cannot be negative",
        ),
      ),
    location_source: z
      .string()
      .trim()
      .max(
        80,
        t(
          "provider.schools.validation.sourceMax",
          "Source must be 80 characters or fewer",
        ),
      ),
  });

type SchoolFormValues = z.infer<ReturnType<typeof createSchoolSchema>>;
type SchoolProfileFormValues = z.infer<
  ReturnType<typeof updateSchoolProfileSchema>
>;
type TrialFormValues = z.infer<ReturnType<typeof extendTrialSchema>>;
type TransportLocationFormValues = z.infer<
  ReturnType<typeof updateTransportLocationSchema>
>;

const initialSchoolValues: SchoolFormValues = {
  name: "",
  email: "",
  admin_name: "",
  admin_email: "",
  plan: "starter",
};

const initialSchoolProfileValues: SchoolProfileFormValues = {
  name: "",
  email: "",
  phone: "",
  address: "",
  admin_email: "",
  timezone: "UTC",
  country: "",
  max_students: "1",
  max_teachers: "1",
};

const initialTrialValues: TrialFormValues = {
  trial_ends_at: "",
};

const initialTransportLocationValues: TransportLocationFormValues = {
  current_latitude: "",
  current_longitude: "",
  location_accuracy_meters: "",
  location_source: "provider-console",
};

function formatNumberForInput(value: number | null): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function routeToLocationValues(
  route: ProviderSchoolTransportRoute,
): TransportLocationFormValues {
  return {
    current_latitude: formatNumberForInput(route.current_latitude),
    current_longitude: formatNumberForInput(route.current_longitude),
    location_accuracy_meters: formatNumberForInput(
      route.location_accuracy_meters,
    ),
    location_source: route.location_source?.trim() || "provider-console",
  };
}

function toTransportLocationPayload(
  values: TransportLocationFormValues,
): ProviderUpdateTransportLocationRequest {
  const accuracy = values.location_accuracy_meters.trim();
  const source = values.location_source.trim();

  return {
    current_latitude: Number(values.current_latitude),
    current_longitude: Number(values.current_longitude),
    ...(accuracy ? { location_accuracy_meters: Number(accuracy) } : {}),
    location_source: source || "provider-console",
    location_updated_at: new Date().toISOString(),
  };
}

function optionalTrimmed(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function schoolToProfileValues(
  school: ProviderSchoolDetail,
): SchoolProfileFormValues {
  return {
    name: school.name,
    email: school.email ?? "",
    phone: school.phone ?? "",
    address: school.address ?? "",
    admin_email: school.admin_email,
    timezone: school.timezone || "UTC",
    country: school.country ?? "",
    max_students: String(school.max_students),
    max_teachers: String(school.max_teachers),
  };
}

function toSchoolProfilePayload(
  values: SchoolProfileFormValues,
): ProviderUpdateSchoolRequest {
  return {
    name: values.name.trim(),
    email: optionalTrimmed(values.email),
    phone: optionalTrimmed(values.phone),
    address: optionalTrimmed(values.address),
    admin_email: values.admin_email.trim().toLowerCase(),
    timezone: values.timezone.trim(),
    country: optionalTrimmed(values.country),
    max_students: Number(values.max_students),
    max_teachers: Number(values.max_teachers),
  };
}

function formatCoordinatePair(
  latitude: number | null,
  longitude: number | null,
  fallback: string,
) {
  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    typeof longitude !== "number" ||
    !Number.isFinite(longitude)
  ) {
    return fallback;
  }

  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export default function ProviderSchools() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(schoolViews, "all");
  const queryClient = useQueryClient();
  useProviderRealtime();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") || "");
  const [lastCreatedSchool, setLastCreatedSchool] =
    useState<ProviderCreatedSchool | null>(null);
  const selectedId = params.get("school");
  const schoolValidationSchema = useMemo(() => createSchoolSchema(t), [t]);
  const schoolProfileValidationSchema = useMemo(
    () => updateSchoolProfileSchema(t),
    [t],
  );
  const trialValidationSchema = useMemo(() => extendTrialSchema(t), [t]);
  const transportLocationValidationSchema = useMemo(
    () => updateTransportLocationSchema(t),
    [t],
  );
  const schoolForm = useForm<SchoolFormValues>({
    resolver: zodResolver(schoolValidationSchema),
    defaultValues: initialSchoolValues,
  });
  const schoolProfileForm = useForm<SchoolProfileFormValues>({
    resolver: zodResolver(schoolProfileValidationSchema),
    defaultValues: initialSchoolProfileValues,
  });
  const trialForm = useForm<TrialFormValues>({
    resolver: zodResolver(trialValidationSchema),
    defaultValues: initialTrialValues,
  });
  const [locationRouteId, setLocationRouteId] = useState("");
  const transportLocationForm = useForm<TransportLocationFormValues>({
    resolver: zodResolver(transportLocationValidationSchema),
    defaultValues: initialTransportLocationValues,
  });

  const schoolsQuery = useQuery({
    queryKey: ["provider", "schools", search],
    queryFn: () =>
      providerGet<ProviderSchoolRow[]>("/provider/schools", {
        q: search || undefined,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["provider", "school", selectedId],
    queryFn: () =>
      providerGet<ProviderSchoolDetail>(`/provider/schools/${selectedId}`),
    enabled: Boolean(selectedId),
    refetchInterval: selectedId ? TRANSPORT_LIVE_REFETCH_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
  });

  const billingQuery = useQuery({
    queryKey: ["provider", "school", selectedId, "billing"],
    queryFn: () =>
      providerGet<ProviderSchoolBilling>(`/provider/schools/${selectedId}/billing`),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    if (!selectedId && schoolsQuery.data && schoolsQuery.data.length > 0) {
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("school", schoolsQuery.data[0].id);
        return next;
      });
    }
  }, [selectedId, schoolsQuery.data, setParams]);

  useEffect(() => {
    if (detailQuery.data?.trial_ends_at) {
      trialForm.reset({
        trial_ends_at: detailQuery.data.trial_ends_at.slice(0, 10),
      });
      return;
    }
    trialForm.reset(initialTrialValues);
  }, [detailQuery.data?.trial_ends_at, trialForm]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["provider", "schools"] });
    await queryClient.invalidateQueries({ queryKey: ["provider", "school"] });
  };

  const createSchool = useMutation({
    mutationFn: (values: SchoolFormValues) =>
      providerPost<ProviderCreatedSchool, ProviderCreateSchoolRequest>(
        "/provider/schools",
        {
          ...values,
          email: values.email.trim() || undefined,
        },
      ),
    onSuccess: async (created) => {
      toast.success(t("provider.schools.schoolCreated", "School created"));
      schoolForm.reset(initialSchoolValues);
      setLastCreatedSchool(created);
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("school", created.id);
        return next;
      });
      await refresh();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.schools.createError", "Unable to create school"),
        ),
      ),
  });

  const updateSchoolProfile = useMutation({
    mutationFn: (values: SchoolProfileFormValues) => {
      if (!selectedId) {
        throw new Error(
          t(
            "provider.schools.selectSchoolBeforeProfileUpdate",
            "Select a school before updating its profile",
          ),
        );
      }

      return providerPatch<ProviderSchoolDetail, ProviderUpdateSchoolRequest>(
        `/provider/schools/${selectedId}`,
        toSchoolProfilePayload(values),
      );
    },
    onSuccess: async (updated) => {
      schoolProfileForm.reset(schoolToProfileValues(updated));
      toast.success(t("provider.schools.profileUpdated", "School profile updated"));
      await refresh();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t(
            "provider.schools.profileUpdateError",
            "Unable to update school profile",
          ),
        ),
      ),
  });

  const lifecycleMutation = useMutation({
    mutationFn: (action: "activate" | "suspend" | "cancel") =>
      providerPost<ProviderSchoolDetail, { notes?: string }>(
        `/provider/schools/${selectedId}/${action}`,
        {},
      ),
    onSuccess: async () => {
      toast.success(
        t("provider.schools.lifecycleUpdated", "School lifecycle updated"),
      );
      await refresh();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.schools.lifecycleUpdateError", "Unable to update lifecycle"),
        ),
      ),
  });

  const planMutation = useMutation({
    mutationFn: (plan: ProviderBillingPlan) =>
      providerPost<ProviderSchoolDetail, { plan: ProviderBillingPlan }>(
        `/provider/schools/${selectedId}/plan`,
        { plan },
      ),
    onSuccess: async () => {
      toast.success(t("provider.schools.planUpdated", "Plan updated"));
      await refresh();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.schools.planUpdateError", "Unable to update plan"),
        ),
      ),
  });

  const trialMutation = useMutation({
    mutationFn: (values: TrialFormValues) =>
      providerPost<ProviderSchoolDetail, { trial_ends_at: string }>(
        `/provider/schools/${selectedId}/trial`,
        {
          trial_ends_at: values.trial_ends_at,
        },
      ),
    onSuccess: async () => {
      toast.success(t("provider.schools.trialExtended", "Trial extended"));
      await refresh();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.schools.trialExtendError", "Unable to extend trial"),
        ),
      ),
  });

  const updateTransportLocation = useMutation({
    mutationFn: ({
      routeId,
      values,
    }: {
      routeId: string;
      values: TransportLocationFormValues;
    }) => {
      if (!selectedId) {
        throw new Error(
          t(
            "provider.schools.selectSchoolBeforeTransportUpdate",
            "Select a school before updating transport location",
          ),
        );
      }

      return providerPut<
        ProviderSchoolTransportRoute,
        ProviderUpdateTransportLocationRequest
      >(
        `/provider/schools/${selectedId}/transport/${routeId}/location`,
        toTransportLocationPayload(values),
      );
    },
    onSuccess: async (route) => {
      toast.success(
        t("provider.schools.gpsUpdatedForRoute", {
          defaultValue: "GPS updated for {{route}}",
          route: route.route_name,
        }),
      );
      await queryClient.invalidateQueries({
        queryKey: ["provider", "school", selectedId],
      });
      await queryClient.invalidateQueries({ queryKey: ["provider", "schools"] });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t(
            "provider.schools.gpsUpdateError",
            "Unable to update GPS location",
          ),
        ),
      ),
  });

  const schools = schoolsQuery.data ?? [];
  const selectedSchool = detailQuery.data;
  const schoolBilling = billingQuery.data;

  useEffect(() => {
    if (!selectedSchool) {
      schoolProfileForm.reset(initialSchoolProfileValues);
      return;
    }

    if (!schoolProfileForm.formState.isDirty) {
      schoolProfileForm.reset(schoolToProfileValues(selectedSchool));
    }
  }, [schoolProfileForm, selectedSchool]);

  const selectedTransportRoutes = useMemo(
    () => selectedSchool?.operations.transport_routes ?? [],
    [selectedSchool],
  );
  const selectedTransportRoute = useMemo(
    () =>
      selectedTransportRoutes.find((route) => route.id === locationRouteId) ??
      null,
    [locationRouteId, selectedTransportRoutes],
  );

  useEffect(() => {
    if (!selectedSchool || selectedTransportRoutes.length === 0) {
      if (locationRouteId) {
        setLocationRouteId("");
      }
      transportLocationForm.reset(initialTransportLocationValues);
      return;
    }

    if (!locationRouteId || !selectedTransportRoute) {
      setLocationRouteId(selectedTransportRoutes[0].id);
      return;
    }

    transportLocationForm.reset(routeToLocationValues(selectedTransportRoute));
  }, [
    locationRouteId,
    selectedSchool,
    selectedTransportRoute,
    selectedTransportRoutes,
    transportLocationForm,
  ]);

  const planOptions = useMemo(
    () =>
      providerBillingPlans.map((plan) => ({
        id: plan,
        label: t(`provider.plan.${plan}`),
      })),
    [t],
  );

  const lifecycleCounts = useMemo(
    () =>
      schools.reduce<Record<string, number>>((accumulator, school) => {
        accumulator[school.status] = (accumulator[school.status] ?? 0) + 1;
        return accumulator;
      }, {}),
    [schools],
  );

  const portfolioMetrics = useMemo(
    () => [
      {
        label: t("provider.schools.metricTotalSchools", "Total schools"),
        value: formatNumber(schools.length),
        meta: t("provider.schools.metricPortfolioFootprint", "Portfolio footprint"),
      },
      {
        label: t("provider.status.active", "Active"),
        value: formatNumber(lifecycleCounts.active ?? 0),
        meta: t("provider.schools.metricLiveService", "Live service"),
      },
      {
        label: t("provider.status.trial", "Trial"),
        value: formatNumber(lifecycleCounts.trial ?? 0),
        meta: t("provider.schools.metricConversion", "Conversion"),
      },
      {
        label: t("provider.status.suspended", "Suspended"),
        value: formatNumber(lifecycleCounts.suspended ?? 0),
        meta: t("provider.schools.metricNeedsReview", "Needs review"),
      },
    ],
    [
      lifecycleCounts.active,
      lifecycleCounts.suspended,
      lifecycleCounts.trial,
      schools.length,
      t,
    ],
  );

  if (schoolsQuery.isLoading) {
    return <PageLoader />;
  }

  if (schoolsQuery.isError) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.common.unavailableDescription")}
        onRetry={() => void schoolsQuery.refetch()}
      />
    );
  }

  return (
    <div
      className="flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto px-3 py-4 md:px-4 md:py-4 xl:grid xl:grid-rows-[auto,minmax(0,1fr)] xl:overflow-hidden xl:px-5"
      data-provider-view={`schools-${activeView}`}
    >
      <SectionCard
        className="overflow-hidden px-4 py-3.5"
        headerClassName="gap-3 lg:items-center"
        titleClassName="text-[11px] tracking-[0.18em]"
        subtitleClassName="mt-0.5 text-xs leading-5"
        actionClassName="w-full lg:w-auto lg:max-w-[62%]"
        title={
          activeView === "all"
            ? t("provider.schools.titlePortfolio", "School Portfolio")
            : activeView === "lifecycle"
              ? t("provider.schools.titleLifecycle", "Lifecycle Control")
              : t("provider.schools.titleUsage", "Usage Utilization")
        }
        subtitle={
          activeView === "all"
            ? t(
                "provider.schools.subtitlePortfolio",
                "Create, select, and manage every school tenant in the provider portfolio.",
              )
            : activeView === "lifecycle"
              ? t(
                  "provider.schools.subtitleLifecycle",
                  "Monitor trial, active, suspended, and cancelled tenants with direct lifecycle actions.",
                )
              : t(
                  "provider.schools.subtitleUsage",
                  "Compare capacity, utilization, and billing posture for the currently selected tenant.",
                )
        }
        action={
          <div className="flex w-full flex-wrap items-stretch justify-start gap-1.5 lg:justify-end">
            {portfolioMetrics.map((metric) => (
              <div
                key={metric.label}
                className="min-w-[92px] rounded-[1rem] border border-slate-200/85 bg-linear-to-b from-white to-slate-50/95 px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_6px_14px_rgba(15,23,42,0.045)]"
              >
                <div className="text-[8px] font-semibold tracking-[0.16em] text-[var(--app-text-muted)] uppercase">
                  {metric.label}
                </div>
                <div className="mt-1 flex items-end justify-between gap-2">
                  <div className="text-lg font-semibold leading-none text-[var(--app-text)]">
                    {metric.value}
                  </div>
                  <div className="text-end text-[9px] leading-tight text-[var(--app-text-muted)]">
                    {metric.meta}
                  </div>
                </div>
              </div>
            ))}
          </div>
        }
      >
        {null}
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 xl:h-full xl:min-h-0 xl:grid-cols-8 xl:items-start">
        <div className="min-w-0 space-y-4 xl:col-span-3 xl:grid xl:h-full xl:min-h-0 xl:grid-rows-[minmax(0,1fr),auto] xl:space-y-0 xl:gap-4 xl:overflow-hidden">
          <SectionCard
            className="px-4 py-3.5 xl:flex xl:min-h-0 xl:flex-col xl:overflow-hidden"
            titleClassName="text-[11px] tracking-[0.18em]"
            subtitleClassName="mt-0.5 text-xs leading-5"
            title={
              activeView === "lifecycle"
                ? t("provider.schools.lifecycleBoard", "Lifecycle Board")
                : activeView === "usage"
                  ? t("provider.schools.tenantSelection", "Tenant Selection")
                  : t("provider.schools.titlePortfolio", "School Portfolio")
            }
            subtitle={
              activeView === "lifecycle"
                ? t(
                    "provider.schools.lifecycleBoardSubtitle",
                    "Pick a tenant, then activate, suspend, cancel, or extend trial directly from the provider console.",
                  )
                : activeView === "usage"
                  ? t(
                      "provider.schools.tenantSelectionSubtitle",
                      "Choose the tenant whose utilization and billing posture you want to inspect.",
                    )
                  : t(
                      "provider.schools.portfolioListSubtitle",
                      "Create, select, and monitor school tenants.",
                    )
            }
          >
            <div className="mb-3 flex items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute inset-s-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t(
                    "provider.schools.searchPlaceholder",
                    "Search schools",
                  )}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 py-2 pe-3 ps-9 text-[13px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  queryClient.invalidateQueries({ queryKey: ["provider", "schools"] })
                }
                className="rounded-2xl border border-white/10 bg-white/6 px-3.5 py-2 text-[13px] text-[var(--app-text)] transition hover:bg-white/10"
              >
                {t("provider.common.refresh", "Refresh")}
              </button>
            </div>

            <div className="space-y-2.5 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pe-1">
              {schools.map((school) => (
                <button
                  key={school.id}
                  type="button"
                  onClick={() =>
                    setParams((current) => {
                      const next = new URLSearchParams(current);
                      next.set("school", school.id);
                      if (search) {
                        next.set("q", search);
                      }
                      return next;
                    })
                  }
                  className={`w-full rounded-[1.5rem] border p-4 text-start transition ${
                    selectedId === school.id
                      ? "border-cyan-300/30 bg-cyan-400/10"
                      : "border-white/6 bg-white/[0.03] hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-[var(--app-text)]">
                        {school.name}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">
                        {school.admin_email}
                      </div>
                    </div>
                    <StatusBadge
                      status={school.status}
                      className="px-2.5 py-0.5 text-[9px] tracking-[0.14em]"
                    />
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-[var(--app-text-muted)]">
                    <div>
                      {t("provider.schools.studentCount", {
                        defaultValue: "{{value}} students",
                        value: formatNumber(school.student_count),
                      })}
                    </div>
                    <div>
                      {t("provider.schools.revenueAmount", {
                        amount: formatCurrency(school.revenue_total),
                        defaultValue: "{{amount}} revenue",
                      })}
                    </div>
                    <div>
                      {t("provider.schools.memberCount", {
                        defaultValue: "{{value}} members",
                        value: formatNumber(school.user_count),
                      })}
                    </div>
                    <div>
                      {t("provider.schools.dueAmount", {
                        amount: formatCurrency(school.outstanding_amount),
                        defaultValue: "{{amount}} due",
                      })}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {schools.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={Building2}
                  title={t("provider.schools.emptyTitle", "No schools yet")}
                  description={t(
                    "provider.schools.emptyDescription",
                    "Create the first school tenant from the form below.",
                  )}
                />
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            className="px-4 py-3.5 xl:self-end xl:overflow-hidden"
            titleClassName="text-[11px] tracking-[0.18em]"
            subtitleClassName="mt-0.5 text-xs leading-5"
            title={t("provider.schools.createTitle", "Create School")}
            subtitle={t(
              "provider.schools.createSubtitle",
              "Provision a school and the first school-admin credential.",
            )}
          >
            <form
              className="space-y-3"
              onSubmit={schoolForm.handleSubmit((values) => {
                createSchool.mutate(values);
              })}
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <input
                    {...schoolForm.register("name")}
                    placeholder={t("provider.schools.schoolName", "School name")}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-[13px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  {schoolForm.formState.errors.name?.message ? (
                    <p className="mt-2 text-xs text-rose-500">
                      {schoolForm.formState.errors.name.message}
                    </p>
                  ) : null}
                </div>
                <div>
                  <input
                    {...schoolForm.register("email")}
                    placeholder={t(
                      "provider.schools.schoolBillingEmail",
                      "School billing email",
                    )}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-[13px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  {schoolForm.formState.errors.email?.message ? (
                    <p className="mt-2 text-xs text-rose-500">
                      {schoolForm.formState.errors.email.message}
                    </p>
                  ) : null}
                </div>
                <div>
                  <input
                    {...schoolForm.register("admin_name")}
                    placeholder={t("provider.schools.adminName", "Admin name")}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-[13px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  {schoolForm.formState.errors.admin_name?.message ? (
                    <p className="mt-2 text-xs text-rose-500">
                      {schoolForm.formState.errors.admin_name.message}
                    </p>
                  ) : null}
                </div>
                <div>
                  <input
                    {...schoolForm.register("admin_email")}
                    placeholder={t("provider.schools.adminEmail", "Admin email")}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-[13px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  {schoolForm.formState.errors.admin_email?.message ? (
                    <p className="mt-2 text-xs text-rose-500">
                      {schoolForm.formState.errors.admin_email.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr),auto]">
                <select
                  {...schoolForm.register("plan")}
                  className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-[13px] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                >
                  {planOptions.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={createSchool.isPending}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--app-primary)] px-5 py-2.5 text-[13px] font-medium text-slate-950 transition hover:brightness-110 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("provider.schools.createSubmit", "Create school")}
                </button>
              </div>
            </form>

            {lastCreatedSchool ? (
              <div className="mt-4 rounded-[1.25rem] border border-emerald-300/20 bg-emerald-400/10 p-3.5">
                <div className="text-xs tracking-[0.18em] text-emerald-100 uppercase">
                  {t("provider.schools.schoolProvisioned", "School Provisioned")}
                </div>
                <div className="mt-2 text-sm font-medium text-[var(--app-text)]">
                  {lastCreatedSchool.name}
                </div>
                <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                  {t("provider.schools.adminLogin", {
                    defaultValue: "Admin login: {{email}}",
                    email: lastCreatedSchool.admin_email,
                  })}
                </div>
                <div className="mt-3 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                  {t(
                    "provider.schools.oneTimeAdminPassword",
                    "One-time admin password",
                  )}
                </div>
                <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 font-mono text-sm text-[var(--app-text)]">
                  {lastCreatedSchool.temporary_admin_password ||
                    t("provider.common.notAvailable", "Unavailable")}
                </div>
                <div className="mt-2 text-xs text-[var(--app-text-muted)]">
                  {t(
                    "provider.schools.temporaryPasswordWarning",
                    "Share it now. This create response is the only place the temporary credential is exposed.",
                  )}
                </div>
              </div>
            ) : null}
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-5 xl:grid xl:h-full xl:min-h-0 xl:grid-rows-[auto,minmax(0,1fr)] xl:space-y-0 xl:gap-4 xl:overflow-hidden">
          {detailQuery.isLoading && selectedId ? (
            <InlineLoadingState label={t("provider.common.loading")} />
          ) : detailQuery.isError && selectedId ? (
            <SectionCard
              title={t("provider.schools.detailTitle", "School Detail")}
              subtitle={t(
                "provider.schools.detailLoadErrorSubtitle",
                "The selected school couldn't be loaded right now.",
              )}
            >
              <InlineErrorState
                title={t("provider.common.unavailableTitle")}
                description={t("provider.common.unavailableDescription")}
                onRetry={() => void detailQuery.refetch()}
              />
            </SectionCard>
          ) : selectedSchool ? (
            <>
              <SectionCard
                className="overflow-hidden px-4 py-3.5"
                titleClassName="text-[11px] tracking-[0.18em]"
                subtitleClassName="mt-0.5 text-xs leading-5"
                title={selectedSchool.name}
                subtitle={
                  activeView === "usage"
                    ? t("provider.schools.usageDetailSubtitle", {
                        defaultValue:
                          "{{plan}} plan - utilization and billing posture",
                        plan: t(`provider.plan.${selectedSchool.plan}`, {
                          defaultValue: selectedSchool.plan,
                        }),
                      })
                    : t("provider.schools.createdDetailSubtitle", {
                        createdAt: formatDate(selectedSchool.created_at),
                        defaultValue: "{{plan}} plan - created {{createdAt}}",
                        plan: t(`provider.plan.${selectedSchool.plan}`, {
                          defaultValue: selectedSchool.plan,
                        }),
                      })
                }
                action={<StatusBadge status={selectedSchool.status} />}
              >
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-8">
                  <div className="rounded-[1.35rem] border border-white/6 bg-black/10 p-3.5 xl:col-span-4">
                    <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-[var(--app-text)]">
                      <TrendingUp className="h-3.5 w-3.5 text-[var(--app-primary)]" />
                      {t("provider.schools.capacity", "Capacity")}
                    </div>
                    <div className="space-y-3">
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs text-[var(--app-text-muted)]">
                          <span>{t("provider.schools.students", "Students")}</span>
                          <span>
                            {formatNumber(selectedSchool.usage.student_count)} /{" "}
                            {formatNumber(selectedSchool.max_students)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/6">
                          <div
                            className="h-2 rounded-full bg-cyan-300"
                            style={{
                              width: `${Math.min(selectedSchool.student_utilization, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between text-xs text-[var(--app-text-muted)]">
                          <span>{t("provider.schools.faculty", "Faculty")}</span>
                          <span>
                            {formatNumber(selectedSchool.usage.teacher_count)} /{" "}
                            {formatNumber(selectedSchool.max_teachers)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/6">
                          <div
                            className="h-2 rounded-full bg-amber-200"
                            style={{
                              width: `${Math.min(selectedSchool.teacher_utilization, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[1.35rem] border border-white/6 bg-black/10 p-3.5 xl:col-span-4">
                    <div className="mb-2.5 flex items-center gap-2 text-[13px] font-medium text-[var(--app-text)]">
                      <CreditCard className="h-3.5 w-3.5 text-[var(--app-primary)]" />
                      {t("provider.schools.billingPosture", "Billing posture")}
                    </div>
                    {billingQuery.isLoading ? (
                      <InlineLoadingState label={t("provider.common.loading")} />
                    ) : billingQuery.isError || !schoolBilling ? (
                      <InlineErrorState
                        title={t("provider.common.unavailableTitle")}
                        description={t(
                          "provider.schools.billingPostureLoadError",
                          "Billing posture for this school couldn't be loaded.",
                        )}
                        onRetry={() => void billingQuery.refetch()}
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-3 text-[13px]">
                        <div>
                          <div className="text-[var(--app-text-muted)]">
                            {t("provider.schools.paid", "Paid")}
                          </div>
                          <div className="mt-1 text-base font-semibold text-[var(--app-text)]">
                            {formatCurrency(schoolBilling.summary.amount_paid)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--app-text-muted)]">
                            {t("provider.schools.outstanding", "Outstanding")}
                          </div>
                          <div className="mt-1 text-base font-semibold text-[var(--app-text)]">
                            {formatCurrency(schoolBilling.summary.amount_remaining)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--app-text-muted)]">
                            {t("provider.schools.invoices", "Invoices")}
                          </div>
                          <div className="mt-1 text-base font-semibold text-[var(--app-text)]">
                            {formatNumber(schoolBilling.summary.invoice_count)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--app-text-muted)]">
                            {t("provider.schools.overdue", "Overdue")}
                          </div>
                          <div className="mt-1 text-base font-semibold text-[var(--app-text)]">
                            {formatNumber(schoolBilling.summary.overdue_count)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="rounded-[1.35rem] border border-white/6 bg-black/10 p-3.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--app-text-muted)]">
                      <HeartPulse className="h-3.5 w-3.5 text-rose-300" />
                      {t("provider.schools.healthRecords", "Health records")}
                    </div>
                    <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
                      {formatNumber(selectedSchool.usage.medical_record_count)}
                    </div>
                    <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                      {t(
                        "provider.schools.recentClinicVisits",
                        "{{count}} recent clinic visit(s)",
                        {
                          count: selectedSchool.usage.recent_clinic_visit_count,
                        },
                      )}
                    </div>
                  </div>
                  <div className="rounded-[1.35rem] border border-white/6 bg-black/10 p-3.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--app-text-muted)]">
                      <Bus className="h-3.5 w-3.5 text-amber-200" />
                      {t("provider.schools.transportAssignments", "Transport assignments")}
                    </div>
                    <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
                      {formatNumber(selectedSchool.usage.transport_assignment_count)}
                    </div>
                    <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                      {t("provider.schools.transportRoutes", "{{count}} route(s)", {
                        count: selectedSchool.usage.transport_route_count,
                      })}
                    </div>
                  </div>
                  <div className="rounded-[1.35rem] border border-white/6 bg-black/10 p-3.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--app-text-muted)]">
                      <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                      {t("provider.schools.liveGpsRoutes", "Live GPS routes")}
                    </div>
                    <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
                      {formatNumber(selectedSchool.usage.live_transport_route_count)}
                    </div>
                    <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                      {t(
                        "provider.schools.liveGpsRoutesMeta",
                        "Routes currently reporting coordinates",
                      )}
                    </div>
                  </div>
                </div>

                <form
                  className="mt-4 rounded-[1.35rem] border border-cyan-300/15 bg-cyan-400/[0.04] p-3.5"
                  onSubmit={schoolProfileForm.handleSubmit((values) => {
                    updateSchoolProfile.mutate(values);
                  })}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--app-text)]">
                        <Building2 className="h-3.5 w-3.5 text-[var(--app-primary)]" />
                        {t("provider.schools.profileEditor", "School profile")}
                      </div>
                      <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                        {t(
                          "provider.schools.profileEditorSubtitle",
                          "Contact, admin, timezone, and capacity controls.",
                        )}
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={
                        updateSchoolProfile.isPending ||
                        !schoolProfileForm.formState.isDirty
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--app-primary)] px-4 py-2 text-[12px] font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {updateSchoolProfile.isPending
                        ? t("provider.schools.savingProfile", "Saving profile")
                        : t("provider.schools.saveProfile", "Save profile")}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.schoolName", "School name")}
                      </span>
                      <input
                        {...schoolProfileForm.register("name")}
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.name?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.name.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t(
                          "provider.schools.schoolBillingEmail",
                          "School billing email",
                        )}
                      </span>
                      <input
                        {...schoolProfileForm.register("email")}
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.email?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.email.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.adminEmail", "Admin email")}
                      </span>
                      <input
                        {...schoolProfileForm.register("admin_email")}
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.admin_email?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.admin_email.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.phone", "Phone")}
                      </span>
                      <input
                        {...schoolProfileForm.register("phone")}
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.phone?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.phone.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5 md:col-span-2">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.address", "Address")}
                      </span>
                      <textarea
                        {...schoolProfileForm.register("address")}
                        rows={2}
                        className="min-h-20 w-full resize-y rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.address?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.address.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.timezone", "Timezone")}
                      </span>
                      <input
                        {...schoolProfileForm.register("timezone")}
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.timezone?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.timezone.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.country", "Country")}
                      </span>
                      <input
                        {...schoolProfileForm.register("country")}
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.country?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.country.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.maxStudents", "Max students")}
                      </span>
                      <input
                        {...schoolProfileForm.register("max_students")}
                        inputMode="numeric"
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.max_students?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.max_students.message}
                        </p>
                      ) : null}
                    </label>

                    <label className="space-y-1.5">
                      <span className="text-[10px] font-semibold tracking-[0.14em] text-[var(--app-text-muted)] uppercase">
                        {t("provider.schools.maxTeachers", "Max teachers")}
                      </span>
                      <input
                        {...schoolProfileForm.register("max_teachers")}
                        inputMode="numeric"
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
                      />
                      {schoolProfileForm.formState.errors.max_teachers?.message ? (
                        <p className="text-[11px] text-rose-400">
                          {schoolProfileForm.formState.errors.max_teachers.message}
                        </p>
                      ) : null}
                    </label>
                  </div>
                </form>

                <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                  <div className="rounded-[1.35rem] border border-white/6 bg-black/10 p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--app-text)]">
                        <HeartPulse className="h-3.5 w-3.5 text-rose-300" />
                        {t(
                          "provider.schools.recentClinicFeed",
                          "Recent clinic visits",
                        )}
                      </div>
                      <span className="rounded-full border border-white/10 bg-white/6 px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-muted)]">
                        {formatNumber(
                          selectedSchool.operations.recent_clinic_visits.length,
                        )}
                      </span>
                    </div>
                    {selectedSchool.operations.recent_clinic_visits.length ? (
                      <div className="space-y-2.5">
                        {selectedSchool.operations.recent_clinic_visits
                          .slice(0, 3)
                          .map((visit) => {
                            const notes = [
                              visit.allergies,
                              visit.conditions,
                              visit.medications,
                            ]
                              .filter(Boolean)
                              .join(" / ");
                            return (
                              <div
                                key={visit.record_id}
                                className="rounded-[1.15rem] border border-white/6 bg-white/[0.03] p-3"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-[var(--app-text)]">
                                      {visit.student_name ??
                                        t(
                                          "provider.schools.studentFallback",
                                          "Student",
                                        )}
                                    </p>
                                    <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                                      {visit.grade ??
                                        t(
                                          "provider.schools.gradeNotRecorded",
                                          "Grade not recorded",
                                        )}
                                      {visit.blood_type
                                        ? ` / ${visit.blood_type}`
                                        : ""}
                                    </p>
                                  </div>
                                  <span className="shrink-0 text-xs font-semibold text-rose-100">
                                    {formatDate(visit.last_clinic_visit)}
                                  </span>
                                </div>
                                <p className="mt-2 line-clamp-2 text-xs text-[var(--app-text-muted)]">
                                  {notes ||
                                    t(
                                      "provider.schools.noHealthAlerts",
                                      "No allergies, conditions, or medications listed.",
                                    )}
                                </p>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <EmptyState
                        icon={HeartPulse}
                        title={t(
                          "provider.schools.noClinicVisits",
                          "No clinic visits recorded",
                        )}
                        description={t(
                          "provider.schools.noClinicVisitsDescription",
                          "Recent school clinic visits will appear here once the school records them.",
                        )}
                      />
                    )}
                  </div>

                  <div className="rounded-[1.35rem] border border-white/6 bg-black/10 p-3.5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--app-text)]">
                        <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                        {t("provider.schools.liveGpsFeed", "Live GPS feed")}
                      </div>
                      <span className="rounded-full border border-white/10 bg-white/6 px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-muted)]">
                        {formatNumber(
                          selectedSchool.operations.live_transport_routes.length,
                        )}
                      </span>
                    </div>
                    {selectedSchool.operations.live_transport_routes.length ? (
                      <div className="space-y-2.5">
                        {selectedSchool.operations.live_transport_routes
                          .slice(0, 3)
                          .map((route) => (
                            <div
                              key={route.id}
                              className="rounded-[1.15rem] border border-white/6 bg-white/[0.03] p-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-[var(--app-text)]">
                                    {route.route_name}
                                  </p>
                                  <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                                    {route.vehicle_number ??
                                      t(
                                        "provider.schools.noVehicle",
                                        "No vehicle assigned",
                                      )}
                                    {route.driver_name
                                      ? ` / ${route.driver_name}`
                                      : ""}
                                  </p>
                                </div>
                                <StatusBadge
                                  status={route.status}
                                  className="px-2.5 py-0.5 text-[9px] tracking-[0.14em]"
                                />
                              </div>
                              <div className="mt-2 grid gap-2 text-xs text-[var(--app-text-muted)] sm:grid-cols-2">
                                <span>
                                  {formatCoordinatePair(
                                    route.current_latitude,
                                    route.current_longitude,
                                    t(
                                      "provider.schools.locationNotAvailable",
                                      "Location not available",
                                    ),
                                  )}
                                </span>
                                <span className="sm:text-end">
                                  {formatDateTime(route.location_updated_at)}
                                </span>
                                <span>
                                  {t(
                                    "provider.schools.assignedStudents",
                                    "{{count}} assigned",
                                    {
                                      count: route.assigned_student_count,
                                    },
                                  )}
                                </span>
                                <span className="sm:text-end">
                                  {route.location_source ??
                                    t(
                                      "provider.schools.sourceNotRecorded",
                                      "Source not recorded",
                                    )}
                                </span>
                              </div>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <EmptyState
                        icon={MapPin}
                        title={t(
                          "provider.schools.noLiveGps",
                          "No routes reporting GPS",
                        )}
                        description={t(
                          "provider.schools.noLiveGpsDescription",
                          "Live route coordinates will appear here after a school route reports location data.",
                        )}
                      />
                    )}

                    <div className="mt-3 rounded-[1.15rem] border border-emerald-300/15 bg-emerald-400/5 p-3">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold tracking-[0.14em] text-emerald-100 uppercase">
                            {t(
                              "provider.schools.providerGpsUpdate",
                              "Provider GPS Update",
                            )}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[var(--app-text-muted)]">
                            {selectedTransportRoute
                              ? selectedTransportRoute.route_name
                              : t(
                                  "provider.schools.noTransportRoute",
                                  "No transport route",
                                )}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-muted)]">
                          {t("provider.schools.routeCount", "{{count}} route(s)", {
                            count: selectedTransportRoutes.length,
                          })}
                        </span>
                      </div>

                      {selectedTransportRoutes.length ? (
                        <form
                          className="space-y-2.5"
                          onSubmit={transportLocationForm.handleSubmit((values) => {
                            if (!locationRouteId) {
                              toast.error(
                                t(
                                  "provider.schools.chooseTransportRoute",
                                  "Choose a transport route",
                                ),
                              );
                              return;
                            }

                            updateTransportLocation.mutate({
                              routeId: locationRouteId,
                              values,
                            });
                          })}
                        >
                          <select
                            value={locationRouteId}
                            onChange={(event) => setLocationRouteId(event.target.value)}
                            className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-emerald-300/20"
                            aria-label={t(
                              "provider.schools.transportRoute",
                              "Transport route",
                            )}
                          >
                            {selectedTransportRoutes.map((route) => (
                              <option key={route.id} value={route.id}>
                                {route.route_name}
                                {route.vehicle_number
                                  ? ` / ${route.vehicle_number}`
                                  : ""}
                              </option>
                            ))}
                          </select>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div>
                              <input
                                {...transportLocationForm.register("current_latitude")}
                                inputMode="decimal"
                                placeholder={t("provider.schools.latitude", "Latitude")}
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-300/20"
                              />
                              {transportLocationForm.formState.errors.current_latitude
                                ?.message ? (
                                <p className="mt-1 text-[11px] text-rose-400">
                                  {
                                    transportLocationForm.formState.errors
                                      .current_latitude.message
                                  }
                                </p>
                              ) : null}
                            </div>
                            <div>
                              <input
                                {...transportLocationForm.register("current_longitude")}
                                inputMode="decimal"
                                placeholder={t(
                                  "provider.schools.longitude",
                                  "Longitude",
                                )}
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-300/20"
                              />
                              {transportLocationForm.formState.errors.current_longitude
                                ?.message ? (
                                <p className="mt-1 text-[11px] text-rose-400">
                                  {
                                    transportLocationForm.formState.errors
                                      .current_longitude.message
                                  }
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div>
                              <input
                                {...transportLocationForm.register(
                                  "location_accuracy_meters",
                                )}
                                inputMode="decimal"
                                placeholder={t(
                                  "provider.schools.accuracyMeters",
                                  "Accuracy meters",
                                )}
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-300/20"
                              />
                              {transportLocationForm.formState.errors
                                .location_accuracy_meters?.message ? (
                                <p className="mt-1 text-[11px] text-rose-400">
                                  {
                                    transportLocationForm.formState.errors
                                      .location_accuracy_meters.message
                                  }
                                </p>
                              ) : null}
                            </div>
                            <div>
                              <input
                                {...transportLocationForm.register("location_source")}
                                placeholder={t("provider.schools.source", "Source")}
                                className="w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-[12px] text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-300/20"
                              />
                              {transportLocationForm.formState.errors.location_source
                                ?.message ? (
                                <p className="mt-1 text-[11px] text-rose-400">
                                  {
                                    transportLocationForm.formState.errors
                                      .location_source.message
                                  }
                                </p>
                              ) : null}
                            </div>
                          </div>

                          {selectedTransportRoute ? (
                            <div className="grid gap-2 rounded-2xl border border-white/6 bg-black/10 px-3 py-2 text-[11px] text-[var(--app-text-muted)] sm:grid-cols-2">
                              <span>
                                {formatCoordinatePair(
                                  selectedTransportRoute.current_latitude,
                                  selectedTransportRoute.current_longitude,
                                  t(
                                    "provider.schools.locationNotAvailable",
                                    "Location not available",
                                  ),
                                )}
                              </span>
                              <span className="sm:text-end">
                                {formatDateTime(
                                  selectedTransportRoute.location_updated_at,
                                )}
                              </span>
                            </div>
                          ) : null}

                          <button
                            type="submit"
                            disabled={
                              updateTransportLocation.isPending || !locationRouteId
                            }
                            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-300 px-4 py-2 text-[12px] font-semibold text-slate-950 transition hover:brightness-105 disabled:opacity-60"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            {updateTransportLocation.isPending
                              ? t("provider.schools.updatingGps", "Updating GPS")
                              : t(
                                  "provider.schools.updateLiveGps",
                                  "Update live GPS",
                                )}
                          </button>
                        </form>
                      ) : (
                        <EmptyState
                          icon={Bus}
                          title={t(
                            "provider.schools.noTransportRoutes",
                            "No transport routes",
                          )}
                          description={t(
                            "provider.schools.noTransportRoutesDescription",
                            "School transport routes will appear here after the school creates them.",
                          )}
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-8">
                  <select
                    value={selectedSchool.plan}
                    onChange={(event) => {
                      const nextPlan = event.target.value;
                      if (!isProviderBillingPlan(nextPlan)) {
                        toast.error(
                          t(
                            "provider.schools.invalidPlan",
                            "Choose a valid plan.",
                          ),
                        );
                        return;
                      }
                      planMutation.mutate(nextPlan);
                    }}
                    className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-[13px] text-[var(--app-text)] focus:outline-none xl:col-span-2"
                  >
                    {planOptions.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    {...trialForm.register("trial_ends_at")}
                    className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-[13px] text-[var(--app-text)] focus:outline-none xl:col-span-2"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void trialForm.handleSubmit((values) => {
                        trialMutation.mutate(values);
                      })()
                    }
                    className="rounded-2xl border border-white/10 bg-white/6 px-4 py-2 text-[13px] text-[var(--app-text)] transition hover:bg-white/10 xl:col-span-2"
                  >
                    {t("provider.schools.extendTrial", "Extend trial")}
                  </button>
                  <div className="grid grid-cols-3 gap-2 xl:col-span-2">
                    <button
                      type="button"
                      onClick={() => lifecycleMutation.mutate("activate")}
                      className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-2 text-[12px] text-emerald-100 transition hover:bg-emerald-400/20"
                    >
                      {t("provider.schools.activate", "Activate")}
                    </button>
                    <button
                      type="button"
                      onClick={() => lifecycleMutation.mutate("suspend")}
                      className="rounded-2xl border border-amber-300/20 bg-amber-400/10 px-2.5 py-2 text-[12px] text-amber-100 transition hover:bg-amber-400/20"
                    >
                      {t("provider.schools.suspend", "Suspend")}
                    </button>
                    <button
                      type="button"
                      onClick={() => lifecycleMutation.mutate("cancel")}
                      className="rounded-2xl border border-rose-300/20 bg-rose-400/10 px-2.5 py-2 text-[12px] text-rose-100 transition hover:bg-rose-400/20"
                    >
                      {t("provider.schools.cancel", "Cancel")}
                    </button>
                  </div>
                </div>
              </SectionCard>

              <div className="grid grid-cols-1 gap-4 xl:min-h-0 xl:grid-cols-8">
                <SectionCard
                  className="px-4 py-3.5 xl:col-span-4 xl:flex xl:min-h-0 xl:flex-col xl:overflow-hidden"
                  titleClassName="text-[11px] tracking-[0.18em]"
                  subtitleClassName="mt-0.5 text-xs leading-5"
                  title={t("provider.schools.billingTimeline", "Billing Timeline")}
                  subtitle={t(
                    "provider.schools.billingTimelineSubtitle",
                    "Manual events, plan changes, and payment notes.",
                  )}
                >
                  {billingQuery.isLoading ? (
                    <InlineLoadingState label={t("provider.common.loading")} />
                  ) : billingQuery.isError ? (
                    <InlineErrorState
                      title={t("provider.common.unavailableTitle")}
                      description={t(
                        "provider.schools.billingEventsLoadError",
                        "Billing events for this school couldn't be loaded.",
                      )}
                      onRetry={() => void billingQuery.refetch()}
                    />
                  ) : (schoolBilling?.events?.length ?? 0) === 0 ? (
                    <EmptyState
                      icon={CreditCard}
                      title={t(
                        "provider.schools.noBillingEvents",
                        "No billing events yet",
                      )}
                      description={t(
                        "provider.schools.noBillingEventsDescription",
                        "Manual billing notes, plan changes, and payment activity will appear here when they happen.",
                      )}
                    />
                  ) : (
                    <div className="space-y-3 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pe-1">
                      {(schoolBilling?.events ?? []).slice(0, 4).map((event) => (
                        <div
                          key={event.id}
                          className="rounded-[1.25rem] border border-white/6 bg-white/[0.03] p-3.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <StatusBadge status={event.event_type} />
                            <span className="text-xs text-[var(--app-text-muted)]">
                              {formatDate(event.created_at)}
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-[var(--app-text)]">
                            {event.notes ||
                              `${event.old_value || "-"} / ${event.new_value || "-"}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </SectionCard>

                <SectionCard
                  className="px-4 py-3.5 xl:col-span-4 xl:flex xl:min-h-0 xl:flex-col xl:overflow-hidden"
                  titleClassName="text-[11px] tracking-[0.18em]"
                  subtitleClassName="mt-0.5 text-xs leading-5"
                  title={t("provider.schools.recentActivity", "Recent Activity")}
                  subtitle={t(
                    "provider.schools.recentActivitySubtitle",
                    "Latest audit events tied to this school tenant.",
                  )}
                >
                  {selectedSchool.recent_activity.length === 0 ? (
                    <EmptyState
                      icon={LifeBuoy}
                      title={t(
                        "provider.schools.noRecentActivity",
                        "No recent activity yet",
                      )}
                      description={t(
                        "provider.schools.noRecentActivityDescription",
                        "School lifecycle and audit activity will appear here once this tenant starts generating operating events.",
                      )}
                    />
                  ) : (
                    <div className="space-y-3 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:pe-1">
                      {selectedSchool.recent_activity.slice(0, 4).map((item) => (
                        <div
                          key={item.id}
                          className="rounded-[1.25rem] border border-white/6 bg-black/10 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="text-sm font-medium text-[var(--app-text)]">
                              {item.action.replace(/_/g, " ")}
                            </div>
                            <span className="text-xs text-[var(--app-text-muted)]">
                              {formatDate(item.created_at)}
                            </span>
                          </div>
                          {item.details ? (
                            <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                              {item.details}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </SectionCard>
              </div>
            </>
          ) : (
            <SectionCard
              title={t("provider.schools.detailTitle", "School Detail")}
              subtitle={t(
                "provider.schools.noSelectionSubtitle",
                "Select a school to inspect lifecycle, capacity, and billing.",
              )}
            >
              <EmptyState
                icon={ShieldCheck}
                title={t("provider.schools.noSchoolSelected", "No school selected")}
                description={t(
                  "provider.schools.noSchoolSelectedDescription",
                  "Choose a tenant from the list to open its operating profile.",
                )}
              />
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
}
