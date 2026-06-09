import type { QueryObserverResult } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  Briefcase,
  CalendarDays,
  DollarSign,
  Eye,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminAlumniEngagementLevel,
  type AdminAlumniStats,
  adminAlumniEngagementLevels,
  adminAlumniGraduationYearMax,
  adminAlumniGraduationYearMin,
} from "../../../../shared/admin-alumni";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  type Alumni,
  type CreateAlumniPayload,
  useAlumni,
  useAlumniStats,
  useCreateAlumni,
  useDeleteAlumni,
  useUpdateAlumni,
} from "../../../hooks/admin-school/useAlumni";

const ENGAGEMENT_COLORS: Record<AdminAlumniEngagementLevel, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  moderate: "bg-blue-50 text-blue-700 border-blue-200",
  inactive: "bg-gray-100 text-gray-500 border-gray-200",
};

type Translate = ReturnType<typeof useTranslation>["t"];
type CurrencyFormatter = Intl.NumberFormat;
type EngagementLabel = (level: AdminAlumniEngagementLevel) => string;

interface DirectoryQueryState {
  alumni: Alumni[];
  stats?: AdminAlumniStats;
  isLoading: boolean;
  hasError: boolean;
  refetch: () => Promise<QueryObserverResult<Alumni[], Error>>;
  refetchStats: () => Promise<QueryObserverResult<AdminAlumniStats, Error>>;
}

interface DirectoryFormState {
  isOpen: boolean;
  form: CreateAlumniPayload;
  editId: string | null;
  closeForm: () => void;
  openCreate: () => void;
  openEdit: (item: Alumni) => void;
  updateFormField: <Field extends keyof CreateAlumniPayload>(
    field: Field,
    value: CreateAlumniPayload[Field],
  ) => void;
}

interface DirectoryMutationState {
  createAlumni: ReturnType<typeof useCreateAlumni>;
  updateAlumni: ReturnType<typeof useUpdateAlumni>;
  deleteAlumni: ReturnType<typeof useDeleteAlumni>;
  submitForm: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  deleteRecord: () => Promise<void>;
}

function createEmptyForm(): CreateAlumniPayload {
  return {
    name: "",
    email: "",
    phone: "",
    graduation_year: new Date().getFullYear(),
    degree: "",
    department: "",
    current_company: "",
    current_position: "",
    location: "",
    linkedin_url: "",
    engagement_level: "active",
    notes: "",
  };
}

function buildAlumniForm(item: Alumni): CreateAlumniPayload {
  return {
    name: item.name,
    email: item.email ?? "",
    phone: item.phone ?? "",
    graduation_year: item.graduation_year,
    degree: item.degree ?? "",
    department: item.department ?? "",
    current_company: item.current_company ?? "",
    current_position: item.current_position ?? "",
    location: item.location ?? "",
    linkedin_url: item.linkedin_url ?? "",
    engagement_level: item.engagement_level,
    notes: item.notes ?? "",
  };
}

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

function isEngagementLevel(value: string): value is AdminAlumniEngagementLevel {
  return adminAlumniEngagementLevels.some((level) => level === value);
}

function useDirectoryQueries(): DirectoryQueryState {
  const { data: alumni = [], isLoading, isError, refetch } = useAlumni();
  const { data: stats, isError: isStatsError, refetch: refetchStats } = useAlumniStats();

  return {
    alumni,
    stats,
    isLoading,
    hasError: isError || isStatsError,
    refetch,
    refetchStats,
  };
}

function useDirectoryFormState(): DirectoryFormState {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<CreateAlumniPayload>(createEmptyForm);
  const [editId, setEditId] = useState<string | null>(null);

  const resetForm = () => {
    setForm(createEmptyForm());
    setEditId(null);
  };
  const closeForm = () => {
    setIsOpen(false);
    resetForm();
  };
  const openCreate = () => {
    resetForm();
    setIsOpen(true);
  };
  const openEdit = (item: Alumni) => {
    setEditId(item.id);
    setForm(buildAlumniForm(item));
    setIsOpen(true);
  };
  const updateFormField = <Field extends keyof CreateAlumniPayload>(
    field: Field,
    value: CreateAlumniPayload[Field],
  ) => setForm((current) => ({ ...current, [field]: value }));

  return { isOpen, form, editId, closeForm, openCreate, openEdit, updateFormField };
}

