import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Webhook } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { providerGet, providerPatch } from "../api";
import {
  EmptyState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatNumber,
} from "../ui";

interface SettingsOverview {
  profile: {
    display_name: string;
    company_name: string;
    support_email: string;
    login_email: string;
  };
  theme: {
    primary: string;
    pageBg: string;
    accent: string;
  };
  integrations: Array<{
    key: string;
    label: string;
    configured: boolean;
    masked_value: string;
  }>;
  webhook_observability: {
    total_webhooks: number;
    active_webhooks: number;
    total_deliveries: number;
    successful_deliveries: number;
    failed_deliveries: number;
    recent_deliveries: Array<{
      id: string;
      event: string;
      status: string;
      webhook_name?: string | null;
      created_at: string;
    }>;
  };
}

export default function ProviderSettings() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["provider", "settings"],
    queryFn: () => providerGet<SettingsOverview>("/provider/settings/overview"),
  });

  const [profile, setProfile] = useState({
    display_name: "",
    company_name: "",
    support_email: "",
  });
  const [theme, setTheme] = useState({
    primary: "#72d5db",
    pageBg: "#091117",
    accent: "#d6b780",
  });

  useEffect(() => {
    if (data) {
      setProfile({
        display_name: data.profile.display_name,
        company_name: data.profile.company_name,
        support_email: data.profile.support_email,
      });
      setTheme({
        primary: data.theme.primary,
        pageBg: data.theme.pageBg,
        accent: data.theme.accent,
      });
    }
  }, [data]);

  const saveProfile = useMutation({
    mutationFn: () => providerPatch("/provider/settings/profile", profile),
    onSuccess: async () => {
      toast.success("Profile saved");
      await queryClient.invalidateQueries({ queryKey: ["provider", "settings"] });
    },
    onError: () => toast.error("Unable to save profile"),
  });

  const saveTheme = useMutation({
    mutationFn: () => providerPatch("/provider/settings/theme", theme),
    onSuccess: async () => {
      toast.success("Theme updated");
      await queryClient.invalidateQueries({ queryKey: ["provider", "settings"] });
      await queryClient.invalidateQueries({ queryKey: ["provider", "settings", "theme"] });
    },
    onError: () => toast.error("Unable to update theme"),
  });

  if (isLoading || !data) {
    return <PageLoader />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr,1fr]">
        <SectionCard
          title="Provider Profile"
          subtitle="Non-secret operating metadata for the provider control plane."
        >
          <div className="grid grid-cols-1 gap-3">
            <input
              value={profile.display_name}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  display_name: event.target.value,
                }))
              }
              placeholder="Display name"
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
            />
            <input
              value={profile.company_name}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  company_name: event.target.value,
                }))
              }
              placeholder="Company name"
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
            />
            <input
              value={profile.support_email}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  support_email: event.target.value,
                }))
              }
              placeholder="Support email"
              className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
            />
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="text-sm text-[var(--app-text-muted)]">
              Login identity: {data.profile.login_email}
            </div>
            <button
              type="button"
              onClick={() => saveProfile.mutate()}
              className="rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110"
            >
              Save profile
            </button>
          </div>
        </SectionCard>

        <SectionCard
          title="Flagship Theme"
          subtitle="Provider-only visual preset for the operating plane."
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="rounded-2xl border border-white/6 bg-black/10 p-4">
              <div className="text-xs text-[var(--app-text-muted)]">Primary</div>
              <input
                type="color"
                value={theme.primary}
                onChange={(event) =>
                  setTheme((current) => ({
                    ...current,
                    primary: event.target.value,
                  }))
                }
                className="mt-3 h-10 w-full rounded-xl border border-white/10 bg-transparent"
              />
            </label>
            <label className="rounded-2xl border border-white/6 bg-black/10 p-4">
              <div className="text-xs text-[var(--app-text-muted)]">Canvas</div>
              <input
                type="color"
                value={theme.pageBg}
                onChange={(event) =>
                  setTheme((current) => ({
                    ...current,
                    pageBg: event.target.value,
                  }))
                }
                className="mt-3 h-10 w-full rounded-xl border border-white/10 bg-transparent"
              />
            </label>
            <label className="rounded-2xl border border-white/6 bg-black/10 p-4">
              <div className="text-xs text-[var(--app-text-muted)]">Accent</div>
              <input
                type="color"
                value={theme.accent}
                onChange={(event) =>
                  setTheme((current) => ({
                    ...current,
                    accent: event.target.value,
                  }))
                }
                className="mt-3 h-10 w-full rounded-xl border border-white/10 bg-transparent"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => saveTheme.mutate()}
            className="mt-4 rounded-2xl border border-white/10 bg-white/6 px-5 py-3 text-sm text-[var(--app-text)] transition hover:bg-white/10"
          >
            Apply theme
          </button>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr,1fr]">
        <SectionCard
          title="Integrations"
          subtitle="Env-backed readiness with masked, non-secret visibility."
        >
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {data.integrations.map((integration) => (
              <div
                key={integration.key}
                className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-medium text-[var(--app-text)]">
                    {integration.label}
                  </div>
                  <StatusBadge
                    status={integration.configured ? "configured" : "missing"}
                  />
                </div>
                <div className="mt-2 text-sm text-[var(--app-text-muted)]">
                  {integration.masked_value}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Webhook Observability"
          subtitle="Platform-wide delivery posture and recent events."
        >
          {data.webhook_observability.total_webhooks === 0 ? (
            <EmptyState
              icon={Webhook}
              title="No webhooks configured"
              description="When schools enable outbound webhooks, delivery visibility will appear here."
            />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
                <div className="rounded-2xl border border-white/6 bg-black/10 p-4">
                  <div className="text-[var(--app-text-muted)]">Hooks</div>
                  <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                    {formatNumber(data.webhook_observability.total_webhooks)}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/6 bg-black/10 p-4">
                  <div className="text-[var(--app-text-muted)]">Active</div>
                  <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                    {formatNumber(data.webhook_observability.active_webhooks)}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/6 bg-black/10 p-4">
                  <div className="text-[var(--app-text-muted)]">Delivered</div>
                  <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                    {formatNumber(data.webhook_observability.successful_deliveries)}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/6 bg-black/10 p-4">
                  <div className="text-[var(--app-text-muted)]">Failed</div>
                  <div className="mt-2 text-lg font-semibold text-[var(--app-text)]">
                    {formatNumber(data.webhook_observability.failed_deliveries)}
                  </div>
                </div>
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
                          {delivery.webhook_name || "Webhook"} · {delivery.event}
                        </div>
                        <div className="mt-1 text-xs text-[var(--app-text-muted)]">
                          {new Date(delivery.created_at).toLocaleString()}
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
    </div>
  );
}
