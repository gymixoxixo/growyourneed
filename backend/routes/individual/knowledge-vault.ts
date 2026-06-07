import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";
import type {
  IndividualKnowledgeVaultData,
  IndividualKnowledgeVaultDocument,
  IndividualKnowledgeVaultEntity,
  IndividualKnowledgeVaultSearch,
  IndividualKnowledgeVaultTrainingJob,
  IndividualKnowledgeVaultTrainingSource,
} from "../../../shared/individual";

interface CountRow {
  count: number;
}

type SqlParam = string | number | null;

const router = Router();

const getCount = (sql: string, params: SqlParam[]) =>
  (
    db.prepare(sql).get(...params) as CountRow | undefined
  )?.count ?? 0;

const readOverview = (accountId: string) => {
  const documentsTotal = getCount(
    `SELECT COUNT(*) AS count
     FROM documents
     WHERE individual_account_id = ?`,
    [accountId],
  );
  const knowledgeDocuments = getCount(
    `SELECT COUNT(*) AS count
     FROM documents
     WHERE individual_account_id = ?
       AND type IN ('knowledge', 'training_text', 'qa_pair')`,
    [accountId],
  );
  const chunksTotal = getCount(
    `SELECT COUNT(*) AS count
     FROM document_chunks
     WHERE individual_account_id = ?`,
    [accountId],
  );
  const embeddedChunks = getCount(
    `SELECT COUNT(*) AS count
     FROM document_chunks
     WHERE individual_account_id = ?
       AND embedding IS NOT NULL
       AND embedding <> ''`,
    [accountId],
  );
  const trainingSourcesTotal = getCount(
    `SELECT COUNT(*) AS count
     FROM training_sources
     WHERE individual_account_id = ?`,
    [accountId],
  );

  return {
    documents_total: documentsTotal,
    knowledge_documents: knowledgeDocuments,
    chunks_total: chunksTotal,
    embedded_chunks: embeddedChunks,
    embedding_coverage:
      chunksTotal > 0 ? Math.round((embeddedChunks / chunksTotal) * 100) : 0,
    summaries_total: getCount(
      `SELECT COUNT(*) AS count
       FROM document_summaries
       WHERE individual_account_id = ?`,
      [accountId],
    ),
    training_sources_total: trainingSourcesTotal,
    training_sources_embedded: getCount(
      `SELECT COUNT(*) AS count
       FROM training_sources
       WHERE individual_account_id = ?
         AND embedded = 1`,
      [accountId],
    ),
    training_jobs_total: getCount(
      `SELECT COUNT(*) AS count
       FROM training_jobs
       WHERE individual_account_id = ?`,
      [accountId],
    ),
    training_jobs_processing: getCount(
      `SELECT COUNT(*) AS count
       FROM training_jobs
       WHERE individual_account_id = ?
         AND status IN ('pending', 'processing')`,
      [accountId],
    ),
    entities_total: getCount(
      `SELECT COUNT(*) AS count
       FROM knowledge_entities
       WHERE individual_account_id = ?`,
      [accountId],
    ),
    relations_total: getCount(
      `SELECT COUNT(*) AS count
       FROM entity_relations
       WHERE individual_account_id = ?`,
      [accountId],
    ),
    searches_total: getCount(
      `SELECT COUNT(*) AS count
       FROM search_analytics
       WHERE individual_account_id = ?`,
      [accountId],
    ),
  };
};

const readDocuments = (accountId: string) =>
  db
    .prepare(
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
    )
    .all(accountId, accountId) as IndividualKnowledgeVaultDocument[];

const readTrainingSources = (accountId: string) =>
  db
    .prepare(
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
    )
    .all(accountId) as IndividualKnowledgeVaultTrainingSource[];

const readTrainingJobs = (accountId: string) =>
  db
    .prepare(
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
    )
    .all(accountId) as IndividualKnowledgeVaultTrainingJob[];

const readEntities = (accountId: string) =>
  db
    .prepare(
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
    )
    .all(accountId) as IndividualKnowledgeVaultEntity[];

const readRecentSearches = (accountId: string) =>
  db
    .prepare(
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
    )
    .all(accountId) as IndividualKnowledgeVaultSearch[];

router.get(
  "/knowledge-vault",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = getIndividualAccountById(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const data: IndividualKnowledgeVaultData = {
      generated_at: new Date().toISOString(),
      overview: readOverview(accountId),
      documents: readDocuments(accountId),
      training_sources: readTrainingSources(accountId),
      training_jobs: readTrainingJobs(accountId),
      entities: readEntities(accountId),
      recent_searches: readRecentSearches(accountId),
    };

    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
