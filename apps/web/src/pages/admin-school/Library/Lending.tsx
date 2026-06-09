import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import { BookOpen, Loader2, Plus, RotateCcw, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminLibraryBorrowerTypes } from "../../../../shared/admin-library";
import type { AdminStudent } from "../../../../shared/admin-students";
import type { AdminSchoolUser } from "../../../../shared/admin-users";
import ErrorState from "../../../components/ErrorState";
import {
  type IssueBookPayload,
  type LibraryBorrowerType,
  type LibraryTransaction,
  type LibraryTransactionStatus,
  useIssueBook,
  useLibraryBooks,
  useLibraryTransactions,
  useReturnBook,
} from "../../../hooks/admin-school/useLibrary";
import { useStudents } from "../../../hooks/admin-school/useStudents";
import { useUsers } from "../../../hooks/admin-school/useUsers";

const TRANSACTION_STATUSES: Array<LibraryTransactionStatus | "all"> = [
  "all",
  "issued",
  "returned",
  "overdue",
  "lost",
];

const STATUS_COLORS: Record<LibraryTransactionStatus, string> = {
  issued: "bg-blue-50 text-blue-700 border-blue-100",
  returned: "bg-emerald-50 text-emerald-700 border-emerald-100",
  overdue: "bg-red-50 text-red-700 border-red-100",
  lost: "bg-gray-100 text-gray-600 border-gray-200",
};

interface IssueFormState {
  book_id: string;
  borrower_type: LibraryBorrowerType;
  borrower_id: string;
  due_date: string;
}

type BorrowerOption =
  | Pick<AdminStudent, "email" | "id" | "name">
  | Pick<AdminSchoolUser, "email" | "id" | "name">;

const EMPTY_ISSUE_FORM: IssueFormState = {
  book_id: "",
  borrower_type: "student",
  borrower_id: "",
  due_date: "",
};

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

function todayIsoDate() {
  return new Date().toISOString().split("T")[0];
}

function getTransactionStatus(value: string) {
  return TRANSACTION_STATUSES.find((status) => status === value) ?? "all";
}

function getBorrowerType(value: string): LibraryBorrowerType {
  return adminLibraryBorrowerTypes.find((type) => type === value) ?? "student";
}