function useFilteredAlumni(alumni: Alumni[], search: string) {
  return useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return alumni;
    }
    return alumni.filter((item) => matchesAlumniSearch(item, term));
  }, [alumni, search]);
}

function matchesAlumniSearch(item: Alumni, term: string) {
  return (
    item.name.toLowerCase().includes(term) ||
    (item.email ?? "").toLowerCase().includes(term) ||
    (item.department ?? "").toLowerCase().includes(term)
  );
}

function useCurrencyFormatter() {
  return useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    [],
  );
}

function useDirectorySummaryItems(
  t: Translate,
  stats: AdminAlumniStats | undefined,
  alumni: Alumni[],
  currencyFormatter: CurrencyFormatter,
): SummaryChipItem[] {
  return [
    {
      key: "alumni",
      label: t("alumni.directory.total_alumni", "Total alumni"),
      value: stats?.total ?? alumni.length,
      icon: GraduationCap,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("alumni.directory.active", "Active"),
      value: stats?.active ?? 0,
      icon: GraduationCap,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "donations",
      label: t("alumni.directory.total_donations", "Total donations"),
      value: currencyFormatter.format(stats?.total_donations ?? 0),
      icon: DollarSign,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
    {
      key: "years",
      label: t("alumni.directory.class_years", "Class years"),
      value: stats?.by_year.length ?? 0,
      icon: CalendarDays,
      iconClassName: "text-sky-600",
      iconContainerClassName: "bg-sky-50",
      surfaceClassName: "ring-sky-100",
    },
  ];
}

function useDirectoryMutations({
  t,
  formState,
  deleteTarget,
  activeDetailId,
  clearDeleteTarget,
  clearDetailItem,
}: {
  t: Translate;
  formState: DirectoryFormState;
  deleteTarget: string | null;
  activeDetailId: string | null;
  clearDeleteTarget: () => void;
  clearDetailItem: () => void;
}): DirectoryMutationState {
  const createAlumni = useCreateAlumni();
  const updateAlumni = useUpdateAlumni();
  const deleteAlumni = useDeleteAlumni();
  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await saveAlumniRecord(t, formState, createAlumni.mutateAsync, updateAlumni.mutateAsync);
  };
  const deleteRecord = async () => {
    if (!deleteTarget) {
      return;
    }
    await removeAlumniRecord(t, deleteTarget, activeDetailId, {
      mutateAsync: deleteAlumni.mutateAsync,
      clearDeleteTarget,
      clearDetailItem,
    });
  };

  return { createAlumni, updateAlumni, deleteAlumni, submitForm, deleteRecord };
}

async function saveAlumniRecord(
  t: Translate,
  formState: DirectoryFormState,
  createRecord: ReturnType<typeof useCreateAlumni>["mutateAsync"],
  updateRecord: ReturnType<typeof useUpdateAlumni>["mutateAsync"],
) {
  try {
    if (formState.editId) {
      await updateRecord({ id: formState.editId, ...formState.form });
      toast.success(t("alumni.directory.updated", "Alumni updated"));
    } else {
      await createRecord(formState.form);
      toast.success(t("alumni.directory.added", "Alumni added"));
    }
    formState.closeForm();
  } catch (error) {
    toast.error(
      resolveActionError(error, t("alumni.directory.save_failed", "Failed to save alumni")),
    );
  }
}

