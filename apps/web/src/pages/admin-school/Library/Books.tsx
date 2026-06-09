import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import { BookOpen, Edit2, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type CreateBookPayload,
  type LibraryBook,
  useCreateBook,
  useDeleteBook,
  useLibraryBooks,
  useUpdateBook,
} from "../../../hooks/admin-school/useLibrary";

const optionalNumber = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.coerce.number().int().optional(),
);

const bookFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  author: z.string().min(1, "Author is required"),
  isbn: z.string().optional(),
  category: z.string().default("general"),
  publisher: z.string().optional(),
  year_published: optionalNumber,
  total_copies: z.coerce.number().min(1, "At least 1 copy").default(1),
  location: z.string().optional(),
});

type BookFormData = z.infer<typeof bookFormSchema>;

type BookFieldName = keyof BookFormData;

interface BookFieldConfig {
  id: string;
  name: BookFieldName;
  labelKey: string;
  required?: boolean;
  type?: "number" | "text";
  min?: string;
  placeholderKey?: string;
}

const DEFAULT_BOOK_FORM_VALUES: BookFormData = {
  title: "",
  author: "",
  isbn: "",
  category: "general",
  publisher: "",
  total_copies: 1,
  location: "",
};

const CATEGORY_OPTIONS = [
  { value: "general", labelKey: "library.cat_general" },
  { value: "fiction", labelKey: "library.cat_fiction" },
  { value: "non-fiction", labelKey: "library.cat_non_fiction" },
  { value: "science", labelKey: "library.cat_science" },
  { value: "mathematics", labelKey: "library.cat_mathematics" },
  { value: "history", labelKey: "library.cat_history" },
  { value: "literature", labelKey: "library.cat_literature" },
  { value: "reference", labelKey: "library.cat_reference" },
] as const;

const BOOK_FIELDS = {
  title: { id: "library-book-title", name: "title", labelKey: "library.title", required: true },
  author: { id: "library-book-author", name: "author", labelKey: "library.author", required: true },
  isbn: { id: "library-book-isbn", name: "isbn", labelKey: "library.isbn" },
  publisher: {
    id: "library-book-publisher",
    name: "publisher",
    labelKey: "library.publisher",
  },
  year: {
    id: "library-book-year",
    name: "year_published",
    labelKey: "library.year",
    type: "number",
  },
  copies: {
    id: "library-book-total-copies",
    name: "total_copies",
    labelKey: "library.total_copies",
    type: "number",
    min: "1",
  },
  location: {
    id: "library-book-location",
    name: "location",
    labelKey: "library.location",
    placeholderKey: "library.location_placeholder",
  },
} satisfies Record<string, BookFieldConfig>;

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

