import { zodResolver } from "@hookform/resolvers/zod";
import {
  Loader2,
  LogOut,
  Plus,
  Search,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import ErrorState from "../../../components/ErrorState";
import {
  useCheckInVisitor,
  useCheckOutVisitor,
  useDeleteVisitor,
  useVisitors,
  useVisitorStats,
  type Visitor,
} from "../../../hooks/admin-school/useVisitors";

const visitorFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().optional().default(""),
  email: z.string().optional().default(""),
  purpose: z.string().optional().default("visit"),
  visiting_whom: z.string().optional().default(""),
  id_type: z.string().optional().default(""),
  id_number: z.string().optional().default(""),
  badge_number: z.string().optional().default(""),
  vehicle_number: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});
type VisitorFormValues = z.infer<typeof visitorFormSchema>;

export default function VisitorsPage() {
  const { t } = useTranslation();
  const [filterStatus, setFilterStatus] = useState("all");
  const {
    data: visitors,
    isLoading,
    isError,
  } = useVisitors(
    filterStatus !== "all" ? { status: filterStatus } : undefined,
  );
  const { data: stats } = useVisitorStats();
  const checkIn = useCheckInVisitor();
  const checkOut = useCheckOutVisitor();
  const deleteVisitor = useDeleteVisitor();
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [search, setSearch] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VisitorFormValues>({
    resolver: zodResolver(visitorFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      purpose: "visit",
      visiting_whom: "",
      id_type: "",
      id_number: "",
      badge_number: "",
      vehicle_number: "",
      notes: "",
    },
  });

  const filtered = (visitors ?? []).filter((v) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      v.purpose.toLowerCase().includes(q) ||
      v.visiting_whom?.toLowerCase().includes(q)
    );
  });

  const onSubmit = async (values: VisitorFormValues) => {
    try {
      await checkIn.mutateAsync(values);
      toast.success(t("school_life.visitor_checked_in"));
      setShowCheckIn(false);
      reset();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("school_life.check_in_error"),
      );
    }
  };

  const handleCheckOut = async (id: string) => {
    try {
      await checkOut.mutateAsync(id);
      toast.success(t("school_life.visitor_checked_out"));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("school_life.check_out_error"),
      );
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6 gap-2 md:gap-3"
    >
      {stats && (
        <div className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12 gap-2 md:gap-3 shrink-0">
          <div className="col-span-4 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
            <div className="absolute -top-6 -end-6 w-20 h-20 bg-blue-50 rounded-full blur-3xl opacity-60" />
            <div className="flex items-center justify-between relative">
              <div>
                <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                  {t("school_life.todays_visitors")}
                </p>
                <p className="text-xl lg:text-2xl font-light tracking-tighter text-gray-900 mt-0.5">
                  {stats.total_today}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </div>
          <div className="col-span-3 bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden group">
            <div className="absolute -top-6 -end-6 w-20 h-20 bg-emerald-50 rounded-full blur-3xl opacity-60" />
            <div className="flex items-center justify-between relative">
              <div>
                <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-gray-400 font-medium">
                  {t("school_life.currently_in")}
                </p>
                <p className="text-xl lg:text-2xl font-light tracking-tighter text-emerald-600 mt-0.5">
                  {stats.currently_in}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                <UserCheck className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </div>
          <div className="col-span-5 bg-linear-to-br from-[#4F46E5] to-[#7C3AED] shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-3 lg:p-4 relative overflow-hidden">
            <div className="absolute -top-6 -end-6 w-20 h-20 bg-white/10 rounded-full blur-3xl" />
            <div className="relative">
              <p className="text-[8px] lg:text-[9px] uppercase tracking-[0.15em] text-white/70 font-medium">
                {t("school_life.checked_out")}
              </p>
              <p className="text-lg lg:text-xl font-light tracking-tighter text-white">
                {stats.checked_out}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">
          {t("school_life.visitor_log")}
        </h2>
        <button
          onClick={() => {
            reset();
            setShowCheckIn(true);
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("school_life.check_in_visitor")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("school_life.search_visitors")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("common.all")}</option>
          <option value="checked_in">{t("school_life.currently_in")}</option>
          <option value="checked_out">{t("school_life.checked_out")}</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.visitor")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.purpose")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.visiting")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.check_in_time")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.check_out_time")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((v: Visitor) => (
              <tr key={v.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6">
                  <p className="text-sm font-medium text-gray-900">{v.name}</p>
                  {v.phone && (
                    <p className="text-xs text-gray-400">{v.phone}</p>
                  )}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                  {v.purpose}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {v.visiting_whom || "–"}
                </td>
                <td className="py-3 px-6 text-sm text-gray-500">
                  {new Date(v.check_in).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td className="py-3 px-6 text-sm text-gray-500">
                  {v.check_out
                    ? new Date(v.check_out).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "–"}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border ${v.status === "checked_in" ? "bg-emerald-50 text-emerald-700 border-emerald-100" : "bg-gray-50 text-gray-700 border-gray-200"}`}
                  >
                    {v.status === "checked_in" ? "In" : "Out"}
                  </span>
                </td>
                <td className="py-3 px-6 text-end flex items-center gap-1 justify-end">
                  {v.status === "checked_in" && (
                    <button
                      onClick={() => handleCheckOut(v.id)}
                      className="px-3 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer flex items-center gap-1"
                    >
                      <LogOut className="w-3 h-3" />{" "}
                      {t("school_life.check_out")}
                    </button>
                  )}
                  {v.status === "checked_out" && (
                    <button
                      onClick={() => deleteVisitor.mutate(v.id)}
                      className="px-3 py-1 text-xs font-medium text-gray-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <Users className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm font-medium text-gray-400">
                      {t("school_life.no_visitors")}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showCheckIn && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {t("school_life.visitor_check_in")}
              </h3>
              <button
                type="button"
                onClick={() => setShowCheckIn(false)}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.full_name")} *
                </label>
                <input
                  {...register("name")}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
                {errors.name && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.name.message}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.phone")}
                  </label>
                  <input
                    {...register("phone")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.email")}
                  </label>
                  <input
                    {...register("email")}
                    type="email"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.purpose")}
                  </label>
                  <select
                    {...register("purpose")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="visit">
                      {t("school_life.purpose_visit")}
                    </option>
                    <option value="meeting">
                      {t("school_life.purpose_meeting")}
                    </option>
                    <option value="delivery">
                      {t("school_life.purpose_delivery")}
                    </option>
                    <option value="maintenance">
                      {t("school_life.purpose_maintenance")}
                    </option>
                    <option value="parent">
                      {t("school_life.purpose_parent")}
                    </option>
                    <option value="other">{t("common.other")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.visiting_whom")}
                  </label>
                  <input
                    {...register("visiting_whom")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.id_type")}
                  </label>
                  <select
                    {...register("id_type")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="">{t("common.none")}</option>
                    <option value="passport">
                      {t("school_life.id_passport")}
                    </option>
                    <option value="drivers_license">
                      {t("school_life.id_drivers_license")}
                    </option>
                    <option value="national_id">
                      {t("school_life.id_national")}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.id_number")}
                  </label>
                  <input
                    {...register("id_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.badge_number")}
                  </label>
                  <input
                    {...register("badge_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.vehicle_number")}
                  </label>
                  <input
                    {...register("vehicle_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("school_life.notes")}
                </label>
                <textarea
                  {...register("notes")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowCheckIn(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={checkIn.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("school_life.check_in")}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
