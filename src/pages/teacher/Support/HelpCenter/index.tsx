import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Headphones,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import {
  useTeacherHelpArticle,
  useTeacherHelpArticles,
  useTeacherHelpCategories,
} from "../../../../hooks/teacher/useTeacherHelp";
import { teacherHelpArticleQueryMaxLength } from "../../../../../shared/teacher-help";

function HelpArticleDetail({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const {
    data: article,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherHelpArticle(slug);

  if (isLoading) {
    return (
      <div className="space-y-2">
        <div className="h-3 w-full animate-pulse rounded bg-gray-100" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-gray-100" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
      </div>
    );
  }

  if (isError || !article) {
    return (
      <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-4">
        <p className="text-xs font-bold text-amber-900">
          {t(
            "teacher.support.help.detail_error",
            "This help article could not be loaded.",
          )}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-amber-800 shadow-sm hover:bg-amber-100 disabled:opacity-60"
        >
          {isFetching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {t("common.retry", "Retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="prose prose-sm max-w-none text-gray-600">
      <ReactMarkdown>{article.body_markdown}</ReactMarkdown>
    </div>
  );
}

export default function HelpCenter() {
  const { t } = useTranslation();
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>();
  const { data: categories = [] } = useTeacherHelpCategories();
  const {
    data: articles = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useTeacherHelpArticles({
    q: query || undefined,
    category,
  });

  useEffect(() => {
    if (openSlug && !articles.some((article) => article.slug === openSlug)) {
      setOpenSlug(null);
    }
  }, [articles, openSlug]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 shadow-sm">
            <Headphones className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("teacher.support.help.title", "Help Center")}
            </h1>
            <p className="text-sm text-gray-500">
              {t(
                "teacher.support.help.subtitle",
                "Published guidance for teacher workflows",
              )}
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setQuery(search.trim());
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <label htmlFor="teacher-help-search" className="sr-only">
              {t("teacher.support.help.search_label", "Search help articles")}
            </label>
            <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              id="teacher-help-search"
              type="search"
              value={search}
              maxLength={teacherHelpArticleQueryMaxLength}
              onChange={(event) => setSearch(event.target.value)}
              aria-label={t(
                "teacher.support.help.search_label",
                "Search help articles",
              )}
              className="w-full rounded-xl border border-gray-200 py-2.5 pe-4 ps-9 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            {t("common.search", "Search")}
          </button>
        </form>

        {categories.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory(undefined)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                !category
                  ? "bg-indigo-600 text-white"
                  : "border border-gray-100 bg-white text-gray-500 hover:bg-gray-50"
              }`}
            >
              {t("teacher.support.help.all_categories", "All")}
            </button>
            {categories.map((item) => (
              <button
                key={item.category}
                type="button"
                onClick={() => setCategory(item.category)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize transition-colors ${
                  category === item.category
                    ? "bg-indigo-600 text-white"
                    : "border border-gray-100 bg-white text-gray-500 hover:bg-gray-50"
                }`}
              >
                {t(
                  "teacher.support.help.category_count",
                  "{{category}} ({{count}})",
                  {
                    category: item.category,
                    count: item.article_count,
                  },
                )}
              </button>
            ))}
          </div>
        ) : null}

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="animate-pulse rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="h-4 w-2/3 rounded bg-gray-200" />
                <div className="mt-3 h-3 w-full rounded bg-gray-100" />
                <div className="mt-2 h-3 w-4/5 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-red-100 bg-white p-10 text-center shadow-sm">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-300" />
            <p className="text-sm font-semibold text-gray-700">
              {t(
                "teacher.support.help.load_error",
                "Help articles could not be loaded.",
              )}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              {isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              {isFetching
                ? t("common.retrying", "Retrying...")
                : t("common.retry", "Retry")}
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center shadow-sm">
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-gray-200" />
            <p className="text-sm font-semibold text-gray-600">
              {t(
                "teacher.support.help.empty",
                "No help articles are published for teachers yet.",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {articles.map((article) => {
              const isOpen = openSlug === article.slug;

              return (
                <article
                  key={article.id}
                  className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setOpenSlug(isOpen ? null : article.slug)}
                    aria-expanded={isOpen}
                    className="flex w-full items-start justify-between gap-4 px-5 py-4 text-start transition-colors hover:bg-gray-50"
                  >
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                          {article.category}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(article.updated_at).toLocaleDateString()}
                        </span>
                      </div>
                      <h2 className="text-sm font-bold text-gray-900">
                        {article.title}
                      </h2>
                      {article.summary ? (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">
                          {article.summary}
                        </p>
                      ) : null}
                    </div>
                    {isOpen ? (
                      <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-gray-400" />
                    ) : (
                      <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-gray-400" />
                    )}
                  </button>
                  {isOpen ? (
                    <div className="border-t border-gray-50 px-5 py-4">
                      <HelpArticleDetail slug={article.slug} />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}