async function removeAlumniRecord(
  t: Translate,
  deleteTarget: string,
  activeDetailId: string | null,
  actions: {
    mutateAsync: ReturnType<typeof useDeleteAlumni>["mutateAsync"];
    clearDeleteTarget: () => void;
    clearDetailItem: () => void;
  },
) {
  try {
    await actions.mutateAsync(deleteTarget);
    toast.success(t("alumni.directory.deleted", "Alumni deleted"));
    actions.clearDeleteTarget();
    if (activeDetailId === deleteTarget) {
      actions.clearDetailItem();
    }
  } catch (error) {
    toast.error(
      resolveActionError(error, t("alumni.directory.delete_failed", "Failed to delete alumni")),
    );
  }
}

function resolveActionError<Caught>(error: Caught, fallback: string) {
  return error instanceof Error ? getErrorMessage(error, fallback) : fallback;
}

function useDirectoryController() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [detailItem, setDetailItem] = useState<Alumni | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const queries = useDirectoryQueries();
  const formState = useDirectoryFormState();
  const filtered = useFilteredAlumni(queries.alumni, search);
  const currencyFormatter = useCurrencyFormatter();
  const engagementLabel: EngagementLabel = (level) => t(`alumni.engagement.${level}`, level);
  const summaryItems = useDirectorySummaryItems(
    t,
    queries.stats,
    queries.alumni,
    currencyFormatter,
  );
  const mutations = useDirectoryMutations({
    t,
    formState,
    deleteTarget,
    activeDetailId: detailItem?.id ?? null,
    clearDeleteTarget: () => setDeleteTarget(null),
    clearDetailItem: () => setDetailItem(null),
  });
  const retryDirectory = async () => {
    await Promise.all([queries.refetch(), queries.refetchStats()]);
  };

  return {
    t,
    search,
    setSearch,
    detailItem,
    setDetailItem,
    deleteTarget,
    setDeleteTarget,
    queries,
    filtered,
    formState,
    mutations,
    currencyFormatter,
    engagementLabel,
    summaryItems,
    retryDirectory,
  };
}

type DirectoryController = ReturnType<typeof useDirectoryController>;

export default function Directory() {
  const model = useDirectoryController();

  if (model.queries.isLoading) {
    return <DirectoryLoading label={model.t("common.loading", "Loading")} />;
  }

  if (model.queries.hasError) {
    return (
      <ErrorState
        message={model.t("alumni.directory.load_failed", "Failed to load alumni directory.")}
        onRetry={model.retryDirectory}
      />
    );
  }

  return <DirectoryWorkspace model={model} />;
}

function DirectoryLoading({ label }: { label: string }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" aria-label={label} />
    </div>
  );
}

function DirectoryWorkspace({ model }: { model: DirectoryController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <DirectorySummary model={model} />
      <DirectoryPanel model={model} />
      <AlumniDetailDrawer
        item={model.detailItem}
        t={model.t}
        engagementLabel={model.engagementLabel}
        currencyFormatter={model.currencyFormatter}
        onClose={() => model.setDetailItem(null)}
      />
      <AlumniFormModal model={model} />
      <DeleteAlumniConfirm model={model} />
    </motion.div>
  );
}

