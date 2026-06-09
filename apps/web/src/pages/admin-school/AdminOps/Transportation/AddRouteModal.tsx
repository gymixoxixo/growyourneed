import { isAxiosError } from "axios";
import { Bus, Loader2, X } from "lucide-react";
import type { ChangeEvent, FormEvent, RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type CreateTransportationPayload,
  type Transportation as TransportationRoute,
  type TransportationStatus,
  type UpdateTransportationPayload,
  useCreateTransportation,
  useUpdateTransportation,
} from "../../../../hooks/admin-school/useAdminOps";

interface AddRouteModalProps {
  isOpen: boolean;
  onClose: () => void;
  route?: TransportationRoute | null;
  onSaved?: (route: TransportationRoute) => void;
}

interface RouteFormState {
  route_name: string;
  driver_name: string;
  driver_phone: string;
  vehicle_number: string;
  capacity: string;
  stops: string;
  status: TransportationStatus;
}

type Translate = ReturnType<typeof useTranslation>["t"];
type RouteTextField = Exclude<keyof RouteFormState, "status">;

interface AddRouteModalModel {
  t: Translate;
  form: RouteFormState;
  nameRef: RefObject<HTMLInputElement>;
  isEditing: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  setTextField: (
    field: RouteTextField,
  ) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  setStatus: (status: TransportationStatus) => void;
}

interface SaveRouteContext {
  form: RouteFormState;
  route?: TransportationRoute | null;
  isEditing: boolean;
  t: Translate;
  createRoute: (payload: CreateTransportationPayload) => Promise<TransportationRoute>;
  updateRoute: (payload: UpdateTransportationPayload) => Promise<TransportationRoute>;
  onSaved?: (route: TransportationRoute) => void;
  onClose: () => void;
}

interface ParsedCapacity {
  valid: boolean;
  value?: number;
}

const STATUS_OPTIONS: Array<{
  value: TransportationStatus;
  labelKey: string;
  fallback: string;
  color: string;
}> = [
  {
    value: "active",
    labelKey: "common.status_active",
    fallback: "Active",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    value: "inactive",
    labelKey: "common.status_inactive",
    fallback: "Inactive",
    color: "bg-gray-100 text-gray-500 border-gray-200",
  },
  {
    value: "maintenance",
    labelKey: "common.status_maintenance",
    fallback: "Maintenance",
    color: "bg-amber-50 text-amber-700 border-amber-200",
  },
];

const INITIAL_FORM: RouteFormState = {
  route_name: "",
  driver_name: "",
  driver_phone: "",
  vehicle_number: "",
  capacity: "",
  stops: "",
  status: "active",
};

const FORM_ID = "transport-route-form";
const TITLE_ID = "transport-route-modal-title";
const DESCRIPTION_ID = "transport-route-modal-description";
const FIELD_IDS: Record<RouteTextField, string> = {
  route_name: "transport-route-name",
  driver_name: "transport-driver-name",
  driver_phone: "transport-driver-phone",
  vehicle_number: "transport-vehicle-number",
  capacity: "transport-capacity",
  stops: "transport-stops",
};

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";
const LABEL_CLASS = "block text-xs font-semibold text-gray-600 mb-1.5";

export default function AddRouteModal(props: AddRouteModalProps) {
  const model = useAddRouteModalModel(props);

  if (!props.isOpen) return null;

  return <AddRouteModalView model={model} />;
}

function useAddRouteModalModel({
  isOpen,
  onClose,
  route,
  onSaved,
}: AddRouteModalProps): AddRouteModalModel {
  const { t } = useTranslation();
  const [form, setForm] = useState<RouteFormState>(() => formFromRoute(route));
  const createTransportation = useCreateTransportation();
  const updateTransportation = useUpdateTransportation();
  const nameRef = useRef<HTMLInputElement>(null);
  const isEditing = Boolean(route);

  useEffect(() => {
    if (!isOpen) return;
    setForm(formFromRoute(route));
    nameRef.current?.focus();
  }, [isOpen, route]);

  return {
    t,
    form,
    nameRef,
    isEditing,
    isSubmitting: createTransportation.isPending || updateTransportation.isPending,
    onClose,
    onSubmit: (event) =>
      submitRouteForm(event, {
        form,
        route,
        isEditing,
        t,
        createRoute: createTransportation.mutateAsync,
        updateRoute: updateTransportation.mutateAsync,
        onSaved,
        onClose,
      }),
    setTextField: (field) => (event) =>
      setForm((current) => ({ ...current, [field]: event.target.value })),
    setStatus: (status) => setForm((current) => ({ ...current, status })),
  };
}

