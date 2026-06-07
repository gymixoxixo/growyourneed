import { isAxiosError } from "axios";
import { BookOpen, Loader2, Plus, RotateCcw, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminLibraryBorrowerTypes } from "../../../../shared/admin-library";
import ErrorState from "../../../components/ErrorState";
import {
  useIssueBook,
  useLibraryBooks,
  useLibraryTransactions,
  useReturnBook,
  type IssueBookPayload,
  type LibraryBorrowerType,
  type LibraryTransactionStatus,
} from "../../../hooks/admin-school/useLibrary";
import { useStudents } from "../../../hooks/admin-school/useStudents";
import { useUsers } from "../../../hooks/admin-school/useUsers";

const transactionStatuses: Array<LibraryTransactionStatus | "all"> = [
  "all",
  "issued",
  "returned",
  "overdue",
  "lost",
];

interface IssueFormState {
  book_id: string;
  borrower_type: LibraryBorrowerType;
  borrower_id: string;
  due_date: string;
}

const emptyIssueForm: IssueFormState = {
  book_id: "",
  borrower_type: "student",
  borrower_id: "",
  due_date: "",
};

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError(error)) {
    const message = error.response?.data?.message;
    return typeof message === "string" ? message : fallback;
  }
  return fallback;
}

function todayIsoDate() {
  return new Date().toISOString().split("T")[0];
}