function DirectorySummary({ model }: { model: DirectoryController }) {
  return (
    <SummaryChipStrip
      items={model.summaryItems}
      leading={
        <>
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {model.t("alumni.directory.title", "Alumni directory")}
            </h2>
            <p className="mt-0.5 text-sm text-gray-500">
              {model.t(
                "alumni.directory.subtitle",
                "Search alumni records, engagement, and donation activity.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={model.formState.openCreate}
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {model.t("alumni.directory.add_alumni", "Add alumni")}
          </button>
        </>
      }
    />
  );
}

function DirectoryPanel({ model }: { model: DirectoryController }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white p-4 shadow-sm md:rounded-4xl md:p-6 xl:p-8">
      <DirectorySearch t={model.t} search={model.search} setSearch={model.setSearch} />
      <div className="min-h-0 flex-1 overflow-auto">
        {model.filtered.length > 0 ? (
          <AlumniGrid model={model} />
        ) : (
          <div className="py-12 text-center text-gray-400">
            {model.t("alumni.directory.empty", "No alumni found")}
          </div>
        )}
      </div>
    </div>
  );
}

function DirectorySearch({
  t,
  search,
  setSearch,
}: {
  t: Translate;
  search: string;
  setSearch: (value: string) => void;
}) {
  return (
    <div className="relative mb-4 shrink-0">
      <label htmlFor="alumni-directory-search" className="sr-only">
        {t("alumni.directory.search_label", "Search alumni")}
      </label>
      <Search
        className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
        aria-hidden="true"
      />
      <input
        id="alumni-directory-search"
        type="text"
        placeholder={t(
          "alumni.directory.search_placeholder",
          "Search by name, email, or department",
        )}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function AlumniGrid({ model }: { model: DirectoryController }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {model.filtered.map((item) => (
        <AlumniCard
          key={item.id}
          item={item}
          t={model.t}
          engagementLabel={model.engagementLabel}
          onView={() => model.setDetailItem(item)}
          onDelete={() => model.setDeleteTarget(item.id)}
          onEdit={() => model.formState.openEdit(item)}
        />
      ))}
    </div>
  );
}

function AlumniCard({
  item,
  t,
  engagementLabel,
  onView,
  onDelete,
  onEdit,
}: {
  item: Alumni;
  t: Translate;
  engagementLabel: EngagementLabel;
  onView: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <article className="group rounded-xl border border-gray-100 p-4 transition-shadow hover:shadow-md">
      <AlumniCardHeader
        item={item}
        t={t}
        engagementLabel={engagementLabel}
        onView={onView}
        onDelete={onDelete}
      />
      <AlumniCardDetails item={item} t={t} />
      <AlumniCardFooter item={item} t={t} onEdit={onEdit} />
    </article>
  );
}

function AlumniCardHeader({
  item,
  t,
  engagementLabel,
  onView,
  onDelete,
}: {
  item: Alumni;
  t: Translate;
  engagementLabel: EngagementLabel;
  onView: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="mb-3 flex items-start justify-between">
      <div className="flex items-center gap-3">
        <AlumniAvatar name={item.name} className="h-10 w-10 text-sm" />
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{item.name}</h3>
          <EngagementBadge
            level={item.engagement_level}
            label={engagementLabel(item.engagement_level)}
          />
        </div>
      </div>
      <AlumniCardActions t={t} onView={onView} onDelete={onDelete} />
    </div>
  );
}

function AlumniAvatar({ name, className }: { name: string; className: string }) {
  return (
    <div
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-indigo-50 font-bold text-indigo-600`}
    >
      {name.charAt(0)}
    </div>
  );
}

function EngagementBadge({ level, label }: { level: AdminAlumniEngagementLevel; label: string }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${ENGAGEMENT_COLORS[level]}`}
    >
      {label}
    </span>
  );
}

function AlumniCardActions({
  t,
  onView,
  onDelete,
}: {
  t: Translate;
  onView: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
      <button
        type="button"
        onClick={onView}
        className="rounded-lg p-1.5 hover:bg-gray-100"
        aria-label={t("common.view", "View")}
      >
        <Eye className="h-4 w-4 text-gray-500" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="rounded-lg p-1.5 hover:bg-red-50"
        aria-label={t("common.delete", "Delete")}
      >
        <Trash2 className="h-4 w-4 text-red-400" aria-hidden="true" />
      </button>
    </div>
  );
}

function AlumniCardDetails({ item, t }: { item: Alumni; t: Translate }) {
  return (
    <div className="space-y-1.5 text-xs text-gray-500">
      {item.current_position && item.current_company ? (
        <IconLine
          icon={<Briefcase className="h-3.5 w-3.5" aria-hidden="true" />}
          value={t("alumni.directory.position_at_company", "{{position}} at {{company}}", {
            position: item.current_position,
            company: item.current_company,
          })}
        />
      ) : null}
      {item.location ? (
        <IconLine
          icon={<MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
          value={item.location}
        />
      ) : null}
      {item.email ? (
        <IconLine icon={<Mail className="h-3.5 w-3.5" aria-hidden="true" />} value={item.email} />
      ) : null}
    </div>
  );
}

function IconLine({ icon, value }: { icon: ReactNode; value: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {icon}
      <span className="truncate">{value}</span>
    </div>
  );
}

function AlumniCardFooter({ item, t, onEdit }: { item: Alumni; t: Translate; onEdit: () => void }) {
  return (
    <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3 text-xs">
      <span className="text-gray-400">
        <GraduationCap className="me-1 inline h-3.5 w-3.5" aria-hidden="true" />
        {t("alumni.class_of", "Class of {{year}}", { year: item.graduation_year })}
      </span>
      <button
        type="button"
        onClick={onEdit}
        className="font-medium text-indigo-600 hover:underline"
      >
        {t("common.edit", "Edit")}
      </button>
    </div>
  );
}

function AlumniDetailDrawer({
  item,
  t,
  engagementLabel,
  currencyFormatter,
  onClose,
}: {
  item: Alumni | null;
  t: Translate;
  engagementLabel: EngagementLabel;
  currencyFormatter: CurrencyFormatter;
  onClose: () => void;
}) {
  if (!item) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/30"
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="alumni-detail-title"
        initial={{ x: 32, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <AlumniDetailHeader item={item} t={t} onClose={onClose} />
        <AlumniDetailBody
          item={item}
          t={t}
          engagementLabel={engagementLabel}
          currencyFormatter={currencyFormatter}
        />
      </motion.aside>
    </div>
  );
}

function AlumniDetailHeader({
  item,
  t,
  onClose,
}: {
  item: Alumni;
  t: Translate;
  onClose: () => void;
}) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="alumni-detail-title" className="text-lg font-bold">
          {t("alumni.directory.details_title", "Alumni details")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl p-2 hover:bg-white/10"
          aria-label={t("common.close", "Close")}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-xl font-bold">
          {item.name.charAt(0)}
        </div>
        <div>
          <div className="text-xl font-bold">{item.name}</div>
          <div className="text-sm text-white/80">
            {t("alumni.class_of", "Class of {{year}}", { year: item.graduation_year })}
          </div>
        </div>
      </div>
    </div>
  );
}

function AlumniDetailBody({
  item,
  t,
  engagementLabel,
  currencyFormatter,
}: {
  item: Alumni;
  t: Translate;
  engagementLabel: EngagementLabel;
  currencyFormatter: CurrencyFormatter;
}) {
  const facts = buildDetailFacts(item, t, engagementLabel, currencyFormatter);

  return (
    <div className="space-y-4 p-6">
      <div className="grid grid-cols-2 gap-4 text-sm">
        {facts.map((fact) => (
          <DetailFact key={fact.label} fact={fact} />
        ))}
      </div>
      {item.linkedin_url ? <LinkedInProfileLink url={item.linkedin_url} t={t} /> : null}
      {item.notes ? <AlumniNotes notes={item.notes} t={t} /> : null}
    </div>
  );
}

interface DetailFactItem {
  label: string;
  value: ReactNode;
}

function buildDetailFacts(
  item: Alumni,
  t: Translate,
  engagementLabel: EngagementLabel,
  currencyFormatter: CurrencyFormatter,
) {
  return [
    { label: t("common.email", "Email"), value: item.email },
    { label: t("common.phone", "Phone"), value: item.phone },
    { label: t("alumni.directory.degree", "Degree"), value: item.degree },
    { label: t("alumni.directory.department", "Department"), value: item.department },
    { label: t("alumni.directory.company", "Company"), value: item.current_company },
    { label: t("alumni.directory.position", "Position"), value: item.current_position },
    { label: t("alumni.directory.location", "Location"), value: item.location },
    {
      label: t("alumni.directory.engagement", "Engagement"),
      value: engagementLabel(item.engagement_level),
    },
    {
      label: t("alumni.directory.total_donations", "Total donations"),
      value: item.total_donations > 0 ? currencyFormatter.format(item.total_donations) : null,
    },
  ].filter((fact) => hasFactValue(fact.value));
}

function hasFactValue(value: ReactNode) {
  return value !== null && value !== undefined && value !== "";
}

function DetailFact({ fact }: { fact: DetailFactItem }) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">{fact.label}</p>
      <p className="font-medium text-gray-900">{fact.value}</p>
    </div>
  );
}

