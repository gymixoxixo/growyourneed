import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Check, Megaphone, Send, Target, Users } from "lucide-react";
import { useMemo, useState } from "react";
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
  ProviderBroadcastPreview,
  ProviderBroadcastPreviewRequest,
  ProviderBroadcastRow,
  ProviderBroadcastTargetMode,
  ProviderBroadcastTargetOption,
  ProviderBroadcastTargetsResponse,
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

function includesSchoolAudience(audience: BroadcastAudience) {
  return audience === "all" || audience === "schools";
}

function includesIndividualAudience(audience: BroadcastAudience) {
  return audience === "all" || audience === "individuals";
}

function toggleSelection(current: string[], id: string) {
  return current.includes(id)
    ? current.filter((selectedId) => selectedId !== id)
    : [...current, id];
}

function buildBroadcastPreviewRequest(
  audience: BroadcastAudience,
  targetMode: ProviderBroadcastTargetMode,
  selectedSchoolIds: string[],
  selectedIndividualIds: string[],
): ProviderBroadcastPreviewRequest {
  const request: ProviderBroadcastPreviewRequest = {
    audience,
    target_mode: targetMode,
  };

  if (targetMode === "selected" && includesSchoolAudience(audience)) {
    request.school_ids = selectedSchoolIds;
  }
  if (targetMode === "selected" && includesIndividualAudience(audience)) {
    request.individual_account_ids = selectedIndividualIds;
  }

  return request;
}

function hasRequiredSelection(
  audience: BroadcastAudience,
  targetMode: ProviderBroadcastTargetMode,
  selectedSchoolIds: string[],
  selectedIndividualIds: string[],
) {
  if (targetMode === "all") {
    return true;
  }

  const schoolCount = includesSchoolAudience(audience)
    ? selectedSchoolIds.length
    : 0;
  const individualCount = includesIndividualAudience(audience)
    ? selectedIndividualIds.length
    : 0;
  return schoolCount + individualCount > 0;
}

