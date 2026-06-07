import {
  AlertCircle,
  Eye,
  FilePlus2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCreateIndividualFinanceTemplate,
  useDeleteIndividualFinanceTemplate,
  useIndividualFinanceTemplates,
  useIndividualFinanceTemplatePreview,
  useUpdateIndividualFinanceTemplate,
} from "../../../hooks/individual/useIndividualFinanceTemplates";
import { formatDate, join } from "../ui";
import {
  createEmptyTemplateConfig,
  financeTemplatePlaceholderCatalog,
  financeTemplateToneOptions,
} from "./helpers";
import type {
  IndividualFinanceTemplate,
  IndividualFinanceTemplateInput,
  IndividualFinanceTemplatePreviewContext,
  IndividualFinanceTemplatePreviewRequest,
} from "../../../types/individual";
import {
  FinanceEmptyState,
  FinanceField,
  FinanceFilterChip,
  FinanceHero,
  FinanceInsightCard,
  FinancePanel,
  FinanceStatCard,
  financeButtonDangerClass,
  financeButtonPrimaryClass,
  financeInputClass,
  financePageClass,
  financeTextareaClass,
} from "./shared";

const createFreshTemplate = () => ({
  id: "",
  name: "",
  subject: "Invoice {{invoice_number}} from {{account_name}}",
  body_html:
    "Hello {{client_name}},\n\nYour invoice {{invoice_number}} is ready. The total due is {{total_amount}} and the balance due is {{balance_due}}.\n\n{{note}}",
  config: createEmptyTemplateConfig(),
});

type TemplateDraft = ReturnType<typeof createFreshTemplate>;

const templateToDraft = (
  template: IndividualFinanceTemplate,
): TemplateDraft => ({
  id: template.id,
  name: template.name,
  subject: template.subject || "",
  body_html: template.body_html || "",
  config: template.config ?? createEmptyTemplateConfig(),
});

const getTemplateRoute = (templateId: string) =>
  `/i/finance/templates/${encodeURIComponent(templateId)}`;

const optionalTemplateText = (value: string | null | undefined) => {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
};

const buildTemplateInput = (
  draft: TemplateDraft,
): IndividualFinanceTemplateInput => ({
  name: draft.name,
  subject: optionalTemplateText(draft.subject),
  body_html: optionalTemplateText(draft.body_html),
  config: {
    placeholders: draft.config.placeholders,
    tone: draft.config.tone,
    footer_note: optionalTemplateText(draft.config.footer_note),
    payment_instructions: optionalTemplateText(draft.config.payment_instructions),
    reply_to: optionalTemplateText(draft.config.reply_to),
    cta_label: optionalTemplateText(draft.config.cta_label),
  },
});

const buildTemplatePreviewInput = (
  draft: TemplateDraft,
): IndividualFinanceTemplatePreviewRequest => ({
  template_id: draft.id || null,
  subject: optionalTemplateText(draft.subject),
  body_html: optionalTemplateText(draft.body_html),
  config: {
    placeholders: draft.config.placeholders,
    tone: draft.config.tone,
    footer_note: optionalTemplateText(draft.config.footer_note),
    payment_instructions: optionalTemplateText(draft.config.payment_instructions),
    reply_to: optionalTemplateText(draft.config.reply_to),
    cta_label: optionalTemplateText(draft.config.cta_label),
  },
});

const previewSourceLabels: Record<
  IndividualFinanceTemplatePreviewContext["source"],
  string
> = {
  selected_invoice: "Selected invoice",
  latest_invoice: "Latest invoice",
  account_only: "Account only",
};

const getPreviewContextText = (
  context: IndividualFinanceTemplatePreviewContext,
) => {
  if (context.invoice_number || context.client_name) {
    return [
      context.invoice_number,
      context.client_name,
      context.recipient_email,
    ]
      .filter((value): value is string => Boolean(value))
      .join(" - ");
  }

  return [context.account_name, context.billing_email]
    .filter((value) => value.trim().length > 0)
    .join(" - ");
};