function optionalText(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function getBookFormValues(book: LibraryBook | null): BookFormData {
  if (!book) {
    return DEFAULT_BOOK_FORM_VALUES;
  }
  return {
    title: book.title,
    author: book.author ?? "",
    isbn: book.isbn ?? "",
    category: book.category ?? "general",
    publisher: book.publisher ?? "",
    year_published: book.year_published ?? undefined,
    total_copies: book.total_copies > 0 ? book.total_copies : 1,
    location: book.location ?? "",
  };
}

function normalizeBookPayload(formData: BookFormData): CreateBookPayload {
  return {
    title: formData.title.trim(),
    author: formData.author.trim(),
    isbn: optionalText(formData.isbn),
    category: formData.category,
    publisher: optionalText(formData.publisher),
    year_published: formData.year_published ?? undefined,
    total_copies: formData.total_copies,
    location: optionalText(formData.location),
  };
}

function useBookFilters() {
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const bookFilters = useMemo(
    () => ({
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(filterCat !== "all" ? { category: filterCat } : {}),
    }),
    [filterCat, search],
  );
  return { search, setSearch, filterCat, setFilterCat, bookFilters };
}

function useBookCatalog(bookFilters: ReturnType<typeof useBookFilters>["bookFilters"]) {
  const { data: books, isLoading, isError, refetch } = useLibraryBooks(bookFilters);
  const {
    data: categoryBooks,
    isError: isCategoryError,
    refetch: refetchCategories,
  } = useLibraryBooks();
  const categories = useMemo(
    () => [
      ...new Set(
        (categoryBooks ?? [])
          .map((book) => book.category)
          .filter((category): category is string => Boolean(category)),
      ),
    ],
    [categoryBooks],
  );
  return {
    books: books ?? [],
    categories,
    isLoading,
    isError,
    isCategoryError,
    refetch,
    refetchCategories,
  };
}

function useBookDialog(editingBook: LibraryBook | null, showModal: boolean) {
  const form = useForm<BookFormData>({
    resolver: zodResolver(bookFormSchema),
    defaultValues: DEFAULT_BOOK_FORM_VALUES,
  });
  const { reset } = form;
  useEffect(() => {
    if (showModal) {
      reset(getBookFormValues(editingBook));
    }
  }, [editingBook, reset, showModal]);
  return form;
}

function useBookActions() {
  const [showModal, setShowModal] = useState(false);
  const [editingBook, setEditingBook] = useState<LibraryBook | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const createBook = useCreateBook();
  const updateBook = useUpdateBook();
  const deleteBook = useDeleteBook();

  return {
    createBook,
    updateBook,
    deleteBook,
    showModal,
    setShowModal,
    editingBook,
    setEditingBook,
    deleteTarget,
    setDeleteTarget,
  };
}

function BooksLoading() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

export default function Books() {
  const { t } = useTranslation();
  const filters = useBookFilters();
  const catalog = useBookCatalog(filters.bookFilters);
  const actions = useBookActions();
  const form = useBookDialog(actions.editingBook, actions.showModal);

  if (catalog.isLoading) {
    return <BooksLoading />;
  }
  if (catalog.isError || catalog.isCategoryError) {
    return (
      <BooksError t={t} onRetry={catalog.refetch} onRetryCategories={catalog.refetchCategories} />
    );
  }
  return <BooksLayout t={t} filters={filters} catalog={catalog} actions={actions} form={form} />;
}

interface BooksErrorProps {
  t: TFunction;
  onRetry: () => void;
  onRetryCategories: () => void;
}

function BooksError({ t, onRetry, onRetryCategories }: BooksErrorProps) {
  return (
    <ErrorState
      message={t("library.books_load_error", "Failed to load library books.")}
      onRetry={() => {
        onRetry();
        onRetryCategories();
      }}
    />
  );
}

interface BooksLayoutProps {
  t: TFunction;
  filters: ReturnType<typeof useBookFilters>;
  catalog: ReturnType<typeof useBookCatalog>;
  actions: ReturnType<typeof useBookActions>;
  form: ReturnType<typeof useBookDialog>;
}

function BooksLayout({ t, filters, catalog, actions, form }: BooksLayoutProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <BooksHeader t={t} actions={actions} />
      <BooksFilters t={t} filters={filters} categories={catalog.categories} />
      <BooksGrid t={t} books={catalog.books} actions={actions} />
      <BookModal t={t} actions={actions} form={form} />
      <DeleteBookConfirmation t={t} actions={actions} />
    </motion.div>
  );
}

function BooksHeader({ t, actions }: { t: TFunction; actions: ReturnType<typeof useBookActions> }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900">{t("library.book_catalog")}</h2>
      <button
        type="button"
        onClick={() => {
          actions.setEditingBook(null);
          actions.setShowModal(true);
        }}
        className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
      >
        <Plus className="w-4 h-4" /> {t("library.add_book")}
      </button>
    </div>
  );
}

interface BooksFiltersProps {
  t: TFunction;
  filters: ReturnType<typeof useBookFilters>;
  categories: string[];
}