function LinkedInProfileLink({ url, t }: { url: string; t: Translate }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:underline"
    >
      {t("alumni.directory.linkedin_profile", "LinkedIn profile")}
    </a>
  );
}

function AlumniNotes({ notes, t }: { notes: string; t: Translate }) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">{t("common.notes", "Notes")}</p>
      <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600">{notes}</p>
    </div>
  );
}

function AlumniFormModal({ model }: { model: DirectoryController }) {
  if (!model.formState.isOpen) {
    return null;
  }

  const isSaving = model.mutations.createAlumni.isPending || model.mutations.updateAlumni.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={model.mutations.submitForm}
        className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl"
      >
        <AlumniFormHeader
          t={model.t}
          editId={model.formState.editId}
          onClose={model.formState.closeForm}
        />
        <AlumniFormBody model={model} />
        <AlumniFormActions
          t={model.t}
          editId={model.formState.editId}
          isSaving={isSaving}
          onCancel={model.formState.closeForm}
        />
      </form>
    </div>
  );
}

function AlumniFormHeader({
  t,
  editId,
  onClose,
}: {
  t: Translate;
  editId: string | null;
  onClose: () => void;
}) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b bg-white p-5">
      <h3 className="text-lg font-bold">
        {editId
          ? t("alumni.directory.edit_title", "Edit alumni")
          : t("alumni.directory.add_title", "Add alumni")}
      </h3>
      <button
        type="button"
        onClick={onClose}
        className="rounded-lg p-1 hover:bg-gray-100"
        aria-label={t("common.close", "Close")}
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function AlumniFormBody({ model }: { model: DirectoryController }) {
  return (
    <div className="space-y-4 p-5">
      <IdentityFields formState={model.formState} t={model.t} />
      <GraduationFields formState={model.formState} t={model.t} />
      <CareerFields formState={model.formState} t={model.t} />
      <ProfileFields formState={model.formState} t={model.t} />
      <EngagementNotesFields
        formState={model.formState}
        t={model.t}
        engagementLabel={model.engagementLabel}
      />
    </div>
  );
}