export default function TemplatesPage() {
  const navigate = useNavigate();
  const { templateId: routeTemplateId } = useParams<{ templateId?: string }>();
  const {
    data: templates = [],
    isError,
    isLoading,
    refetch,
  } = useIndividualFinanceTemplates();
  const createTemplate = useCreateIndividualFinanceTemplate();
  const updateTemplate = useUpdateIndividualFinanceTemplate();
  const deleteTemplate = useDeleteIndividualFinanceTemplate();
  const [draft, setDraft] = useState<TemplateDraft>(() => createFreshTemplate());
  const [previewPayload, setPreviewPayload] =
    useState<IndividualFinanceTemplatePreviewRequest>(() =>
      buildTemplatePreviewInput(createFreshTemplate()),
    );
  const [query, setQuery] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const isSaving = createTemplate.isPending || updateTemplate.isPending;
  const previewQuery = useIndividualFinanceTemplatePreview(previewPayload);

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === draft.id) || null,
    [draft.id, templates],
  );

  const placeholderList = draft.config.placeholders;

  const filteredTemplates = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) {
      return templates;
    }

    return templates.filter((template) =>
      [template.name, template.subject, template.body_html]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(normalizedQuery)),
    );
  }, [query, templates]);

  const openTemplate = useCallback(
    (template: IndividualFinanceTemplate) => {
      setDraft(templateToDraft(template));
      setQuery("");
      navigate(getTemplateRoute(template.id));
    },
    [navigate],
  );

  const handleSelect = (id: string) => {
    const template = templates.find((entry) => entry.id === id);
    if (!template) return;
    openTemplate(template);
  };

  useEffect(() => {
    if (isLoading || isError || !routeTemplateId) {
      return;
    }

    const routeTemplate = templates.find(
      (template) => template.id === routeTemplateId,
    );

    if (!routeTemplate) {
      setDraft(createFreshTemplate());
      setQuery("");
      navigate("/i/finance/templates", { replace: true });
      return;
    }

    setDraft((current) =>
      current.id === routeTemplate.id ? current : templateToDraft(routeTemplate),
    );

    setQuery((currentQuery) => {
      const normalizedQuery = currentQuery.trim().toLowerCase();
      if (!normalizedQuery) {
        return currentQuery;
      }

      const matchesQuery = [
        routeTemplate.name,
        routeTemplate.subject,
        routeTemplate.body_html,
      ]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(normalizedQuery));

      return matchesQuery ? currentQuery : "";
    });
  }, [isError, isLoading, navigate, routeTemplateId, templates]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPreviewPayload(buildTemplatePreviewInput(draft));
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [draft]);

  const handleSave = async () => {
    try {
      if (!draft.name.trim()) {
        toast.error("Template name is required.");
        return;
      }

      const payload = buildTemplateInput(draft);

      if (draft.id) {
        const updated = await updateTemplate.mutateAsync({
          id: draft.id,
          payload,
        });
        toast.success("Template updated.");
        setDraft(templateToDraft(updated));
        navigate(getTemplateRoute(updated.id), { replace: true });
      } else {
        const created = await createTemplate.mutateAsync(payload);
        toast.success("Template created.");
        setDraft(templateToDraft(created));
        navigate(getTemplateRoute(created.id));
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to save template.",
      );
    }
  };

  const handleDelete = async () => {
    if (!draft.id || !selectedTemplate) return;

    try {
      await deleteTemplate.mutateAsync(draft.id);
      toast.success("Template deleted.");
      setShowDeleteConfirm(false);
      setDraft(createFreshTemplate());
      navigate("/i/finance/templates", { replace: true });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to delete template.",
      );
    }
  };

  return (
    <div className={financePageClass}>
      <FinanceHero
        eyebrow="Message System"
        title="Templates"
        description="Build reusable invoice messaging with a denser library, editor, and preview surface."
        actions={
          <button
            type="button"
            className={financeButtonPrimaryClass}
            onClick={() => {
              setDraft(createFreshTemplate());
              setQuery("");
              navigate("/i/finance/templates");
            }}
          >
            <Plus className="h-4 w-4" />
            New template
          </button>
        }
        aside={
          <FinanceInsightCard
            icon={Sparkles}
            label="Template quality"
            title={`${placeholderList.length} live placeholders`}
            description={
              placeholderList.length > 0
                ? "Your active draft already carries structured fields that can flow into invoice communication."
                : "Add placeholders in template JSON to make the message more reusable."
            }
            tone={placeholderList.length > 0 ? "indigo" : "amber"}
          />
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <FinanceStatCard
          icon={FilePlus2}
          label="Templates"
          value={templates.length}
          hint="Saved for this individual account"
        />
        <FinanceStatCard
          icon={Mail}
          label="Draft mode"
          value={draft.id ? "Editing existing" : "Creating new"}
          hint={draft.name || "Untitled template"}
          tone="indigo"
        />
        <FinanceStatCard
          icon={Eye}
          label="Body length"
          value={draft.body_html ? `${draft.body_html.length} chars` : "Empty"}
          hint="Message depth in the active draft"
          tone="sky"
        />
        <FinanceStatCard
          icon={Sparkles}
          label="Placeholders"
          value={placeholderList.length}
          hint="Structured merge fields"
          tone="emerald"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr,1.1fr]">
        <FinancePanel
          title="Template library"
          description="Search and switch between reusable invoice narratives."
        >
          <div className="mb-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className={join(financeInputClass, "ps-11")}
                value={query}
                placeholder="Search templates by name or subject"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
            </div>
          ) : isError ? (
            <FinanceEmptyState
              icon={FilePlus2}
              title="Templates unavailable"
              description="The template library could not be loaded. Retry the existing endpoint before editing saved templates."
              action={
                <button
                  type="button"
                  className={financeButtonPrimaryClass}
                  onClick={() => {
                    void refetch();
                  }}
                >
                  Retry templates
                </button>
              }
            />
          ) : filteredTemplates.length === 0 ? (
            <FinanceEmptyState
              icon={FilePlus2}
              title={
                templates.length === 0
                  ? "No templates yet"
                  : "No templates match this search"
              }
              description={
                templates.length === 0
                  ? "Create your first invoice template to reuse subject lines, body copy, and metadata across billing workflows."
                  : "Try a different search term to bring the right template back into view."
              }
            />
          ) : (
            <div className="space-y-2.5">
              {filteredTemplates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  className={join(
                    "w-full rounded-[22px] border p-3.5 text-left transition",
                    draft.id === template.id
                      ? "border-indigo-200 bg-[linear-gradient(135deg,rgba(238,242,255,0.9),rgba(255,255,255,0.98))]"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
                  )}
                  onClick={() => handleSelect(template.id)}
                >
                  <p className="text-lg font-black text-slate-950">
                    {template.name}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                    {template.subject || "No subject"}
                  </p>
                  <p className="mt-3 text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                    Created {formatDate(template.created_at)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </FinancePanel>

        <FinancePanel
          title="Template editor"
          description="Write once, then keep preview and structured metadata close by."
          action={
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className={financeButtonPrimaryClass}
                disabled={isSaving}
                onClick={handleSave}
              >
                <Save className="h-4 w-4" />
                {isSaving
                  ? "Saving"
                  : draft.id
                    ? "Save changes"
                    : "Create template"}
              </button>
              {draft.id ? (
                <button
                  type="button"
                  className={financeButtonDangerClass}
                  disabled={deleteTemplate.isPending}
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              ) : null}
            </div>
          }
        >
          <div className="grid gap-5 xl:grid-cols-[1fr,0.82fr]">
            <div className="space-y-3.5">
              <FinanceField label="Name">
                <input
                  className={financeInputClass}
                  value={draft.name}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
              </FinanceField>
              <FinanceField label="Subject">
                <input
                  className={financeInputClass}
                  value={draft.subject}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      subject: event.target.value,
                    }))
                  }
                />
              </FinanceField>
              <FinanceField label="Body content">
                <textarea
                  className={financeTextareaClass}
                  value={draft.body_html}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      body_html: event.target.value,
                    }))
                  }
                />
              </FinanceField>
              <div className="rounded-[22px] border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                  Structured settings
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <FinanceField label="Tone">
                    <select
                      className={financeInputClass}
                      value={draft.config.tone ?? "professional"}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          config: {
                            ...current.config,
                            tone:
                              event.target.value === "friendly" ||
                              event.target.value === "direct"
                                ? event.target.value
                                : "professional",
                          },
                        }))
                      }
                    >
                      {financeTemplateToneOptions.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </select>
                  </FinanceField>
                  <FinanceField label="Reply-to email">
                    <input
                      className={financeInputClass}
                      value={draft.config.reply_to ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          config: {
                            ...current.config,
                            reply_to: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <FinanceField label="Footer note">
                    <textarea
                      className={financeTextareaClass}
                      value={draft.config.footer_note ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          config: {
                            ...current.config,
                            footer_note: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                  <FinanceField label="Payment instructions">
                    <textarea
                      className={financeTextareaClass}
                      value={draft.config.payment_instructions ?? ""}
                      onChange={(event) =>
                        setDraft((current) => ({
                          ...current,
                          config: {
                            ...current.config,
                            payment_instructions: event.target.value,
                          },
                        }))
                      }
                    />
                  </FinanceField>
                </div>
                <div className="mt-4">
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">
                    Placeholders
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {financeTemplatePlaceholderCatalog.map((placeholder) => {
                      const active = placeholderList.includes(placeholder);
                      return (
                        <FinanceFilterChip
                          key={placeholder}
                          label={placeholder}
                          active={active}
                          onClick={() =>
                            setDraft((current) => ({
                              ...current,
                              config: {
                                ...current.config,
                                placeholders: active
                                  ? current.config.placeholders.filter(
                                      (entry) => entry !== placeholder,
                                    )
                                  : [...current.config.placeholders, placeholder],
                              },
                            }))
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="rounded-[22px] border border-slate-200 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.92))] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                      Preview
                    </p>
                    {previewQuery.data ? (
                      <p className="mt-1 text-xs font-bold text-slate-500">
                        {
                          previewSourceLabels[
                            previewQuery.data.context.source
                          ]
                        }
                        {getPreviewContextText(previewQuery.data.context)
                          ? ` - ${getPreviewContextText(previewQuery.data.context)}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  {previewQuery.isFetching ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-600" />
                  ) : null}
                </div>

                {previewQuery.isLoading ? (
                  <div className="mt-5 space-y-3">
                    <div className="h-5 w-2/3 animate-pulse rounded-full bg-slate-100" />
                    <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                  </div>
                ) : previewQuery.isError ? (
                  <div className="mt-5 rounded-2xl border border-rose-100 bg-rose-50 p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                      <div>
                        <p className="text-sm font-black text-rose-900">
                          Preview unavailable
                        </p>
                        <p className="mt-1 text-sm text-rose-700">
                          {previewQuery.error?.response?.data?.message ??
                            "The finance preview endpoint could not render this draft."}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={join(financeButtonDangerClass, "mt-4")}
                      onClick={() => {
                        void previewQuery.refetch();
                      }}
                    >
                      <RefreshCw className="h-4 w-4" />
                      Retry preview
                    </button>
                  </div>
                ) : previewQuery.data ? (
                  <>
                    <h3 className="mt-3 text-lg font-black text-slate-950">
                      {previewQuery.data.subject || "No subject rendered"}
                    </h3>
                    <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6 text-slate-600">
                      {previewQuery.data.text || "No body rendered"}
                    </pre>
                  </>
                ) : (
                  <p className="mt-5 text-sm text-slate-500">
                    Preview will appear after the finance preview endpoint responds.
                  </p>
                )}
              </div>

              <div className="rounded-[22px] border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                  Placeholder reference
                </p>
                {placeholderList.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">
                    No placeholder array found in the current template JSON.
                  </p>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {placeholderList.map((placeholder) => (
                      <span
                        key={placeholder}
                        className="rounded-full bg-white px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-slate-600 shadow-sm"
                      >
                        {placeholder}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </FinancePanel>
      </div>
      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="Delete template"
        message={
          selectedTemplate
            ? `Delete ${selectedTemplate.name}?`
            : ""
        }
        confirmLabel="Delete template"
        loading={deleteTemplate.isPending}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          void handleDelete();
        }}
      />
    </div>
  );
}
