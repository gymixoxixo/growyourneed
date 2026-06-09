import { Cpu, Loader2, RefreshCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ConciergeProviderInfo } from "../../../../shared/concierge";
import { getProviderErrorMessage } from "../api";
import { SectionCard } from "../ui";
import { ProviderStatusPill } from "./components";

interface JarvisReadinessViewProps {
  provider?: ConciergeProviderInfo;
  providerReady: boolean;
  refetchProvider: () => void;
  startProvider: () => void;
  startProviderIsPending: boolean;
  startProviderIsError: boolean;
  startProviderError: Error | null;
}

type RuntimeActionsCardProps = Omit<JarvisReadinessViewProps, "refetchProvider">;

export function JarvisReadinessView({
  provider,
  providerReady,
  refetchProvider,
  startProvider,
  startProviderIsPending,
  startProviderIsError,
  startProviderError,
}: JarvisReadinessViewProps) {
  return (
    <main className="flex h-full min-h-0 flex-col gap-5 overflow-auto px-3 py-4 md:px-6">
      <ReadinessHero provider={provider} />
      <div className="grid gap-5 lg:grid-cols-[1fr_24rem]">
        <ProviderHealthCard provider={provider} refetchProvider={refetchProvider} />
        <RuntimeActionsCard
          provider={provider}
          providerReady={providerReady}
          startProvider={startProvider}
          startProviderIsPending={startProviderIsPending}
          startProviderIsError={startProviderIsError}
          startProviderError={startProviderError}
        />
      </div>
    </main>
  );
}

function ReadinessHero({ provider }: { provider?: ConciergeProviderInfo }) {
  const { t } = useTranslation();

  return (
    <section className="glass-panel rounded-[2rem] border border-slate-200/80 bg-linear-to-br from-white via-slate-50 to-cyan-50/70 p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_18px_42px_rgba(15,23,42,0.08)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.24em] text-cyan-700 uppercase">
            {t("provider.jarvis.readinessEyebrow", { defaultValue: "AI readiness" })}
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
            {t("provider.jarvis.readinessTitle", { defaultValue: "Jarvis provider status" })}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--app-text-muted)]">
            {provider?.statusMessage ??
              t("provider.jarvis.statusUnavailable", {
                defaultValue: "Provider status unavailable.",
              })}
          </p>
        </div>
        <ProviderStatusPill provider={provider} />
      </div>
    </section>
  );
}

function ProviderHealthCard({
  provider,
  refetchProvider,
}: {
  provider?: ConciergeProviderInfo;
  refetchProvider: () => void;
}) {
  const { t } = useTranslation();

  return (
    <SectionCard
      title={t("provider.jarvis.providerHealth", { defaultValue: "Provider health" })}
      subtitle={t("provider.jarvis.providerHealthSubtitle", {
        defaultValue: "Current AI runtime configuration for provider concierge chat.",
      })}
      action={
        <button
          type="button"
          onClick={refetchProvider}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <RefreshCcw className="h-3.5 w-3.5" />
          {t("provider.common.refresh", { defaultValue: "Refresh" })}
        </button>
      }
    >
      <HealthMetricGrid provider={provider} />
      {provider?.manualCommand ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span className="font-semibold">
            {t("provider.jarvis.manualCommand", { defaultValue: "Manual command" })}:{" "}
          </span>
          <code>{provider.manualCommand}</code>
        </div>
      ) : null}
    </SectionCard>
  );
}

function HealthMetricGrid({ provider }: { provider?: ConciergeProviderInfo }) {
  const { t } = useTranslation();

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <HealthMetric
        label={t("provider.jarvis.provider", { defaultValue: "Provider" })}
        value={provider?.provider ?? t("provider.common.notAvailable", { defaultValue: "N/A" })}
      />
      <HealthMetric
        label={t("provider.jarvis.model", { defaultValue: "Model" })}
        value={provider?.model ?? t("provider.common.notAvailable", { defaultValue: "N/A" })}
      />
      <HealthMetric
        label={t("provider.jarvis.chatCapability", { defaultValue: "Chat" })}
        value={
          provider?.capabilities.chat
            ? t("provider.jarvis.enabled", { defaultValue: "Enabled" })
            : t("provider.jarvis.disabled", { defaultValue: "Disabled" })
        }
      />
      <HealthMetric
        label={t("provider.jarvis.trainingCapability", { defaultValue: "Training" })}
        value={
          provider?.capabilities.training
            ? t("provider.jarvis.enabled", { defaultValue: "Enabled" })
            : t("provider.jarvis.disabled", { defaultValue: "Disabled" })
        }
      />
    </div>
  );
}

function RuntimeActionsCard({
  provider,
  providerReady,
  startProvider,
  startProviderIsPending,
  startProviderIsError,
  startProviderError,
}: RuntimeActionsCardProps) {
  const { t } = useTranslation();

  return (
    <SectionCard
      title={t("provider.jarvis.runtimeActions", { defaultValue: "Runtime actions" })}
      subtitle={t("provider.jarvis.runtimeActionsSubtitle", {
        defaultValue: "Actions available for the configured AI provider.",
      })}
    >
      {provider?.autoStartSupported && !providerReady ? (
        <button
          type="button"
          onClick={startProvider}
          disabled={startProviderIsPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_rgba(8,145,178,0.24)] transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {startProviderIsPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Cpu className="h-4 w-4" />
          )}
          {t("provider.jarvis.startProvider", { defaultValue: "Start provider" })}
        </button>
      ) : (
        <RuntimeActionStatus providerReady={providerReady} />
      )}
      {startProviderIsError ? (
        <p className="mt-3 text-sm text-rose-600">
          {getProviderErrorMessage(
            startProviderError,
            t("provider.jarvis.startError", {
              defaultValue: "The provider could not be started.",
            }),
          )}
        </p>
      ) : null}
    </SectionCard>
  );
}

function RuntimeActionStatus({ providerReady }: { providerReady: boolean }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/70 px-4 py-4 text-sm text-[var(--app-text-muted)]">
      {providerReady
        ? t("provider.jarvis.noRuntimeActionReady", {
            defaultValue: "Jarvis chat is ready.",
          })
        : t("provider.jarvis.noRuntimeAction", {
            defaultValue: "No automatic runtime action is available for this provider.",
          })}
    </div>
  );
}

function HealthMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-4">
      <p className="text-[10px] font-semibold tracking-[0.22em] text-[var(--app-text-muted)] uppercase">
        {label}
      </p>
      <p className="mt-2 text-lg font-semibold text-[var(--app-text)]">{value}</p>
    </div>
  );
}
