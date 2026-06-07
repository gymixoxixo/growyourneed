import {
  AlertTriangle,
  FileSpreadsheet,
  RefreshCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  useCommitIndividualFinanceImport,
  useIndividualFinanceImportHistory,
  usePreviewIndividualFinanceImport,
} from "../../../hooks/individual/useIndividualFinanceImport";
import {
  individualFinanceImportCsvMaxLength,
  individualFinanceImportSourceNameMaxLength,
  individualFinanceImportTemplateCsv,
  type IndividualFinanceImportMode,
  type IndividualFinanceImportPreview,
} from "../../../types/individual";
import { join } from "../ui";
import {
  FinanceBadge,
  FinanceEmptyState,
  FinanceField,
  FinanceHero,
  FinanceInsightCard,
  FinancePanel,
  FinanceStatCard,
  financeButtonPrimaryClass,
  financeButtonSecondaryClass,
  financeInputClass,
  financePageClass,
  financeTextareaClass,
} from "./shared";

const importModes: ReadonlyArray<IndividualFinanceImportMode> = [
  "skip_existing",
  "upsert",
];

interface ImportFormPayload {
  csv: string;
  delimiter: string;
  mode: IndividualFinanceImportMode;
  source_name: string | null;
}

function isImportMode(value: string): value is IndividualFinanceImportMode {
  return importModes.some((mode) => mode === value);
}

function buildImportSignature(payload: ImportFormPayload) {
  return JSON.stringify([
    payload.csv,
    payload.delimiter,
    payload.mode,
    payload.source_name,
  ]);
}

function actionTone(action: string) {
  if (action === "create") return "emerald";
  if (action === "update") return "indigo";
  return "amber";
}

