import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Calendar,
  Clock,
  Filter,
  Hash,
  Search,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import type { ComponentType } from "react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  LibraryBook,
  LibraryBookFilters,
  LibraryBookStatus,
  LibraryTransaction,
} from "../../../hooks/student/useStudentLibrary";
import {
  useLibraryBooks,
  useLibraryTransactions,
} from "../../../hooks/student/useStudentLibrary";

const CARD_ACCENTS = [
  {
    from: "from-teal-50",
    to: "to-white",
    stripe: "bg-teal-500",
    text: "text-teal-700",
    badge: "bg-teal-50 text-teal-700",
  },
  {
    from: "from-indigo-50",
    to: "to-white",
    stripe: "bg-indigo-500",
    text: "text-indigo-700",
    badge: "bg-indigo-50 text-indigo-700",
  },
  {
    from: "from-violet-50",
    to: "to-white",
    stripe: "bg-violet-500",
    text: "text-violet-700",
    badge: "bg-violet-50 text-violet-700",
  },
  {
    from: "from-amber-50",
    to: "to-white",
    stripe: "bg-amber-400",
    text: "text-amber-700",
    badge: "bg-amber-50 text-amber-700",
  },
  {
    from: "from-sky-50",
    to: "to-white",
    stripe: "bg-sky-500",
    text: "text-sky-700",
    badge: "bg-sky-50 text-sky-700",
  },
  {
    from: "from-rose-50",
    to: "to-white",
    stripe: "bg-rose-500",
    text: "text-rose-700",
    badge: "bg-rose-50 text-rose-700",
  },
  {
    from: "from-emerald-50",
    to: "to-white",
    stripe: "bg-emerald-500",
    text: "text-emerald-700",
    badge: "bg-emerald-50 text-emerald-700",
  },
];

function accentFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++)
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return CARD_ACCENTS[Math.abs(hash) % CARD_ACCENTS.length];
}

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const diff =
    new Date(dateStr).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0);
  return Math.ceil(diff / 86400000);
}

// â”€â”€ skeleton â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const libraryBookStatuses: LibraryBookStatus[] = [
  "available",
  "low-stock",
  "unavailable",
];

type TranslationFn = ReturnType<typeof useTranslation>["t"];

function bookStatusLabel(status: LibraryBookStatus, t: TranslationFn) {
  const labels: Record<LibraryBookStatus, string> = {
    available: t("student.library.status.available", "Available"),
    "low-stock": t("student.library.status.low_stock", "Low stock"),
    unavailable: t("student.library.status.unavailable", "Unavailable"),
  };
  return labels[status];
}

function transactionStatusLabel(
  status: LibraryTransaction["status"],
  t: TranslationFn,
) {
  const labels: Record<LibraryTransaction["status"], string> = {
    issued: t("student.library.transaction_status.issued", "Issued"),
    returned: t("student.library.transaction_status.returned", "Returned"),
    overdue: t("student.library.transaction_status.overdue", "Overdue"),
    lost: t("student.library.transaction_status.lost", "Lost"),
  };
  return labels[status];
}

function BookSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-pulse">
      <div className="h-1.5 bg-gray-200" />
      <div className="p-5 space-y-3">
        <div className="h-4 bg-gray-200 rounded w-3/4" />
        <div className="h-3 bg-gray-100 rounded w-1/2" />
        <div className="h-2 bg-gray-100 rounded-full w-full mt-4" />
        <div className="flex justify-between">
          <div className="h-3 bg-gray-100 rounded w-1/3" />
          <div className="h-5 bg-gray-100 rounded-full w-16" />
        </div>
      </div>
    </div>
  );
}

