import { type Response, Router } from "express";
import type {
  IndividualKnowledgeVaultData,
  IndividualKnowledgeVaultDocument,
  IndividualKnowledgeVaultEntity,
  IndividualKnowledgeVaultOverview,
  IndividualKnowledgeVaultSearch,
  IndividualKnowledgeVaultTrainingJob,
  IndividualKnowledgeVaultTrainingSource,
} from "../../../shared/individual";
import { qAll, qGet } from "../../db-query";
import type { AuthRequest } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";

interface CountRow {
  count: number | string;
}

type NumericRowValue = number | string | null;

type KnowledgeVaultDocumentRow = Omit<
  IndividualKnowledgeVaultDocument,
  "chunk_count" | "embedded_chunks"
> & {
  chunk_count: NumericRowValue;
  embedded_chunks: NumericRowValue;
};

type KnowledgeVaultTrainingSourceRow = Omit<
  IndividualKnowledgeVaultTrainingSource,
  "chunk_count" | "embedded"
> & {
  chunk_count: NumericRowValue;
  embedded: NumericRowValue;
};

type KnowledgeVaultTrainingJobRow = Omit<
  IndividualKnowledgeVaultTrainingJob,
  "total_docs" | "processed_docs" | "total_chunks" | "embedded_chunks"
> & {
  total_docs: NumericRowValue;
  processed_docs: NumericRowValue;
  total_chunks: NumericRowValue;
  embedded_chunks: NumericRowValue;
};

type KnowledgeVaultEntityRow = Omit<IndividualKnowledgeVaultEntity, "mentions"> & {
  mentions: NumericRowValue;
};

type KnowledgeVaultSearchRow = Omit<
  IndividualKnowledgeVaultSearch,
  "results_count" | "top_score" | "response_time_ms"
> & {
  results_count: NumericRowValue;
  top_score: NumericRowValue;
  response_time_ms: NumericRowValue;
};

type SqlParam = string | number | null;

const router = Router();