export default function ImportPage() {
  const previewImport = usePreviewIndividualFinanceImport();
  const commitImport = useCommitIndividualFinanceImport();
  const {
    data: importHistory = [],
    isError: isImportHistoryError,
    isLoading: isImportHistoryLoading,
    refetch: refetchImportHistory,
  } = useIndividualFinanceImportHistory();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [csv, setCsv] = useState(individualFinanceImportTemplateCsv);
  const [delimiter, setDelimiter] = useState(",");
  const [mode, setMode] =
    useState<IndividualFinanceImportMode>("skip_existing");
  const [sourceName, setSourceName] = useState("client-import-template.csv");
  const [preview, setPreview] = useState<IndividualFinanceImportPreview | null>(
    null,
  );
  const [previewInputSignature, setPreviewInputSignature] = useState<
    string | null
  >(null);

  const clearPreview = () => {
    setPreview(null);
    setPreviewInputSignature(null);
  };

  const buildImportPayload = (): ImportFormPayload | null => {
    const trimmedCsv = csv.trim();
    if (!trimmedCsv) {
      toast.error("Add CSV content before previewing.");
      return null;
    }

    return {
      csv: trimmedCsv,
      delimiter,
      mode,
      source_name: sourceName.trim() || null,
    };
  };

  const currentImportSignature = buildImportSignature({
    csv: csv.trim(),
    delimiter,
    mode,
    source_name: sourceName.trim() || null,
  });
  const previewMatchesCurrentInput =
    preview !== null && previewInputSignature === currentImportSignature;

  const handlePreview = async () => {
    const payload = buildImportPayload();
    if (!payload) {
      return;
    }

    try {
      const data = await previewImport.mutateAsync(payload);
      setPreview(data);
      setPreviewInputSignature(buildImportSignature(payload));
      toast.success("Import preview ready.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to build preview.",
      );
    }
  };

  const handleCommit = async () => {
    const payload = buildImportPayload();
    if (!payload) {
      return;
    }

    if (!preview || previewInputSignature !== buildImportSignature(payload)) {
      toast.error("Run a fresh preview before committing this CSV.");
      return;
    }

    try {
      const result = await commitImport.mutateAsync(payload);
      toast.success(
        `Imported ${result.imported}, updated ${result.updated}, skipped ${result.skipped}.`,
      );
      await handlePreview();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to import clients.",
      );
    }
  };

  const handleFile = async (file: File) => {
    const text = await file.text();
    setCsv(text);
    setSourceName(file.name);
    clearPreview();
    toast.success(`${file.name} loaded.`);
  };

  return (
    <div className={financePageClass}>
      <FinanceHero
        eyebrow="Bulk Intake"
        title="Import"
        description="Bring client records in with a tighter source, preview, and commit workflow."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void handleFile(file);
                }
              }}
            />
            <button
              type="button"
              className={financeButtonSecondaryClass}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Upload CSV
            </button>
            <button
              type="button"
              className={financeButtonPrimaryClass}
              disabled={previewImport.isPending || !csv.trim()}
              onClick={handlePreview}
            >
              {previewImport.isPending ? "Previewing" : "Preview import"}
            </button>
          </>
        }
        aside={
          <FinanceInsightCard
            icon={Sparkles}
            label="Safety layer"
            title={preview ? `${preview.summary.valid_rows} valid rows ready` : "Backend preview first"}
            description={
              preview
                ? "The backend has already decided which rows create, update, or skip before any commit happens."
                : "Nothing is imported directly. Every batch goes through a preview stage before it can be committed."
            }
            tone={preview ? "emerald" : "indigo"}
          />
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <FinanceStatCard
          icon={FileSpreadsheet}
          label="Rows prepared"
          value={preview?.summary.total_rows ?? 0}
          hint="Rows parsed from the source"
        />
        <FinanceStatCard
          icon={Upload}
          label="Creates"
          value={preview?.summary.create_rows ?? 0}
          hint="Fresh clients ready to insert"
          tone="emerald"
        />
        <FinanceStatCard
          icon={RefreshCcw}
          label="Updates"
          value={preview?.summary.update_rows ?? 0}
          hint="Existing clients detected by email"
          tone="indigo"
        />
        <FinanceStatCard
          icon={AlertTriangle}
          label="Invalid"
          value={preview?.summary.invalid_rows ?? 0}
          hint="Rows blocked by validation"
          tone="rose"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr,1.1fr]">
        <div className="space-y-4">
          <FinancePanel
            title="Import source"
            description="Paste CSV directly or load a file from disk."
          >
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FinanceField label="Source name">
                  <input
                    className={financeInputClass}
                    value={sourceName}
                    maxLength={individualFinanceImportSourceNameMaxLength}
                    onChange={(event) => {
                      setSourceName(event.target.value);
                      clearPreview();
                    }}
                  />
                </FinanceField>
                <FinanceField label="Delimiter">
                  <input
                    className={financeInputClass}
                    value={delimiter}
                    maxLength={1}
                    onChange={(event) => {
                      setDelimiter(event.target.value || ",");
                      clearPreview();
                    }}
                  />
                </FinanceField>
                <FinanceField label="Mode">
                  <select
                    className={financeInputClass}
                    value={mode}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      if (isImportMode(nextValue)) {
                        setMode(nextValue);
                        clearPreview();
                      }
                    }}
                  >
                    <option value="skip_existing">Skip existing</option>
                    <option value="upsert">Upsert existing</option>
                  </select>
                </FinanceField>
              </div>

              <FinanceField label="CSV content">
                <textarea
                  className={join(
                    financeTextareaClass,
                    "min-h-[260px] font-mono text-xs xl:min-h-[300px]",
                  )}
                  value={csv}
                  maxLength={individualFinanceImportCsvMaxLength}
                  placeholder={individualFinanceImportTemplateCsv}
                  onChange={(event) => {
                    setCsv(event.target.value);
                    clearPreview();
                  }}
                />
              </FinanceField>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className={financeButtonPrimaryClass}
                  disabled={previewImport.isPending || !csv.trim()}
                  onClick={handlePreview}
                >
                  Preview import
                </button>
                <button
                  type="button"
                  className={financeButtonSecondaryClass}
                  onClick={() => {
                    setCsv(individualFinanceImportTemplateCsv);
                    if (!sourceName.trim()) {
                      setSourceName("client-import-template.csv");
                    }
                    clearPreview();
                  }}
                >
                  Insert header
                </button>
              </div>
            </div>
          </FinancePanel>

          <FinancePanel
            title="Import notes"
            description="How the live importer behaves."
          >
            <div className="space-y-2.5 text-sm leading-6 text-slate-600">
              <p>
                `skip_existing` leaves matching emails untouched and reports them in preview.
              </p>
              <p>
                `upsert` updates matching client records by email inside the same account boundary.
              </p>
              <p>Invalid rows stay visible in preview and are never committed.</p>
            </div>
          </FinancePanel>

          <FinancePanel
            title="Import history"
            description="Every committed batch is recorded so you can see what was applied."
          >
            {isImportHistoryLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
              </div>
            ) : isImportHistoryError ? (
              <FinanceEmptyState
                icon={RefreshCcw}
                title="Import history unavailable"
                description="Committed import runs could not be loaded from the existing history endpoint."
                action={
                  <button
                    type="button"
                    className={financeButtonSecondaryClass}
                    onClick={() => {
                      void refetchImportHistory();
                    }}
                  >
                    Retry history
                  </button>
                }
              />
            ) : importHistory.length === 0 ? (
              <FinanceEmptyState
                icon={RefreshCcw}
                title="No committed imports yet"
                description="Completed import batches will appear here once you commit the first run."
              />
            ) : (
              <div className="space-y-3">
                {importHistory.map((run) => (
                  <article
                    key={run.id}
                    className="rounded-[22px] border border-slate-200 bg-slate-50/80 p-3.5"
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <p className="text-sm font-black text-slate-950">
                          {run.source_name || "Untitled source"}
                        </p>
                        <p className="mt-1 text-xs font-black uppercase tracking-[0.18em] text-slate-400">
                          {run.mode.replace("_", " ")} / delimiter {run.delimiter}
                        </p>
                      </div>
                      <div className="grid gap-2 text-right text-sm text-slate-500">
                        <span>{run.total_rows} rows</span>
                        <span>
                          {run.imported_count} imported / {run.updated_count} updated /{" "}
                          {run.skipped_count} skipped
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </FinancePanel>
        </div>

        <FinancePanel
          title="Preview results"
          description="Each row reflects the backend decision before any write occurs."
          action={
            preview ? (
              <button
                type="button"
                className={financeButtonPrimaryClass}
                disabled={commitImport.isPending || !previewMatchesCurrentInput}
                onClick={handleCommit}
              >
                Commit import
              </button>
            ) : null
          }
        >
          {!preview ? (
            <FinanceEmptyState
              icon={FileSpreadsheet}
              title="No preview yet"
              description="Run a preview to inspect creates, updates, skipped rows, and validation errors before committing the import."
            />
          ) : preview.rows.length === 0 ? (
            <FinanceEmptyState
              icon={AlertTriangle}
              title="No rows detected"
              description="The uploaded data does not contain any importable rows."
            />
          ) : (
            <div className="space-y-3">
              {preview.rows.map((row) => (
                <article
                  key={`${row.index}-${row.email || row.name}`}
                  className={join(
                    "rounded-[22px] border p-3.5",
                    row.errors.length > 0
                      ? "border-rose-200 bg-[linear-gradient(135deg,rgba(255,241,242,0.94),rgba(255,255,255,0.98))]"
                      : row.action === "update"
                        ? "border-indigo-200 bg-[linear-gradient(135deg,rgba(238,242,255,0.9),rgba(255,255,255,0.98))]"
                        : row.action === "create"
                          ? "border-emerald-200 bg-[linear-gradient(135deg,rgba(236,253,245,0.94),rgba(255,255,255,0.98))]"
                          : "border-slate-200 bg-slate-50/80",
                  )}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-lg font-black text-slate-950">
                          Row {row.index}: {row.name || "Unnamed client"}
                        </p>
                        <FinanceBadge
                          label={row.action.replace("_", " ")}
                          tone={actionTone(row.action)}
                        />
                      </div>
                      <p className="mt-2 text-sm text-slate-500">
                        {row.email || "No email"} / {row.phone || "No phone"}
                      </p>
                    </div>
                    {row.errors.length > 0 ? (
                      <div className="rounded-2xl bg-white/80 px-3 py-2 text-sm text-rose-700 shadow-sm">
                        {row.errors.join(" ")}
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </FinancePanel>
      </div>
    </div>
  );
}