// â”€â”€ sub-pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function Books() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<LibraryBookStatus | "">("");
  const [filters, setFilters] = useState<LibraryBookFilters>({});
  const {
    data: books,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useLibraryBooks(filters);

  const available = useMemo(
    () => (books ?? []).filter((b) => b.available_copies > 0).length,
    [books],
  );
  const unavailable = useMemo(
    () => (books ?? []).filter((b) => b.available_copies <= 0).length,
    [books],
  );
  const total = books?.length ?? 0;
  const hasFilters = Object.values(filters).some(Boolean);

  const applyFilters = () => {
    setFilters({
      search: search.trim() || undefined,
      category: category.trim() || undefined,
      status: status || undefined,
    });
  };

  const clearFilters = () => {
    setSearch("");
    setCategory("");
    setStatus("");
    setFilters({});
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-teal-500 rounded-xl flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                {t("student.library.books_title", "Library Books")}
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                {t(
                  "student.library.books_summary",
                  "{{total}} books / {{available}} available now",
                  { total, available },
                )}
              </p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters();
            }}
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[220px_180px_170px_auto_auto]"
          >
            <label className="relative block">
              <span className="mb-1 block text-xs font-semibold text-gray-500">
                {t("student.library.filters.search", "Search")}
              </span>
              <Search className="absolute inset-s-3 top-[34px] w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  "student.library.filters.search_placeholder",
                  "Title, author, or ISBN",
                )}
                className="w-full border border-gray-200 rounded-xl ps-9 pe-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-gray-500">
                {t("student.library.filters.category", "Category")}
              </span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={t(
                  "student.library.filters.category_placeholder",
                  "math",
                )}
                className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-gray-500">
                {t("student.library.filters.status", "Status")}
              </span>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as LibraryBookStatus | "")
                }
                className="w-full border border-gray-200 rounded-xl px-4 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400"
              >
                <option value="">
                  {t("student.library.filters.all_statuses", "All statuses")}
                </option>
                {libraryBookStatuses.map((item) => (
                  <option key={item} value={item}>
                    {bookStatusLabel(item, t)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-teal-500 text-white text-sm rounded-xl font-medium hover:bg-teal-600 transition-colors lg:mt-6"
            >
              <Filter className="w-4 h-4" />
              {t("student.library.filters.apply", "Apply")}
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-gray-200 text-gray-600 text-sm rounded-xl font-medium hover:bg-gray-50 transition-colors lg:mt-6"
              >
                <X className="w-4 h-4" />
                {t("student.library.filters.clear", "Clear")}
              </button>
            )}
          </form>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: t("student.library.stats.total_books", "Total Books"),
              value: total,
              accent: "bg-teal-500",
              from: "from-teal-50",
            },
            {
              label: t("student.library.stats.available", "Available"),
              value: available,
              accent: "bg-emerald-500",
              from: "from-emerald-50",
            },
            {
              label: t(
                "student.library.stats.no_copies_available",
                "No Copies Available",
              ),
              value: unavailable,
              accent: "bg-rose-500",
              from: "from-rose-50",
            },
          ].map((s) => (
            <div
              key={s.label}
              className={`bg-linear-to-br ${s.from} to-white border border-gray-100 rounded-2xl p-4 flex items-center gap-3`}
            >
              <div
                className={`w-8 h-8 ${s.accent} rounded-xl flex items-center justify-center shrink-0`}
              >
                <BookOpen className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Book grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <BookSkeleton key={i} />
            ))}
          </div>
        ) : isError ? (
          <div className="bg-white rounded-2xl border border-red-100 p-10 text-center">
            <AlertCircle className="w-10 h-10 text-red-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-gray-700">
              {t(
                "student.library.books_error_title",
                "Library books could not be loaded",
              )}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {t(
                "student.library.books_error_detail",
                "Retry the student library endpoint before searching again.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-4 px-4 py-2 bg-teal-500 text-white text-sm rounded-xl font-medium hover:bg-teal-600 transition-colors disabled:opacity-60"
            >
              {isFetching
                ? t("common.retrying", "Retrying...")
                : t("common.retry", "Retry")}
            </button>
          </div>
        ) : !books || books.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center">
            <BookOpen className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              {hasFilters
                ? t(
                    "student.library.empty_filtered",
                    "No books match these filters",
                  )
                : t("student.library.empty", "No books in library")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {books.map((book: LibraryBook) => {
              const ac = accentFor(book.id);
              const pct =
                book.total_copies > 0
                  ? Math.round(
                      (book.available_copies / book.total_copies) * 100,
                    )
                  : 0;
              const stockClass =
                book.available_copies <= 0 || book.status === "unavailable"
                  ? "bg-red-50 text-red-700"
                  : book.status === "low-stock"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-green-50 text-green-700";
              const stockLabel =
                book.available_copies <= 0
                  ? t("student.library.copy_status.no_copies", "No copies")
                  : bookStatusLabel(book.status, t);
              return (
                <div
                  key={book.id}
                  className={`bg-linear-to-br ${ac.from} ${ac.to} rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200`}
                >
                  <div className={`h-1.5 ${ac.stripe}`} />
                  <div className="p-5">
                    <div className="flex items-start justify-between mb-3 gap-2">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${ac.badge}`}
                      >
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0 ${stockClass}`}
                      >
                        {stockLabel}
                      </span>
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm mb-1 line-clamp-2">
                      {book.title}
                    </h3>
                    <p className={`text-xs font-semibold mb-3 ${ac.text}`}>
                      {book.author ??
                        t("student.library.unknown_author", "Unknown Author")}
                    </p>
                    {/* Availability bar */}
                    <div className="mb-3">
                      <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                        <span>
                          {t("student.library.availability", "Availability")}
                        </span>
                        <span>
                          {book.available_copies}/{book.total_copies}
                        </span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${pct > 50 ? "bg-emerald-500" : pct > 20 ? "bg-amber-400" : "bg-red-500"} rounded-full transition-all`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px] text-gray-500">
                      {book.category && (
                        <span
                          className={`flex items-center gap-1 px-2 py-0.5 rounded-full ${ac.badge}`}
                        >
                          <BookMarked className="w-3 h-3" />
                          {book.category}
                        </span>
                      )}
                      {book.isbn && (
                        <span className="flex items-center gap-1 text-gray-400">
                          <Hash className="w-3 h-3" />
                          {t("student.library.isbn", "ISBN")} {book.isbn}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Borrowed() {
  const { t } = useTranslation();
  const {
    data: transactions,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useLibraryTransactions();

  const myBorrowed = useMemo(
    () => (transactions ?? []).filter((t) => t.status !== "returned"),
    [transactions],
  );

  const totalFine = useMemo(
    () => myBorrowed.reduce((sum, t) => sum + (t.fine_amount ?? 0), 0),
    [myBorrowed],
  );

  const overdue = useMemo(
    () =>
      myBorrowed.filter(
        (t) =>
          t.due_date && !t.return_date && new Date(t.due_date) < new Date(),
      ).length,
    [myBorrowed],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center shadow-sm">
            <BookMarked className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("student.library.borrowed_title", "Borrowed Books")}
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {t(
                "student.library.borrowed_summary",
                "{{count}} currently borrowed",
                { count: myBorrowed.length },
              )}
            </p>
          </div>
        </div>

        {/* Overdue alert */}
        {overdue > 0 && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <p className="text-sm text-red-700 font-medium">
              {t(
                "student.library.overdue_notice",
                "{{count}} overdue loans. Please return them promptly to avoid additional fines.",
                { count: overdue },
              )}
            </p>
          </div>
        )}

        {/* Stats */}
        {myBorrowed.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                label: t("student.library.stats.borrowed", "Borrowed"),
                value: myBorrowed.length,
                accent: "bg-amber-500",
                from: "from-amber-50",
              },
              {
                label: t("student.library.stats.overdue", "Overdue"),
                value: overdue,
                accent: overdue > 0 ? "bg-red-500" : "bg-gray-400",
                from: overdue > 0 ? "from-red-50" : "from-gray-50",
              },
              {
                label: t("student.library.stats.total_fine", "Total Fine"),
                value: t("student.library.currency_amount", "${{amount}}", {
                  amount: totalFine.toFixed(2),
                }),
                accent: "bg-rose-500",
                from: "from-rose-50",
              },
            ].map((s) => (
              <div
                key={s.label}
                className={`bg-linear-to-br ${s.from} to-white border border-gray-100 rounded-2xl p-4 flex items-center gap-3`}
              >
                <div
                  className={`w-8 h-8 ${s.accent} rounded-xl flex items-center justify-center shrink-0`}
                >
                  <BookMarked className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-900">{s.value}</p>
                  <p className="text-xs text-gray-400">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse space-y-2"
              >
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="bg-white rounded-2xl border border-red-100 p-10 text-center">
            <AlertCircle className="w-10 h-10 text-red-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-gray-700">
              {t(
                "student.library.borrowed_error_title",
                "Borrowed books could not be loaded",
              )}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {t(
                "student.library.borrowed_error_detail",
                "Retry the student lending endpoint before checking due dates.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-4 px-4 py-2 bg-amber-500 text-white text-sm rounded-xl font-medium hover:bg-amber-600 transition-colors disabled:opacity-60"
            >
              {isFetching
                ? t("common.retrying", "Retrying...")
                : t("common.retry", "Retry")}
            </button>
          </div>
        ) : myBorrowed.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center">
            <BookMarked className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              {t(
                "student.library.borrowed_empty",
                "No books currently borrowed",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {myBorrowed.map((transaction: LibraryTransaction) => {
              const days = daysUntil(transaction.due_date);
              const isOverdue = days !== null && days < 0;
              const isDueSoon = days !== null && days >= 0 && days <= 3;
              const ac = accentFor(transaction.book_id);
              return (
                <div
                  key={transaction.id}
                  className={`bg-white border rounded-2xl overflow-hidden hover:shadow-sm transition-all ${isOverdue ? "border-red-200 border-l-4 border-l-red-500" : isDueSoon ? "border-amber-200 border-l-4 border-l-amber-400" : "border-gray-100"}`}
                >
                  <div className="p-4 flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${ac.badge}`}
                    >
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {transaction.book_title}
                      </p>
                      {transaction.book_author && (
                        <p className="text-xs font-medium text-gray-400 truncate">
                          {transaction.book_author}
                        </p>
                      )}
                      <div className="flex items-center gap-3 mt-1 flex-wrap text-xs text-gray-500">
                        {transaction.issue_date && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {t("student.library.issued_on", "Issued: {{date}}", {
                              date: new Date(
                                transaction.issue_date,
                              ).toLocaleDateString(),
                            })}
                          </span>
                        )}
                        {transaction.due_date && (
                          <span
                            className={`flex items-center gap-1 font-semibold ${isOverdue ? "text-red-600" : isDueSoon ? "text-amber-600" : "text-gray-500"}`}
                          >
                            <Clock className="w-3 h-3" />
                            {t("student.library.due_on", "Due: {{date}}", {
                              date: new Date(
                                transaction.due_date,
                              ).toLocaleDateString(),
                            })}
                            {days !== null && (
                              <span className="ml-0.5">
                                {isOverdue
                                  ? t(
                                      "student.library.days_overdue",
                                      "({{count}}d overdue)",
                                      { count: Math.abs(days) },
                                    )
                                  : days === 0
                                    ? t(
                                        "student.library.due_today",
                                        "(due today)",
                                      )
                                    : t(
                                        "student.library.days_left",
                                        "({{count}}d left)",
                                        { count: days },
                                      )}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${isOverdue ? "bg-red-50 text-red-700" : isDueSoon ? "bg-amber-50 text-amber-700" : "bg-teal-50 text-teal-700"}`}
                      >
                        {isOverdue
                          ? t("student.library.loan_status.overdue", "Overdue")
                          : isDueSoon
                            ? t(
                                "student.library.loan_status.due_soon",
                                "Due Soon",
                              )
                            : transactionStatusLabel(transaction.status, t)}
                      </span>
                      {transaction.fine_amount &&
                        transaction.fine_amount > 0 && (
                        <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                          {t("student.library.fine_amount", "Fine: ${{amount}}", {
                            amount: transaction.fine_amount.toFixed(2),
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// â”€â”€ router â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const studentLibraryViewKeys = ["books", "borrowed"] as const;

type StudentLibraryViewKey = (typeof studentLibraryViewKeys)[number];

const studentLibraryViewKeySet: ReadonlySet<string> = new Set(
  studentLibraryViewKeys,
);

function isStudentLibraryViewKey(
  value: string,
): value is StudentLibraryViewKey {
  return studentLibraryViewKeySet.has(value);
}

const componentMap: Record<StudentLibraryViewKey, ComponentType> = {
  books: Books,
  borrowed: Borrowed,
};

export default function StudentLibrary() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = isStudentLibraryViewKey(slug)
    ? componentMap[slug]
    : null;

  useEffect(() => {
    if (!isStudentLibraryViewKey(slug)) {
      navigate("/s/library/books", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
