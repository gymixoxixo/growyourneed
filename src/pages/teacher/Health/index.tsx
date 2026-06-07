import {
  AlertTriangle,
  HeartPulse,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useTeacherHealth,
  type TeacherHealthRecord,
} from "../../../hooks/teacher/useTeacherHealth";
import {
  formatImmunizationEntry,
  parseImmunizationEntries,
} from "../../../lib/immunizations";

function splitField(value: string | null | undefined) {
  return (value ?? "")
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatDate(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

function HealthRow({ record }: { record: TeacherHealthRecord }) {
  const { t } = useTranslation();
  const alerts = [
    ...splitField(record.allergies),
    ...splitField(record.conditions),
    ...splitField(record.medications),
  ];
  const immunizations = parseImmunizationEntries(record.immunizations_json);

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-black text-slate-950">
            {record.student_name ?? t("teacher.health.student", "Student")}
          </p>
          <p className="text-xs font-semibold text-slate-400">
            {record.grade ?? t("common.not_recorded", "Not recorded")}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            alerts.length ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
          }`}
        >
          {alerts.length
            ? t("teacher.health.alertCount", "{{count}} alert(s)", {
                count: alerts.length,
              })
            : t("teacher.health.clear", "Clear")}
        </span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[0.68rem] font-bold uppercase text-slate-400">
            {t("teacher.health.allergies", "Allergies")}
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {record.allergies ?? t("teacher.health.none", "None")}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[0.68rem] font-bold uppercase text-slate-400">
            {t("teacher.health.conditions", "Conditions")}
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {record.conditions ?? t("teacher.health.none", "None")}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[0.68rem] font-bold uppercase text-slate-400">
            {t("teacher.health.lastClinicVisit", "Last clinic visit")}
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {formatDate(record.last_clinic_visit, t("common.not_recorded", "Not recorded"))}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[0.68rem] font-bold uppercase text-slate-400">
            {t("teacher.health.vaccinations", "Vaccinations")}
          </p>
          <p
            className={`mt-1 text-sm font-semibold ${
              immunizations.length ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            {immunizations.length
              ? t("teacher.health.vaccinationCount", "{{count}} on file", {
                  count: immunizations.length,
                })
              : t("common.not_recorded", "Not recorded")}
          </p>
        </div>
      </div>

      {alerts.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {alerts.map((alert) => (
            <span
              key={`${record.student_id}-${alert}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {alert}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
          <ShieldCheck className="h-4 w-4" />
          {t("teacher.health.noAlerts", "No classroom health alerts listed.")}
        </p>
      )}

      {immunizations.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {immunizations.slice(0, 4).map((entry, index) => (
            <span
              key={`${record.student_id}-immunization-${index}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {formatImmunizationEntry(
                entry,
                t("teacher.health.immunization", "Immunization {{number}}", {
                  number: index + 1,
                }),
              )}
            </span>
          ))}
          {immunizations.length > 4 ? (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {t("teacher.health.moreVaccinations", "+{{count}} more", {
                count: immunizations.length - 4,
              })}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function TeacherHealth() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const {
    data: records = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useTeacherHealth();
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return records;
    return records.filter((record) =>
      `${record.student_name ?? ""} ${record.grade ?? ""}`
        .toLowerCase()
        .includes(query),
    );
  }, [records, search]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="h-full overflow-y-auto p-4 md:p-6"
    >
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <HeartPulse className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-black text-slate-950">
                  {t("teacher.health.title", "Student Health")}
                </h1>
                <p className="text-sm text-slate-500">
                  {t(
                    "teacher.health.subtitle",
                    "Medical alerts for students enrolled in your courses",
                  )}
                </p>
              </div>
            </div>
            <div className="relative md:w-72">
              <label htmlFor="teacher-health-search" className="sr-only">
                {t("teacher.health.search", "Search students")}
              </label>
              <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="teacher-health-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label={t("teacher.health.search", "Search students")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 ps-9 text-sm outline-none focus:border-rose-200 focus:bg-white focus:ring-2 focus:ring-rose-100"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
        ) : isError ? (
          <div className="rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="text-base font-black text-slate-950">
              {t("teacher.health.errorTitle", "Student health unavailable")}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
              {t(
                "teacher.health.errorDescription",
                "Medical alerts for your enrolled students could not be loaded right now.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              {t("common.retry", "Retry")}
            </button>
          </div>
        ) : filtered.length ? (
          <div className="space-y-3">
            {filtered.map((record) => (
              <HealthRow key={record.id} record={record} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-semibold text-slate-500">
              {t("teacher.health.empty", "No student medical records are visible for your courses.")}
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
