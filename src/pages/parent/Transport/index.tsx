import { Bus, MapPin, Phone, User } from "lucide-react";
import { motion } from "motion/react";
import { ComponentType } from "react";
import { useLocation } from "react-router-dom";
import {
  useAllTransportRoutes,
  useParentTransport,
} from "../../../hooks/parent/useParentTransport";

// ── My Route ──────────────────────────────────────────────────────────────────

function MyRoute() {
  const { data: assignments = [], isLoading } = useParentTransport();

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-28 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  const withRoute = assignments.filter((a) => a.transport_id !== null);
  const withoutRoute = assignments.filter((a) => a.transport_id === null);

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-amber-500 to-orange-700 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <Bus className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Bus className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">My Children's Transport</h1>
              <p className="text-amber-100 text-xs">
                {withRoute.length} child{withRoute.length !== 1 ? "ren" : ""}{" "}
                with assigned routes
              </p>
            </div>
          </div>
        </div>

        {assignments.length === 0 && (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-amber-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 flex items-center justify-center">
              <Bus className="w-7 h-7 text-amber-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No children found in the system
            </p>
            <p className="text-xs text-gray-400">
              Transport info will appear once children are enrolled
            </p>
          </div>
        )}

        {withRoute.length > 0 && (
          <div className="space-y-3">
            {withRoute.map((a) => {
              const stops: string[] = a.stops
                ? (() => {
                    try {
                      return JSON.parse(a.stops) as string[];
                    } catch {
                      return [a.stops];
                    }
                  })()
                : [];

              return (
                <div
                  key={a.student_id}
                  className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-all"
                >
                  <div className="h-1 bg-amber-400" />
                  <div className="p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center shadow-sm">
                        <User className="w-4 h-4 text-white" />
                      </div>
                      <p className="font-semibold text-gray-800 text-sm">
                        {a.student_name ?? "Student"}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                          Route
                        </p>
                        <p className="text-gray-800 font-medium">
                          {a.route_name ?? "—"}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                          Vehicle
                        </p>
                        <p className="text-gray-800 font-medium">
                          {a.vehicle_number ?? "—"}
                        </p>
                      </div>
                      {a.driver_name && (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                            <User className="w-3 h-3" /> Driver
                          </p>
                          <p className="text-gray-800">{a.driver_name}</p>
                        </div>
                      )}
                      {a.driver_phone && (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                            <Phone className="w-3 h-3" /> Phone
                          </p>
                          <a
                            href={`tel:${a.driver_phone}`}
                            className="text-emerald-600 font-medium hover:underline"
                          >
                            {a.driver_phone}
                          </a>
                        </div>
                      )}
                    </div>
                    {stops.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> Stops
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {stops.map((stop, i) => (
                            <span
                              key={i}
                              className="text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full"
                            >
                              {stop}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {withoutRoute.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
              No transport assigned
            </p>
            {withoutRoute.map((a) => (
              <div
                key={a.student_id}
                className="bg-gray-50 rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-gray-500"
              >
                <User className="w-4 h-4 shrink-0" />
                {a.student_name ?? "Student"} — no route assigned
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── All Routes ────────────────────────────────────────────────────────────────

function AllRoutes() {
  const { data: routes = [], isLoading } = useAllTransportRoutes();

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 flex items-center justify-center shadow-sm">
            <Bus className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">All Routes</h1>
            <p className="text-xs text-gray-400">
              {routes.length} route{routes.length !== 1 ? "s" : ""} available
            </p>
          </div>
        </div>
        {routes.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-amber-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 flex items-center justify-center">
              <Bus className="w-7 h-7 text-amber-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No transport routes configured
            </p>
            <p className="text-xs text-gray-400">
              Routes will be listed here once set up
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {routes.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-1"
              >
                <p className="font-semibold text-gray-800 text-sm">
                  {r.route_name}
                </p>
                <p className="text-xs text-gray-500">
                  Vehicle: {r.vehicle_number ?? "—"} · Driver:{" "}
                  {r.driver_name ?? "—"}
                </p>
                {r.driver_phone && (
                  <a
                    href={`tel:${r.driver_phone}`}
                    className="text-xs text-emerald-600 hover:underline"
                  >
                    {r.driver_phone}
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Router ────────────────────────────────────────────────────────────────────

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
