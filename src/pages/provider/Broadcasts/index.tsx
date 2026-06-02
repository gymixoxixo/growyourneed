import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Send } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { getProviderErrorMessage, providerGet, providerPost } from "../api";
import { useProviderSubroute } from "../routing";
import { useProviderRealtime } from "../useProviderRealtime";
import {
  EmptyState,
  PageErrorState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatDateTime,
  formatNumber,
  translateProviderToken,
} from "../ui";
import type {
  ProviderBroadcastRow,
  ProviderCreateBroadcastRequest,
} from "../../../types/provider";

const broadcastViews = ["composer", "history"] as const;
const broadcastAudiences = ["all", "schools", "individuals"] as const;
const broadcastTypes = ["info", "success", "warning", "error"] as const;

type BroadcastAudience = (typeof broadcastAudiences)[number];
type BroadcastType = (typeof broadcastTypes)[number];

interface BroadcastComposerValues {
  title: string;
  message: string;
  audience: BroadcastAudience;
  type: BroadcastType;
}

const initialComposer: BroadcastComposerValues = {
  title: "",
  message: "",
  audience: "all",
  type: "info",
};

export default function ProviderBroadcasts() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(broadcastViews, "composer");
  useProviderRealtime();
  const queryClient = useQueryClient();
  const composerSchema = useMemo(
    () =>
      z.object({
        title: z
          .string()
          .trim()
          .min(3, t("provider.broadcasts.titleMinError"))
          .max(160, t("provider.broadcasts.titleMaxError")),
        message: z
          .string()
          .trim()
          .min(5, t("provider.broadcasts.messageMinError"))
          .max(2000, t("provider.broadcasts.messageMaxError")),
        audience: z.enum(broadcastAudiences),
        type: z.enum(broadcastTypes),
      }),
    [t],
  );
  const composerForm = useForm<BroadcastComposerValues>({
    resolver: zodResolver(composerSchema),
    defaultValues: initialComposer,
  });

  const broadcastsQuery = useQuery({
    queryKey: ["provider", "broadcasts"],
    queryFn: () => providerGet<ProviderBroadcastRow[]>("/provider/broadcasts"),
  });

  const createBroadcast = useMutation({
    mutationFn: (values: BroadcastComposerValues) =>
      providerPost<ProviderBroadcastRow, ProviderCreateBroadcastRequest>(
        "/provider/broadcasts",
        values,
      ),
    onSuccess: async () => {
      toast.success(t("provider.broadcasts.sentToast"));
      composerForm.reset(initialComposer);
      await queryClient.invalidateQueries({ queryKey: ["provider", "broadcasts"] });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(error, t("provider.broadcasts.sendError")),
      ),
  });

  if (broadcastsQuery.isLoading) {
    return <PageLoader />;
  }

  if (broadcastsQuery.isError) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.common.unavailableDescription")}
        onRetry={() => void broadcastsQuery.refetch()}
      />
    );
  }

  const history = broadcastsQuery.data ?? [];

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`broadcasts-${activeView}`}
    >
      {activeView === "composer" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr,1.25fr]">
          <SectionCard
            title={t("provider.broadcasts.composerTitle")}
            subtitle={t("provider.broadcasts.composerSubtitle")}
          >
            <form
              className="space-y-3"
              onSubmit={composerForm.handleSubmit((values) => {
                createBroadcast.mutate(values);
              })}
            >
              <div>
                <input
                  {...composerForm.register("title")}
                  disabled={createBroadcast.isPending}
                  placeholder={t("provider.broadcasts.titlePlaceholder")}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
                />
                {composerForm.formState.errors.title?.message ? (
                  <p className="mt-2 text-xs text-rose-500">
                    {composerForm.formState.errors.title.message}
                  </p>
                ) : null}
              </div>

              <div>
                <textarea
                  rows={8}
                  {...composerForm.register("message")}
                  disabled={createBroadcast.isPending}
                  placeholder={t("provider.broadcasts.messagePlaceholder")}
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
                />
                {composerForm.formState.errors.message?.message ? (
                  <p className="mt-2 text-xs text-rose-500">
                    {composerForm.formState.errors.message.message}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select
                  {...composerForm.register("audience")}
                  disabled={createBroadcast.isPending}
                  className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="all">{t("provider.broadcasts.allAudiences")}</option>
                  <option value="schools">{t("provider.broadcasts.schoolsOnly")}</option>
                  <option value="individuals">
                    {t("provider.broadcasts.individualsOnly")}
                  </option>
                </select>
                <select
                  {...composerForm.register("type")}
                  disabled={createBroadcast.isPending}
                  className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="info">{t("provider.broadcasts.info")}</option>
                  <option value="success">{t("provider.broadcasts.success")}</option>
                  <option value="warning">{t("provider.broadcasts.warning")}</option>
                  <option value="error">{t("provider.broadcasts.error")}</option>
                </select>
              </div>

              <div className="rounded-[1.5rem] border border-white/6 bg-black/10 px-4 py-4">
                <div className="text-sm font-medium text-[var(--app-text)]">
                  {t("provider.broadcasts.composerPanelTitle")}
                </div>
                <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                  {t("provider.broadcasts.composerPanelDescription")}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={createBroadcast.isPending}
                  aria-busy={createBroadcast.isPending}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {t("provider.common.send")}
                </button>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            title={t("provider.broadcasts.recentTitle")}
            subtitle={t("provider.broadcasts.recentSubtitle")}
          >
            {history.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title={t("provider.broadcasts.emptyTitle")}
                description={t("provider.broadcasts.emptyDescription")}
              />
            ) : (
              <CampaignHistory rows={history.slice(0, 6)} />
            )}
          </SectionCard>
        </div>
      ) : null}

      {activeView === "history" ? (
        <SectionCard
          title={t("provider.broadcasts.historyTitle")}
          subtitle={t("provider.broadcasts.historySubtitle")}
        >
          {history.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title={t("provider.broadcasts.emptyTitle")}
              description={t("provider.broadcasts.emptyDescription")}
            />
          ) : (
            <CampaignHistory rows={history} />
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}

function CampaignHistory({ rows }: { rows: ProviderBroadcastRow[] }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      {rows.map((item) => (
        <div
          key={item.id}
          className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--app-text)]">
                {item.title}
              </div>
              <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                {item.message}
              </div>
            </div>
            <StatusBadge status={item.type} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-[var(--app-text-muted)] md:grid-cols-4">
            <div>{translateProviderToken("audience", item.audience)}</div>
            <div>
              {formatNumber(item.target_count)} {t("provider.broadcasts.targets")}
            </div>
            <div>
              {formatNumber(item.delivered_count)}{" "}
              {t("provider.broadcasts.delivered")}
            </div>
            <div>{formatDateTime(item.created_at)}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