async function submitRouteForm(event: FormEvent<HTMLFormElement>, context: SaveRouteContext) {
  event.preventDefault();
  await saveRoute(context);
}

async function saveRoute(context: SaveRouteContext) {
  const payload = toRoutePayload(context.form, context.t);
  if (!payload) return;

  try {
    const savedRoute = await persistRoute(context, payload);
    toast.success(successMessage(context.isEditing, context.t));
    context.onSaved?.(savedRoute);
    context.onClose();
  } catch (error) {
    toast.error(routeErrorMessage(error, context.isEditing, context.t));
  }
}

function persistRoute(context: SaveRouteContext, payload: CreateTransportationPayload) {
  if (context.route && context.isEditing) {
    return context.updateRoute({
      id: context.route.id,
      ...payload,
    } satisfies UpdateTransportationPayload);
  }

  return context.createRoute(payload);
}

function toRoutePayload(form: RouteFormState, t: Translate): CreateTransportationPayload | null {
  const routeName = form.route_name.trim();
  if (!routeName) {
    toast.error(t("admin_ops.route_name_required", "Route name is required"));
    return null;
  }

  const capacity = parseCapacity(form.capacity);
  if (!capacity.valid) {
    toast.error(t("admin_ops.capacity_positive_error", "Capacity must be zero or greater"));
    return null;
  }

  return {
    route_name: routeName,
    driver_name: form.driver_name.trim(),
    driver_phone: form.driver_phone.trim(),
    vehicle_number: form.vehicle_number.trim(),
    capacity: capacity.value,
    stops: form.stops.trim(),
    status: form.status,
  };
}

function parseCapacity(value: string): ParsedCapacity {
  if (!value.trim()) return { valid: true };
  const parsed = Number.parseInt(value, 10);
  return { valid: !(Number.isNaN(parsed) || parsed < 0), value: parsed };
}

function formFromRoute(route: TransportationRoute | null | undefined): RouteFormState {
  if (!route) return { ...INITIAL_FORM };
  return {
    route_name: route.route_name,
    driver_name: route.driver_name ?? "",
    driver_phone: route.driver_phone ?? "",
    vehicle_number: route.vehicle_number ?? "",
    capacity:
      typeof route.capacity === "number" && Number.isFinite(route.capacity)
        ? String(route.capacity)
        : "",
    stops: route.stops ?? "",
    status: route.status,
  };
}

function AddRouteModalView({ model }: { model: AddRouteModalModel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        onClick={model.onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        aria-describedby={DESCRIPTION_ID}
        className="relative flex max-h-[90vh] w-full max-w-lg animate-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl duration-200 fade-in zoom-in-95"
      >
        <RouteModalHeader model={model} />
        <RouteForm model={model} />
        <RouteModalFooter model={model} />
      </section>
    </div>
  );
}

function RouteModalHeader({ model }: { model: AddRouteModalModel }) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Bus className="h-5 w-5" />
        </div>
        <div>
          <h2 id={TITLE_ID} className="text-lg font-bold text-gray-900">
            {modalTitle(model)}
          </h2>
          <p id={DESCRIPTION_ID} className="text-xs text-gray-500">
            {modalDescription(model)}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={model.onClose}
        className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        aria-label={model.t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function RouteForm({ model }: { model: AddRouteModalModel }) {
  return (
    <form id={FORM_ID} onSubmit={model.onSubmit} className="flex-1 overflow-y-auto">
      <div className="space-y-5 px-6 py-5">
        <RouteNameField model={model} />
        <RouteDriverFields model={model} />
        <RouteVehicleFields model={model} />
        <RouteStopsField model={model} />
        <RouteStatusField model={model} />
      </div>
    </form>
  );
}

function RouteNameField({ model }: { model: AddRouteModalModel }) {
  return (
    <RouteInputField
      id={FIELD_IDS.route_name}
      inputRef={model.nameRef}
      label={`${model.t("admin_ops.route_name", "Route Name")} *`}
      type="text"
      value={model.form.route_name}
      onChange={model.setTextField("route_name")}
      placeholder={model.t("admin_ops.route_name_placeholder", "e.g. Route A - Downtown")}
      required
    />
  );
}

function RouteDriverFields({ model }: { model: AddRouteModalModel }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <RouteInputField
        id={FIELD_IDS.driver_name}
        label={model.t("admin_ops.driver_name", "Driver Name")}
        type="text"
        value={model.form.driver_name}
        onChange={model.setTextField("driver_name")}
        placeholder={model.t("admin_ops.driver_name_placeholder", "e.g. John Smith")}
      />
      <RouteInputField
        id={FIELD_IDS.driver_phone}
        label={model.t("admin_ops.driver_phone", "Driver Phone")}
        type="tel"
        value={model.form.driver_phone}
        onChange={model.setTextField("driver_phone")}
        placeholder={model.t("admin_ops.driver_phone_placeholder", "e.g. +1 555 0100")}
      />
    </div>
  );
}

function RouteVehicleFields({ model }: { model: AddRouteModalModel }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <RouteInputField
        id={FIELD_IDS.vehicle_number}
        label={model.t("admin_ops.vehicle_number", "Vehicle Number")}
        type="text"
        value={model.form.vehicle_number}
        onChange={model.setTextField("vehicle_number")}
        placeholder={model.t("admin_ops.vehicle_number_placeholder", "e.g. BUS-042")}
      />
      <RouteInputField
        id={FIELD_IDS.capacity}
        label={model.t("admin_ops.capacity", "Capacity")}
        type="number"
        value={model.form.capacity}
        onChange={model.setTextField("capacity")}
        placeholder={model.t("admin_ops.capacity_placeholder", "e.g. 40")}
        min="0"
      />
    </div>
  );
}