function IdentityFields({ formState, t }: { formState: DirectoryFormState; t: Translate }) {
  return (
    <>
      <TextInputField
        id="alumni-name"
        label={t("alumni.directory.full_name_required", "Full name *")}
        value={formState.form.name}
        required
        onChange={(value) => formState.updateFormField("name", value)}
      />
      <div className="grid grid-cols-2 gap-4">
        <TextInputField
          id="alumni-email"
          label={t("common.email", "Email")}
          value={formState.form.email ?? ""}
          type="email"
          onChange={(value) => formState.updateFormField("email", value)}
        />
        <TextInputField
          id="alumni-phone"
          label={t("common.phone", "Phone")}
          value={formState.form.phone ?? ""}
          onChange={(value) => formState.updateFormField("phone", value)}
        />
      </div>
    </>
  );
}

function GraduationFields({ formState, t }: { formState: DirectoryFormState; t: Translate }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <GraduationYearField formState={formState} t={t} />
      <TextInputField
        id="alumni-degree"
        label={t("alumni.directory.degree", "Degree")}
        value={formState.form.degree ?? ""}
        onChange={(value) => formState.updateFormField("degree", value)}
      />
    </div>
  );
}

function CareerFields({ formState, t }: { formState: DirectoryFormState; t: Translate }) {
  return (
    <>
      <TextInputField
        id="alumni-department"
        label={t("alumni.directory.department", "Department")}
        value={formState.form.department ?? ""}
        onChange={(value) => formState.updateFormField("department", value)}
      />
      <div className="grid grid-cols-2 gap-4">
        <TextInputField
          id="alumni-company"
          label={t("alumni.directory.company", "Company")}
          value={formState.form.current_company ?? ""}
          onChange={(value) => formState.updateFormField("current_company", value)}
        />
        <TextInputField
          id="alumni-position"
          label={t("alumni.directory.position", "Position")}
          value={formState.form.current_position ?? ""}
          onChange={(value) => formState.updateFormField("current_position", value)}
        />
      </div>
    </>
  );
}