function useLendingFilters() {
  const [filterStatus, setFilterStatus] = useState<LibraryTransactionStatus | "all">("all");
  const [search, setSearch] = useState("");
  const transactionFilters = useMemo(
    () => ({
      ...(filterStatus !== "all" ? { status: filterStatus } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    }),
    [filterStatus, search],
  );
  return { filterStatus, setFilterStatus, search, setSearch, transactionFilters };
}

function useIssueFormState() {
  const [showIssue, setShowIssue] = useState(false);
  const [issueForm, setIssueForm] = useState<IssueFormState>(EMPTY_ISSUE_FORM);
  const resetIssueForm = () => {
    setIssueForm(EMPTY_ISSUE_FORM);
    setShowIssue(false);
  };
  return { showIssue, setShowIssue, issueForm, setIssueForm, resetIssueForm };
}

function useLendingSources(
  filters: ReturnType<typeof useLendingFilters>,
  issueForm: IssueFormState,
) {
  const {
    data: transactions,
    isLoading,
    isError,
    refetch: refetchTransactions,
  } = useLibraryTransactions(filters.transactionFilters);
  const { data: books, isLoading: booksLoading, isError: booksError } = useLibraryBooks();
  const { data: students, isLoading: studentsLoading, isError: studentsError } = useStudents();
  const {
    data: usersData,
    isLoading: usersLoading,
    isError: usersError,
  } = useUsers({ limit: 100, sortBy: "name", sortDir: "asc" });
  const availableBooks = (books ?? []).filter((book) => book.available_copies > 0);
  const userBorrowers = (usersData?.data ?? []).filter(
    (user) => user.role === issueForm.borrower_type,
  );
  const borrowerOptions: BorrowerOption[] =
    issueForm.borrower_type === "student" ? (students ?? []) : userBorrowers;
  return {
    availableBooks,
    booksError,
    booksLoading,
    borrowerOptions,
    borrowersError: issueForm.borrower_type === "student" ? studentsError : usersError,
    borrowersLoading: issueForm.borrower_type === "student" ? studentsLoading : usersLoading,
    isError,
    isLoading,
    refetchTransactions,
    transactions: transactions ?? [],
  };
}

function useLendingActions() {
  const [returningId, setReturningId] = useState<string | null>(null);
  const issueBook = useIssueBook();
  const returnBook = useReturnBook();
  return { issueBook, returnBook, returningId, setReturningId };
}

function LendingLoading() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

export default function Lending() {
  const { t } = useTranslation();
  const filters = useLendingFilters();
  const issue = useIssueFormState();
  const sources = useLendingSources(filters, issue.issueForm);
  const actions = useLendingActions();

  if (sources.isLoading) {
    return <LendingLoading />;
  }
  if (sources.isError) {
    return <LendingError t={t} onRetry={sources.refetchTransactions} />;
  }
  return (
    <LendingLayout t={t} filters={filters} issue={issue} sources={sources} actions={actions} />
  );
}

function LendingError({ t, onRetry }: { t: TFunction; onRetry: () => void }) {
  return (
    <ErrorState
      message={t("library.transactions_load_error", "Failed to load lending transactions.")}
      onRetry={() => {
        onRetry();
      }}
    />
  );
}

interface LendingLayoutProps {
  t: TFunction;
  filters: ReturnType<typeof useLendingFilters>;
  issue: ReturnType<typeof useIssueFormState>;
  sources: ReturnType<typeof useLendingSources>;
  actions: ReturnType<typeof useLendingActions>;
}

function LendingLayout({ t, filters, issue, sources, actions }: LendingLayoutProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <LendingHeader t={t} onOpenIssue={() => issue.setShowIssue(true)} />
      <LendingFilters t={t} filters={filters} />
      <TransactionsTable t={t} transactions={sources.transactions} actions={actions} />
      <IssueBookModal t={t} issue={issue} sources={sources} actions={actions} />
    </motion.div>
  );
}

function LendingHeader({ t, onOpenIssue }: { t: TFunction; onOpenIssue: () => void }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900">
        {t("library.lending_returns", "Lending & Returns")}
      </h2>
      <button
        type="button"
        onClick={onOpenIssue}
        className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
      >
        <Plus className="w-4 h-4" /> {t("library.issue_book", "Issue Book")}
      </button>
    </div>
  );
}

