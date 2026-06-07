import {
  AlertTriangle,
  Bus,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  User,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeacherTransport } from "../../../hooks/teacher/useTeacherTransport";
import { getSafeTelephoneHref } from "../../../../shared/platform";

function formatLocation(lat: number | null, lng: number | null) {
  return typeof lat === "number" &&
    Number.isFinite(lat) &&
    typeof lng === "number" &&
    Number.isFinite(lng)
    ? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
    : null;
}

function formatDateTime(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleString();
}

export default function TeacherTransport() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const {
    data: assignments = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useTeacherTransport();
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return assignments;
    return assignments.filter((assignment) =>
      `${assignment.student_name ?? ""} ${assignment.route_name ?? ""} ${
        assignment.vehicle_number ?? ""
      }`
        .toLowerCase()
        .includes(query),
    );
  }, [assignments, search]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="h-full overflow-y-auto p-4 md:p-6"
    >
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <Bus className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-black text-slate-950">
                  {t("teacher.transport.title", "Student Transport")}
                </h1>
                <p className="text-sm text-slate-500">
                  {t(
                    "teacher.transport.subtitle",
                    "Assigned routes for students enrolled in your courses",
                  )}
                </p>
              </div>
            </div>
            <div className="relative md:w-72">
              <label htmlFor="teacher-transport-search" className="sr-only">
                {t("teacher.transport.search", "Search routes")}
              </label>
              <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="teacher-transport-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label={t("teacher.transport.search", "Search routes")}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 ps-9 text-sm outline-none focus:border-amber-200 focus:bg-white focus:ring-2 focus:ring-amber-100"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="h-44 animate-pulse rounded-2xl bg-slate-100" />
        ) : isError ? (
          <div className="rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="text-base font-black text-slate-950">
              {t("teacher.transport.errorTitle", "Student transport unavailable")}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
              {t(
                "teacher.transport.errorDescription",
                "Transport assignments for your enrolled students could not be loaded right now.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-amber-600 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
              {t("common.retry", "Retry")}
            </button>
          </div>
        ) : filtered.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {filtered.map((assignment) => {
              const liveLocation = formatLocation(
                assignment.current_latitude,
                assignment.current_longitude,
              );
              const driverPhoneHref = getSafeTelephoneHref(
                assignment.driver_phone,
              );
              const driverPhoneUnavailable = Boolean(
                assignment.driver_phone && !driverPhoneHref,
              );
              return (
                <div
                  key={assignment.assignment_id}
                  className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-black text-slate-950">
                        {assignment.student_name ?? t("teacher.transport.student", "Student")}
                      </p>
                      <p className="text-xs font-semibold text-slate-400">
                        {assignment.route_name ?? t("common.not_recorded", "Not recorded")}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                      {assignment.assignment_status}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[0.68rem] font-bold uppercase text-slate-400">
                        {t("teacher.transport.vehicle", "Vehicle")}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-700">
                        {assignment.vehicle_number ?? t("common.not_recorded", "Not recorded")}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[0.68rem] font-bold uppercase text-slate-400">
                          {t("teacher.transport.pickup", "Pickup")}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">
                          {assignment.pickup_stop ?? t("common.not_recorded", "Not recorded")}
                        </p>
                        <p className="text-xs font-bold text-slate-400">
                          {assignment.pickup_time ?? t("teacher.transport.noTime", "No time")}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-[0.68rem] font-bold uppercase text-slate-400">
                          {t("teacher.transport.dropoff", "Drop-off")}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-700">
                          {assignment.dropoff_stop ?? t("common.not_recorded", "Not recorded")}
                        </p>
                        <p className="text-xs font-bold text-slate-400">
                          {assignment.dropoff_time ?? t("teacher.transport.noTime", "No time")}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {assignment.driver_name ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                        <User className="h-3.5 w-3.5" />
                        {assignment.driver_name}
                      </span>
                    ) : null}
                    {driverPhoneHref ? (
                      <a
                        href={driverPhoneHref}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {assignment.driver_phone}
                      </a>
                    ) : null}
                    {driverPhoneUnavailable ? (
                      <span
                        data-testid="teacher-transport-phone-unavailable"
                        className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {t(
                          "teacher.transport.driverPhoneUnavailable",
                          "Driver phone unavailable",
                        )}
                      </span>
                    ) : null}
                    {liveLocation ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <MapPin className="h-3.5 w-3.5" />
                        {liveLocation}
                      </span>
                    ) : null}
                  </div>
                  {liveLocation ? (
                    <p className="mt-2 text-xs font-semibold text-slate-500">
                      {t("teacher.transport.gpsUpdated", "GPS updated")}:{" "}
                      {formatDateTime(
                        assignment.location_updated_at,
                        t("common.not_recorded", "Not recorded"),
                      )}
                      {assignment.location_source
                        ? ` / ${assignment.location_source}`
                        : ""}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-semibold text-slate-500">
              {t("teacher.transport.empty", "No transport assignments are visible for your courses.")}
            </p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
