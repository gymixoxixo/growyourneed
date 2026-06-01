import {
  AlertTriangle,
  Bus,
  MapPin,
  Phone,
  RefreshCw,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import {
  useAllTransportRoutes,
  useParentTransport,
  type StudentTransport,
  type TransportRoute,
} from "../../../hooks/parent/useParentTransport";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

interface TransportStopSummary {
  label: string;
  time: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringFromKeys(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

function extractTimeFromText(value: string) {
  return value.match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/)?.[0] ?? null;
}

function normalizeStopLabel(value: string) {
  return value
    .replace(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stopFromString(value: string): TransportStopSummary | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return {
    label: normalizeStopLabel(trimmed) || trimmed,
    time: extractTimeFromText(trimmed),
  };
}

function stopFromRecord(record: Record<string, unknown>): TransportStopSummary | null {
  const label = stringFromKeys(record, [
    "label",
    "name",
    "stop",
    "stop_name",
    "location",
    "address",
  ]);
  const time = stringFromKeys(record, [
    "time",
    "pickup_time",
    "dropoff_time",
    "arrival_time",
    "departure_time",
  ]);
  if (!label && !time) return null;
  return {
    label: label ?? time ?? "",
    time,
  };
}

function parseStops(value: string | null | undefined): TransportStopSummary[] {
  const trimmed = value?.trim();
  if (!trimmed) return [];

  try {
    const parsed: JsonValue = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === "string" || typeof item === "number") {
            return stopFromString(String(item));
          }
          if (isRecord(item)) return stopFromRecord(item);
          return null;
        })
        .filter((item): item is TransportStopSummary => item !== null);
    }
    if (isRecord(parsed)) {
      const stops = parsed.stops;
      if (Array.isArray(stops)) {
        return stops
          .map((item) => {
            if (typeof item === "string" || typeof item === "number") {
              return stopFromString(String(item));
            }
            if (isRecord(item)) return stopFromRecord(item);
            return null;
          })
          .filter((item): item is TransportStopSummary => item !== null);
      }
      const singleStop = stopFromRecord(parsed);
      return singleStop ? [singleStop] : [];
    }
    const singleStop = stopFromString(trimmed);
    return singleStop ? [singleStop] : [];
  } catch {
    return trimmed
      .split(/[,;\n]/)
      .map(stopFromString)
      .filter((item): item is TransportStopSummary => item !== null);
  }
}

function hasLiveLocation(item: Pick<StudentTransport | TransportRoute, "current_latitude" | "current_longitude">) {
  return (
    typeof item.current_latitude === "number" &&
    Number.isFinite(item.current_latitude) &&
    typeof item.current_longitude === "number" &&
    Number.isFinite(item.current_longitude)
  );
}

function formatLocation(item: Pick<StudentTransport | TransportRoute, "current_latitude" | "current_longitude">) {
  if (!hasLiveLocation(item)) return null;
  const latitude = item.current_latitude;
  const longitude = item.current_longitude;
  return latitude !== null && longitude !== null
    ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
    : null;
}

function formatDateTime(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleString();
}

function LoadingCards({ count, heightClass }: { count: number; heightClass: string }) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={`${heightClass} animate-pulse rounded-2xl bg-gray-100`}
        />
      ))}
    </div>
  );
}

function ErrorState({
  title,
  description,
  isFetching,
  onRetry,
}: {
  title: string;
  description: string;
  isFetching: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex h-full items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-black text-gray-950">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-gray-500">
          {description}
        </p>
        <button
          type="button"
          onClick={onRetry}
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

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-linear-to-br from-amber-50 to-white py-16">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100">
        <Icon className="h-7 w-7 text-amber-400" />
      </div>
      <p className="text-sm font-medium text-gray-500">{title}</p>
      <p className="text-xs text-gray-400">{description}</p>
    </div>
  );
}

