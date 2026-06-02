import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, LifeBuoy, Search, UserRound, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import type { TFunction } from "i18next";
import { z } from "zod";
import {
  getProviderErrorMessage,
  providerGet,
  providerPatch,
  providerPost,
} from "../api";
import { useProviderSubroute } from "../routing";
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
  formatNumber,
} from "../ui";
import type {
  ProviderBillingPlan,
  ProviderClientSummary,
  ProviderCreateIndividualRequest,
  ProviderCreatedIndividual,
  ProviderDirectoryUser,
  ProviderIndividualBilling,
  ProviderIndividualDetail,
  ProviderIndividualSummary,
  ProviderSupportTicketRow,
  ProviderUpdateIndividualRequest,
} from "../../../types/provider";

const clientViews = ["directory", "individuals", "identity"] as const;
const providerBillingPlans = [
  "starter",
  "professional",
  "enterprise",
] as const satisfies readonly ProviderBillingPlan[];

function isProviderBillingPlan(value: string): value is ProviderBillingPlan {
  return providerBillingPlans.some((plan) => plan === value);
}

const createIndividualSchema = (t: TFunction) => z.object({
  name: z
    .string()
    .trim()
    .min(
      2,
      t(
        "provider.clients.validation.fullNameMin",
        "Full name must be at least 2 characters",
      ),
    ),
  email: z
    .string()
    .trim()
    .email(
      t(
        "provider.clients.validation.validLoginEmail",
        "Enter a valid login email",
      ),
    ),
  billing_email: z
    .string()
    .trim()
    .refine(
      (value) =>
        value.length === 0 || z.string().email().safeParse(value).success,
      {
        message: t(
          "provider.clients.validation.validBillingEmail",
          "Enter a valid billing email",
        ),
      },
    ),
  plan: z.enum(providerBillingPlans),
  onboarding_mode: z.enum(["invite", "temp_password"]),
});

const editIndividualSchema = (t: TFunction) => z.object({
  display_name: z
    .string()
    .trim()
    .min(
      2,
      t(
        "provider.clients.validation.displayNameMin",
        "Display name must be at least 2 characters",
      ),
    ),
  email: z
    .string()
    .trim()
    .email(
      t(
        "provider.clients.validation.validLoginEmail",
        "Enter a valid login email",
      ),
    ),
  billing_email: z
    .string()
    .trim()
    .refine(
      (value) =>
        value.length === 0 || z.string().email().safeParse(value).success,
      {
        message: t(
          "provider.clients.validation.validBillingEmail",
          "Enter a valid billing email",
        ),
      },
    ),
});

type CreateIndividualFormValues = z.infer<
  ReturnType<typeof createIndividualSchema>
>;
type EditIndividualFormValues = z.infer<ReturnType<typeof editIndividualSchema>>;

const initialCreateFormValues: CreateIndividualFormValues = {
  name: "",
  email: "",
  billing_email: "",
  plan: "starter",
  onboarding_mode: "invite",
};

const initialEditFormValues: EditIndividualFormValues = {
  display_name: "",
  email: "",
  billing_email: "",
};

