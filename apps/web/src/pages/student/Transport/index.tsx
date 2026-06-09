import { AlertTriangle, Bus, MapPin, Phone, RefreshCw, Route, User } from "lucide-react";
import { motion } from "motion/react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getSafeStudentTransportDriverPhone,
  getStudentTransportDriverPhoneHref,
} from "../../../../shared/student-transport";
import { useStudentTransport } from "../../../hooks/student/useStudentTransport";

function formatCoordinate(value: number | null) {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(5) : null;
}

function formatDateTime(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleString();
}

export const studentTransportViewKeys = ["my-route"] as const;

type StudentTransportViewKey = (typeof studentTransportViewKeys)[number];

const studentTransportViewKeySet: ReadonlySet<string> = new Set(studentTransportViewKeys);

function isStudentTransportViewKey(value: string): value is StudentTransportViewKey {
  return studentTransportViewKeySet.has(value);
}

function StudentTransportView() {
  const { t } = useTranslation();
  const { data: transport, isError, isFetching, isLoading, refetch } = useStudentTransport();
  const hasLiveLocation =
    typeof transport?.current_latitude === "number" &&
    Number.isFinite(transport.current_latitude) &&
    typeof transport.current_longitude === "number" &&
    Number.isFinite(transport.current_longitude);
  const safeDriverPhone = getSafeStudentTransportDriverPhone(transport?.driver_phone);
  const driverPhoneHref = getStudentTransportDriverPhoneHref(safeDriverPhone);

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
        <div className="mx-auto max-w-4xl rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-black text-slate-950">
            {t("student.transport.errorTitle", "Transport record unavailable")}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-slate-500">
            {t(
              "student.transport.errorDescription",
              "The assigned school route could not be loaded right now.",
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
        <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Bus className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-950">
                {t("student.transport.title", "My Transport")}
              </h1>
              <p className="text-sm text-slate-500">
                {transport
                  ? t("student.transport.subtitle", "Assigned school route")
                  : t("student.transport.emptySubtitle", "No route is assigned yet")}
              </p>
            </div>
          </div>
        </div>

        {!transport ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm">
            <Bus className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm font-semibold text-slate-500">
              {t(
                "student.transport.empty",
                "Your school has not assigned you to a transport route.",
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.transport.route", "Route")}
                </p>
                <p className="mt-2 text-xl font-black text-slate-950">
                  {transport.route_name ?? t("common.not_recorded", "Not recorded")}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-500">
                  {transport.vehicle_number ??
                    t("student.transport.noVehicle", "No vehicle assigned")}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.transport.driver", "Driver")}
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm font-bold text-slate-950">
                  <User className="h-4 w-4 text-slate-400" />
                  {transport.driver_name ?? t("common.not_recorded", "Not recorded")}
                </p>
                {safeDriverPhone && driverPhoneHref ? (
                  <a
                    href={driverPhoneHref}
                    data-testid="student-transport-driver-phone-link"
                    className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-emerald-700"
                  >
                    <Phone className="h-4 w-4" />
                    {safeDriverPhone}
                  </a>
                ) : null}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.transport.pickup", "Pickup")}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {transport.pickup_stop ?? t("common.not_recorded", "Not recorded")}
                </p>
                <p className="text-xs font-bold text-slate-400">
                  {transport.pickup_time ?? t("student.transport.noTime", "No time recorded")}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase text-slate-400">
                  {t("student.transport.dropoff", "Drop-off")}
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {transport.dropoff_stop ?? t("common.not_recorded", "Not recorded")}
                </p>
                <p className="text-xs font-bold text-slate-400">
                  {transport.dropoff_time ?? t("student.transport.noTime", "No time recorded")}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500 text-white">
                  {hasLiveLocation ? <MapPin className="h-5 w-5" /> : <Route className="h-5 w-5" />}
                </div>
                <div>
                  <p className="text-sm font-black text-slate-950">
                    {hasLiveLocation
                      ? t("student.transport.gpsLive", "GPS live")
                      : t("student.transport.routeAssigned", "Route assigned")}
                  </p>
                  <p className="text-xs font-semibold text-slate-500">
                    {hasLiveLocation
                      ? `${formatCoordinate(transport.current_latitude)}, ${formatCoordinate(
                          transport.current_longitude,
                        )} - ${formatDateTime(
                          transport.location_updated_at,
                          t("common.not_recorded", "Not recorded"),
                        )}`
                      : t(
                          "student.transport.noGps",
                          "Live tracking will appear when the route sends GPS data.",
                        )}
                  </p>
                  {hasLiveLocation ? (
                    <p className="mt-1 text-xs font-semibold text-emerald-700">
                      {transport.location_source ??
                        t("student.transport.sourceNotRecorded", "Source not recorded")}
                      {typeof transport.location_accuracy_meters === "number"
                        ? ` / ${t("student.transport.accuracyMeters", "{{meters}}m accuracy", {
                            meters: transport.location_accuracy_meters,
                          })}`
                        : ""}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}

export default function StudentTransport() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const isValidView = isStudentTransportViewKey(slug);

  useEffect(() => {
    if (!isStudentTransportViewKey(slug)) {
      navigate("/s/transport/my-route", { replace: true });
    }
  }, [slug, navigate]);

  if (!isValidView) {
    return null;
  }

  return <StudentTransportView />;
}