function MyRoute() {
  const { t } = useTranslation();
  const {
    data: assignments = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useParentTransport();

  if (isLoading) {
    return <LoadingCards count={2} heightClass="h-28" />;
  }

  if (isError) {
    return (
      <ErrorState
        title={t("parent.transport.errorTitle", "Transport unavailable")}
        description={t(
          "parent.transport.errorDescription",
          "Your children's transport assignments could not be loaded right now.",
        )}
        isFetching={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }

  const withRoute = assignments.filter((assignment) => assignment.transport_id !== null);
  const withoutRoute = assignments.filter((assignment) => assignment.transport_id === null);

  return (
    <div className="h-full overflow-y-auto p-3 md:p-5 xl:p-6">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-amber-500 to-orange-700 p-5 text-white">
          <div className="pointer-events-none absolute inset-y-0 inset-e-0 w-32 opacity-10">
            <Bus className="absolute -inset-e-4 -top-4 h-36 w-36" />
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <Bus className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">
                {t("parent.transport.myChildrenTransport", "My Children's Transport")}
              </h1>
              <p className="text-xs text-amber-100">
                {t(
                  "parent.transport.childrenWithRoutes",
                  "{{count}} child(ren) with assigned routes",
                  { count: withRoute.length },
                )}
              </p>
            </div>
          </div>
        </div>

        {assignments.length === 0 ? (
          <EmptyState
            icon={Bus}
            title={t("parent.transport.noChildren", "No children found in the system")}
            description={t(
              "parent.transport.noChildrenDescription",
              "Transport info will appear once children are enrolled.",
            )}
          />
        ) : null}

        {withRoute.length > 0 ? (
          <div className="space-y-3">
            {withRoute.map((assignment) => {
              const stops = parseStops(assignment.stops);
              const liveLocation = formatLocation(assignment);

              return (
                <div
                  key={assignment.student_id}
                  className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm transition-all hover:shadow-md"
                >
                  <div className="h-1 bg-amber-400" />
                  <div className="space-y-3 p-4">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 shadow-sm">
                        <User className="h-4 w-4 text-white" />
                      </div>
                      <p className="text-sm font-semibold text-gray-800">
                        {assignment.student_name ?? t("parent.transport.student", "Student")}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          {t("parent.transport.route", "Route")}
                        </p>
                        <p className="font-medium text-gray-800">
                          {assignment.route_name ?? t("common.not_recorded", "Not recorded")}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          {t("parent.transport.vehicle", "Vehicle")}
                        </p>
                        <p className="font-medium text-gray-800">
                          {assignment.vehicle_number ?? t("common.not_recorded", "Not recorded")}
                        </p>
                      </div>
                      {assignment.driver_name ? (
                        <div className="space-y-1">
                          <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <User className="h-3 w-3" />
                            {t("parent.transport.driver", "Driver")}
                          </p>
                          <p className="text-gray-800">{assignment.driver_name}</p>
                        </div>
                      ) : null}
                      {assignment.driver_phone ? (
                        <div className="space-y-1">
                          <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            <Phone className="h-3 w-3" />
                            {t("parent.transport.phone", "Phone")}
                          </p>
                          <a
                            href={`tel:${assignment.driver_phone}`}
                            className="font-medium text-emerald-600 hover:underline"
                          >
                            {assignment.driver_phone}
                          </a>
                        </div>
                      ) : null}
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          {t("parent.transport.pickup", "Pickup")}
                        </p>
                        <p className="text-gray-800">
                          {assignment.pickup_stop ?? t("common.not_recorded", "Not recorded")}
                          {assignment.pickup_time ? ` / ${assignment.pickup_time}` : ""}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          {t("parent.transport.dropoff", "Drop-off")}
                        </p>
                        <p className="text-gray-800">
                          {assignment.dropoff_stop ?? t("common.not_recorded", "Not recorded")}
                          {assignment.dropoff_time ? ` / ${assignment.dropoff_time}` : ""}
                        </p>
                      </div>
                    </div>

                    {liveLocation ? (
                      <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                        <p>
                          {t("parent.transport.gpsLive", "GPS live")}: {liveLocation}
                        </p>
                        <p className="mt-0.5 text-emerald-600">
                          {formatDateTime(
                            assignment.location_updated_at,
                            t("common.not_recorded", "Not recorded"),
                          )}
                          {assignment.location_source
                            ? ` / ${assignment.location_source}`
                            : ""}
                        </p>
                      </div>
                    ) : null}

                    {stops.length > 0 ? (
                      <div className="space-y-1">
                        <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                          <MapPin className="h-3 w-3" />
                          {t("parent.transport.stops", "Stops")}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {stops.map((stop) => (
                            <span
                              key={`${assignment.student_id}-${stop.label}-${stop.time ?? ""}`}
                              className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700"
                            >
                              {stop.time ? `${stop.time} / ${stop.label}` : stop.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {withoutRoute.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
              {t("parent.transport.noTransportAssigned", "No transport assigned")}
            </p>
            {withoutRoute.map((assignment) => (
              <div
                key={assignment.student_id}
                className="flex items-center gap-2 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-500"
              >
                <User className="h-4 w-4 shrink-0" />
                {t("parent.transport.noRouteForStudent", "{{student}} - no route assigned", {
                  student: assignment.student_name ?? t("parent.transport.student", "Student"),
                })}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AllRoutes() {
  const { t } = useTranslation();
  const {
    data: routes = [],
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useAllTransportRoutes();

  if (isLoading) {
    return <LoadingCards count={3} heightClass="h-20" />;
  }

  if (isError) {
    return (
      <ErrorState
        title={t("parent.transport.routesErrorTitle", "Routes unavailable")}
        description={t(
          "parent.transport.routesErrorDescription",
          "The active school transport routes could not be loaded right now.",
        )}
        isFetching={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="h-full overflow-y-auto p-3 md:p-5 xl:p-6">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 shadow-sm">
            <Bus className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("parent.transport.allRoutes", "All Routes")}
            </h1>
            <p className="text-xs text-gray-400">
              {t("parent.transport.routesAvailable", "{{count}} route(s) available", {
                count: routes.length,
              })}
            </p>
          </div>
        </div>
        {routes.length === 0 ? (
          <EmptyState
            icon={Bus}
            title={t("parent.transport.noRoutes", "No transport routes configured")}
            description={t(
              "parent.transport.noRoutesDescription",
              "Routes will be listed here once set up.",
            )}
          />
        ) : (
          <div className="space-y-3">
            {routes.map((route) => {
              const liveLocation = formatLocation(route);
              return (
                <div
                  key={route.id}
                  className="space-y-2 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
                >
                  <p className="text-sm font-semibold text-gray-800">
                    {route.route_name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {t(
                      "parent.transport.routeVehicleDriver",
                      "Vehicle: {{vehicle}} - Driver: {{driver}}",
                      {
                        vehicle: route.vehicle_number ?? t("common.not_recorded", "Not recorded"),
                        driver: route.driver_name ?? t("common.not_recorded", "Not recorded"),
                      },
                    )}
                  </p>
                  {route.driver_phone ? (
                    <a
                      href={`tel:${route.driver_phone}`}
                      className="text-xs text-emerald-600 hover:underline"
                    >
                      {route.driver_phone}
                    </a>
                  ) : null}
                  {liveLocation ? (
                    <div className="inline-flex flex-wrap gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                      <span>{t("parent.transport.gpsLive", "GPS live")}: {liveLocation}</span>
                      <span>
                        {formatDateTime(
                          route.location_updated_at,
                          t("common.not_recorded", "Not recorded"),
                        )}
                      </span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const componentMap: Record<string, ComponentType> = {
  "my-route": MyRoute,
  "all-routes": AllRoutes,
};

export default function ParentTransport() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "my-route";
  const ActiveComponent = componentMap[slug] ?? MyRoute;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
