import {
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { useStudentHealth } from "../../../hooks/student/useStudentHealth";
import { formatImmunizationEntry } from "../../../lib/immunizations";

function formatDate(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

function splitField(value: string | null | undefined) {
  return (value ?? "")
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function displayValue(value: string | null | undefined, fallback: string) {
  return value && value.trim().length ? value : fallback;
}

export const studentHealthViewKeys = ["my-health"] as const;

type StudentHealthViewKey = (typeof studentHealthViewKeys)[number];

const studentHealthViewKeySet: ReadonlySet<string> = new Set(
  studentHealthViewKeys,
);

function isStudentHealthViewKey(value: string): value is StudentHealthViewKey {
  return studentHealthViewKeySet.has(value);
}

function StudentHealthView() {
  const { t } = useTranslation();
  const {
    data: record,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useStudentHealth();
  const alerts = [
    ...splitField(record?.allergies),
    ...splitField(record?.conditions),
    ...splitField(record?.medications),
  ];
  const immunizations = record?.immunizations ?? [];
  const hasVaccinations = record?.has_immunization_record ?? false;

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto p-4">
        <div className="mx-auto h-64 max-w-4xl animate-pulse rounded-2xl bg-slate-100" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="h-full overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-4xl rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-black text-slate-950">
            {t("student.health.errorTitle", "Health record unavailable")}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
            {t(
              "student.health.errorDescription",
              "The school health record could not be loaded right now.",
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
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="h-full overflow-y-auto p-4 md:p-6"
    >
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-950">
                {t("student.health.title", "My Health Record")}
              </h1>
              <p className="text-sm text-slate-500">
                {record
                  ? t("student.health.subtitle", "School clinic information on file")
                  : t("student.health.emptySubtitle", "No medical record is on file yet")}
              </p>
            </div>
          </div>
        </div>

        {!record ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm">
            <Stethoscope className="mx-auto mb-3 h-9 w-9 text-slate-300" />
            <p className="text-sm font-semibold text-slate-500">
              {t("student.health.empty", "Your school has not published a medical record for you.")}
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.health.bloodType", "Blood type")}
                </p>
                <p className="mt-2 text-xl font-black text-slate-950">
                  {record.blood_type ?? t("common.not_recorded", "Not recorded")}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.health.vaccinations", "Vaccinations")}
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm font-bold text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                  {immunizations.length
                    ? t("student.health.vaccinationCount", "{{count}} on file", {
                        count: immunizations.length,
                      })
                    : hasVaccinations
                      ? t("student.health.onFile", "On file")
                    : t("common.not_recorded", "Not recorded")}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.health.lastClinicVisit", "Last clinic visit")}
                </p>
                <p className="mt-2 text-sm font-bold text-slate-950">
                  {formatDate(
                    record.last_clinic_visit,
                    t("common.not_recorded", "Not recorded"),
                  )}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-950">
                  {t("student.health.alerts", "Active health alerts")}
                </h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    alerts.length
                      ? "bg-amber-50 text-amber-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {alerts.length
                    ? t("student.health.alertCount", "{{count}} alert(s)", {
                        count: alerts.length,
                      })
                    : t("student.health.clear", "Clear")}
                </span>
              </div>
              {alerts.length ? (
                <div className="flex flex-wrap gap-2">
                  {alerts.map((alert) => (
                    <span
                      key={alert}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {alert}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {t("student.health.noAlerts", "No allergies, conditions, or medications listed.")}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-black text-slate-950">
                  {t("student.health.vaccinationRecord", "Vaccination record")}
                </h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    immunizations.length
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {immunizations.length
                    ? t("student.health.vaccinationCount", "{{count}} on file", {
                        count: immunizations.length,
                      })
                    : t("common.not_recorded", "Not recorded")}
                </span>
              </div>
              {immunizations.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {immunizations.map((entry, index) => (
                    <div
                      key={`${entry.name ?? "immunization"}-${index}`}
                      className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2"
                    >
                      <p className="text-sm font-black text-emerald-900">
                        {formatImmunizationEntry(
                          entry,
                          t("student.health.immunization", "Immunization {{number}}", {
                            number: index + 1,
                          }),
                        )}
                      </p>
                      {entry.notes ? (
                        <p className="mt-1 text-xs font-semibold text-emerald-700">
                          {entry.notes}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500">
                  <ShieldCheck className="h-4 w-4" />
                  {t("student.health.noVaccinations", "No vaccinations are recorded.")}
                </p>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.health.emergencyContact", "Emergency contact")}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {displayValue(
                    record.emergency_contact,
                    t("common.not_recorded", "Not recorded"),
                  )}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.health.insurance", "Insurance")}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {displayValue(
                    record.insurance_provider,
                    t("common.not_recorded", "Not recorded"),
                  )}
                </p>
                {record.insurance_number ? (
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    {record.insurance_number}
                  </p>
                ) : null}
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.health.notes", "Clinic notes")}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {displayValue(
                    record.notes,
                    t("common.not_recorded", "Not recorded"),
                  )}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}

export default function StudentHealth() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const isValidView = isStudentHealthViewKey(slug);

  useEffect(() => {
    if (!isStudentHealthViewKey(slug)) {
      navigate("/s/health/my-health", { replace: true });
    }
  }, [slug, navigate]);

  if (!isValidView) {
    return null;
  }

  return <StudentHealthView />;
}