export default function ProviderBroadcasts() {
  const { t } = useTranslation();
  const activeView = useProviderSubroute(broadcastViews, "composer");
  useProviderRealtime();
  const queryClient = useQueryClient();
  const [targetMode, setTargetMode] =
    useState<ProviderBroadcastTargetMode>("all");
  const [selectedSchoolIds, setSelectedSchoolIds] = useState<string[]>([]);
  const [selectedIndividualIds, setSelectedIndividualIds] = useState<string[]>(
    [],
  );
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
  const selectedAudience = composerForm.watch("audience");

  const broadcastsQuery = useQuery({
    queryKey: ["provider", "broadcasts"],
    queryFn: () => providerGet<ProviderBroadcastRow[]>("/provider/broadcasts"),
  });

  const targetsQuery = useQuery({
    queryKey: ["provider", "broadcasts", "targets"],
    queryFn: () =>
      providerGet<ProviderBroadcastTargetsResponse>(
        "/provider/broadcasts/targets",
        { limit: 250 },
      ),
    enabled: activeView === "composer",
  });

  const previewPayload = useMemo(
    () =>
      buildBroadcastPreviewRequest(
        selectedAudience,
        targetMode,
        selectedSchoolIds,
        selectedIndividualIds,
      ),
    [selectedAudience, selectedIndividualIds, selectedSchoolIds, targetMode],
  );
  const selectionReady = hasRequiredSelection(
    selectedAudience,
    targetMode,
    selectedSchoolIds,
    selectedIndividualIds,
  );
  const previewQuery = useQuery({
    queryKey: [
      "provider",
      "broadcasts",
      "preview",
      selectedAudience,
      targetMode,
      selectedSchoolIds,
      selectedIndividualIds,
    ],
    queryFn: () =>
      providerPost<ProviderBroadcastPreview, ProviderBroadcastPreviewRequest>(
        "/provider/broadcasts/preview",
        previewPayload,
      ),
    enabled: activeView === "composer" && selectionReady,
  });

  const createBroadcast = useMutation({
    mutationFn: (values: BroadcastComposerValues) => {
      const payload: ProviderCreateBroadcastRequest = {
        ...values,
        ...buildBroadcastPreviewRequest(
          values.audience,
          targetMode,
          selectedSchoolIds,
          selectedIndividualIds,
        ),
      };
      return providerPost<ProviderBroadcastRow, ProviderCreateBroadcastRequest>(
        "/provider/broadcasts",
        payload,
      );
    },
    onSuccess: async () => {
      toast.success(t("provider.broadcasts.sentToast"));
      composerForm.reset(initialComposer);
      setTargetMode("all");
      setSelectedSchoolIds([]);
      setSelectedIndividualIds([]);
      await queryClient.invalidateQueries({ queryKey: ["provider", "broadcasts"] });
      await queryClient.invalidateQueries({
        queryKey: ["provider", "broadcasts", "preview"],
      });
    },
    onError: (error) =>
      toast.error(
        getProviderErrorMessage(error, t("provider.broadcasts.sendError")),
      ),
  });

  if (
    broadcastsQuery.isLoading ||
    (activeView === "composer" && targetsQuery.isLoading)
  ) {
    return <PageLoader />;
  }

  if (broadcastsQuery.isError || (activeView === "composer" && targetsQuery.isError)) {
    return (
      <PageErrorState
        title={t("provider.common.unavailableTitle")}
        description={t("provider.common.unavailableDescription")}
        onRetry={() => {
          void broadcastsQuery.refetch();
          void targetsQuery.refetch();
        }}
      />
    );
  }

  const history = broadcastsQuery.data ?? [];
  const targets = targetsQuery.data;
  const preview = previewQuery.data;
  const canSend =
    !createBroadcast.isPending &&
    selectionReady &&
    !previewQuery.isLoading &&
    !previewQuery.isError &&
    Number(preview?.target_count ?? 0) > 0;

  return (
    <div
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5"
      data-provider-view={`broadcasts-${activeView}`}
    >
      {activeView === "composer" ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr,1.15fr]">
          <SectionCard
            title={t("provider.broadcasts.composerTitle")}
            subtitle={t("provider.broadcasts.composerSubtitle")}
          >
            <form
              className="space-y-4"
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
                  rows={7}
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

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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

              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/10 p-1">
                <button
                  type="button"
                  aria-pressed={targetMode === "all"}
                  onClick={() => setTargetMode("all")}
                  disabled={createBroadcast.isPending}
                  className={`rounded-xl px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    targetMode === "all"
                      ? "bg-[var(--app-primary)] text-slate-950"
                      : "text-[var(--app-text-muted)] hover:bg-white/60 hover:text-[var(--app-text)]"
                  }`}
                >
                  {t("provider.broadcasts.targetAll")}
                </button>
                <button
                  type="button"
                  aria-pressed={targetMode === "selected"}
                  onClick={() => setTargetMode("selected")}
                  disabled={createBroadcast.isPending}
                  className={`rounded-xl px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    targetMode === "selected"
                      ? "bg-[var(--app-primary)] text-slate-950"
                      : "text-[var(--app-text-muted)] hover:bg-white/60 hover:text-[var(--app-text)]"
                  }`}
                >
                  {t("provider.broadcasts.targetSelected")}
                </button>
              </div>

              {targetMode === "selected" ? (
                <div className="space-y-3">
                  {includesSchoolAudience(selectedAudience) ? (
                    <TargetSelectionGroup
                      title={t("provider.broadcasts.schoolTargets")}
                      totalCount={targets?.school_count ?? 0}
                      options={targets?.schools ?? []}
                      selectedIds={selectedSchoolIds}
                      emptyTitle={t("provider.broadcasts.noSchoolTargets")}
                      onToggle={(id) =>
                        setSelectedSchoolIds((current) =>
                          toggleSelection(current, id),
                        )
                      }
                      onSelectVisible={() =>
                        setSelectedSchoolIds(
                          (targets?.schools ?? []).map((option) => option.id),
                        )
                      }
                      onClear={() => setSelectedSchoolIds([])}
                    />
                  ) : null}

                  {includesIndividualAudience(selectedAudience) ? (
                    <TargetSelectionGroup
                      title={t("provider.broadcasts.individualTargets")}
                      totalCount={targets?.individual_count ?? 0}
                      options={targets?.individuals ?? []}
                      selectedIds={selectedIndividualIds}
                      emptyTitle={t("provider.broadcasts.noIndividualTargets")}
                      onToggle={(id) =>
                        setSelectedIndividualIds((current) =>
                          toggleSelection(current, id),
                        )
                      }
                      onSelectVisible={() =>
                        setSelectedIndividualIds(
                          (targets?.individuals ?? []).map((option) => option.id),
                        )
                      }
                      onClear={() => setSelectedIndividualIds([])}
                    />
                  ) : null}
                </div>
              ) : null}

              <BroadcastPreviewPanel
                preview={preview}
                loading={previewQuery.isLoading}
                errored={previewQuery.isError}
                selectionReady={selectionReady}
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-busy={createBroadcast.isPending}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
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

function TargetSelectionGroup({
  title,
  totalCount,
  options,
  selectedIds,
  emptyTitle,
  onToggle,
  onSelectVisible,
  onClear,
}: {
  title: string;
  totalCount: number;
  options: ProviderBroadcastTargetOption[];
  selectedIds: string[];
  emptyTitle: string;
  onToggle: (id: string) => void;
  onSelectVisible: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-[1.5rem] border border-white/10 bg-black/10 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-medium text-[var(--app-text)]">
            {title}
          </div>
          <div className="mt-1 text-xs text-[var(--app-text-muted)]">
            {t("provider.broadcasts.availableTargets", {
              formattedCount: formatNumber(totalCount),
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSelectVisible}
            disabled={options.length === 0}
            className="rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-[var(--app-text)] transition hover:bg-white/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("provider.broadcasts.selectVisible")}
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={selectedIds.length === 0}
            className="rounded-xl border border-white/10 px-3 py-2 text-xs font-medium text-[var(--app-text-muted)] transition hover:bg-white/60 hover:text-[var(--app-text)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("provider.broadcasts.clearSelection")}
          </button>
        </div>
      </div>

      {options.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-dashed border-white/10 px-4 py-5 text-sm text-[var(--app-text-muted)]">
          {emptyTitle}
        </div>
      ) : (
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pe-1">
          {options.map((option) => {
            const selected = selectedIds.includes(option.id);
            const Icon = option.audience === "school" ? Building2 : Users;
            return (
              <label
                key={option.id}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-3 transition ${
                  selected
                    ? "border-[var(--app-primary)] bg-[var(--app-primary)]/10"
                    : "border-white/10 bg-white/[0.03] hover:bg-white/50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => onToggle(option.id)}
                  className="sr-only"
                />
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                    selected
                      ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-slate-950"
                      : "border-white/10 text-[var(--app-text-muted)]"
                  }`}
                >
                  {selected ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-[var(--app-text)]">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[var(--app-text-muted)]">
                    {option.secondary ?? t("provider.common.notAvailable")}
                  </span>
                </span>
                <span className="hidden shrink-0 text-xs text-[var(--app-text-muted)] sm:inline">
                  {translateProviderToken("plan", option.plan)}
                </span>
                <StatusBadge status={option.status} />
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BroadcastPreviewPanel({
  preview,
  loading,
  errored,
  selectionReady,
}: {
  preview?: ProviderBroadcastPreview;
  loading: boolean;
  errored: boolean;
  selectionReady: boolean;
}) {
  const { t } = useTranslation();
  const emptyTargetCount = !loading && !errored && Number(preview?.target_count ?? 0) < 1;

  return (
    <div className="rounded-[1.5rem] border border-white/10 bg-black/10 px-4 py-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--app-primary)]/15 text-[var(--app-primary)]">
          <Target className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-[var(--app-text)]">
            {t("provider.broadcasts.composerPanelTitle")}
          </div>
          <div className="mt-1 text-sm text-[var(--app-text-muted)]">
            {!selectionReady
              ? t("provider.broadcasts.selectionRequired")
              : loading
                ? t("provider.broadcasts.previewLoading")
                : errored
                  ? t("provider.broadcasts.previewError")
                  : emptyTargetCount
                    ? t("provider.broadcasts.noMatchedTargets")
                    : t("provider.broadcasts.composerPanelDescription")}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <PreviewMetric
          label={t("provider.broadcasts.targets")}
          value={preview?.target_count}
        />
        <PreviewMetric
          label={t("provider.broadcasts.schoolTargetsShort")}
          value={preview?.school_count}
        />
        <PreviewMetric
          label={t("provider.broadcasts.individualTargetsShort")}
          value={preview?.individual_count}
        />
      </div>
    </div>
  );
}

function PreviewMetric({
  label,
  value,
}: {
  label: string;
  value?: number;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3">
      <div className="text-base font-semibold text-[var(--app-text)]">
        {formatNumber(value)}
      </div>
      <div className="mt-1 truncate text-xs text-[var(--app-text-muted)]">
        {label}
      </div>
    </div>
  );
}

function CampaignHistory({ rows }: { rows: ProviderBroadcastRow[] }) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      {rows.map((item) => {
        const filteredSchools = item.filters?.school_ids?.length ?? 0;
        const filteredIndividuals =
          item.filters?.individual_account_ids?.length ?? 0;
        const filteredTargets = filteredSchools + filteredIndividuals;
        return (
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
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-[var(--app-text-muted)] md:grid-cols-5">
              <div>{translateProviderToken("audience", item.audience)}</div>
              <div>
                {formatNumber(item.target_count)} {t("provider.broadcasts.targets")}
              </div>
              <div>
                {formatNumber(item.delivered_count)}{" "}
                {t("provider.broadcasts.delivered")}
              </div>
              <div>
                {filteredTargets > 0
                  ? t("provider.broadcasts.selectedHistoryFilter", {
                      formattedCount: formatNumber(filteredTargets),
                    })
                  : t("provider.broadcasts.allEligibleHistoryFilter")}
              </div>
              <div>{formatDateTime(item.created_at)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