export default function Lending() {
  const { t } = useTranslation();
  const [filterStatus, setFilterStatus] =
    useState<LibraryTransactionStatus | "all">("all");
  const [showIssue, setShowIssue] = useState(false);
  const [search, setSearch] = useState("");
  const [issueForm, setIssueForm] = useState<IssueFormState>(emptyIssueForm);
  const [returningId, setReturningId] = useState<string | null>(null);

  const transactionFilters = useMemo(
    () => ({
      ...(filterStatus !== "all" ? { status: filterStatus } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    }),
    [filterStatus, search],
  );
  const {
    data: transactions,
    isLoading,
    isError,
    refetch: refetchTransactions,
  } = useLibraryTransactions(transactionFilters);
  const {
    data: books,
    isLoading: booksLoading,
    isError: booksError,
  } = useLibraryBooks();
  const {
    data: students,
    isLoading: studentsLoading,
    isError: studentsError,
  } = useStudents();
  const {
    data: usersData,
    isLoading: usersLoading,
    isError: usersError,
  } = useUsers({ limit: 100, sortBy: "name", sortDir: "asc" });
  const issueBook = useIssueBook();
  const returnBook = useReturnBook();

  const availableBooks = (books ?? []).filter(
    (book) => book.available_copies > 0,
  );
  const userBorrowers = (usersData?.data ?? []).filter(
    (user) => user.role === issueForm.borrower_type,
  );
  const borrowerOptions =
    issueForm.borrower_type === "student" ? students ?? [] : userBorrowers;
  const borrowersLoading =
    issueForm.borrower_type === "student" ? studentsLoading : usersLoading;
  const borrowersError =
    issueForm.borrower_type === "student" ? studentsError : usersError;

  const resetIssueForm = () => {
    setIssueForm(emptyIssueForm);
    setShowIssue(false);
  };

  const handleIssue = async () => {
    if (!issueForm.book_id || !issueForm.borrower_id) {
      toast.error(
        t("library.issue_required", "Select both a book and a borrower"),
      );
      return;
    }

    const payload: IssueBookPayload = {
      book_id: issueForm.book_id,
      borrower_id: issueForm.borrower_id,
      borrower_type: issueForm.borrower_type,
      ...(issueForm.due_date ? { due_date: issueForm.due_date } : {}),
    };

    try {
      await issueBook.mutateAsync(payload);
      toast.success(t("library.issue_success", "Book issued successfully"));
      resetIssueForm();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? errorMessage(
              error,
              t("library.issue_error", "Failed to issue book"),
            )
          : t("library.issue_error", "Failed to issue book"),
      );
    }
  };

  const handleReturn = async (id: string) => {
    setReturningId(id);
    try {
      const result = await returnBook.mutateAsync(id);
      if (result.fine_amount > 0) {
        toast.success(
          t("library.returned_with_fee", "Book returned. Late fee: ${{fine}}", {
            fine: result.fine_amount,
          }),
        );
      } else {
        toast.success(
          t("library.return_success", "Book returned successfully"),
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? errorMessage(
              error,
              t("library.return_error", "Failed to return book"),
            )
          : t("library.return_error", "Failed to return book"),
      );
    } finally {
      setReturningId(null);
    }
  };

  const statusColors: Record<string, string> = {
    issued: "bg-blue-50 text-blue-700 border-blue-100",
    returned: "bg-emerald-50 text-emerald-700 border-emerald-100",
    overdue: "bg-red-50 text-red-700 border-red-100",
    lost: "bg-gray-100 text-gray-600 border-gray-200",
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) {
    return (
      <ErrorState
        message={t(
          "library.transactions_load_error",
          "Failed to load lending transactions.",
        )}
        onRetry={() => {
          void refetchTransactions();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900">
          {t("library.lending_returns", "Lending & Returns")}
        </h2>
        <button
          onClick={() => setShowIssue(true)}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("library.issue_book", "Issue Book")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t(
              "library.search_transactions",
              "Search by book title or borrower...",
            )}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(event) => {
            const nextStatus =
              transactionStatuses.find(
                (status) => status === event.target.value,
              ) ?? "all";
            setFilterStatus(nextStatus);
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          {transactionStatuses.map((status) => (
            <option key={status} value={status}>
              {status === "all"
                ? t("library.all_status", "All Status")
                : t(`library.transaction_status.${status}`, status)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("library.book", "Book")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("library.borrower", "Borrower")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("library.issued", "Issued")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("library.due", "Due")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("library.returned", "Returned")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("library.fine", "Fine")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("library.status", "Status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("library.action", "Action")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {(transactions ?? []).map((loan) => {
              const isOverdue =
                loan.status === "issued" && loan.due_date < todayIsoDate();
              const borrowerLabel =
                loan.borrower_name || `${loan.borrower_id.slice(0, 8)}...`;
              return (
                <tr key={loan.id} className="hover:bg-gray-50/50 group">
                  <td className="py-3 px-6">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {loan.book_title || loan.book_id.slice(0, 8)}
                        </p>
                        {loan.book_author && (
                          <p className="text-xs text-gray-400">
                            {loan.book_author}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-600">
                    {borrowerLabel}{" "}
                    <span className="text-xs text-gray-400 capitalize">
                      ({loan.borrower_type})
                    </span>
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {new Date(loan.issue_date).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {new Date(loan.due_date).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-6 text-sm text-gray-500">
                    {loan.return_date
                      ? new Date(loan.return_date).toLocaleDateString()
                      : "-"}
                  </td>
                  <td className="py-3 px-6 text-sm font-medium">
                    {loan.fine_amount > 0 ? (
                      <span className="text-red-600">${loan.fine_amount}</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="py-3 px-6">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${
                        isOverdue
                          ? statusColors.overdue
                          : statusColors[loan.status] ||
                            "bg-gray-50 text-gray-700 border-gray-200"
                      }`}
                    >
                      {isOverdue
                        ? t("library.transaction_status.overdue", "overdue")
                        : t(`library.transaction_status.${loan.status}`, loan.status)}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-end">
                    {loan.status === "issued" && (
                      <button
                        onClick={() => handleReturn(loan.id)}
                        disabled={returningId === loan.id}
                        className="px-3 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer flex items-center gap-1 ms-auto disabled:opacity-50"
                      >
                        {returningId === loan.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3 h-3" />
                        )}
                        {t("library.return", "Return")}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {(transactions ?? []).length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-gray-400">
                  {t("library.no_transactions", "No transactions found")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showIssue && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {t("library.issue_book", "Issue Book")}
              </h3>
              <button
                type="button"
                onClick={resetIssueForm}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("library.book", "Book")} *
                </label>
                <select
                  required
                  value={issueForm.book_id}
                  onChange={(event) =>
                    setIssueForm((current) => ({
                      ...current,
                      book_id: event.target.value,
                    }))
                  }
                  disabled={booksLoading || booksError}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                >
                  <option value="">
                    {booksLoading
                      ? t("library.loading_books", "Loading books...")
                      : t("library.select_book", "Select an available book")}
                  </option>
                  {availableBooks.map((book) => (
                    <option key={book.id} value={book.id}>
                      {book.title} ({book.available_copies}/{book.total_copies})
                    </option>
                  ))}
                </select>
                {booksError && (
                  <p className="mt-2 text-xs text-red-600">
                    {t("library.books_error", "Could not load books")}
                  </p>
                )}
                {!booksLoading && !booksError && availableBooks.length === 0 && (
                  <p className="mt-2 text-xs text-amber-600">
                    {t(
                      "library.no_available_books",
                      "No books currently have available copies.",
                    )}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.borrower_type", "Borrower Type")}
                  </label>
                  <select
                    value={issueForm.borrower_type}
                    onChange={(event) => {
                      const nextType =
                        adminLibraryBorrowerTypes.find(
                          (type) => type === event.target.value,
                        ) ?? "student";
                      setIssueForm((current) => ({
                        ...current,
                        borrower_type: nextType,
                        borrower_id: "",
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminLibraryBorrowerTypes.map((type) => (
                      <option key={type} value={type}>
                        {t(`library.borrower_type.${type}`, type)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.due_date", "Due Date")}
                  </label>
                  <input
                    value={issueForm.due_date}
                    onChange={(event) =>
                      setIssueForm((current) => ({
                        ...current,
                        due_date: event.target.value,
                      }))
                    }
                    type="date"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("library.borrower", "Borrower")} *
                </label>
                <select
                  required
                  value={issueForm.borrower_id}
                  onChange={(event) =>
                    setIssueForm((current) => ({
                      ...current,
                      borrower_id: event.target.value,
                    }))
                  }
                  disabled={borrowersLoading || borrowersError}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                >
                  <option value="">
                    {borrowersLoading
                      ? t("library.loading_borrowers", "Loading borrowers...")
                      : t("library.select_borrower", "Select a borrower")}
                  </option>
                  {borrowerOptions.map((borrower) => (
                    <option key={borrower.id} value={borrower.id}>
                      {borrower.name || borrower.email || borrower.id}
                    </option>
                  ))}
                </select>
                {borrowersError && (
                  <p className="mt-2 text-xs text-red-600">
                    {t(
                      "library.borrowers_error",
                      "Could not load borrowers",
                    )}
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={resetIssueForm}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleIssue}
                disabled={
                  issueBook.isPending ||
                  booksLoading ||
                  borrowersLoading ||
                  booksError ||
                  borrowersError ||
                  !issueForm.book_id ||
                  !issueForm.borrower_id
                }
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                {issueBook.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("library.issue", "Issue")}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
