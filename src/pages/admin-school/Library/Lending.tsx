import { BookOpen, Loader2, Plus, RotateCcw, Search, X } from "lucide-react";
import { motion } from "motion/react";
import React, { useState } from "react";
import toast from "react-hot-toast";
import ErrorState from "../../../components/ErrorState";
import {
  useIssueBook,
  useLibraryTransactions,
  useReturnBook,
  type IssueBookPayload,
  type LibraryTransaction,
} from "../../../hooks/admin-school/useLibrary";
import type { ApiError } from "../../../types";

export default function Lending() {
  const [filterStatus, setFilterStatus] = useState("all");
  const {
    data: transactions,
    isLoading,
    isError,
  } = useLibraryTransactions(
    filterStatus !== "all" ? { status: filterStatus } : undefined,
  );
  const issueBook = useIssueBook();
  const returnBook = useReturnBook();
  const [showIssue, setShowIssue] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = (transactions ?? []).filter((t: LibraryTransaction) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      t.book_title?.toLowerCase().includes(q) ||
      t.borrower_id.toLowerCase().includes(q)
    );
  });

  const handleIssue = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: IssueBookPayload = {
      book_id: fd.get("book_id") as string,
      borrower_id: fd.get("borrower_id") as string,
      borrower_type: (fd.get("borrower_type") as string) || "student",
      due_date: (fd.get("due_date") as string) || undefined,
    };
    try {
      await issueBook.mutateAsync(payload);
      toast.success("Book issued successfully");
      setShowIssue(false);
    } catch (err) {
      toast.error(
        (err as ApiError)?.response?.data?.message || "Failed to issue book",
      );
    }
  };

  const handleReturn = async (id: string) => {
    try {
      const result = await returnBook.mutateAsync(id);
      if (result.fine_amount > 0) {
        toast.success(`Book returned. Late fee: $${result.fine_amount}`);
      } else {
        toast.success("Book returned successfully");
      }
    } catch {
      toast.error("Failed to return book");
    }
  };

  const statusColors: Record<string, string> = {
    issued: "bg-blue-50 text-blue-700 border-blue-100",
    returned: "bg-emerald-50 text-emerald-700 border-emerald-100",
    overdue: "bg-red-50 text-red-700 border-red-100",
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
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">Lending & Returns</h2>
        <button
          onClick={() => setShowIssue(true)}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Issue Book
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by book title or borrower..."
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
          <option value="all">All Status</option>
          <option value="issued">Issued</option>
          <option value="returned">Returned</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Book
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Borrower
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Issued
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Due
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Returned
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Fine
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                Status
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((t) => {
              const isOverdue =
                t.status === "issued" && new Date(t.due_date) < new Date();
              return (
                <tr key={t.id} className="hover:bg-gray-50/50 group">
                  <td className="py-3 px-6">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {t.book_title || t.book_id.slice(0, 8)}
                        </p>
                        {t.book_author && (
                          <p className="text-xs text-gray-400">
                            {t.book_author}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {t.borrower_id.slice(0, 8)}...{" "}
                    <span className="text-xs text-gray-400 capitalize">
                      ({t.borrower_type})
                    </span>
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {new Date(t.issue_date).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {new Date(t.due_date).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {t.return_date
                      ? new Date(t.return_date).toLocaleDateString()
                      : "–"}
                  </td>
                  <td className="py-3 px-6 text-sm font-medium">
                    {t.fine_amount > 0 ? (
                      <span className="text-red-600">${t.fine_amount}</span>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="py-3 px-6">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${isOverdue ? statusColors.overdue : statusColors[t.status] || "bg-gray-50 text-gray-700 border-gray-200"}`}
                    >
                      {isOverdue ? "overdue" : t.status}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-end">
                    {t.status === "issued" && (
                      <button
                        onClick={() => handleReturn(t.id)}
                        className="px-3 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer flex items-center gap-1 ms-auto"
                      >
                        <RotateCcw className="w-3 h-3" /> Return
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-gray-400">
                  No transactions found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showIssue && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleIssue}
            className="bg-white rounded-2xl shadow-xl w-full max-w-md"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">Issue Book</h3>
              <button
                type="button"
                onClick={() => setShowIssue(false)}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Book ID *
                </label>
                <input
                  name="book_id"
                  required
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  placeholder="Paste book ID"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Borrower ID *
                </label>
                <input
                  name="borrower_id"
                  required
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  placeholder="Student or staff ID"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Type
                  </label>
                  <select
                    name="borrower_type"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="staff">Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Due Date
                  </label>
                  <input
                    name="due_date"
                    type="date"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowIssue(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={issueBook.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                Issue
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
