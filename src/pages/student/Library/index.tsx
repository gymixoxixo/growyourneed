import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Calendar,
  Clock,
  Hash,
  Search,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type {
  LibraryBook,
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
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const { data: books, isLoading } = useLibraryBooks(query || undefined);

  const available = useMemo(
    () => (books ?? []).filter((b) => b.available_copies > 0).length,
    [books],
  );
  const total = books?.length ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-teal-500 rounded-xl flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Library Books
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">
                {total} books · {available} available now
              </p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQuery(search);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search books…"
                className="border border-gray-200 rounded-xl ps-9 pe-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400 w-52"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-teal-500 text-white text-sm rounded-xl font-medium hover:bg-teal-600 transition-colors"
            >
              Search
            </button>
          </form>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Total Books",
              value: total,
              accent: "bg-teal-500",
              from: "from-teal-50",
            },
            {
              label: "Available",
              value: available,
              accent: "bg-emerald-500",
              from: "from-emerald-50",
            },
            {
              label: "All Borrowed",
              value: total - available,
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
        ) : !books || books.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center">
            <BookOpen className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              {query ? "No books match your search" : "No books in library"}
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
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0 ${book.available_copies > 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
                      >
                        {book.available_copies > 0 ? "Available" : "Borrowed"}
                      </span>
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm mb-1 line-clamp-2">
                      {book.title}
                    </h3>
                    <p className={`text-xs font-semibold mb-3 ${ac.text}`}>
                      {book.author ?? "Unknown Author"}
                    </p>
                    {/* Availability bar */}
                    <div className="mb-3">
                      <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                        <span>Availability</span>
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
                          ISBN {book.isbn}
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
  const { data: transactions, isLoading } = useLibraryTransactions();
  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") ?? "{}") as {
        id?: string;
      };
    } catch {
      return {};
    }
  }, []);

  const myBorrowed = useMemo(
    () =>
      (transactions ?? []).filter(
        (t) => t.borrower_id === storedUser?.id && t.status !== "returned",
      ),
    [transactions, storedUser],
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
            <h1 className="text-lg font-black text-gray-900">Borrowed Books</h1>
            <p className="text-xs text-gray-400 mt-0.5">
              {myBorrowed.length} book{myBorrowed.length !== 1 ? "s" : ""}{" "}
              currently borrowed
            </p>
          </div>
        </div>

        {/* Overdue alert */}
        {overdue > 0 && (
          <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <p className="text-sm text-red-700 font-medium">
              {overdue} overdue book{overdue !== 1 ? "s" : ""}. Please return
              them immediately to avoid additional fines.
            </p>
          </div>
        )}

        {/* Stats */}
        {myBorrowed.length > 0 && (
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                label: "Borrowed",
                value: myBorrowed.length,
                accent: "bg-amber-500",
                from: "from-amber-50",
              },
              {
                label: "Overdue",
                value: overdue,
                accent: overdue > 0 ? "bg-red-500" : "bg-gray-400",
                from: overdue > 0 ? "from-red-50" : "from-gray-50",
              },
              {
                label: "Total Fine",
                value: `$${totalFine.toFixed(2)}`,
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
        ) : myBorrowed.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-16 text-center">
            <BookMarked className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500">
              No books currently borrowed
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {myBorrowed.map((t: LibraryTransaction) => {
              const days = daysUntil(t.due_date);
              const isOverdue = days !== null && days < 0;
              const isDueSoon = days !== null && days >= 0 && days <= 3;
              const ac = accentFor(t.book_id);
              return (
                <div
                  key={t.id}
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
                        {t.book_id}
                      </p>
                      <div className="flex items-center gap-3 mt-1 flex-wrap text-xs text-gray-500">
                        {t.issue_date && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Issued:{" "}
                            {new Date(t.issue_date).toLocaleDateString()}
                          </span>
                        )}
                        {t.due_date && (
                          <span
                            className={`flex items-center gap-1 font-semibold ${isOverdue ? "text-red-600" : isDueSoon ? "text-amber-600" : "text-gray-500"}`}
                          >
                            <Clock className="w-3 h-3" />
                            Due: {new Date(t.due_date).toLocaleDateString()}
                            {days !== null && (
                              <span className="ml-0.5">
                                {isOverdue
                                  ? `(${Math.abs(days)}d overdue)`
                                  : days === 0
                                    ? "(due today)"
                                    : `(${days}d left)`}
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
                          ? "Overdue"
                          : isDueSoon
                            ? "Due Soon"
                            : t.status}
                      </span>
                      {t.fine_amount && t.fine_amount > 0 && (
                        <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                          Fine: ${t.fine_amount}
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

const componentMap: Record<string, React.ComponentType> = {
  books: Books,
  borrowed: Borrowed,
};

export default function StudentLibrary() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/library/books", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