const toFiniteNumber = (value: NumericRowValue | undefined) => {
  if (value == null) {
    return 0;
  }

  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const getCount = async (sql: string, params: SqlParam[]) => {
  const row = await qGet<CountRow>(sql, params);
  return toFiniteNumber(row?.count);
};

const mapDocumentRow = (row: KnowledgeVaultDocumentRow): IndividualKnowledgeVaultDocument => ({
  ...row,
  chunk_count: toFiniteNumber(row.chunk_count),
  embedded_chunks: toFiniteNumber(row.embedded_chunks),
});

const mapTrainingSourceRow = (
  row: KnowledgeVaultTrainingSourceRow,
): IndividualKnowledgeVaultTrainingSource => ({
  ...row,
  chunk_count: toFiniteNumber(row.chunk_count),
  embedded: toFiniteNumber(row.embedded),
});

const mapTrainingJobRow = (
  row: KnowledgeVaultTrainingJobRow,
): IndividualKnowledgeVaultTrainingJob => ({
  ...row,
  total_docs: toFiniteNumber(row.total_docs),
  processed_docs: toFiniteNumber(row.processed_docs),
  total_chunks: toFiniteNumber(row.total_chunks),
  embedded_chunks: toFiniteNumber(row.embedded_chunks),
});

const mapEntityRow = (row: KnowledgeVaultEntityRow): IndividualKnowledgeVaultEntity => ({
  ...row,
  mentions: toFiniteNumber(row.mentions),
});

const mapSearchRow = (row: KnowledgeVaultSearchRow): IndividualKnowledgeVaultSearch => ({
  ...row,
  results_count: toFiniteNumber(row.results_count),
  top_score: row.top_score == null ? null : toFiniteNumber(row.top_score),
  response_time_ms: row.response_time_ms == null ? null : toFiniteNumber(row.response_time_ms),
});

type DocumentOverviewCounts = Pick<
  IndividualKnowledgeVaultOverview,
  "documents_total" | "knowledge_documents" | "chunks_total" | "embedded_chunks" | "summaries_total"
>;

type TrainingOverviewCounts = Pick<
  IndividualKnowledgeVaultOverview,
  | "training_sources_total"
  | "training_sources_embedded"
  | "training_jobs_total"
  | "training_jobs_processing"
>;

type GraphOverviewCounts = Pick<
  IndividualKnowledgeVaultOverview,
  "entities_total" | "relations_total" | "searches_total"
>;

const overviewCountSql = {
  documentsTotal: `SELECT COUNT(*) AS count
       FROM documents
       WHERE individual_account_id = ?`,
  knowledgeDocuments: `SELECT COUNT(*) AS count
       FROM documents
       WHERE individual_account_id = ?
         AND type IN ('knowledge', 'training_text', 'qa_pair')`,
  chunksTotal: `SELECT COUNT(*) AS count
       FROM document_chunks
       WHERE individual_account_id = ?`,
  embeddedChunks: `SELECT COUNT(*) AS count
       FROM document_chunks
       WHERE individual_account_id = ?
         AND embedding IS NOT NULL
         AND embedding <> ''`,
  summariesTotal: `SELECT COUNT(*) AS count
       FROM document_summaries
       WHERE individual_account_id = ?`,
  trainingSourcesTotal: `SELECT COUNT(*) AS count
       FROM training_sources
       WHERE individual_account_id = ?`,
  trainingSourcesEmbedded: `SELECT COUNT(*) AS count
       FROM training_sources
       WHERE individual_account_id = ?
         AND embedded = 1`,
  trainingJobsTotal: `SELECT COUNT(*) AS count
       FROM training_jobs
       WHERE individual_account_id = ?`,
  trainingJobsProcessing: `SELECT COUNT(*) AS count
       FROM training_jobs
       WHERE individual_account_id = ?
         AND status IN ('pending', 'processing')`,
  entitiesTotal: `SELECT COUNT(*) AS count
       FROM knowledge_entities
       WHERE individual_account_id = ?`,
  relationsTotal: `SELECT COUNT(*) AS count
       FROM entity_relations
       WHERE individual_account_id = ?`,
  searchesTotal: `SELECT COUNT(*) AS count
       FROM search_analytics
       WHERE individual_account_id = ?`,
};

const readDocumentOverviewCounts = async (accountId: string): Promise<DocumentOverviewCounts> => {
  const [documentsTotal, knowledgeDocuments, chunksTotal, embeddedChunks, summariesTotal] =
    await Promise.all([
      getCount(overviewCountSql.documentsTotal, [accountId]),
      getCount(overviewCountSql.knowledgeDocuments, [accountId]),
      getCount(overviewCountSql.chunksTotal, [accountId]),
      getCount(overviewCountSql.embeddedChunks, [accountId]),
      getCount(overviewCountSql.summariesTotal, [accountId]),
    ]);

  return {
    documents_total: documentsTotal,
    knowledge_documents: knowledgeDocuments,
    chunks_total: chunksTotal,
    embedded_chunks: embeddedChunks,
    summaries_total: summariesTotal,
  };
};

const readTrainingOverviewCounts = async (accountId: string): Promise<TrainingOverviewCounts> => {
  const [sourcesTotal, sourcesEmbedded, jobsTotal, jobsProcessing] = await Promise.all([
    getCount(overviewCountSql.trainingSourcesTotal, [accountId]),
    getCount(overviewCountSql.trainingSourcesEmbedded, [accountId]),
    getCount(overviewCountSql.trainingJobsTotal, [accountId]),
    getCount(overviewCountSql.trainingJobsProcessing, [accountId]),
  ]);

  return {
    training_sources_total: sourcesTotal,
    training_sources_embedded: sourcesEmbedded,
    training_jobs_total: jobsTotal,
    training_jobs_processing: jobsProcessing,
  };
};

const readGraphOverviewCounts = async (accountId: string): Promise<GraphOverviewCounts> => {
  const [entitiesTotal, relationsTotal, searchesTotal] = await Promise.all([
    getCount(overviewCountSql.entitiesTotal, [accountId]),
    getCount(overviewCountSql.relationsTotal, [accountId]),
    getCount(overviewCountSql.searchesTotal, [accountId]),
  ]);

  return {
    entities_total: entitiesTotal,
    relations_total: relationsTotal,
    searches_total: searchesTotal,
  };
};

const readOverview = async (accountId: string): Promise<IndividualKnowledgeVaultOverview> => {
  const [documentCounts, trainingCounts, graphCounts] = await Promise.all([
    readDocumentOverviewCounts(accountId),
    readTrainingOverviewCounts(accountId),
    readGraphOverviewCounts(accountId),
  ]);
  const { chunks_total: chunksTotal, embedded_chunks: embeddedChunks } = documentCounts;

  return {
    ...documentCounts,
    ...trainingCounts,
    ...graphCounts,
    embedding_coverage: chunksTotal > 0 ? Math.round((embeddedChunks / chunksTotal) * 100) : 0,
  };
};

const readDocuments = async (accountId: string) => {
  const rows = await qAll<KnowledgeVaultDocumentRow>(
    `SELECT
         d.id,
         d.title,
         d.type,
         d.status,
         COALESCE(chunk_stats.chunk_count, COALESCE(d.chunk_count, 0)) AS chunk_count,
         COALESCE(chunk_stats.embedded_chunks, 0) AS embedded_chunks,
         ds.id AS summary_id,
         ds.summary,
         ds.key_topics,
         ds.created_at AS summary_created_at,
         d.created_at,
         d.updated_at
       FROM documents d
       LEFT JOIN document_summaries ds
         ON ds.document_id = d.id
        AND ds.individual_account_id = d.individual_account_id
       LEFT JOIN (
         SELECT
           document_id,
           individual_account_id,
           COUNT(*) AS chunk_count,
           SUM(CASE WHEN embedding IS NOT NULL AND embedding <> '' THEN 1 ELSE 0 END) AS embedded_chunks
         FROM document_chunks
         WHERE individual_account_id = ?
         GROUP BY document_id, individual_account_id
       ) chunk_stats
         ON chunk_stats.document_id = d.id
        AND chunk_stats.individual_account_id = d.individual_account_id
       WHERE d.individual_account_id = ?
       ORDER BY d.updated_at DESC
       LIMIT 12`,
    [accountId, accountId],
  );
  return rows.map(mapDocumentRow);
};

const readTrainingSources = async (accountId: string) => {
  const rows = await qAll<KnowledgeVaultTrainingSourceRow>(
    `SELECT
         id,
         source_type,
         title,
         status,
         chunk_count,
         embedded,
         created_at,
         updated_at
       FROM training_sources
       WHERE individual_account_id = ?
       ORDER BY updated_at DESC
       LIMIT 8`,
    [accountId],
  );
  return rows.map(mapTrainingSourceRow);
};

const readTrainingJobs = async (accountId: string) => {
  const rows = await qAll<KnowledgeVaultTrainingJobRow>(
    `SELECT
         id,
         status,
         total_docs,
         processed_docs,
         total_chunks,
         embedded_chunks,
         error_message,
         model_name,
         created_at,
         completed_at
       FROM training_jobs
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT 5`,
    [accountId],
  );
  return rows.map(mapTrainingJobRow);
};

const readEntities = async (accountId: string) => {
  const rows = await qAll<KnowledgeVaultEntityRow>(
    `SELECT
         id,
         name,
         entity_type,
         description,
         mentions,
         created_at
       FROM knowledge_entities
       WHERE individual_account_id = ?
       ORDER BY mentions DESC, created_at DESC
       LIMIT 12`,
    [accountId],
  );
  return rows.map(mapEntityRow);
};

const readRecentSearches = async (accountId: string) => {
  const rows = await qAll<KnowledgeVaultSearchRow>(
    `SELECT
         id,
         query,
         results_count,
         top_score,
         search_method,
         response_time_ms,
         created_at
       FROM search_analytics
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT 8`,
    [accountId],
  );
  return rows.map(mapSearchRow);
};

router.get(
  "/knowledge-vault",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = await getIndividualAccountById(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const [overview, documents, trainingSources, trainingJobs, entities, recentSearches] =
      await Promise.all([
        readOverview(accountId),
        readDocuments(accountId),
        readTrainingSources(accountId),
        readTrainingJobs(accountId),
        readEntities(accountId),
        readRecentSearches(accountId),
      ]);

    const data: IndividualKnowledgeVaultData = {
      generated_at: new Date().toISOString(),
      overview,
      documents,
      training_sources: trainingSources,
      training_jobs: trainingJobs,
      entities,
      recent_searches: recentSearches,
    };

    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