function BooksFilters({ t, filters, categories }: BooksFiltersProps) {
  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder={t("library.search_books")}
          value={filters.search}
          onChange={(event) => filters.setSearch(event.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <select
        value={filters.filterCat}
        onChange={(event) => filters.setFilterCat(event.target.value)}
        className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        <option value="all">{t("library.all_categories")}</option>
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>
    </div>
  );
}

function BooksGrid({
  t,
  books,
  actions,
}: {
  t: TFunction;
  books: LibraryBook[];
  actions: ReturnType<typeof useBookActions>;
}) {
  return (
    <div className="flex-1 min-h-0 overflow-auto">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {books.map((book) => (
          <BookCard key={book.id} t={t} book={book} actions={actions} />
        ))}
        {books.length === 0 && <BooksEmptyState t={t} />}
      </div>
    </div>
  );
}

function BookCard({
  t,
  book,
  actions,
}: {
  t: TFunction;
  book: LibraryBook;
  actions: ReturnType<typeof useBookActions>;
}) {
  return (
    <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 hover:shadow-lg transition-all duration-300 flex flex-col group relative overflow-hidden">
      <div className="absolute top-0 inset-e-0 w-20 h-20 bg-indigo-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-indigo-100 transition-colors duration-500" />
      <BookIdentity book={book} />
      <BookAvailability t={t} book={book} />
      <BookDetails t={t} book={book} />
      <BookCardActions book={book} actions={actions} />
    </div>
  );
}

function BookIdentity({ book }: { book: LibraryBook }) {
  return (
    <div className="flex items-start gap-3 mb-3">
      <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
        <BookOpen className="w-5 h-5 text-indigo-600" />
      </div>
      <div className="min-w-0">
        <h3 className="font-semibold text-gray-900 text-sm truncate">{book.title}</h3>
        <p className="text-xs text-gray-500">{book.author}</p>
      </div>
    </div>
  );
}

function BookAvailability({ t, book }: { t: TFunction; book: LibraryBook }) {
  const stockClass =
    book.available_copies > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700";
  return (
    <div className="flex flex-wrap gap-1.5 mb-3">
      <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 text-purple-700 capitalize">
        {book.category}
      </span>
      <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${stockClass}`}>
        {book.available_copies}/{book.total_copies} {t("library.available")}
      </span>
    </div>
  );
}

function BookDetails({ t, book }: { t: TFunction; book: LibraryBook }) {
  return (
    <div className="text-xs text-gray-400 space-y-0.5 mb-3 flex-1">
      {book.isbn && (
        <p>
          {t("library.isbn")}: {book.isbn}
        </p>
      )}
      {book.location && (
        <p>
          {t("library.location")}: {book.location}
        </p>
      )}
      {book.publisher && (
        <p>
          {book.publisher}
          {book.year_published ? `, ${book.year_published}` : ""}
        </p>
      )}
    </div>
  );
}

function BookCardActions({
  book,
  actions,
}: {
  book: LibraryBook;
  actions: ReturnType<typeof useBookActions>;
}) {
  return (
    <div className="flex items-center justify-end gap-1 pt-2 border-t border-gray-50">
      <button
        type="button"
        onClick={() => {
          actions.setEditingBook(book);
          actions.setShowModal(true);
        }}
        className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
      >
        <Edit2 className="w-3.5 h-3.5 text-gray-500" />
      </button>
      <button
        type="button"
        onClick={() => actions.setDeleteTarget(book.id)}
        className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5 text-red-500" />
      </button>
    </div>
  );
}

function BooksEmptyState({ t }: { t: TFunction }) {
  return (
    <div className="col-span-full flex flex-col items-center gap-3 py-16">
      <div className="p-3 bg-gray-50 rounded-2xl">
        <BookOpen className="w-8 h-8 text-gray-300" />
      </div>
      <p className="text-sm font-medium text-gray-400">{t("library.no_books_found")}</p>
    </div>
  );
}

interface BookModalProps {
  t: TFunction;
  actions: ReturnType<typeof useBookActions>;
  form: ReturnType<typeof useBookDialog>;
}

function BookModal({ t, actions, form }: BookModalProps) {
  if (!actions.showModal) {
    return null;
  }
  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <form
        onSubmit={form.handleSubmit((formData) => submitBookForm(t, actions, formData))}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
      >
        <BookModalHeader t={t} actions={actions} />
        <BookFormFields t={t} register={form.register} errors={form.formState.errors} />
        <BookModalFooter t={t} actions={actions} />
      </form>
    </div>
  );
}

async function submitBookForm(
  t: TFunction,
  actions: ReturnType<typeof useBookActions>,
  formData: BookFormData,
) {
  const payload = normalizeBookPayload(formData);
  try {
    if (actions.editingBook) {
      await actions.updateBook.mutateAsync({ id: actions.editingBook.id, ...payload });
      toast.success(t("library.book_updated"));
    } else {
      await actions.createBook.mutateAsync(payload);
      toast.success(t("library.book_added"));
    }
    actions.setShowModal(false);
    actions.setEditingBook(null);
  } catch (error) {
    toast.error(
      error instanceof Error
        ? errorMessage(error, t("library.book_save_error", "Failed to save book"))
        : t("library.book_save_error", "Failed to save book"),
    );
  }
}

function BookModalHeader({
  t,
  actions,
}: {
  t: TFunction;
  actions: ReturnType<typeof useBookActions>;
}) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">
        {actions.editingBook ? t("library.edit_book") : t("library.add_book")}
      </h3>
      <button
        type="button"
        onClick={() => actions.setShowModal(false)}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

interface BookFormFieldsProps {
  t: TFunction;
  register: UseFormRegister<BookFormData>;
  errors: FieldErrors<BookFormData>;
}

function BookFormFields({ t, register, errors }: BookFormFieldsProps) {
  return (
    <div className="p-5 space-y-4">
      <BookTextField t={t} field={BOOK_FIELDS.title} register={register} errors={errors} />
      <BookTextField t={t} field={BOOK_FIELDS.author} register={register} errors={errors} />
      <div className="grid grid-cols-2 gap-4">
        <BookTextField t={t} field={BOOK_FIELDS.isbn} register={register} errors={errors} />
        <CategoryField t={t} register={register} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <BookTextField t={t} field={BOOK_FIELDS.publisher} register={register} errors={errors} />
        <BookTextField t={t} field={BOOK_FIELDS.year} register={register} errors={errors} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <BookTextField t={t} field={BOOK_FIELDS.copies} register={register} errors={errors} />
        <BookTextField t={t} field={BOOK_FIELDS.location} register={register} errors={errors} />
      </div>
    </div>
  );
}

function BookTextField({
  t,
  field,
  register,
  errors,
}: BookFormFieldsProps & { field: BookFieldConfig }) {
  const error = errors[field.name];
  return (
    <div>
      <label htmlFor={field.id} className="block text-xs font-medium text-gray-600 mb-1">
        {t(field.labelKey)} {field.required ? "*" : ""}
      </label>
      <input
        id={field.id}
        {...register(field.name)}
        type={field.type ?? "text"}
        min={field.min}
        placeholder={field.placeholderKey ? t(field.placeholderKey) : undefined}
        className={`w-full px-3 py-2 border rounded-xl text-sm ${
          error ? "border-red-500" : "border-gray-200"
        }`}
      />
      {error?.message && <p className="text-xs text-red-500 mt-1">{error.message}</p>}
    </div>
  );
}

function CategoryField({ t, register }: { t: TFunction; register: UseFormRegister<BookFormData> }) {
  return (
    <div>
      <label
        htmlFor="library-book-category"
        className="block text-xs font-medium text-gray-600 mb-1"
      >
        {t("library.category")}
      </label>
      <select
        id="library-book-category"
        {...register("category")}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {CATEGORY_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.labelKey)}
          </option>
        ))}
      </select>
    </div>
  );
}

function BookModalFooter({
  t,
  actions,
}: {
  t: TFunction;
  actions: ReturnType<typeof useBookActions>;
}) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={() => actions.setShowModal(false)}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
      >
        {t("common.cancel")}
      </button>
      <button
        type="submit"
        disabled={actions.createBook.isPending || actions.updateBook.isPending}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {actions.editingBook ? t("common.update") : t("common.add")}
      </button>
    </div>
  );
}

function DeleteBookConfirmation({
  t,
  actions,
}: {
  t: TFunction;
  actions: ReturnType<typeof useBookActions>;
}) {
  const { deleteBook } = actions;
  return (
    <ConfirmModal
      isOpen={Boolean(actions.deleteTarget)}
      title={t("library.delete_book_title")}
      message={t("library.delete_book_message")}
      onConfirm={() => confirmBookDelete(t, actions)}
      onCancel={() => actions.setDeleteTarget(null)}
      loading={deleteBook.isPending}
    />
  );
}

async function confirmBookDelete(t: TFunction, actions: ReturnType<typeof useBookActions>) {
  if (!actions.deleteTarget) {
    return;
  }
  try {
    await actions.deleteBook.mutateAsync(actions.deleteTarget);
    toast.success(t("library.book_deleted"));
  } catch (error) {
    toast.error(
      error instanceof Error
        ? errorMessage(error, t("library.book_delete_error", "Failed to delete book"))
        : t("library.book_delete_error", "Failed to delete book"),
    );
  } finally {
    actions.setDeleteTarget(null);
  }
}