function LendingFilters({
  t,
  filters,
}: {
  t: TFunction;
  filters: ReturnType<typeof useLendingFilters>;
}) {
  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder={t("library.search_transactions", "Search by book title or borrower...")}
          value={filters.search}
          onChange={(event) => filters.setSearch(event.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <select
        value={filters.filterStatus}
        onChange={(event) => filters.setFilterStatus(getTransactionStatus(event.target.value))}
        className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {TRANSACTION_STATUSES.map((status) => (
          <option key={status} value={status}>
            {status === "all"
              ? t("library.all_status", "All Status")
              : t(`library.transaction_status.${status}`, status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function TransactionsTable({
  t,
  transactions,
  actions,
}: {
  t: TFunction;
  transactions: LibraryTransaction[];
  actions: ReturnType<typeof useLendingActions>;
}) {
  return (
    <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
      <table className="w-full text-start">
        <TransactionsHeader t={t} />
        <tbody className="divide-y divide-gray-100">
          {transactions.map((loan) => (
            <TransactionRow key={loan.id} t={t} loan={loan} actions={actions} />
          ))}
          {transactions.length === 0 && <TransactionsEmptyRow t={t} />}
        </tbody>
      </table>
    </div>
  );
}

function TransactionsHeader({ t }: { t: TFunction }) {
  const columns = ["book", "borrower", "issued", "due", "returned", "fine", "status"] as const;
  return (
    <thead className="bg-gray-50/50 sticky top-0">
      <tr>
        {columns.map((column) => (
          <th
            key={column}
            className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b"
          >
            {t(`library.${column}`, column)}
          </th>
        ))}
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
          {t("library.action", "Action")}
        </th>
      </tr>
    </thead>
  );
}

function TransactionRow({
  t,
  loan,
  actions,
}: {
  t: TFunction;
  loan: LibraryTransaction;
  actions: ReturnType<typeof useLendingActions>;
}) {
  const isOverdue = loan.status === "issued" && loan.due_date < todayIsoDate();
  const borrowerLabel = loan.borrower_name || `${loan.borrower_id.slice(0, 8)}...`;
  return (
    <tr className="hover:bg-gray-50/50 group">
      <BookCell loan={loan} />
      <td className="py-3 px-6 text-sm text-gray-600">
        {borrowerLabel}{" "}
        <span className="text-xs text-gray-400 capitalize">({loan.borrower_type})</span>
      </td>
      <DateCell value={loan.issue_date} />
      <DateCell value={loan.due_date} />
      <DateCell value={loan.return_date} fallback="-" />
      <FineCell amount={loan.fine_amount} />
      <StatusCell t={t} status={loan.status} isOverdue={isOverdue} />
      <ReturnActionCell t={t} loan={loan} actions={actions} />
    </tr>
  );
}

function BookCell({ loan }: { loan: LibraryTransaction }) {
  return (
    <td className="py-3 px-6">
      <div className="flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
        <div>
          <p className="text-sm font-medium text-gray-900">
            {loan.book_title || loan.book_id.slice(0, 8)}
          </p>
          {loan.book_author && <p className="text-xs text-gray-400">{loan.book_author}</p>}
        </div>
      </div>
    </td>
  );
}

function DateCell({ value, fallback }: { value: string | null; fallback?: string }) {
  return (
    <td className="py-3 px-6 text-sm text-gray-500">
      {value ? new Date(value).toLocaleDateString() : fallback}
    </td>
  );
}

function FineCell({ amount }: { amount: number }) {
  return (
    <td className="py-3 px-6 text-sm font-medium">
      {amount > 0 ? <span className="text-red-600">${amount}</span> : "-"}
    </td>
  );
}

function StatusCell({
  t,
  status,
  isOverdue,
}: {
  t: TFunction;
  status: LibraryTransactionStatus;
  isOverdue: boolean;
}) {
  const label = isOverdue ? "overdue" : status;
  return (
    <td className="py-3 px-6">
      <span
        className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${isOverdue ? STATUS_COLORS.overdue : STATUS_COLORS[status]}`}
      >
        {t(`library.transaction_status.${label}`, label)}
      </span>
    </td>
  );
}

function ReturnActionCell({
  t,
  loan,
  actions,
}: {
  t: TFunction;
  loan: LibraryTransaction;
  actions: ReturnType<typeof useLendingActions>;
}) {
  if (loan.status !== "issued") {
    return <td className="py-3 px-6 text-end" />;
  }
  const isReturning = actions.returningId === loan.id;
  return (
    <td className="py-3 px-6 text-end">
      <button
        type="button"
        onClick={() => handleReturn(t, loan.id, actions)}
        disabled={isReturning}
        className="px-3 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer flex items-center gap-1 ms-auto disabled:opacity-50"
      >
        {isReturning ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <RotateCcw className="w-3 h-3" />
        )}
        {t("library.return", "Return")}
      </button>
    </td>
  );
}

async function handleReturn(
  t: TFunction,
  id: string,
  actions: ReturnType<typeof useLendingActions>,
) {
  actions.setReturningId(id);
  try {
    const result = await actions.returnBook.mutateAsync(id);
    const successKey =
      result.fine_amount > 0 ? "library.returned_with_fee" : "library.return_success";
    toast.success(
      t(
        successKey,
        result.fine_amount > 0
          ? "Book returned. Late fee: ${{fine}}"
          : "Book returned successfully",
        { fine: result.fine_amount },
      ),
    );
  } catch (error) {
    toast.error(
      error instanceof Error
        ? errorMessage(error, t("library.return_error", "Failed to return book"))
        : t("library.return_error", "Failed to return book"),
    );
  } finally {
    actions.setReturningId(null);
  }
}

function TransactionsEmptyRow({ t }: { t: TFunction }) {
  return (
    <tr>
      <td colSpan={8} className="py-12 text-center text-gray-400">
        {t("library.no_transactions", "No transactions found")}
      </td>
    </tr>
  );
}

type IssueBookModalProps = Pick<LendingLayoutProps, "actions" | "issue" | "sources" | "t">;

function IssueBookModal({ t, issue, sources, actions }: IssueBookModalProps) {
  if (!issue.showIssue) {
    return null;
  }
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleIssue(t, issue, actions);
        }}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md"
      >
        <IssueBookHeader t={t} onClose={issue.resetIssueForm} />
        <IssueBookFields t={t} issue={issue} sources={sources} />
        <IssueBookFooter t={t} issue={issue} sources={sources} actions={actions} />
      </form>
    </div>
  );
}

function IssueBookHeader({ t, onClose }: { t: TFunction; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">{t("library.issue_book", "Issue Book")}</h3>
      <button
        type="button"
        onClick={onClose}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function IssueBookFields({
  t,
  issue,
  sources,
}: Pick<LendingLayoutProps, "issue" | "sources" | "t">) {
  return (
    <div className="p-5 space-y-4">
      <BookSelectField t={t} issue={issue} sources={sources} />
      <div className="grid grid-cols-2 gap-4">
        <BorrowerTypeField t={t} issue={issue} />
        <DueDateField t={t} issue={issue} />
      </div>
      <BorrowerSelectField t={t} issue={issue} sources={sources} />
    </div>
  );
}

function BookSelectField({
  t,
  issue,
  sources,
}: Pick<LendingLayoutProps, "issue" | "sources" | "t">) {
  return (
    <div>
      <label htmlFor="library-issue-book" className="block text-xs font-medium text-gray-600 mb-1">
        {t("library.book", "Book")} *
      </label>
      <select
        id="library-issue-book"
        required
        value={issue.issueForm.book_id}
        onChange={(event) => updateIssueField(issue, { book_id: event.target.value })}
        disabled={sources.booksLoading || sources.booksError}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      >
        <option value="">
          {sources.booksLoading
            ? t("library.loading_books", "Loading books...")
            : t("library.select_book", "Select an available book")}
        </option>
        {sources.availableBooks.map((book) => (
          <option key={book.id} value={book.id}>
            {book.title} ({book.available_copies}/{book.total_copies})
          </option>
        ))}
      </select>
      <BookSelectHelp t={t} sources={sources} />
    </div>
  );
}

function BookSelectHelp({
  t,
  sources,
}: {
  t: TFunction;
  sources: ReturnType<typeof useLendingSources>;
}) {
  if (sources.booksError) {
    return (
      <p className="mt-2 text-xs text-red-600">
        {t("library.books_error", "Could not load books")}
      </p>
    );
  }
  if (!sources.booksLoading && sources.availableBooks.length === 0) {
    return (
      <p className="mt-2 text-xs text-amber-600">
        {t("library.no_available_books", "No books currently have available copies.")}
      </p>
    );
  }
  return null;
}

function BorrowerTypeField({ t, issue }: Pick<LendingLayoutProps, "issue" | "t">) {
  return (
    <div>
      <label
        htmlFor="library-borrower-type"
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {t("library.borrower_type", "Borrower Type")}
      </label>
      <select
        id="library-borrower-type"
        value={issue.issueForm.borrower_type}
        onChange={(event) => {
          updateIssueField(issue, {
            borrower_type: getBorrowerType(event.target.value),
            borrower_id: "",
          });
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
  );
}

function DueDateField({ t, issue }: Pick<LendingLayoutProps, "issue" | "t">) {
  return (
    <div>
      <label htmlFor="library-due-date" className="block text-xs font-medium text-gray-600 mb-1">
        {t("library.due_date", "Due Date")}
      </label>
      <input
        id="library-due-date"
        value={issue.issueForm.due_date}
        onChange={(event) => updateIssueField(issue, { due_date: event.target.value })}
        type="date"
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
    </div>
  );
}

function BorrowerSelectField({
  t,
  issue,
  sources,
}: Pick<LendingLayoutProps, "issue" | "sources" | "t">) {
  return (
    <div>
      <label htmlFor="library-borrower" className="block text-xs font-medium text-gray-600 mb-1">
        {t("library.borrower", "Borrower")} *
      </label>
      <select
        id="library-borrower"
        required
        value={issue.issueForm.borrower_id}
        onChange={(event) => updateIssueField(issue, { borrower_id: event.target.value })}
        disabled={sources.borrowersLoading || sources.borrowersError}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      >
        <option value="">
          {sources.borrowersLoading
            ? t("library.loading_borrowers", "Loading borrowers...")
            : t("library.select_borrower", "Select a borrower")}
        </option>
        {sources.borrowerOptions.map((borrower) => (
          <option key={borrower.id} value={borrower.id}>
            {borrower.name || borrower.email || borrower.id}
          </option>
        ))}
      </select>
      {sources.borrowersError && (
        <p className="mt-2 text-xs text-red-600">
          {t("library.borrowers_error", "Could not load borrowers")}
        </p>
      )}
    </div>
  );
}

function IssueBookFooter({ t, issue, sources, actions }: IssueBookModalProps) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={issue.resetIssueForm}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={isIssueDisabled(issue.issueForm, sources, actions)}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-2"
      >
        {actions.issueBook.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
        {t("library.issue", "Issue")}
      </button>
    </div>
  );
}

function updateIssueField(
  issue: ReturnType<typeof useIssueFormState>,
  patch: Partial<IssueFormState>,
) {
  issue.setIssueForm((current) => ({ ...current, ...patch }));
}

function isIssueDisabled(
  issueForm: IssueFormState,
  sources: ReturnType<typeof useLendingSources>,
  actions: ReturnType<typeof useLendingActions>,
) {
  return (
    actions.issueBook.isPending ||
    sources.booksLoading ||
    sources.borrowersLoading ||
    sources.booksError ||
    sources.borrowersError ||
    !issueForm.book_id ||
    !issueForm.borrower_id
  );
}

async function handleIssue(
  t: TFunction,
  issue: ReturnType<typeof useIssueFormState>,
  actions: ReturnType<typeof useLendingActions>,
) {
  if (!(issue.issueForm.book_id && issue.issueForm.borrower_id)) {
    toast.error(t("library.issue_required", "Select both a book and a borrower"));
    return;
  }
  const payload: IssueBookPayload = {
    book_id: issue.issueForm.book_id,
    borrower_id: issue.issueForm.borrower_id,
    borrower_type: issue.issueForm.borrower_type,
    ...(issue.issueForm.due_date ? { due_date: issue.issueForm.due_date } : {}),
  };
  try {
    await actions.issueBook.mutateAsync(payload);
    toast.success(t("library.issue_success", "Book issued successfully"));
    issue.resetIssueForm();
  } catch (error) {
    toast.error(
      error instanceof Error
        ? errorMessage(error, t("library.issue_error", "Failed to issue book"))
        : t("library.issue_error", "Failed to issue book"),
    );
  }
}
