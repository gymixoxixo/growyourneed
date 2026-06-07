import { zodResolver } from "@hookform/resolvers/zod";
import {
  BookOpen,
  Edit2,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateBook,
  useDeleteBook,
  useLibraryBooks,
  useUpdateBook,
  type LibraryBook,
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

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

export default function Books() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [editingBook, setEditingBook] = useState<LibraryBook | null>(null);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const bookFilters = {
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(filterCat !== "all" ? { category: filterCat } : {}),
  };
  const { data: books, isLoading, isError, refetch } = useLibraryBooks(bookFilters);
  const {
    data: categoryBooks,
    isError: isCategoryError,
    refetch: refetchCategories,
  } = useLibraryBooks();
  const createBook = useCreateBook();
  const updateBook = useUpdateBook();
  const deleteBook = useDeleteBook();

  const categories = [
    ...new Set(
      (categoryBooks ?? [])
        .map((book) => book.category)
        .filter((category): category is string => Boolean(category)),
    ),
  ];
  const filtered = books ?? [];

  const handleSubmit = async (formData: BookFormData) => {
    const payload = {
      ...formData,
      isbn: formData.isbn || undefined,
      publisher: formData.publisher || undefined,
      year_published: formData.year_published || undefined,
      location: formData.location || undefined,
    };
    try {
      if (editingBook) {
        await updateBook.mutateAsync({ id: editingBook.id, ...payload });
        toast.success(t("library.book_updated"));
      } else {
        await createBook.mutateAsync(payload);
        toast.success(t("library.book_added"));
      }
      setShowModal(false);
      setEditingBook(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? errorMessage(err, t("library.book_save_error", "Failed to save book"))
          : t("library.book_save_error", "Failed to save book"),
      );
    }
  };

  const {
    register,
    handleSubmit: rhfHandleSubmit,
    reset,
    formState: { errors },
  } = useForm<BookFormData>({
    resolver: zodResolver(bookFormSchema),
    defaultValues: {
      title: "",
      author: "",
      isbn: "",
      category: "general",
      publisher: "",
      total_copies: 1,
      location: "",
    },
  });

  useEffect(() => {
    if (showModal) {
      reset(
        editingBook
          ? {
              title: editingBook.title,
              author: editingBook.author || "",
              isbn: editingBook.isbn || "",
              category: editingBook.category || "general",
              publisher: editingBook.publisher || "",
              year_published: editingBook.year_published || undefined,
              total_copies: editingBook.total_copies || 1,
              location: editingBook.location || "",
            }
          : {
              title: "",
              author: "",
              isbn: "",
              category: "general",
              publisher: "",
              total_copies: 1,
              location: "",
            },
      );
    }
  }, [showModal, editingBook, reset]);

  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmBookDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteBook.mutateAsync(deleteTarget);
      toast.success(t("library.book_deleted"));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? errorMessage(
              err,
              t("library.book_delete_error", "Failed to delete book"),
            )
          : t("library.book_delete_error", "Failed to delete book"),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError || isCategoryError) {
    return (
      <ErrorState
        message={t("library.books_load_error", "Failed to load library books.")}
        onRetry={() => {
          void refetch();
          void refetchCategories();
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
          {t("library.book_catalog")}
        </h2>
        <button
          onClick={() => {
            setEditingBook(null);
            setShowModal(true);
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("library.add_book")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("library.search_books")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("library.all_categories")}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((book) => (
            <div
              key={book.id}
              className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl p-5 hover:shadow-lg transition-all duration-300 flex flex-col group relative overflow-hidden"
            >
              <div className="absolute top-0 inset-e-0 w-20 h-20 bg-indigo-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-indigo-100 transition-colors duration-500" />
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-900 text-sm truncate">
                    {book.title}
                  </h3>
                  <p className="text-xs text-gray-500">{book.author}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 text-purple-700 capitalize">
                  {book.category}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium ${book.available_copies > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                >
                  {book.available_copies}/{book.total_copies}{" "}
                  {t("library.available")}
                </span>
              </div>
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
              <div className="flex items-center justify-end gap-1 pt-2 border-t border-gray-50">
                <button
                  onClick={() => {
                    setEditingBook(book);
                    setShowModal(true);
                  }}
                  className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                </button>
                <button
                  onClick={() => handleDelete(book.id)}
                  className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                </button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full flex flex-col items-center gap-3 py-16">
              <div className="p-3 bg-gray-50 rounded-2xl">
                <BookOpen className="w-8 h-8 text-gray-300" />
              </div>
              <p className="text-sm font-medium text-gray-400">
                {t("library.no_books_found")}
              </p>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={rhfHandleSubmit(handleSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingBook ? t("library.edit_book") : t("library.add_book")}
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
                  {t("library.title")} *
                </label>
                <input
                  {...register("title")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.title ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.title && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.title.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("library.author")} *
                </label>
                <input
                  {...register("author")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.author ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.author && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.author.message}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.isbn")}
                  </label>
                  <input
                    {...register("isbn")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.category")}
                  </label>
                  <select
                    {...register("category")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="general">{t("library.cat_general")}</option>
                    <option value="fiction">{t("library.cat_fiction")}</option>
                    <option value="non-fiction">
                      {t("library.cat_non_fiction")}
                    </option>
                    <option value="science">{t("library.cat_science")}</option>
                    <option value="mathematics">
                      {t("library.cat_mathematics")}
                    </option>
                    <option value="history">{t("library.cat_history")}</option>
                    <option value="literature">
                      {t("library.cat_literature")}
                    </option>
                    <option value="reference">
                      {t("library.cat_reference")}
                    </option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.publisher")}
                  </label>
                  <input
                    {...register("publisher")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.year")}
                  </label>
                  <input
                    {...register("year_published")}
                    type="number"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.total_copies")}
                  </label>
                  <input
                    {...register("total_copies")}
                    type="number"
                    min="1"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.total_copies ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.total_copies && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.total_copies.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("library.location")}
                  </label>
                  <input
                    {...register("location")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    placeholder={t("library.location_placeholder")}
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={createBook.isPending || updateBook.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editingBook ? t("common.update") : t("common.add")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("library.delete_book_title")}
        message={t("library.delete_book_message")}
        onConfirm={confirmBookDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteBook.isPending}
      />
    </motion.div>
  );
}