export default function ProviderClients() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(clientViews, "directory");
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<ProviderBillingPlan>("starter");
  const [lastCreatedIndividual, setLastCreatedIndividual] =
    useState<ProviderCreatedIndividual | null>(null);
  const selectedId = params.get("individual");
  const createIndividualValidationSchema = useMemo(
    () => createIndividualSchema(t),
    [t],
  );
  const editIndividualValidationSchema = useMemo(
    () => editIndividualSchema(t),
    [t],
  );
  const createIndividualForm = useForm<CreateIndividualFormValues>({
    resolver: zodResolver(createIndividualValidationSchema),
    defaultValues: initialCreateFormValues,
  });
  const editIndividualForm = useForm<EditIndividualFormValues>({
    resolver: zodResolver(editIndividualValidationSchema),
    defaultValues: initialEditFormValues,
  });

  const summaryQuery = useQuery({
    queryKey: ["provider", "clients", "summary"],
    queryFn: () =>
      providerGet<ProviderClientSummary>("/provider/clients/summary"),
  });

  const clientsQuery = useQuery({
    queryKey: ["provider", "clients", "directory", search],
    queryFn: () =>
      providerGet<ProviderDirectoryUser[]>("/provider/clients", {
        q: search || undefined,
      }),
  });

  const individualsQuery = useQuery({
    queryKey: ["provider", "individuals", search],
    queryFn: () =>
      providerGet<ProviderIndividualSummary[]>("/provider/individuals", {
        q: search || undefined,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["provider", "individual", selectedId],
    queryFn: () =>
      providerGet<ProviderIndividualDetail>(`/provider/individuals/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const billingQuery = useQuery({
    queryKey: ["provider", "individual", selectedId, "billing"],
    queryFn: () =>
      providerGet<ProviderIndividualBilling>(
        `/provider/individuals/${selectedId}/billing`,
      ),
    enabled: Boolean(selectedId),
  });

  const supportQuery = useQuery({
    queryKey: ["provider", "individual", selectedId, "support"],
    queryFn: () =>
      providerGet<ProviderSupportTicketRow[]>(
        `/provider/individuals/${selectedId}/support`,
      ),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    if (!selectedId && individualsQuery.data && individualsQuery.data.length > 0) {
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("individual", individualsQuery.data[0].id);
        return next;
      });
    }
  }, [individualsQuery.data, selectedId, setParams]);

  useEffect(() => {
    if (detailQuery.data?.plan) {
      setSelectedPlan(detailQuery.data.plan);
    }
  }, [detailQuery.data?.plan]);

  useEffect(() => {
    if (!detailQuery.data) {
      editIndividualForm.reset(initialEditFormValues);
      return;
    }

    editIndividualForm.reset({
      display_name: detailQuery.data.display_name,
      email: detailQuery.data.user_email,
      billing_email: detailQuery.data.billing_email ?? "",
    });
  }, [detailQuery.data, editIndividualForm]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["provider", "clients"] });
    await queryClient.invalidateQueries({ queryKey: ["provider", "individual"] });
    await queryClient.invalidateQueries({ queryKey: ["provider", "individuals"] });
  };

  const createIndividual = useMutation({
    mutationFn: (values: CreateIndividualFormValues) =>
      providerPost<ProviderCreatedIndividual, ProviderCreateIndividualRequest>(
        "/provider/individuals",
        {
          ...values,
          billing_email: values.billing_email.trim() || undefined,
        },
      ),
    onSuccess: async (created) => {
      toast.success(
        created.onboarding_mode === "invite"
          ? t("provider.clients.inviteSent", "Invite sent")
          : t(
              "provider.clients.individualAccountCreated",
              "Individual account created",
            ),
      );
      createIndividualForm.reset(initialCreateFormValues);
      setLastCreatedIndividual(created);
      setParams((current) => {
        const next = new URLSearchParams(current);
        next.set("individual", created.id);
        return next;
      });
      await invalidate();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t(
            "provider.clients.createIndividualError",
            "Unable to create individual account",
          ),
        ),
      ),
  });

  const lifecycleMutation = useMutation({
    mutationFn: (action: "activate" | "suspend" | "cancel") =>
      providerPost<ProviderIndividualDetail, { notes?: string }>(
        `/provider/individuals/${selectedId}/${action}`,
        {},
      ),
    onSuccess: async () => {
      toast.success(t("provider.clients.lifecycleUpdated", "Lifecycle updated"));
      await invalidate();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.clients.lifecycleUpdateError", "Unable to update lifecycle"),
        ),
      ),
  });

  const planMutation = useMutation({
    mutationFn: () =>
      providerPost<ProviderIndividualDetail, { plan: ProviderBillingPlan }>(
        `/provider/individuals/${selectedId}/plan`,
        {
          plan: selectedPlan,
        },
      ),
    onSuccess: async () => {
      toast.success(t("provider.clients.planUpdated", "Plan updated"));
      await invalidate();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.clients.planUpdateError", "Unable to update plan"),
        ),
      ),
  });

  const profileMutation = useMutation({
    mutationFn: (payload: ProviderUpdateIndividualRequest) =>
      providerPatch<ProviderIndividualDetail, ProviderUpdateIndividualRequest>(
        `/provider/individuals/${selectedId}`,
        payload,
      ),
    onSuccess: async () => {
      toast.success(t("provider.clients.profileUpdated", "Profile updated"));
      await invalidate();
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.clients.profileUpdateError", "Unable to update profile"),
        ),
      ),
  });

  const directory = clientsQuery.data ?? [];
  const individuals = individualsQuery.data ?? [];
  const summary = summaryQuery.data;
  const selected = detailQuery.data;
  const planOptions = useMemo(
    () =>
      providerBillingPlans.map((plan) => ({
        id: plan,
        label: t(`provider.plan.${plan}`),
      })),
    [t],
  );
  const onboardingOptions = useMemo(
    () => [
      { id: "invite", label: t("provider.clients.inviteFlow", "Invite flow") },
      {
        id: "temp_password",
        label: t("provider.clients.tempPassword", "Temp password"),
      },
    ],
    [t],
  );

  const metricCards = useMemo(
    () =>
      summary
        ? [
            {
              label: t("provider.clients.managedIdentities", "Managed Identities"),
              value: summary.total,
            },
            {
              label: t("provider.clients.directIndividuals", "Direct Individuals"),
              value: summary.individuals,
            },
            {
              label: t("provider.clients.schoolAdmins", "School Admins"),
              value: summary.admins,
            },
            {
              label: t("provider.clients.activeThisMonth", "Active This Month"),
              value: summary.activeThisMonth,
            },
          ]
        : [],
    [summary, t],
  );

  if (summaryQuery.isLoading || clientsQuery.isLoading || individualsQuery.isLoading) {
    return <PageLoader />;
  }

  if (summaryQuery.isError || clientsQuery.isError || individualsQuery.isError) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.common.unavailableDescription")}
        onRetry={() => {
          void summaryQuery.refetch();
          void clientsQuery.refetch();
          void individualsQuery.refetch();
        }}
      />
    );
  }

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`clients-${activeView}`}
    >
      <SectionCard
        title={
          activeView === "directory"
            ? t("provider.clients.titleDirectory", "Identity Directory")
            : activeView === "individuals"
              ? t(
                  "provider.clients.titleDirectIndividuals",
                  "Direct Individual Accounts",
                )
              : t("provider.clients.titleIdentityBreakdown", "Identity Breakdown")
        }
        subtitle={
          activeView === "directory"
            ? t(
                "provider.clients.subtitleDirectory",
                "Search everyone the provider console can reach across schools and direct accounts.",
              )
            : activeView === "individuals"
              ? t(
                  "provider.clients.subtitleDirectIndividuals",
                  "Create and manage direct customer accounts owned by the provider.",
                )
              : t(
                  "provider.clients.subtitleIdentityBreakdown",
                  "Role mix, audience mix, and activation posture across the identity surface.",
                )
        }
      >
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {metricCards.map((card) => (
            <div
              key={card.label}
              className="rounded-[2rem] border border-white/6 bg-white/[0.03] p-5"
            >
              <div className="text-[10px] tracking-[0.2em] text-[var(--app-text-muted)] uppercase">
                {card.label}
              </div>
              <div className="mt-3 text-3xl font-semibold text-[var(--app-text)]">
                {formatNumber(card.value)}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {summary?.identityBreakdown.slice(0, 4).map((item) => (
          <div
            key={item.key}
            className="rounded-[2rem] border border-white/6 bg-black/10 p-5"
          >
            <div className="text-[10px] tracking-[0.2em] text-[var(--app-text-muted)] uppercase">
              {item.label}
            </div>
            <div className="mt-3 text-3xl font-semibold text-[var(--app-text)]">
              {formatNumber(item.count)}
            </div>
          </div>
        ))}
      </div>

      {activeView === "identity" && summary ? (
        <SectionCard
          title={t(
            "provider.clients.audienceActivationPosture",
            "Audience + Activation Posture",
          )}
          subtitle={t(
            "provider.clients.audienceActivationPostureSubtitle",
            "How identities are distributed and whether they are currently serviceable.",
          )}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
              <div className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                {t("provider.clients.providerAudience", "Provider audience")}
              </div>
              <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
                {formatNumber(summary.audienceBreakdown.provider)}
              </div>
            </div>
            <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
              <div className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                {t("provider.clients.schoolAudience", "School audience")}
              </div>
              <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
                {formatNumber(summary.audienceBreakdown.school)}
              </div>
            </div>
            <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
              <div className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                {t("provider.clients.directIndividuals", "Direct individuals")}
              </div>
              <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
                {formatNumber(summary.audienceBreakdown.individual)}
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4">
              <div className="text-sm font-medium text-[var(--app-text)]">
                {t("provider.clients.activationPosture", "Activation posture")}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-[var(--app-text-muted)]">
                <div>
                  {t("provider.clients.activeCount", {
                    defaultValue: "Active: {{value}}",
                    value: formatNumber(summary.activationBreakdown.active),
                  })}
                </div>
                <div>
                  {t("provider.clients.inactiveCount", {
                    defaultValue: "Inactive: {{value}}",
                    value: formatNumber(summary.activationBreakdown.inactive),
                  })}
                </div>
                <div>
                  {t("provider.clients.trialSchoolsCount", {
                    defaultValue: "Trial schools: {{value}}",
                    value: formatNumber(summary.activationBreakdown.trialSchools),
                  })}
                </div>
                <div>
                  {t("provider.clients.suspendedSchoolsCount", {
                    defaultValue: "Suspended schools: {{value}}",
                    value: formatNumber(
                      summary.activationBreakdown.suspendedSchools,
                    ),
                  })}
                </div>
                <div>
                  {t("provider.clients.trialIndividualsCount", {
                    defaultValue: "Trial individuals: {{value}}",
                    value: formatNumber(
                      summary.activationBreakdown.trialIndividuals,
                    ),
                  })}
                </div>
                <div>
                  {t("provider.clients.suspendedIndividualsCount", {
                    defaultValue: "Suspended individuals: {{value}}",
                    value: formatNumber(
                      summary.activationBreakdown.suspendedIndividuals,
                    ),
                  })}
                </div>
              </div>
            </div>
            <div className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4">
              <div className="text-sm font-medium text-[var(--app-text)]">
                {t("provider.clients.currentMonthActivity", "Current month activity")}
              </div>
              <div className="mt-3 text-3xl font-semibold text-[var(--app-text)]">
                {formatNumber(summary.activeThisMonth)}
              </div>
              <div className="mt-2 text-sm text-[var(--app-text-muted)]">
                {t(
                  "provider.clients.currentMonthActivityDescription",
                  "Distinct identities generated provider-visible activity in the current month.",
                )}
              </div>
            </div>
          </div>
        </SectionCard>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.9fr,1.4fr]">
        <div className="space-y-5">
          <SectionCard
            title={
              activeView === "identity"
                ? t("provider.clients.titleDirectory", "Identity Directory")
                : activeView === "individuals"
                  ? t("provider.clients.titleDirectory", "Identity Directory")
                  : t("provider.clients.titleDirectory", "Identity Directory")
            }
            subtitle={
              activeView === "identity"
                ? t(
                    "provider.clients.identityDirectorySubtitle",
                    "Use the directory to trace roles and audience membership across the provider surface.",
                  )
                : t(
                    "provider.clients.directorySearchSubtitle",
                    "Search everyone the provider console can reach.",
                  )
            }
          >
            <div className="relative mb-4">
              <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t(
                  "provider.clients.searchPlaceholder",
                  "Search by person, school, or account",
                )}
                className="w-full rounded-2xl border border-white/10 bg-black/20 py-2.5 pe-3 ps-10 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>
            <div className="max-h-[420px] space-y-3 overflow-y-auto pe-1">
              {directory.slice(0, 40).map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => {
                    const accountId = user.individual_account_id;
                    if (user.audience === "individual" && accountId) {
                      setParams((current) => {
                        const next = new URLSearchParams(current);
                        next.set("individual", accountId);
                        return next;
                      });
                    }
                  }}
                  className="w-full rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4 text-start transition hover:bg-white/[0.06]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {user.name ||
                          user.account_name ||
                          t(
                            "provider.clients.unknownIdentity",
                            "Unknown identity",
                          )}
                      </div>
                      <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                        {user.email}
                      </div>
                    </div>
                    <StatusBadge status={user.role} />
                  </div>
                  <div className="mt-2 text-xs text-[var(--app-text-muted)]">
                    {user.school_name || user.account_name || user.audience}
                  </div>
                </button>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title={t("provider.clients.createIndividual", "Create Individual")}
            subtitle={t(
              "provider.clients.createIndividualSubtitle",
              "Invite a direct customer or issue a one-time temporary password.",
            )}
          >
            <form
              className="space-y-3"
              onSubmit={createIndividualForm.handleSubmit((values) => {
                createIndividual.mutate(values);
              })}
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <input
                    {...createIndividualForm.register("name")}
                    placeholder={t("provider.clients.fullName", "Full name")}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  {createIndividualForm.formState.errors.name?.message ? (
                    <p className="mt-2 text-xs text-rose-500">
                      {createIndividualForm.formState.errors.name.message}
                    </p>
                  ) : null}
                </div>
                <div>
                  <input
                    {...createIndividualForm.register("email")}
                    placeholder={t("provider.clients.loginEmail", "Login email")}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  {createIndividualForm.formState.errors.email?.message ? (
                    <p className="mt-2 text-xs text-rose-500">
                      {createIndividualForm.formState.errors.email.message}
                    </p>
                  ) : null}
                </div>
                <div>
                  <input
                    {...createIndividualForm.register("billing_email")}
                    placeholder={t("provider.clients.billingEmail", "Billing email")}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                  {createIndividualForm.formState.errors.billing_email?.message ? (
                    <p className="mt-2 text-xs text-rose-500">
                      {createIndividualForm.formState.errors.billing_email.message}
                    </p>
                  ) : null}
                </div>
                <select
                  {...createIndividualForm.register("plan")}
                  className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
                >
                  {planOptions.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  {...createIndividualForm.register("onboarding_mode")}
                  className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
                >
                  {onboardingOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={createIndividual.isPending}
                  className="rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:opacity-60"
                >
                  {t("provider.clients.createAccount", "Create account")}
                </button>
              </div>
            </form>

            {lastCreatedIndividual ? (
              <div className="mt-4 rounded-[1.5rem] border border-cyan-300/20 bg-cyan-400/10 p-4">
                <div className="text-xs tracking-[0.18em] text-cyan-100 uppercase">
                  {t("provider.clients.onboardingResult", "Onboarding Result")}
                </div>
                <div className="mt-2 text-sm font-medium text-[var(--app-text)]">
                  {lastCreatedIndividual.user_email}
                </div>
                <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                  {t("provider.clients.onboardingMode", {
                    defaultValue: "Mode: {{mode}}",
                    mode:
                      onboardingOptions.find(
                        (option) =>
                          option.id === lastCreatedIndividual.onboarding_mode,
                      )?.label ?? lastCreatedIndividual.onboarding_mode,
                  })}
                </div>

                {lastCreatedIndividual.temporary_password ? (
                  <>
                    <div className="mt-3 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                      {t(
                        "provider.clients.oneTimeTemporaryPassword",
                        "One-time temporary password",
                      )}
                    </div>
                    <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 font-mono text-sm text-[var(--app-text)]">
                      {lastCreatedIndividual.temporary_password}
                    </div>
                  </>
                ) : null}

                {lastCreatedIndividual.activation_sent ? (
                  <div className="mt-3 text-sm text-[var(--app-text)]">
                    {lastCreatedIndividual.activation_expires_at
                      ? t("provider.clients.activationIssuedUntil", {
                          date: formatDate(
                            lastCreatedIndividual.activation_expires_at,
                          ),
                          defaultValue: "Activation issued until {{date}}.",
                        })
                      : t(
                          "provider.clients.activationIssued",
                          "Activation issued.",
                        )}
                  </div>
                ) : null}

                {lastCreatedIndividual.activation_preview_url ? (
                  <>
                    <div className="mt-3 text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
                      {t(
                        "provider.clients.previewActivationLink",
                        "Preview activation link",
                      )}
                    </div>
                    <a
                      href={lastCreatedIndividual.activation_preview_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 block break-all rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-cyan-100 underline decoration-cyan-300/40 underline-offset-4"
                    >
                      {lastCreatedIndividual.activation_preview_url}
                    </a>
                  </>
                ) : null}
              </div>
            ) : null}
          </SectionCard>
        </div>

        <div className="space-y-5">
          {detailQuery.isLoading && selectedId ? (
            <InlineLoadingState label={t("provider.common.loading")} />
          ) : detailQuery.isError && selectedId ? (
            <SectionCard
              title={t("provider.clients.individualDetail", "Individual Detail")}
              subtitle={t(
                "provider.clients.individualDetailLoadErrorSubtitle",
                "The selected account couldn't be loaded right now.",
              )}
            >
              <InlineErrorState
                title={t("provider.common.unavailableTitle")}
                description={t("provider.common.unavailableDescription")}
                onRetry={() => void detailQuery.refetch()}
              />
            </SectionCard>
          ) : selected ? (
            <>
              <SectionCard
                title={selected.display_name}
                subtitle={t("provider.clients.individualDetailSubtitle", {
                  billingEmail:
                    selected.billing_email ??
                    t("provider.common.notAvailable", "N/A"),
                  defaultValue: "{{email}} - {{billingEmail}}",
                  email: selected.user_email,
                })}
                action={<StatusBadge status={selected.status} />}
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="text-xs text-[var(--app-text-muted)]">
                      {t("provider.clients.plan", "Plan")}
                    </div>
                    <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                      {t(`provider.plan.${selected.plan}`, {
                        defaultValue: selected.plan,
                      })}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <select
                        value={selectedPlan}
                        onChange={(event) => {
                          const nextPlan = event.target.value;
                          if (!isProviderBillingPlan(nextPlan)) {
                            toast.error(
                              t(
                                "provider.clients.invalidPlan",
                                "Choose a valid plan.",
                              ),
                            );
                            return;
                          }
                          setSelectedPlan(nextPlan);
                        }}
                        className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-[var(--app-text)] focus:outline-none"
                      >
                        {planOptions.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => planMutation.mutate()}
                        className="rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-sm text-[var(--app-text)] transition hover:bg-white/10"
                      >
                        {t("provider.clients.save", "Save")}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="text-xs text-[var(--app-text-muted)]">
                      {t("provider.clients.revenue", "Revenue")}
                    </div>
                    <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                      {formatCurrency(selected.revenue_total)}
                    </div>
                    <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                      {t("provider.clients.openTicketsCount", {
                        defaultValue: "{{value}} open tickets",
                        value: formatNumber(selected.open_ticket_count),
                      })}
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
                    <div className="text-xs text-[var(--app-text-muted)]">
                      {t("provider.clients.lifecycle", "Lifecycle")}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => lifecycleMutation.mutate("activate")}
                        className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-100"
                      >
                        {t("provider.clients.activate", "Activate")}
                      </button>
                      <button
                        type="button"
                        onClick={() => lifecycleMutation.mutate("suspend")}
                        className="rounded-2xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-100"
                      >
                        {t("provider.clients.suspend", "Suspend")}
                      </button>
                      <button
                        type="button"
                        onClick={() => lifecycleMutation.mutate("cancel")}
                        className="rounded-2xl border border-rose-300/20 bg-rose-400/10 px-3 py-2 text-xs text-rose-100"
                      >
                        {t("provider.clients.cancel", "Cancel")}
                      </button>
                    </div>
                  </div>
                </div>

                <form
                  className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr),minmax(0,1fr),auto]"
                  onSubmit={editIndividualForm.handleSubmit((values) => {
                    profileMutation.mutate({
                      display_name: values.display_name,
                      email: values.email,
                      billing_email: values.billing_email.trim() || undefined,
                    });
                  })}
                >
                  <div>
                    <input
                      {...editIndividualForm.register("display_name")}
                      placeholder={t(
                        "provider.clients.displayName",
                        "Display name",
                      )}
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
                    />
                    {editIndividualForm.formState.errors.display_name?.message ? (
                      <p className="mt-2 text-xs text-rose-500">
                        {editIndividualForm.formState.errors.display_name.message}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <input
                      {...editIndividualForm.register("email")}
                      placeholder={t("provider.clients.loginEmail", "Login email")}
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
                    />
                    {editIndividualForm.formState.errors.email?.message ? (
                      <p className="mt-2 text-xs text-rose-500">
                        {editIndividualForm.formState.errors.email.message}
                      </p>
                    ) : null}
                  </div>
                  <div className="md:col-span-1">
                    <input
                      {...editIndividualForm.register("billing_email")}
                      placeholder={t("provider.clients.billingEmail", "Billing email")}
                      className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-[var(--app-text)] focus:outline-none"
                    />
                    {editIndividualForm.formState.errors.billing_email?.message ? (
                      <p className="mt-2 text-xs text-rose-500">
                        {editIndividualForm.formState.errors.billing_email.message}
                      </p>
                    ) : null}
                  </div>
                  <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-[var(--app-text-muted)]">
                      {t("provider.clients.joinedDate", {
                        date: formatDate(selected.created_at),
                        defaultValue: "Joined {{date}}",
                      })}
                    </span>
                    <button
                      type="submit"
                      disabled={profileMutation.isPending}
                      className="rounded-2xl border border-white/10 bg-white/6 px-4 py-2.5 text-sm text-[var(--app-text)] transition hover:bg-white/10 disabled:opacity-60"
                    >
                      {t("provider.clients.saveProfile", "Save profile")}
                    </button>
                  </div>
                </form>
              </SectionCard>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <SectionCard
                  title={t("provider.clients.billingHistory", "Billing History")}
                  subtitle={t(
                    "provider.clients.billingHistorySubtitle",
                    "Invoices and lifecycle events for this direct customer.",
                  )}
                >
                  {billingQuery.isLoading ? (
                    <InlineLoadingState label={t("provider.common.loading")} />
                  ) : billingQuery.isError ? (
                    <InlineErrorState
                      title={t("provider.common.unavailableTitle")}
                      description={t(
                        "provider.clients.billingHistoryLoadError",
                        "Billing history for this individual couldn't be loaded.",
                      )}
                      onRetry={() => void billingQuery.refetch()}
                    />
                  ) : (billingQuery.data?.history?.length ?? 0) === 0 &&
                    (billingQuery.data?.invoices?.length ?? 0) === 0 ? (
                    <EmptyState
                      icon={CreditCard}
                      title={t(
                        "provider.clients.noBillingHistory",
                        "No billing history yet",
                      )}
                      description={t(
                        "provider.clients.noBillingHistoryDescription",
                        "Invoices and billing events will appear here once this direct customer begins billing activity.",
                      )}
                    />
                  ) : (
                    <div className="space-y-3">
                      {(billingQuery.data?.history ?? []).slice(0, 6).map((event) => (
                        <div
                          key={event.id}
                          className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <StatusBadge status={event.event_type} />
                            <span className="text-xs text-[var(--app-text-muted)]">
                              {formatDate(event.created_at)}
                            </span>
                          </div>
                          <div className="mt-2 text-sm text-[var(--app-text)]">
                            {event.notes || event.event_type}
                          </div>
                        </div>
                      ))}
                      {(billingQuery.data?.invoices ?? []).slice(0, 4).map((invoice) => (
                        <div
                          key={invoice.id}
                          className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <StatusBadge status={invoice.status} />
                            <span className="text-xs text-[var(--app-text-muted)]">
                              {formatDate(invoice.created_at)}
                            </span>
                          </div>
                          <div className="mt-2 text-sm text-[var(--app-text-muted)]">
                            {t("provider.clients.invoiceDueRemaining", {
                              amountDue: formatCurrency(invoice.amount_due),
                              amountRemaining: formatCurrency(
                                invoice.amount_remaining,
                              ),
                              defaultValue:
                                "Due {{amountDue}} / Remaining {{amountRemaining}}",
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </SectionCard>

                <SectionCard
                  title={t("provider.clients.supportActivity", "Support + Activity")}
                  subtitle={t(
                    "provider.clients.supportActivitySubtitle",
                    "Recent support load and account movement.",
                  )}
                >
                  {supportQuery.isLoading ? (
                    <InlineLoadingState label={t("provider.common.loading")} />
                  ) : supportQuery.isError ? (
                    <InlineErrorState
                      title={t("provider.common.unavailableTitle")}
                      description={t(
                        "provider.clients.supportActivityLoadError",
                        "Support activity for this individual couldn't be loaded.",
                      )}
                      onRetry={() => void supportQuery.refetch()}
                    />
                  ) : (supportQuery.data?.length ?? 0) === 0 &&
                    selected.recent_activity.length === 0 ? (
                    <EmptyState
                      icon={LifeBuoy}
                      title={t(
                        "provider.clients.noSupportActivity",
                        "No support or activity yet",
                      )}
                      description={t(
                        "provider.clients.noSupportActivityDescription",
                        "Support tickets and recent lifecycle activity will appear here once this account starts generating events.",
                      )}
                    />
                  ) : (
                    <div className="space-y-3">
                      {(supportQuery.data ?? []).slice(0, 4).map((ticket) => (
                        <div
                          key={ticket.id}
                          className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="text-sm font-medium text-[var(--app-text)]">
                              {ticket.subject}
                            </div>
                            <StatusBadge status={ticket.status} />
                          </div>
                          <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                            {ticket.priority} / {formatDate(ticket.created_at)}
                          </div>
                        </div>
                      ))}
                      {selected.recent_activity.slice(0, 4).map((item) => (
                        <div
                          key={item.id}
                          className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                        >
                          <div className="text-sm font-medium text-[var(--app-text)]">
                            {item.action.replace(/_/g, " ")}
                          </div>
                          {item.details ? (
                            <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                              {item.details}
                            </div>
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
              title={t("provider.clients.individualDetail", "Individual Detail")}
              subtitle={t(
                "provider.clients.noIndividualSelectionSubtitle",
                "Choose a direct individual account to inspect billing and lifecycle.",
              )}
            >
              <EmptyState
                icon={UserRound}
                title={t(
                  "provider.clients.noIndividualSelected",
                  "No individual selected",
                )}
                description={t(
                  "provider.clients.noIndividualSelectedDescription",
                  "Select a direct individual from the list to open the service-owner view.",
                )}
              />
            </SectionCard>
          )}
        </div>
      </div>

      <SectionCard
        title={
          activeView === "individuals"
            ? t(
                "provider.clients.titleDirectIndividuals",
                "Direct Individual Accounts",
              )
            : t(
                "provider.clients.directIndividualSnapshot",
                "Direct Individual Snapshot",
              )
        }
        subtitle={
          activeView === "individuals"
            ? t(
                "provider.clients.directIndividualAccountsSubtitle",
                "Provider-owned accounts across personal plans.",
              )
            : t(
                "provider.clients.directIndividualSnapshotSubtitle",
                "A quick slice of provider-owned direct customer accounts.",
              )
        }
      >
        {individuals.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t(
              "provider.clients.noDirectIndividuals",
              "No direct individuals yet",
            )}
            description={t(
              "provider.clients.noDirectIndividualsDescription",
              "Create an account above to start managing direct customer lifecycle from the provider console.",
            )}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {individuals.map((account) => (
              <button
                key={account.id}
                type="button"
                onClick={() =>
                  setParams((current) => {
                    const next = new URLSearchParams(current);
                    next.set("individual", account.id);
                    return next;
                  })
                }
                className={`rounded-[1.5rem] border p-4 text-start transition ${
                  selectedId === account.id
                    ? "border-cyan-300/30 bg-cyan-400/10"
                    : "border-white/6 bg-white/[0.03] hover:bg-white/[0.06]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-[var(--app-text)]">
                      {account.display_name}
                    </div>
                    <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                      {account.user_email}
                    </div>
                  </div>
                  <StatusBadge status={account.status} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-[var(--app-text-muted)]">
                  <div>
                    {t(`provider.plan.${account.plan}`, {
                      defaultValue: account.plan,
                    })}
                  </div>
                  <div>{formatCurrency(account.revenue_total)}</div>
                  <div>
                    {t("provider.clients.ticketCount", {
                      defaultValue: "{{value}} tickets",
                      value: formatNumber(account.open_ticket_count),
                    })}
                  </div>
                  <div>{formatDate(account.created_at)}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
