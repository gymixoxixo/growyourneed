import {
  Calendar,
  Clock,
  Edit2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateExam,
  useDeleteExam,
  useExams,
  useUpdateExam,
  type CreateExamPayload,
  type Exam,
} from "../../../hooks/admin-school/useExams";

export default function ExamSchedule() {
  const { t } = useTranslation();
  const { data: exams, isLoading, isError } = useExams();
  const createExam = useCreateExam();
  const updateExam = useUpdateExam();
  const deleteExam = useDeleteExam();
  const [showModal, setShowModal] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");

  const filtered = (exams ?? []).filter((e) => {
    const matchSearch =
      !search || e.title.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === "all" || e.exam_type === filterType;
    return matchSearch && matchType;
  });

  const statusColors: Record<string, string> = {
    scheduled: "bg-blue-50 text-blue-700 border-blue-100",
    ongoing: "bg-amber-50 text-amber-700 border-amber-100",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-100",
    cancelled: "bg-red-50 text-red-700 border-red-100",
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: CreateExamPayload = {
      title: fd.get("title") as string,
      exam_type: (fd.get("exam_type") as string) || undefined,
      date: fd.get("date") as string,
      start_time: fd.get("start_time") as string,
      end_time: fd.get("end_time") as string,
      room: (fd.get("room") as string) || undefined,
      max_marks: Number(fd.get("max_marks")) || 100,
      passing_marks: Number(fd.get("passing_marks")) || 40,
      instructions: (fd.get("instructions") as string) || undefined,
    };
    try {
      if (editingExam) {
        await updateExam.mutateAsync({ id: editingExam.id, ...payload });
        toast.success("Exam updated");
      } else {
        await createExam.mutateAsync(payload as CreateExamPayload);
        toast.success("Exam created");
      }
      setShowModal(false);
      setEditingExam(null);
    } catch {
      toast.error("Failed to save exam");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this exam?")) return;
    try {
      await deleteExam.mutateAsync(id);
      toast.success("Exam deleted");
    } catch {
      toast.error("Failed to delete");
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
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 p-4 md:p-6"
    >
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">
          {t("exams.schedule_title", "Exam Schedule")}
        </h2>
        <button
          onClick={() => {
            setEditingExam(null);
            setShowModal(true);
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Exam
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search exams..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">All Types</option>
          <option value="midterm">Midterm</option>
          <option value="final">Final</option>
          <option value="quiz">Quiz</option>
          <option value="practical">Practical</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((exam) => (
            <div
              key={exam.id}
              className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-semibold text-gray-900 text-sm">
                  {exam.title}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[exam.status] || "bg-gray-50 text-gray-700 border-gray-200"}`}
                >
                  {exam.status}
                </span>
              </div>
              <span className="inline-block px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 mb-3 capitalize">
                {exam.exam_type}
              </span>
              <div className="space-y-1.5 text-xs text-gray-500 mb-4">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(exam.date).toLocaleDateString()}
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {exam.start_time} – {exam.end_time}
                </div>
                {exam.room && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {exam.room}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>
                  Max: {exam.max_marks} · Pass: {exam.passing_marks}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditingExam(exam);
                      setShowModal(true);
                    }}
                    className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(exam.id)}
                    className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full text-center py-12 text-gray-400">
              No exams found
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingExam ? "Edit Exam" : "New Exam"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Title *
                </label>
                <input
                  name="title"
                  required
                  defaultValue={editingExam?.title}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Type
                  </label>
                  <select
                    name="exam_type"
                    defaultValue={editingExam?.exam_type || "midterm"}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="midterm">Midterm</option>
                    <option value="final">Final</option>
                    <option value="quiz">Quiz</option>
                    <option value="practical">Practical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Date *
                  </label>
                  <input
                    name="date"
                    type="date"
                    required
                    defaultValue={editingExam?.date}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Start Time *
                  </label>
                  <input
                    name="start_time"
                    type="time"
                    required
                    defaultValue={editingExam?.start_time}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    End Time *
                  </label>
                  <input
                    name="end_time"
                    type="time"
                    required
                    defaultValue={editingExam?.end_time}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Room
                </label>
                <input
                  name="room"
                  defaultValue={editingExam?.room || ""}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Max Marks
                  </label>
                  <input
                    name="max_marks"
                    type="number"
                    defaultValue={editingExam?.max_marks || 100}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Pass Marks
                  </label>
                  <input
                    name="passing_marks"
                    type="number"
                    defaultValue={editingExam?.passing_marks || 40}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Instructions
                </label>
                <textarea
                  name="instructions"
                  rows={2}
                  defaultValue={editingExam?.instructions || ""}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createExam.isPending || updateExam.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editingExam ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