function ProfileFields({ formState, t }: { formState: DirectoryFormState; t: Translate }) {
  return (
    <>
      <TextInputField
        id="alumni-location"
        label={t("alumni.directory.location", "Location")}
        value={formState.form.location ?? ""}
        onChange={(value) => formState.updateFormField("location", value)}
      />
      <TextInputField
        id="alumni-linkedin"
        label={t("alumni.directory.linkedin_url", "LinkedIn URL")}
        value={formState.form.linkedin_url ?? ""}
        onChange={(value) => formState.updateFormField("linkedin_url", value)}
      />
    </>
  );
}

function EngagementNotesFields({
  formState,
  t,
  engagementLabel,
}: {
  formState: DirectoryFormState;
  t: Translate;
  engagementLabel: EngagementLabel;
}) {
  return (
    <>
      <EngagementField formState={formState} t={t} engagementLabel={engagementLabel} />
      <NotesField
        id="alumni-notes"
        label={t("common.notes", "Notes")}
        value={formState.form.notes ?? ""}
        onChange={(value) => formState.updateFormField("notes", value)}
      />
    </>
  );
}

function TextInputField({
  id,
  label,
  value,
  type = "text",
  required = false,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  type?: "email" | "text";
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function GraduationYearField({ formState, t }: { formState: DirectoryFormState; t: Translate }) {
  return (
    <div>
      <label
        htmlFor="alumni-graduation-year"
        className="mb-1 block text-xs font-medium text-gray-600"
      >
        {t("alumni.directory.graduation_year_required", "Graduation year *")}
      </label>
      <input
        id="alumni-graduation-year"
        type="number"
        required
        min={adminAlumniGraduationYearMin}
        max={adminAlumniGraduationYearMax}
        value={formState.form.graduation_year}
        onChange={(event) =>
          formState.updateFormField("graduation_year", Number.parseInt(event.target.value, 10) || 0)
        }
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function EngagementField({
  formState,
  t,
  engagementLabel,
}: {
  formState: DirectoryFormState;
  t: Translate;
  engagementLabel: EngagementLabel;
}) {
  return (
    <div>
      <label htmlFor="alumni-engagement" className="mb-1 block text-xs font-medium text-gray-600">
        {t("alumni.directory.engagement", "Engagement")}
      </label>
      <select
        id="alumni-engagement"
        value={formState.form.engagement_level ?? "inactive"}
        onChange={(event) => {
          const next = event.target.value;
          if (isEngagementLevel(next)) {
            formState.updateFormField("engagement_level", next);
          }
        }}
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        {adminAlumniEngagementLevels.map((level) => (
          <option key={level} value={level}>
            {engagementLabel(level)}
          </option>
        ))}
      </select>
    </div>
  );
}

function NotesField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function AlumniFormActions({
  t,
  editId,
  isSaving,
  onCancel,
}: {
  t: Translate;
  editId: string | null;
  isSaving: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="sticky bottom-0 flex justify-end gap-3 rounded-b-2xl border-t bg-white p-5">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={isSaving}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {editId ? t("common.update", "Update") : t("common.add", "Add")}
      </button>
    </div>
  );
}

function DeleteAlumniConfirm({ model }: { model: DirectoryController }) {
  return (
    <ConfirmModal
      isOpen={Boolean(model.deleteTarget)}
      title={model.t("alumni.directory.delete_title", "Delete alumni")}
      message={model.t(
        "alumni.directory.delete_message",
        "This will permanently remove this alumni record and its donations.",
      )}
      onConfirm={model.mutations.deleteRecord}
      onCancel={() => model.setDeleteTarget(null)}
      loading={model.mutations.deleteAlumni.isPending}
    />
  );
}
