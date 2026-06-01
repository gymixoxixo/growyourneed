import {
  Eye,
  FilePlus2,
  Mail,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCreateIndividualFinanceTemplate,
  useDeleteIndividualFinanceTemplate,
  useIndividualFinanceTemplates,
  useUpdateIndividualFinanceTemplate,
} from "../../../hooks/individual/useIndividualFinanceTemplates";
import { formatDate, join } from "../ui";
import {
  createEmptyTemplateConfig,
  financeTemplatePlaceholderCatalog,
  financeTemplateToneOptions,
  renderTemplatePreview,
} from "./helpers";
import type { IndividualFinanceTemplateInput } from "../../../types/individual";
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

const freshTemplate = {
  id: "",
  name: "",
  subject: "Invoice {{invoice_number}} from {{account_name}}",
  body_html:
    "Hello {{client_name}},\n\nYour invoice {{invoice_number}} is ready. The total due is {{total_amount}} and the balance due is {{balance_due}}.\n\n{{note}}",
  config: createEmptyTemplateConfig(),
};

const optionalTemplateText = (value: string | null | undefined) => {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
};

const buildTemplateInput = (
  draft: typeof freshTemplate,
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

export default function TemplatesPage() {
  const { data: templates = [], isLoading } = useIndividualFinanceTemplates();
  const createTemplate = useCreateIndividualFinanceTemplate();
  const updateTemplate = useUpdateIndividualFinanceTemplate();
  const deleteTemplate = useDeleteIndividualFinanceTemplate();
  const [draft, setDraft] = useState(freshTemplate);
  const [query, setQuery] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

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

  const handleSelect = (id: string) => {
    const template = templates.find((entry) => entry.id === id);
    if (!template) return;
    setDraft({
      id: template.id,
      name: template.name,
      subject: template.subject || "",
      body_html: template.body_html || "",
      config: template.config ?? createEmptyTemplateConfig(),
    });
  };

  const handleSave = async () => {
    try {
      if (!draft.name.trim()) {
        toast.error("Template name is required.");
        return;
      }

      const payload = buildTemplateInput(draft);

      if (draft.id) {
        await updateTemplate.mutateAsync({
          id: draft.id,
          payload,
        });
        toast.success("Template updated.");
      } else {
        const created = await createTemplate.mutateAsync(payload);
        toast.success("Template created.");
        handleSelect(created.id);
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
      setDraft(freshTemplate);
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
            onClick={() => setDraft(freshTemplate)}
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
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className={join(financeInputClass, "pl-11")}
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
                onClick={handleSave}
              >
                <Save className="h-4 w-4" />
                {draft.id ? "Save changes" : "Create template"}
              </button>
              {draft.id ? (
                <button
                  type="button"
                  className={financeButtonDangerClass}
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
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                  Preview
                </p>
                <h3 className="mt-3 text-lg font-black text-slate-950">
                  {renderTemplatePreview(draft.subject || "Untitled subject", {
                    account_name: "North Studio",
                    balance_due: "$1,450.00",
                    billing_email: "billing@north.test",
                    client_email: "billing@client.test",
                    client_name: "Mira Labs",
                    due_date: "May 30, 2026",
                    invoice_number: "INV-20260501-AB12CD",
                    note: "Thanks for your business.",
                    total_amount: "$1,450.00",
                  })}
                </h3>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6 text-slate-600">
                  {draft.body_html
                    ? renderTemplatePreview(draft.body_html, {
                        account_name: "North Studio",
                        balance_due: "$1,450.00",
                        billing_email: "billing@north.test",
                        client_email: "billing@client.test",
                        client_name: "Mira Labs",
                        due_date: "May 30, 2026",
                        invoice_number: "INV-20260501-AB12CD",
                        note: "Thanks for your business.",
                        total_amount: "$1,450.00",
                      })
                    : "Template body preview will appear here."}
                </pre>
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
