import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Webhook, Zap } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import {
  getProviderErrorMessage,
  getProviderSettingsOverview,
  providerGet,
  providerPatch,
  providerPost,
  providerSettingsOverviewQueryKey,
} from "../api";
import { useProviderSubroute } from "../routing";
import {
  EmptyState,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatDateTime,
  formatNumber,
} from "../ui";
import type {
  ProviderIntegrationHealthResult,
  ProviderReadinessReport,
  ProviderSettingsOverview,
  ProviderSettingsProfileRequest,
  ProviderSettingsThemeRequest,
} from "../../../types/provider";

const settingsViews = ["profile", "theme", "integrations"] as const;

interface ProfileFormValues {
  display_name: string;
  company_name: string;
  support_email: string;
}

interface ThemeFormValues {
  primary: string;
  pageBg: string;
  accent: string;
}

function toOptionalValue(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toProfilePayload(
  values: ProfileFormValues,
): ProviderSettingsProfileRequest {
  return {
    display_name: toOptionalValue(values.display_name),
    company_name: toOptionalValue(values.company_name),
    support_email: toOptionalValue(values.support_email),
  };
}

export default function ProviderSettings() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(settingsViews, "profile");
  const queryClient = useQueryClient();
  const profileSchema = useMemo(
    () =>
      z.object({
        display_name: z
          .string()
          .trim()
          .max(120, t("provider.settings.displayNameMaxError"))
          .refine((value) => value.length === 0 || value.length >= 2, {
            message: t("provider.settings.displayNameMinError"),
          }),
        company_name: z
          .string()
          .trim()
          .max(120, t("provider.settings.companyNameMaxError"))
          .refine((value) => value.length === 0 || value.length >= 2, {
            message: t("provider.settings.companyNameMinError"),
          }),
        support_email: z
          .string()
          .trim()
          .max(320, t("provider.settings.supportEmailMaxError"))
          .refine(
            (value) =>
              value.length === 0 ||
              z.string().email().safeParse(value).success,
            {
              message: t("provider.settings.supportEmailInvalidError"),
            },
          ),
      }),
    [t],
  );
  const themeSchema = useMemo(() => {
    const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, {
      message: t("provider.settings.colorInvalidError"),
    });

    return z.object({
      primary: colorSchema,
      pageBg: colorSchema,
      accent: colorSchema,
    });
  }, [t]);
  const settingsQuery = useQuery({
    queryKey: providerSettingsOverviewQueryKey,
    queryFn: getProviderSettingsOverview,
  });
  const integrationsHealthQuery = useQuery({
    queryKey: ["provider", "settings", "integrations", "health"],
    queryFn: () =>
      providerGet<ProviderIntegrationHealthResult[]>(
        "/provider/settings/integrations/health",
      ),
    enabled: activeView === "integrations",
  });

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      display_name: "",
      company_name: "",
      support_email: "",
    },
  });

  const themeForm = useForm<ThemeFormValues>({
    resolver: zodResolver(themeSchema),
    defaultValues: {
      primary: "#2f9fb4",
      pageBg: "#eef4fa",
      accent: "#c7a96f",
    },
  });

  useEffect(() => {
    if (!settingsQuery.data) {
      return;
    }

    profileForm.reset({
      display_name: settingsQuery.data.profile.display_name ?? "",
      company_name: settingsQuery.data.profile.company_name ?? "",
      support_email: settingsQuery.data.profile.support_email ?? "",
    });
    themeForm.reset({
      primary: settingsQuery.data.theme.primary ?? "#2f9fb4",
      pageBg: settingsQuery.data.theme.pageBg ?? "#eef4fa",
      accent: settingsQuery.data.theme.accent ?? "#c7a96f",
    });
  }, [profileForm, settingsQuery.data, themeForm]);

  const saveProfile = useMutation({
    mutationFn: (values: ProfileFormValues) =>
      providerPatch<ProviderSettingsOverview["profile"], ProviderSettingsProfileRequest>(
        "/provider/settings/profile",
        toProfilePayload(values),
      ),
    onSuccess: async () => {
      toast.success(t("provider.settings.profileSaved"));
      await queryClient.invalidateQueries({
        queryKey: providerSettingsOverviewQueryKey,
      });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(error, t("provider.settings.profileSaveError")),
      ),
  });

  const saveTheme = useMutation({
    mutationFn: (values: ThemeFormValues) =>
      providerPatch<ProviderSettingsOverview["theme"], ProviderSettingsThemeRequest>(
        "/provider/settings/theme",
        values,
      ),
    onSuccess: async () => {
      toast.success(t("provider.settings.themeSaved"));
      await queryClient.invalidateQueries({
        queryKey: providerSettingsOverviewQueryKey,
      });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(error, t("provider.settings.themeSaveError")),
      ),
  });

  const testIntegration = useMutation({
    mutationFn: (key: string) =>
      providerPost<ProviderIntegrationHealthResult, Record<string, never>>(
        `/provider/settings/integrations/${key}/test`,
        {},
      ),
    onSuccess: async (result) => {
      toast.success(
        t("provider.settings.integrationTested", { label: result.label }),
      );
      await queryClient.invalidateQueries({
        queryKey: ["provider", "settings", "integrations", "health"],
      });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(
          error,
          t("provider.settings.integrationTestError"),
        ),
      ),
  });

  const readinessTone = useMemo(() => {
    if (!settingsQuery.data?.readiness) return "unknown";
    return settingsQuery.data.readiness.status === "ready"
      ? "healthy"
      : "degraded";
  }, [settingsQuery.data?.readiness]);

  if (settingsQuery.isLoading) {
    return <PageLoader />;
  }

  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.common.unavailableDescription")}
        onRetry={() => void settingsQuery.refetch()}
      />
    );
  }

  const data = settingsQuery.data;

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`settings-${activeView}`}
    >
      <SectionCard
        title={
          activeView === "profile"
            ? t("provider.settings.titleProfile")
            : activeView === "theme"
              ? t("provider.settings.titleTheme")
              : t("provider.settings.titleIntegrations")
        }
        subtitle={
          activeView === "profile"
            ? t("provider.settings.subtitleProfile")
            : activeView === "theme"
              ? t("provider.settings.subtitleTheme")
              : t("provider.settings.subtitleIntegrations")
        }
        action={<StatusBadge status={readinessTone} />}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Metric value={data.integration_posture.configured} label={t("provider.settings.configured")} />
          <Metric value={data.integration_posture.healthy} label={t("provider.settings.healthy")} />
          <Metric value={data.integration_posture.degraded} label={t("provider.settings.degraded")} />
          <Metric value={data.integration_posture.missing} label={t("provider.settings.missing")} />
        </div>
      </SectionCard>

      {activeView === "profile" ? (
        <SectionCard
          title={t("provider.settings.profileCardTitle")}
          subtitle={t("provider.settings.profileCardSubtitle")}
        >
          <form
            className="space-y-4"
            onSubmit={profileForm.handleSubmit((values) => {
              saveProfile.mutate(values);
            })}
          >
            <div className="grid grid-cols-1 gap-3">
              <div>
                <input
                  {...profileForm.register("display_name")}
                  disabled={saveProfile.isPending}
                  placeholder={t("provider.settings.displayName")}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
                {profileForm.formState.errors.display_name?.message ? (
                  <p className="mt-2 text-xs text-rose-500">
                    {profileForm.formState.errors.display_name.message}
                  </p>
                ) : null}
              </div>
              <div>
                <input
                  {...profileForm.register("company_name")}
                  disabled={saveProfile.isPending}
                  placeholder={t("provider.settings.companyName")}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
                {profileForm.formState.errors.company_name?.message ? (
                  <p className="mt-2 text-xs text-rose-500">
                    {profileForm.formState.errors.company_name.message}
                  </p>
                ) : null}
              </div>
              <div>
                <input
                  {...profileForm.register("support_email")}
                  disabled={saveProfile.isPending}
                  placeholder={t("provider.settings.supportEmail")}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
                {profileForm.formState.errors.support_email?.message ? (
                  <p className="mt-2 text-xs text-rose-500">
                    {profileForm.formState.errors.support_email.message}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-[var(--app-text-muted)]">
                {t("provider.settings.loginIdentity")}: {data.profile.login_email}
              </div>
              <button
                type="submit"
                disabled={saveProfile.isPending}
                aria-busy={saveProfile.isPending}
                className="rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:opacity-60"
              >
                {t("provider.settings.saveProfile")}
              </button>
            </div>
          </form>
        </SectionCard>
      ) : null}

      {activeView === "theme" ? (
        <SectionCard
          title={t("provider.settings.themeCardTitle")}
          subtitle={t("provider.settings.themeCardSubtitle")}
        >
          <form
            className="space-y-4"
            onSubmit={themeForm.handleSubmit((values) => {
              saveTheme.mutate(values);
            })}
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <ColorInput
                label={t("provider.settings.primary")}
                value={themeForm.watch("primary")}
                error={themeForm.formState.errors.primary?.message}
                disabled={saveTheme.isPending}
                onChange={(value) => themeForm.setValue("primary", value, { shouldValidate: true })}
              />
              <ColorInput
                label={t("provider.settings.canvas")}
                value={themeForm.watch("pageBg")}
                error={themeForm.formState.errors.pageBg?.message}
                disabled={saveTheme.isPending}
                onChange={(value) => themeForm.setValue("pageBg", value, { shouldValidate: true })}
              />
              <ColorInput
                label={t("provider.settings.accent")}
                value={themeForm.watch("accent")}
                error={themeForm.formState.errors.accent?.message}
                disabled={saveTheme.isPending}
                onChange={(value) => themeForm.setValue("accent", value, { shouldValidate: true })}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saveTheme.isPending}
                aria-busy={saveTheme.isPending}
                className="rounded-2xl border border-white/10 bg-white/6 px-5 py-3 text-sm text-[var(--app-text)] transition hover:bg-white/10 disabled:opacity-60"
              >
                {t("provider.settings.applyTheme")}
              </button>
            </div>
          </form>
        </SectionCard>
      ) : null}

      {activeView === "integrations" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr,1fr]">
          <SectionCard
            title={t("provider.settings.integrationHealthTitle")}
            subtitle={t("provider.settings.integrationHealthSubtitle")}
          >
            {integrationsHealthQuery.isLoading ? (
              <PageLoader />
            ) : integrationsHealthQuery.isError ? (
              <PageErrorState
                title={t("provider.common.unavailableTitle")}
                description={t("provider.common.unavailableDescription")}
                onRetry={() => void integrationsHealthQuery.refetch()}
              />
            ) : (
              <div className="space-y-3">
                {(integrationsHealthQuery.data ?? []).map((integration) => (
                  <div
                    key={integration.key}
                    className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-[var(--app-text)]">
                          {integration.label}
                        </div>
                        <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                          {integration.summary}
                        </div>
                        <div className="mt-2 text-xs text-[var(--app-text-muted)]">
                          {integration.masked_value}
                        </div>
                        <div className="mt-2 text-xs text-[var(--app-text-muted)]">
                          {t("provider.settings.lastChecked")}{" "}
                          {formatDateTime(integration.tested_at)}
                        </div>
                      </div>
                      <IntegrationAction
                        state={integration.state}
                        isPending={
                          testIntegration.isPending &&
                          testIntegration.variables === integration.key
                        }
                        isAnyPending={testIntegration.isPending}
                        onRun={() => testIntegration.mutate(integration.key)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title={t("provider.settings.readinessTitle")}
            subtitle={t("provider.settings.readinessSubtitle")}
          >
            <ReadinessPanel readiness={data.readiness} />

            {data.webhook_observability.total_webhooks === 0 ? (
              <div className="mt-5">
                <EmptyState
                  icon={Webhook}
                  title={t("provider.settings.noWebhooksTitle")}
                  description={t("provider.settings.noWebhooksDescription")}
                />
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
                  <MetricBlock
                    label={t("provider.settings.hooks")}
                    value={data.webhook_observability.total_webhooks}
                  />
                  <MetricBlock
                    label={t("provider.settings.active")}
                    value={data.webhook_observability.active_webhooks}
                  />
                  <MetricBlock
                    label={t("provider.settings.successRate")}
                    value={`${formatNumber(data.webhook_observability.success_rate)}%`}
                  />
                  <MetricBlock
                    label={t("provider.settings.failed")}
                    value={data.webhook_observability.failed_deliveries}
                  />
                </div>

                <div className="space-y-3">
                  {data.webhook_observability.recent_deliveries.map((delivery) => (
                    <div
                      key={delivery.id}
                      className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-medium text-[var(--app-text)]">
                            {delivery.webhook_name || t("provider.settings.webhookFallback")}{" "}
                            - {delivery.event}
                          </div>
                          <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                            {formatDateTime(delivery.created_at)}
                          </div>
                        </div>
                        <StatusBadge status={delivery.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
      <div className="text-xs tracking-[0.18em] text-[var(--app-text-muted)] uppercase">
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
        {formatNumber(value)}
      </div>
    </div>
  );
}

function MetricBlock({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-2xl border border-white/6 bg-black/10 p-4">
      <div className="text-[var(--app-text-muted)]">{label}</div>
      <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
        {typeof value === "number" ? formatNumber(value) : value}
      </div>
    </div>
  );
}

function IntegrationAction({
  state,
  isPending,
  isAnyPending,
  onRun,
}: {
  state: ProviderIntegrationHealthResult["state"];
  isPending: boolean;
  isAnyPending: boolean;
  onRun: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-end gap-2">
      <StatusBadge status={state} />
      <button
        type="button"
        onClick={onRun}
        disabled={isAnyPending}
        aria-busy={isPending}
        className="rounded-2xl border border-white/10 bg-white/6 px-3 py-2 text-xs text-[var(--app-text)] transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {t("provider.settings.runTest")}
      </button>
    </div>
  );
}

function ColorInput({
  label,
  value,
  error,
  disabled = false,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="rounded-2xl border border-white/6 bg-black/10 p-4">
      <div className="text-xs text-[var(--app-text-muted)]">{label}</div>
      <input
        type="color"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="mt-3 h-10 w-full rounded-xl border border-white/10 bg-transparent disabled:cursor-not-allowed disabled:opacity-60"
      />
      {error ? <p className="mt-2 text-xs text-rose-500">{error}</p> : null}
    </label>
  );
}

function ReadinessPanel({ readiness }: { readiness: ProviderReadinessReport }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-[1.5rem] border border-white/6 bg-black/10 p-4">
        <div>
          <div className="text-sm font-medium text-[var(--app-text)]">
            {t("provider.settings.readinessCardTitle")}
          </div>
          <div className="mt-1 text-sm text-[var(--app-text-muted)]">
            {t("provider.settings.readinessCardDescription", {
              generatedAt: formatDateTime(readiness.generated_at),
              environment: readiness.environment,
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-[var(--app-primary)]" />
          <StatusBadge status={readiness.status} />
        </div>
      </div>

      <div className="space-y-3">
        {readiness.services.map((service) => (
          <div
            key={service.key}
            className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[var(--app-text)]">
                  {service.label}
                </div>
                <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                  {service.summary}
                </div>
              </div>
              <StatusBadge status={service.state} />
            </div>
          </div>
        ))}
      </div>

      {readiness.blockers.length > 0 ? (
        <SectionCard
          title={t("provider.settings.blockersTitle")}
          subtitle={t("provider.settings.blockersSubtitle")}
        >
          <div className="space-y-3">
            {readiness.blockers.map((blocker) => (
              <div
                key={blocker}
                className="rounded-[1.5rem] border border-rose-300/15 bg-rose-500/10 p-4 text-sm text-rose-100"
              >
                {blocker}
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {readiness.warnings.length > 0 ? (
        <SectionCard
          title={t("provider.settings.warningsTitle")}
          subtitle={t("provider.settings.warningsSubtitle")}
        >
          <div className="space-y-3">
            {readiness.warnings.map((warning) => (
              <div
                key={warning}
                className="rounded-[1.5rem] border border-amber-300/15 bg-amber-500/10 p-4 text-sm text-amber-100"
              >
                {warning}
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
