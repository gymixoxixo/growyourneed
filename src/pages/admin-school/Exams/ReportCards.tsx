import {
  Download,
  Edit2,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import React, { useState } from "react";
import toast from "react-hot-toast";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateReportCard,
  useDeleteReportCard,
  useGenerateReportCards,
  useReportCards,
  useUpdateReportCard,
  type CreateReportCardPayload,
  type ReportCard,
} from "../../../hooks/admin-school/useReportCards";
import apiClient from "../../../lib/api-client";

export default function ReportCards() {
  const { data: cards, isLoading, isError } = useReportCards();
  const createCard = useCreateReportCard();
  const updateCard = useUpdateReportCard();
  const deleteCard = useDeleteReportCard();
  const generateCards = useGenerateReportCards();
  const [showModal, setShowModal] = useState(false);
  const [editingCard, setEditingCard] = useState<ReportCard | null>(null);
  const [showGenerate, setShowGenerate] = useState(false);
  const [search, setSearch] = useState("");
  const [filterTerm, setFilterTerm] = useState("all");

  const filtered = (cards ?? []).filter((c) => {
    const matchSearch =
      !search || c.student_id.toLowerCase().includes(search.toLowerCase());
    const matchTerm = filterTerm === "all" || c.term === filterTerm;
    return matchSearch && matchTerm;
  });

  const statusColors: Record<string, string> = {
    draft: "bg-gray-50 text-gray-700 border-gray-200",
    published: "bg-emerald-50 text-emerald-700 border-emerald-100",
    pending_review: "bg-amber-50 text-amber-700 border-amber-100",
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: CreateReportCardPayload = {
      student_id: fd.get("student_id") as string,
      term: fd.get("term") as string,
      academic_year: fd.get("academic_year") as string,
      gpa: Number(fd.get("gpa")) || undefined,
      total_marks: Number(fd.get("total_marks")) || undefined,
      percentage: Number(fd.get("percentage")) || undefined,
      rank: Number(fd.get("rank")) || undefined,
      attendance_percentage:
        Number(fd.get("attendance_percentage")) || undefined,
      remarks: (fd.get("remarks") as string) || undefined,
    };
    try {
      if (editingCard) {
        await updateCard.mutateAsync({ id: editingCard.id, ...payload });
        toast.success("Report card updated");
      } else {
        await createCard.mutateAsync(payload);
        toast.success("Report card created");
      }
      setShowModal(false);
      setEditingCard(null);
    } catch {
      toast.error("Failed to save");
    }
  };

  const handleGenerate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const result = await generateCards.mutateAsync({
        term: fd.get("term") as string,
        academic_year: fd.get("academic_year") as string,
      });
      toast.success(`Generated ${result.generated_count} report cards`);
      setShowGenerate(false);
    } catch {
      toast.error("Failed to generate");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this report card?")) return;
    try {
      await deleteCard.mutateAsync(id);
      toast.success("Deleted");
    } catch {
      toast.error("Failed to delete");
    }
  };

  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const handleDownloadPdf = async (card: ReportCard) => {
    try {
      setDownloadingId(card.id);
      const res = await apiClient.get(`/report-cards/${card.id}/pdf`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `ReportCard_${card.student_id}_${card.term}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error("Failed to download PDF");
    } finally {
      setDownloadingId(null);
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
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-500" /> Report Cards
        </h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowGenerate(true)}
            className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Bulk Generate
          </button>
          <button
            onClick={() => {
              setEditingCard(null);
              setShowModal(true);
            }}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Report Card
          </button>
        </div>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by student..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterTerm}
          onChange={(e) => setFilterTerm(e.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">All Terms</option>
          <option value="Term 1">Term 1</option>
          <option value="Term 2">Term 2</option>
          <option value="Term 3">Term 3</option>
          <option value="Final">Final</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Student
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Term
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Year
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                GPA
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                %
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Rank
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Status
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-gray-50/50 group">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">
                  {c.student_id.slice(0, 8)}...
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">{c.term}</td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {c.academic_year}
                </td>
                <td className="py-3 px-6 text-sm font-semibold">
                  {c.gpa ?? "–"}
                </td>
                <td className="py-3 px-6 text-sm font-semibold">
                  {c.percentage ? `${c.percentage}%` : "–"}
                </td>
                <td className="py-3 px-6 text-sm">{c.rank ?? "–"}</td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[c.status] || statusColors.draft}`}
                  >
                    {c.status.replace("_", " ")}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleDownloadPdf(c)}
                      disabled={downloadingId === c.id}
                      title="Download PDF"
                      className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {downloadingId === c.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setEditingCard(c);
                        setShowModal(true);
                      }}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-gray-400">
                  No report cards found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingCard ? "Edit Report Card" : "New Report Card"}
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
                  Student ID *
                </label>
                <input
                  name="student_id"
                  required
                  defaultValue={editingCard?.student_id}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Term *
                  </label>
                  <select
                    name="term"
                    required
                    defaultValue={editingCard?.term || "Term 1"}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option>Term 1</option>
                    <option>Term 2</option>
                    <option>Term 3</option>
                    <option>Final</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Academic Year *
                  </label>
                  <input
                    name="academic_year"
                    required
                    defaultValue={editingCard?.academic_year || "2024-2025"}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    GPA
                  </label>
                  <input
                    name="gpa"
                    type="number"
                    step="0.01"
                    defaultValue={editingCard?.gpa ?? ""}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Total Marks
                  </label>
                  <input
                    name="total_marks"
                    type="number"
                    defaultValue={editingCard?.total_marks ?? ""}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Percentage
                  </label>
                  <input
                    name="percentage"
                    type="number"
                    step="0.1"
                    defaultValue={editingCard?.percentage ?? ""}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Rank
                  </label>
                  <input
                    name="rank"
                    type="number"
                    defaultValue={editingCard?.rank ?? ""}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Attendance %
                  </label>
                  <input
                    name="attendance_percentage"
                    type="number"
                    step="0.1"
                    defaultValue={editingCard?.attendance_percentage ?? ""}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Remarks
                </label>
                <textarea
                  name="remarks"
                  rows={2}
                  defaultValue={editingCard?.remarks || ""}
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
                disabled={createCard.isPending || updateCard.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editingCard ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showGenerate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleGenerate}
            className="bg-white rounded-2xl shadow-xl w-full max-w-sm"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">Bulk Generate</h3>
              <button
                type="button"
                onClick={() => setShowGenerate(false)}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Term *
                </label>
                <select
                  name="term"
                  required
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  <option>Term 1</option>
                  <option>Term 2</option>
                  <option>Term 3</option>
                  <option>Final</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Academic Year *
                </label>
                <input
                  name="academic_year"
                  required
                  defaultValue="2024-2025"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>
              <p className="text-xs text-gray-400">
                This will generate report cards for all active students who
                don't have one yet for the selected term/year.
              </p>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowGenerate(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={generateCards.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                Generate
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