function RouteStopsField({ model }: { model: AddRouteModalModel }) {
  return (
    <div>
      <label htmlFor={FIELD_IDS.stops} className={LABEL_CLASS}>
        {model.t("admin_ops.route_stops", "Route Stops")}
      </label>
      <textarea
        id={FIELD_IDS.stops}
        value={model.form.stops}
        onChange={model.setTextField("stops")}
        placeholder={model.t(
          "admin_ops.route_stops_placeholder",
          "e.g. Oak Stop 07:15, Main Gate 07:30, Campus 15:25",
        )}
        className={`${INPUT_CLASS} min-h-24 resize-y`}
      />
    </div>
  );
}

function RouteStatusField({ model }: { model: AddRouteModalModel }) {
  return (
    <fieldset>
      <legend className={LABEL_CLASS}>{model.t("common.status", "Status")}</legend>
      <div className="mt-0.5 flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => model.setStatus(option.value)}
            aria-pressed={model.form.status === option.value}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
              model.form.status === option.value
                ? `${option.color} ring-2 ring-indigo-300 ring-offset-1`
                : "border-gray-200 bg-gray-50 text-gray-400 hover:border-gray-300"
            }`}
          >
            {model.t(option.labelKey, option.fallback)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function RouteInputField({
  id,
  label,
  type,
  value,
  onChange,
  placeholder,
  min,
  inputRef,
  required,
}: {
  id: string;
  label: string;
  type: "number" | "tel" | "text";
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  min?: string;
  inputRef?: RefObject<HTMLInputElement>;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type={type}
        min={min}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={INPUT_CLASS}
        required={required}
      />
    </div>
  );
}

function RouteModalFooter({ model }: { model: AddRouteModalModel }) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-100 px-6 py-4">
      <button
        type="button"
        onClick={model.onClose}
        disabled={model.isSubmitting}
        className="rounded-xl px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-60"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        form={FORM_ID}
        disabled={model.isSubmitting}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {model.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {model.isEditing
          ? model.t("admin_ops.save_route", "Save Route")
          : model.t("admin_ops.add_route", "Add Route")}
      </button>
    </div>
  );
}

function modalTitle(model: AddRouteModalModel) {
  return model.isEditing
    ? model.t("admin_ops.edit_route", "Edit Route")
    : model.t("admin_ops.add_route", "Add Route");
}

function modalDescription(model: AddRouteModalModel) {
  return model.isEditing
    ? model.t("admin_ops.update_transport_route", "Update route, driver, vehicle, and stop details")
    : model.t("admin_ops.register_transport_route", "Register a new transport route");
}

function successMessage(isEditing: boolean, t: Translate) {
  return isEditing
    ? t("admin_ops.route_updated_successfully", "Route updated successfully")
    : t("admin_ops.route_added_successfully", "Route added successfully");
}

function routeErrorMessage(error: unknown, isEditing: boolean, t: Translate) {
  const fallback = isEditing
    ? t("admin_ops.update_route_failed", "Failed to update route")
    : t("admin_ops.add_route_failed", "Failed to add route");

  if (!isAxiosError<{ message?: string }>(error)) {
    return error instanceof Error ? error.message : fallback;
  }

  return error.response?.data?.message || fallback;
}
