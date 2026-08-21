/**
 * Vector Engine v2 — Advanced RAG pipeline with hybrid search, reranking,
 * query expansion, adaptive chunking, entity extraction, and confidence scoring.
 *
 * Uses Ollama /api/embed for embeddings and /api/generate for AI-powered
 * extraction tasks. Zero external vector-DB deps — pure SQLite + JS math.
 *
 * Production hardening: timeouts, concurrency control, circuit breaker,
 * embedding cache, retry logic, configurable constants.
 */
import { v4 as uuidv4 } from "uuid";
import config from "../config";
import { knex, qAll, qGet, qRun } from "../db-query";
import type {
  AvgRow,
  ChunkMetadata,
  CountCRow,
  DocumentChunkRow,
  TrainingJobRow,
} from "../types/db-rows";
import logger from "./logger";

// ── Configurable Constants ──────────────────────────

const CHUNK_SIZE = parseInt(process.env.VE_CHUNK_SIZE || "512", 10);
const CHUNK_OVERLAP = parseInt(process.env.VE_CHUNK_OVERLAP || "64", 10);
const EMBED_MODEL = config.ollamaModel;
const EMBED_BATCH_SIZE = parseInt(process.env.VE_EMBED_BATCH_SIZE || "10", 10);
const TOP_K = parseInt(process.env.VE_TOP_K || "5", 10);
const SIMILARITY_THRESHOLD = parseFloat(process.env.VE_SIMILARITY_THRESHOLD || "0.25");
const BM25_K1 = 1.2;
const BM25_B = 0.75;
const HYBRID_VECTOR_WEIGHT = 0.65;
const HYBRID_KEYWORD_WEIGHT = 0.35;
const RERANK_BOOST_EXACT = 0.15;
const RERANK_BOOST_TITLE = 0.1;
const RERANK_PENALTY_SHORT = 0.05;

const TRAINING_JOB_COLUMNS =
  "id, school_id, individual_account_id, started_by, status, error_message, total_docs, processed_docs, total_chunks, embedded_chunks, model_name, created_at, completed_at";

// ── Timeout & Resilience Config ─────────────────────

const OLLAMA_TIMEOUT_MS = parseInt(process.env.VE_OLLAMA_TIMEOUT || "15000", 10);
const OLLAMA_GENERATE_TIMEOUT_MS = parseInt(process.env.VE_OLLAMA_GENERATE_TIMEOUT || "20000", 10);
const MAX_CONCURRENT_OLLAMA = parseInt(process.env.VE_MAX_CONCURRENT || "3", 10);
const MAX_RETRY_ATTEMPTS = 1;
const RETRY_BASE_DELAY_MS = 300;

// ── Concurrency Semaphore ───────────────────────────

let activeCalls = 0;
const waitQueue: Array<() => void> = [];

async function acquireSemaphore(): Promise<void> {
  if (activeCalls < MAX_CONCURRENT_OLLAMA) {
    activeCalls++;
    return;
  }
  return new Promise<void>((resolve) => {
    waitQueue.push(() => {
      activeCalls++;
      resolve();
    });
  });
}

function releaseSemaphore(): void {
  activeCalls--;
  const next = waitQueue.shift();
  if (next) next();
}

// ── Circuit Breaker ─────────────────────────────────

const circuitBreaker = {
  failures: 0,
  lastFailure: 0,
  threshold: 5, // open after 5 consecutive failures
  resetTimeout: 30_000, // try again after 30s

  isOpen(): boolean {
    if (this.failures < this.threshold) return false;
    if (Date.now() - this.lastFailure > this.resetTimeout) {
      this.failures = 0; // half-open → reset
      return false;
    }
    return true;
  },
  recordSuccess(): void {
    this.failures = 0;
  },
  recordFailure(): void {
    this.failures++;
    this.lastFailure = Date.now();
  },
};

// ── Embedding Cache (content hash → vector) ─────────

const embeddingCache = new Map<string, number[]>();
const CACHE_MAX_SIZE = 500;

type OwnerColumn = "school_id" | "individual_account_id";

interface OwnerScope {
  ownerId: string;
  ownerColumn: OwnerColumn;
  schoolId: string | null;
  individualAccountId: string | null;
}

async function resolveOwnerScope(ownerId: string): Promise<OwnerScope> {
  const individualAccount = await qGet<{ id: string }>(
    "SELECT id FROM individual_accounts WHERE id = ?",
    [ownerId],
  );
  const isIndividualOwner = Boolean(individualAccount);
  return {
    ownerId,
    ownerColumn: isIndividualOwner ? "individual_account_id" : "school_id",
    schoolId: isIndividualOwner ? null : ownerId,
    individualAccountId: isIndividualOwner ? ownerId : null,
  };
}

async function ownerClause(ownerId: string, alias?: string) {
  const resolved = await resolveOwnerScope(ownerId);
  const column = alias ? `${alias}.${resolved.ownerColumn}` : resolved.ownerColumn;
  return {
    ...resolved,
    clause: `${column} = ?`,
    params: [resolved.ownerId] as [string],
  };
}

type ResolvedOwnerClause = Awaited<ReturnType<typeof ownerClause>>;

function parseChunkMetadata(metadata: string | null | undefined, context: string): ChunkMetadata {
  if (!metadata) {
    return {};
  }

  try {
    return JSON.parse(metadata) as ChunkMetadata;
  } catch (error) {
    logger.debug("Malformed chunk metadata ignored", {
      context,
      error: error instanceof Error ? error.message : String(error),
    });
    return {};
  }
}

function hashText(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    const chr = text.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0;
  }
  return hash.toString(36);
}

// ── Fetch with timeout helper ───────────────────────

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/** Ollama fetch with semaphore + circuit breaker + retry */
async function ollamaFetch(
  url: string,
  body: object,
  timeoutMs = OLLAMA_TIMEOUT_MS,
): Promise<Response> {
  if (circuitBreaker.isOpen()) {
    throw new Error("Ollama circuit breaker is OPEN — too many recent failures");
  }
  await acquireSemaphore();
  try {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
      try {
        const res = await fetchWithTimeout(
          url,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
          timeoutMs,
        );
        circuitBreaker.recordSuccess();
        return res;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt < MAX_RETRY_ATTEMPTS) {
          const delay = RETRY_BASE_DELAY_MS * 2 ** attempt;
          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }
    circuitBreaker.recordFailure();
    throw lastError || new Error("Ollama request failed after retries");
  } finally {
    releaseSemaphore();
  }
}

// ── Adaptive Smart Chunking ─────────────────────────

/** Basic word-count chunking with overlap */
export function chunkText(text: string, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length <= chunkSize) return [words.join(" ")];

  const chunks: string[] = [];
  let start = 0;
  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length);
    chunks.push(words.slice(start, end).join(" "));
    if (end >= words.length) break;
    start += chunkSize - overlap;
  }
  return chunks;
}

/**
 * Adaptive chunking — respects document structure (headers, paragraphs, lists).
 * Produces semantically coherent chunks instead of fixed-window splits.
 */
export function smartChunkText(text: string, maxChunkSize = CHUNK_SIZE): string[] {
  // Split by structural boundaries
  const sections = text.split(/\n(?=#{1,6}\s)|(?:\n\s*\n)/).filter((s) => s.trim().length > 0);

  const chunks: string[] = [];
  let currentChunk = "";

  for (const section of sections) {
    const sectionWords = section.split(/\s+/).length;
    const currentWords = currentChunk.split(/\s+/).filter((w) => w).length;

    if (currentWords + sectionWords <= maxChunkSize) {
      currentChunk += (currentChunk ? "\n\n" : "") + section.trim();
    } else if (sectionWords > maxChunkSize) {
      // Section too large — flush current, then word-chunk the section
      if (currentChunk.trim()) chunks.push(currentChunk.trim());
      currentChunk = "";
      const subChunks = chunkText(section, maxChunkSize, CHUNK_OVERLAP);
      chunks.push(...subChunks);
    } else {
      // Flush and start new
      if (currentChunk.trim()) chunks.push(currentChunk.trim());
      currentChunk = section.trim();
    }
  }
  if (currentChunk.trim()) chunks.push(currentChunk.trim());

  return chunks.length > 0 ? chunks : chunkText(text, maxChunkSize, CHUNK_OVERLAP);
}

/** Detect if text has structural formatting (headers, bullets, numbered lists) */
function hasStructure(text: string): boolean {
  return (
    /^#{1,6}\s/m.test(text) ||
    /^\s*[-*]\s/m.test(text) ||
    /^\s*\d+\.\s/m.test(text) ||
    text.split(/\n\s*\n/).length > 3
  );
}

// ── Embedding Generation (Ollama) ───────────────────

/** Generate embedding vector for a single text via Ollama /api/embed (with cache) */
export async function generateEmbedding(text: string): Promise<number[] | null> {
  const key = hashText(text);
  const cached = embeddingCache.get(key);
  if (cached) return cached;

  try {
    const res = await ollamaFetch(
      `${config.ollamaBaseUrl}/api/embed`,
      {
        model: EMBED_MODEL,
        input: text,
      },
      OLLAMA_TIMEOUT_MS,
    );
    if (!res.ok) {
      logger.warn(`Ollama embed error: ${res.status} ${res.statusText}`);
      return null;
    }
    const json = await res.json();
    const embedding = json.embeddings?.[0] ?? null;
    if (embedding) {
      if (embeddingCache.size >= CACHE_MAX_SIZE) {
        const firstKey = embeddingCache.keys().next().value;
        if (firstKey !== undefined) embeddingCache.delete(firstKey);
      }
      embeddingCache.set(key, embedding);
    }
    return embedding;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.warn("Embedding generation failed: %s", errMsg);
    return null;
  }
}

/** Batch-generate embeddings for multiple texts (with per-text cache) */
export async function generateEmbeddings(texts: string[]): Promise<(number[] | null)[]> {
  // Check cache first
  const results: (number[] | null)[] = new Array(texts.length).fill(null);
  const uncachedIndices: number[] = [];
  const uncachedTexts: string[] = [];

  for (let i = 0; i < texts.length; i++) {
    const key = hashText(texts[i]);
    const cached = embeddingCache.get(key);
    if (cached) {
      results[i] = cached;
    } else {
      uncachedIndices.push(i);
      uncachedTexts.push(texts[i]);
    }
  }

  if (uncachedTexts.length === 0) return results;

  try {
    const res = await ollamaFetch(
      `${config.ollamaBaseUrl}/api/embed`,
      {
        model: EMBED_MODEL,
        input: uncachedTexts,
      },
      OLLAMA_TIMEOUT_MS,
    );
    if (!res.ok) return results;
    const json = await res.json();
    const embeddings = json.embeddings ?? [];

    for (let j = 0; j < uncachedIndices.length; j++) {
      const emb = embeddings[j] ?? null;
      results[uncachedIndices[j]] = emb;
      if (emb) {
        const key = hashText(uncachedTexts[j]);
        if (embeddingCache.size >= CACHE_MAX_SIZE) {
          const firstKey = embeddingCache.keys().next().value;
          if (firstKey !== undefined) embeddingCache.delete(firstKey);
        }
        embeddingCache.set(key, emb);
      }
    }
    return results;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.warn("Batch embedding failed: %s", errMsg);
    return results;
  }
}

// ── Vector Math ─────────────────────────────────────

/** Cosine similarity between two vectors */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

// ── BM25 Scoring ────────────────────────────────────

/** Compute BM25 score for a document chunk given query terms */
function bm25Score(queryTerms: string[], chunkWords: string[], avgDocLen: number): number {
  const docLen = chunkWords.length;
  let score = 0;

  for (const term of queryTerms) {
    const tf = chunkWords.filter((w) => w === term).length;
    if (tf === 0) continue;
    const idf = Math.log(1 + 1); // simplified IDF (we don't have full corpus stats)
    const numerator = tf * (BM25_K1 + 1);
    const denominator = tf + BM25_K1 * (1 - BM25_B + BM25_B * (docLen / avgDocLen));
    score += idf * (numerator / denominator);
  }
  return score;
}

// ── Query Expansion ─────────────────────────────────

/** Expand a query with related terms using Ollama for semantic expansion */
export async function expandQuery(query: string): Promise<string[]> {
  const queries = [query];
  try {
    const res = await ollamaFetch(
      `${config.ollamaBaseUrl}/api/generate`,
      {
        model: config.ollamaModel,
        prompt: `Given this search query, generate 2 short alternative phrasings. Return ONLY the queries, one per line.\n\nQuery: "${query}"`,
        stream: false,
        options: { num_predict: 80, temperature: 0.3 },
      },
      OLLAMA_GENERATE_TIMEOUT_MS,
    );
    if (res.ok) {
      const json = await res.json();
      const lines = (json.response || "")
        .split("\n")
        .map((l: string) => l.trim())
        .filter((l: string) => l.length > 5 && l.length < 200);
      queries.push(...lines.slice(0, 2));
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.debug("Query expansion failed (best-effort): %s", errMsg);
  }
  return queries;
}

// ── Reranking ───────────────────────────────────────

/** Rerank search results using cross-signal scoring */
function rerankResults(results: SearchResult[], originalQuery: string): SearchResult[] {
  const queryLower = originalQuery.toLowerCase();
  const queryTerms = queryLower.split(/\s+/).filter((w) => w.length > 2);

  return results
    .map((r) => {
      let boost = 0;
      const contentLower = r.content.toLowerCase();

      // Exact phrase match bonus
      if (contentLower.includes(queryLower)) {
        boost += RERANK_BOOST_EXACT;
      }

      // Term density bonus — more query terms present = better
      const termsFound = queryTerms.filter((t) => contentLower.includes(t)).length;
      const termDensity = queryTerms.length > 0 ? termsFound / queryTerms.length : 0;
      boost += termDensity * 0.1;

      // Short chunk penalty
      if (r.content.split(/\s+/).length < 20) {
        boost -= RERANK_PENALTY_SHORT;
      }

      // Document title bonus (if available in metadata)
      if (
        r.metadata?.title &&
        r.metadata.title
          .toLowerCase()
          .split(/\s+/)
          .some((w: string) => queryTerms.includes(w))
      ) {
        boost += RERANK_BOOST_TITLE;
      }

      // Freshness bonus for recently ingested content
      const createdAt = r.metadata?.createdAt;
      if (typeof createdAt === "string" || typeof createdAt === "number") {
        const ageMs = Date.now() - new Date(createdAt).getTime();
        const ageDays = ageMs / (1000 * 60 * 60 * 24);
        if (ageDays < 7) boost += 0.05;
      }

      return { ...r, score: Math.min(1, r.score + boost) };
    })
    .sort((a, b) => b.score - a.score);
}

// ── Document Ingestion Pipeline ─────────────────────

export interface ChunkResult {
  chunkCount: number;
  embeddedCount: number;
}

/** Chunk a document using adaptive strategy and generate embeddings */
export async function ingestDocument(
  documentId: string,
  content: string,
  schoolId: string,
): Promise<ChunkResult> {
  const owner = await ownerClause(schoolId);
  const doc = await qGet<{ title?: string; type?: string | null }>(
    `SELECT title, type FROM documents WHERE id = ? AND ${owner.clause}`,
    [documentId, ...owner.params],
  );

  if (!doc) {
    throw new Error("Document not found for the requested ownership scope.");
  }

  // Choose chunking strategy based on document structure
  const chunks = hasStructure(content) ? smartChunkText(content) : chunkText(content);
  const chunkRows: Array<{
    id: string;
    chunkIndex: number;
    content: string;
    embedding: string | null;
    tokenCount: number;
    chunkType: string;
    metadata: string;
  }> = [];

  let embeddedCount = 0;

  for (let i = 0; i < chunks.length; i += EMBED_BATCH_SIZE) {
    const batch = chunks.slice(i, i + EMBED_BATCH_SIZE);
    const embeddings = await generateEmbeddings(batch);

    for (let j = 0; j < batch.length; j++) {
      const chunkIdx = i + j;
      const embedding = embeddings[j];
      const embeddingJson = embedding ? JSON.stringify(embedding) : null;
      if (embedding) embeddedCount++;

      // Detect chunk type
      const chunkType = batch[j].startsWith("#")
        ? "heading"
        : /^\s*[-*]\s/m.test(batch[j])
          ? "list"
          : /^\s*\d+\.\s/m.test(batch[j])
            ? "numbered_list"
            : /\?\s*$/.test(batch[j].split("\n")[0])
              ? "question"
              : "text";

      const metadata = JSON.stringify({
        title: doc?.title || null,
        docType: doc?.type || null,
        chunkType,
        position: chunkIdx,
        totalChunks: chunks.length,
      });

      chunkRows.push({
        id: uuidv4(),
        chunkIndex: chunkIdx,
        content: batch[j],
        embedding: embeddingJson,
        tokenCount: batch[j].split(/\s+/).length,
        chunkType,
        metadata,
      });
    }
  }

  await knex.transaction(async (trx) => {
    await trx.raw(`DELETE FROM document_chunks WHERE document_id = ? AND ${owner.clause}`, [
      documentId,
      ...owner.params,
    ]);

    for (const row of chunkRows) {
      await trx.raw(
        `INSERT INTO document_chunks (
           id,
           document_id,
           chunk_index,
           content,
           embedding,
           token_count,
           chunk_type,
           metadata,
           school_id,
           individual_account_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          documentId,
          row.chunkIndex,
          row.content,
          row.embedding,
          row.tokenCount,
          row.chunkType,
          row.metadata,
          owner.schoolId,
          owner.individualAccountId,
        ],
      );
    }

    await trx.raw(
      `UPDATE documents
       SET chunk_count = ?,
           embedded = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND ${owner.clause}`,
      [chunks.length, embeddedCount > 0 ? 1 : 0, documentId, ...owner.params],
    );
  });

  // Auto-generate document summary (non-blocking)
  generateDocSummary(documentId, content, schoolId).catch((err) => {
    logger.debug("Doc summary generation failed: %s", err.message);
  });

  return { chunkCount: chunks.length, embeddedCount };
}

// ── Document Summary Generation ─────────────────────

async function generateDocSummary(
  documentId: string,
  content: string,
  schoolId: string,
): Promise<void> {
  const owner = await resolveOwnerScope(schoolId);
  try {
    const truncated = content.substring(0, 3000);
    const res = await ollamaFetch(
      `${config.ollamaBaseUrl}/api/generate`,
      {
        model: config.ollamaModel,
        prompt: `Summarize the following document in 2-3 sentences. Then list 3-5 key topics as comma-separated tags.\n\nFormat:\nSUMMARY: <summary>\nTOPICS: <topic1>, <topic2>, ...\n\nDocument:\n${truncated}`,
        stream: false,
      },
      OLLAMA_GENERATE_TIMEOUT_MS,
    );
    if (!res.ok) return;
    const json = await res.json();
    const text = json.response || "";

    const summaryMatch = text.match(/SUMMARY:\s*(.*?)(?:\n|TOPICS:)/s);
    const topicsMatch = text.match(/TOPICS:\s*(.*)/s);

    const summary = summaryMatch?.[1]?.trim() || text.substring(0, 300);
    const topics = topicsMatch?.[1]?.trim() || "";

    await knex("document_summaries")
      .insert({
        id: uuidv4(),
        document_id: documentId,
        school_id: owner.schoolId,
        individual_account_id: owner.individualAccountId,
        summary,
        key_topics: topics,
      })
      .onConflict("document_id")
      .merge({
        school_id: owner.schoolId,
        individual_account_id: owner.individualAccountId,
        summary,
        key_topics: topics,
      });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.debug("Summary generation failed for doc %s: %s", documentId, errMsg);
  }
}

// ── Entity Extraction ───────────────────────────────

export async function extractEntities(
  documentId: string,
  content: string,
  schoolId: string,
): Promise<void> {
  const owner = await resolveOwnerScope(schoolId);
  try {
    const truncated = content.substring(0, 2500);
    const res = await ollamaFetch(
      `${config.ollamaBaseUrl}/api/generate`,
      {
        model: config.ollamaModel,
        prompt: `Extract key entities from this workspace document. Return a JSON array of objects with "name", "type" (one of: person, department, policy, course, event, location, date, rule), and "description" (one sentence).\n\nReturn ONLY valid JSON array, no other text.\n\nDocument:\n${truncated}`,
        stream: false,
      },
      OLLAMA_GENERATE_TIMEOUT_MS,
    );
    if (!res.ok) return;
    const json = await res.json();
    const responseText = json.response || "";

    // Extract JSON from response
    const jsonMatch = responseText.match(/\[[\s\S]*?\]/);
    if (!jsonMatch) return;

    const entities = JSON.parse(jsonMatch[0]) as {
      name: string;
      type: string;
      description?: string;
    }[];

    const validTypes = [
      "person",
      "department",
      "policy",
      "course",
      "event",
      "location",
      "date",
      "rule",
    ];

    await knex.transaction(async (trx) => {
      for (const ent of entities.slice(0, 20)) {
        if (!(ent.name && ent.type)) continue;
        const type = validTypes.includes(ent.type) ? ent.type : "rule";
        const existing = await trx<{ id: string }>("knowledge_entities")
          .select("id")
          .where(owner.ownerColumn, owner.ownerId)
          .whereRaw("LOWER(name) = LOWER(?)", [ent.name])
          .first();

        if (existing) {
          await trx("knowledge_entities")
            .where({ id: existing.id })
            .update({
              mentions: knex.raw("mentions + 1"),
              updated_at: knex.raw("CURRENT_TIMESTAMP"),
            });
        } else {
          await trx("knowledge_entities").insert({
            id: uuidv4(),
            school_id: owner.schoolId,
            individual_account_id: owner.individualAccountId,
            name: ent.name,
            entity_type: type,
            description: ent.description || null,
            source_document_id: documentId,
          });
        }
      }
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.debug("Entity extraction failed for doc %s: %s", documentId, errMsg);
  }
}

// ── Semantic Search (Advanced Hybrid) ───────────────

export interface SearchResult {
  chunkId: string;
  documentId: string;
  content: string;
  score: number;
  searchMethod: "vector" | "keyword" | "hybrid";
  metadata?: ChunkMetadata;
}

export interface SearchOptions {
  topK?: number;
  useQueryExpansion?: boolean;
  useHybrid?: boolean;
  useReranking?: boolean;
  includeMetadata?: boolean;
}

/** Advanced hybrid search — combines vector + BM25 + reranking + optional query expansion */
export async function semanticSearch(
  query: string,
  schoolId: string,
  topK = TOP_K,
  options: SearchOptions = {},
): Promise<SearchResult[]> {
  const owner = await ownerClause(schoolId);
  const startTime = Date.now();
  const {
    useQueryExpansion = true,
    useHybrid = true,
    useReranking = true,
    includeMetadata = true,
  } = options;

  // Step 1: Query expansion
  let queries = [query];
  if (useQueryExpansion) {
    queries = await expandQuery(query);
  }

  // Step 2: Generate ALL query embeddings upfront (batched, not N+1)
  const allQueryEmbeddings = await generateEmbeddings(queries);
  const queryEmbedding = allQueryEmbeddings[0];

  // Load all embedded chunks for this school
  const chunks = await qAll<{
    id: string;
    document_id: string;
    content: string;
    embedding: string;
    token_count: number;
    chunk_type: string;
    metadata: string;
  }>(
    `SELECT id, document_id, content, embedding, token_count, chunk_type, metadata
     FROM document_chunks
     WHERE ${owner.clause} AND embedding IS NOT NULL`,
    owner.params,
  );

  if (chunks.length === 0 && !queryEmbedding) {
    return keywordSearch(query, schoolId, topK);
  }

  let results: SearchResult[];

  if (queryEmbedding && chunks.length > 0 && useHybrid) {
    // === HYBRID SEARCH ===
    const queryTerms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2);
    const avgDocLen = chunks.reduce((sum, c) => sum + c.token_count, 0) / chunks.length || 200;

    // Score with both vector and BM25
    const hybridScored: SearchResult[] = chunks.map((chunk) => {
      const chunkEmbedding = JSON.parse(chunk.embedding) as number[];
      const vectorScore = cosineSimilarity(queryEmbedding, chunkEmbedding);

      const chunkWords = chunk.content.toLowerCase().split(/\s+/);
      const keywordScore = bm25Score(queryTerms, chunkWords, avgDocLen);
      const normalizedKeyword = Math.min(keywordScore / 5, 1); // normalize to 0-1

      const combinedScore =
        vectorScore * HYBRID_VECTOR_WEIGHT + normalizedKeyword * HYBRID_KEYWORD_WEIGHT;
      const meta = includeMetadata ? parseChunkMetadata(chunk.metadata, chunk.id) : {};

      return {
        chunkId: chunk.id,
        documentId: chunk.document_id,
        content: chunk.content,
        score: combinedScore,
        searchMethod: "hybrid" as const,
        metadata: meta,
      };
    });

    // Boost from expanded query embeddings (already generated above — no N+1)
    for (let q = 1; q < queries.length; q++) {
      const expEmbed = allQueryEmbeddings[q];
      if (!expEmbed) continue;
      for (const chunk of chunks) {
        const chunkEmbedding = JSON.parse(chunk.embedding) as number[];
        const extraScore = cosineSimilarity(expEmbed, chunkEmbedding) * 0.3;
        const existing = hybridScored.find((r) => r.chunkId === chunk.id);
        if (existing) {
          existing.score = Math.min(1, existing.score + extraScore * 0.3);
        }
      }
    }

    hybridScored.sort((a, b) => b.score - a.score);
    results = hybridScored.slice(0, topK * 2).filter((r) => r.score > SIMILARITY_THRESHOLD);
  } else if (queryEmbedding && chunks.length > 0) {
    // === PURE VECTOR SEARCH ===
    const scored: SearchResult[] = chunks.map((chunk) => {
      const chunkEmbedding = JSON.parse(chunk.embedding) as number[];
      const meta = includeMetadata ? parseChunkMetadata(chunk.metadata, chunk.id) : {};
      return {
        chunkId: chunk.id,
        documentId: chunk.document_id,
        content: chunk.content,
        score: cosineSimilarity(queryEmbedding, chunkEmbedding),
        searchMethod: "vector" as const,
        metadata: meta,
      };
    });
    scored.sort((a, b) => b.score - a.score);
    results = scored.slice(0, topK * 2).filter((r) => r.score > SIMILARITY_THRESHOLD);
  } else {
    results = await keywordSearch(query, schoolId, topK);
  }

  // Step 3: Rerank
  if (useReranking && results.length > 1) {
    results = rerankResults(results, query);
  }

  // Step 4: Deduplicate (similar content from overlapping chunks)
  results = deduplicateResults(results);

  const finalResults = results.slice(0, topK);

  // Log search analytics (non-blocking)
  const responseTime = Date.now() - startTime;
  try {
    await qRun(
      `INSERT INTO search_analytics (
         id,
         school_id,
         individual_account_id,
         query,
         results_count,
         top_score,
         search_method,
         response_time_ms
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        owner.schoolId,
        owner.individualAccountId,
        query.substring(0, 500),
        finalResults.length,
        finalResults[0]?.score || 0,
        finalResults[0]?.searchMethod || "none",
        responseTime,
      ],
    );
  } catch (error) {
    logger.debug("Search analytics insert failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return finalResults;
}

/** Deduplicate search results that have high content overlap */
function deduplicateResults(results: SearchResult[]): SearchResult[] {
  const unique: SearchResult[] = [];
  for (const result of results) {
    const isDuplicate = unique.some((u) => {
      const overlapWords = result.content.split(/\s+/).filter((w) => u.content.includes(w));
      return overlapWords.length > result.content.split(/\s+/).length * 0.7;
    });
    if (!isDuplicate) unique.push(result);
  }
  return unique;
}

/** Fallback keyword search (original behavior) */
export async function keywordSearch(
  query: string,
  schoolId: string,
  topK = TOP_K,
): Promise<SearchResult[]> {
  const owner = await ownerClause(schoolId);
  const keywords = query.split(/\s+/).filter((w) => w.length > 3);
  let docs: DocumentChunkRow[] = [];

  if (keywords.length > 0) {
    const conditions = keywords.map(() => "content LIKE ?").join(" OR ");
    const params = keywords.map((k) => `%${k}%`);
    docs = await qAll<DocumentChunkRow>(
      `SELECT id, document_id, content, metadata
       FROM document_chunks
       WHERE ${owner.clause} AND (${conditions})
       LIMIT ?`,
      [...owner.params, ...params, topK],
    );
  }

  if (docs.length === 0) {
    docs = await qAll<DocumentChunkRow>(
      `SELECT id, document_id, content, metadata
       FROM document_chunks
       WHERE ${owner.clause}
       LIMIT ?`,
      [...owner.params, topK],
    );
  }

  return docs.map((d) => {
    const meta = parseChunkMetadata(d.metadata, d.id);
    return {
      chunkId: d.id,
      documentId: d.document_id,
      content: d.content,
      score: 0.5,
      searchMethod: "keyword" as const,
      metadata: meta,
    };
  });
}

// ── Multi-Hop Reasoning ─────────────────────────────

/** Perform multi-hop search: first search, then use top result to refine second search */
export async function multiHopSearch(query: string, schoolId: string): Promise<SearchResult[]> {
  // First hop
  const firstResults = await semanticSearch(query, schoolId, 3, {
    useQueryExpansion: false,
  });

  if (firstResults.length === 0) return [];

  // Extract key terms from top result to build a refined query
  const topContent = firstResults[0].content;
  const refinedQuery = `${query} ${topContent.split(/\s+/).slice(0, 20).join(" ")}`;

  // Second hop with refined context
  const secondResults = await semanticSearch(refinedQuery, schoolId, 5, {
    useQueryExpansion: false,
    useReranking: true,
  });

  // Merge and deduplicate
  const allResults = [...firstResults, ...secondResults];
  const seen = new Set<string>();
  const unique = allResults.filter((r) => {
    if (seen.has(r.chunkId)) return false;
    seen.add(r.chunkId);
    return true;
  });

  unique.sort((a, b) => b.score - a.score);
  return unique.slice(0, 5);
}

// ── Confidence Scoring ──────────────────────────────

export interface ConfidenceResult {
  level: "high" | "medium" | "low" | "none";
  score: number; // 0-1
  reason: string;
  sourcesUsed: number;
  averageRelevance: number;
}

/** Calculate confidence level for a set of search results */
export function calculateConfidence(
  searchResults: SearchResult[],
  query: string,
): ConfidenceResult {
  if (searchResults.length === 0) {
    return {
      level: "none",
      score: 0,
      reason: "No matching documents found",
      sourcesUsed: 0,
      averageRelevance: 0,
    };
  }

  const avgScore = searchResults.reduce((s, r) => s + r.score, 0) / searchResults.length;
  const topScore = searchResults[0]?.score || 0;
  const sourcesUsed = searchResults.length;

  // Check for query term coverage
  const queryTerms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const allContent = searchResults.map((r) => r.content.toLowerCase()).join(" ");
  const termsCovered = queryTerms.filter((t) => allContent.includes(t)).length;
  const termCoverage = queryTerms.length > 0 ? termsCovered / queryTerms.length : 0;

  // Composite confidence
  let score =
    topScore * 0.4 + avgScore * 0.3 + Math.min(sourcesUsed / 3, 1) * 0.15 + termCoverage * 0.15;
  score = Math.min(1, Math.max(0, score));

  let level: ConfidenceResult["level"];
  let reason: string;

  if (score >= 0.7) {
    level = "high";
    reason = `Strong match from ${sourcesUsed} source(s) with ${Math.round(avgScore * 100)}% avg relevance`;
  } else if (score >= 0.45) {
    level = "medium";
    reason = `Partial match from ${sourcesUsed} source(s) — answer may be incomplete`;
  } else {
    level = "low";
    reason = `Weak match — answer is mostly from general knowledge`;
  }

  return {
    level,
    score,
    reason,
    sourcesUsed,
    averageRelevance: Math.round(avgScore * 100),
  };
}

// ── Source Citations ─────────────────────────────────

export interface Citation {
  index: number;
  documentId: string;
  title: string;
  snippet: string;
  relevance: number;
  docType: string;
}

/** Build citation list from search results */
export function buildCitations(searchResults: SearchResult[]): Citation[] {
  return searchResults.map((r, i) => ({
    index: i + 1,
    documentId: r.documentId,
    title: r.metadata?.title || "Unknown Document",
    snippet: r.content.substring(0, 150) + (r.content.length > 150 ? "..." : ""),
    relevance: Math.round(r.score * 100),
    docType: r.metadata?.docType || "general",
  }));
}

// ── Training Job Pipeline ───────────────────────────

export interface TrainingJobResult {
  jobId: string;
  totalDocs: number;
  totalChunks: number;
  embeddedChunks: number;
  entitiesExtracted: number;
  summariesGenerated: number;
}

async function upsertTrainingDocument(
  owner: ResolvedOwnerClause,
  input: {
    id: string;
    title: string;
    content: string;
    type: "qa_pair" | "training_text";
  },
): Promise<void> {
  const existing = await qGet<{ id: string }>(
    `SELECT id FROM documents WHERE id = ? AND ${owner.clause}`,
    [input.id, ...owner.params],
  );

  if (!existing) {
    await qRun(
      `INSERT INTO documents (
         id,
         title,
         content,
         type,
         school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, ?, ?)`,
      [input.id, input.title, input.content, input.type, owner.schoolId, owner.individualAccountId],
    );
    return;
  }

  await qRun(
    `UPDATE documents
     SET title = ?,
         content = ?,
         type = ?,
         status = 'active',
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND ${owner.clause}`,
    [input.title, input.content, input.type, input.id, ...owner.params],
  );
}

async function updateTrainingSourceEmbeddingState(
  owner: ResolvedOwnerClause,
  sourceId: string,
  result: ChunkResult,
): Promise<void> {
  await qRun(
    `UPDATE training_sources
     SET chunk_count = ?,
         embedded = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND ${owner.clause}`,
    [result.chunkCount, result.embeddedCount > 0 ? 1 : 0, sourceId, ...owner.params],
  );
}

/** Re-embed all documents for a school (training/re-training) + extract entities + generate summaries */
export async function runTrainingJob(
  jobId: string,
  schoolId: string,
  _userId: string,
): Promise<TrainingJobResult> {
  const owner = await ownerClause(schoolId);
  const [docs, qaPairs, textSources] = await Promise.all([
    qAll<{ id: string; content: string }>(
      `SELECT id, content FROM documents WHERE ${owner.clause} AND status = 'active'`,
      owner.params,
    ),
    qAll<{ id: string; question: string; answer: string }>(
      `SELECT id, question, answer FROM training_sources WHERE ${owner.clause} AND source_type = 'qa_pair' AND status = 'active'`,
      owner.params,
    ),
    qAll<{ id: string; title: string; content: string }>(
      `SELECT id, title, content FROM training_sources WHERE ${owner.clause} AND source_type = 'text' AND status = 'active'`,
      owner.params,
    ),
  ]);
  const totalDocs = docs.length + qaPairs.length + textSources.length;

  await qRun(
    `UPDATE training_jobs
     SET status = ?,
         total_docs = ?,
         model_name = ?
     WHERE id = ? AND ${owner.clause}`,
    ["processing", totalDocs, EMBED_MODEL, jobId, ...owner.params],
  );

  let totalChunks = 0;
  let embeddedChunks = 0;
  let entitiesExtracted = 0;
  let summariesGenerated = 0;

  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    try {
      const result = await ingestDocument(doc.id, doc.content || "", schoolId);
      totalChunks += result.chunkCount;
      embeddedChunks += result.embeddedCount;
      summariesGenerated++;

      // Extract entities (every 3rd doc to avoid rate-limiting)
      if (doc.content && i % 3 === 0) {
        await extractEntities(doc.id, doc.content, schoolId);
        entitiesExtracted++;
      }

      await qRun(
        `UPDATE training_jobs
         SET processed_docs = ?,
             total_chunks = ?,
             embedded_chunks = ?
         WHERE id = ? AND ${owner.clause}`,
        [i + 1, totalChunks, embeddedChunks, jobId, ...owner.params],
      );
    } catch (err) {
      logger.error(`Failed to process doc ${doc.id}:`, {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Also embed Q&A training sources
  for (const qa of qaPairs) {
    const combined = `Question: ${qa.question}\nAnswer: ${qa.answer}`;
    const qaDocId = `qa_${qa.id}`;
    await upsertTrainingDocument(owner, {
      id: qaDocId,
      title: `Q&A: ${qa.question.substring(0, 50)}`,
      content: combined,
      type: "qa_pair",
    });
    const result = await ingestDocument(qaDocId, combined, schoolId);
    totalChunks += result.chunkCount;
    embeddedChunks += result.embeddedCount;
    await updateTrainingSourceEmbeddingState(owner, qa.id, result);
  }

  // Also embed text training sources
  for (const src of textSources) {
    const srcDocId = `src_${src.id}`;
    await upsertTrainingDocument(owner, {
      id: srcDocId,
      title: src.title,
      content: src.content,
      type: "training_text",
    });
    const result = await ingestDocument(srcDocId, src.content || "", schoolId);
    totalChunks += result.chunkCount;
    embeddedChunks += result.embeddedCount;
    await updateTrainingSourceEmbeddingState(owner, src.id, result);
  }

  await qRun(
    `UPDATE training_jobs
     SET status = ?,
         total_docs = ?,
         total_chunks = ?,
         embedded_chunks = ?,
         completed_at = CURRENT_TIMESTAMP
     WHERE id = ? AND ${owner.clause}`,
    ["completed", totalDocs, totalChunks, embeddedChunks, jobId, ...owner.params],
  );

  return {
    jobId,
    totalDocs,
    totalChunks,
    embeddedChunks,
    entitiesExtracted,
    summariesGenerated,
  };
}

// ── Stats ───────────────────────────────────────────

export async function getKnowledgeStats(schoolId: string) {
  const owner = await ownerClause(schoolId);
  const [
    totalDocsRow,
    totalChunksRow,
    embeddedChunksRow,
    trainingSourcesRow,
    lastJob,
    totalEntitiesRow,
    totalSummariesRow,
    avgSearchTimeRow,
    totalSearchesRow,
  ] = await Promise.all([
    qGet<CountCRow>(`SELECT COUNT(*) as c FROM documents WHERE ${owner.clause}`, owner.params),
    qGet<CountCRow>(
      `SELECT COUNT(*) as c FROM document_chunks WHERE ${owner.clause}`,
      owner.params,
    ),
    qGet<CountCRow>(
      `SELECT COUNT(*) as c
       FROM document_chunks
       WHERE ${owner.clause} AND embedding IS NOT NULL`,
      owner.params,
    ),
    qGet<CountCRow>(
      `SELECT COUNT(*) as c FROM training_sources WHERE ${owner.clause}`,
      owner.params,
    ),
    qGet<TrainingJobRow>(
      `SELECT ${TRAINING_JOB_COLUMNS}
       FROM training_jobs
       WHERE ${owner.clause}
       ORDER BY created_at DESC
       LIMIT 1`,
      owner.params,
    ),
    qGet<CountCRow>(
      `SELECT COUNT(*) as c FROM knowledge_entities WHERE ${owner.clause}`,
      owner.params,
    ),
    qGet<CountCRow>(
      `SELECT COUNT(*) as c FROM document_summaries WHERE ${owner.clause}`,
      owner.params,
    ),
    qGet<AvgRow>(
      `SELECT AVG(response_time_ms) as avg FROM search_analytics WHERE ${owner.clause}`,
      owner.params,
    ),
    qGet<CountCRow>(
      `SELECT COUNT(*) as c FROM search_analytics WHERE ${owner.clause}`,
      owner.params,
    ),
  ]);

  const totalDocs = totalDocsRow?.c ?? 0;
  const totalChunks = totalChunksRow?.c ?? 0;
  const embeddedChunks = embeddedChunksRow?.c ?? 0;
  const trainingSources = trainingSourcesRow?.c ?? 0;
  const totalEntities = totalEntitiesRow?.c ?? 0;
  const totalSummaries = totalSummariesRow?.c ?? 0;
  const avgSearchTime = avgSearchTimeRow?.avg || 0;
  const totalSearches = totalSearchesRow?.c ?? 0;

  return {
    totalDocs,
    totalChunks,
    embeddedChunks,
    trainingSources,
    embeddingCoverage: totalChunks > 0 ? Math.round((embeddedChunks / totalChunks) * 100) : 0,
    lastTrainingJob: lastJob || null,
    vectorDimensions: null as number | null,
    model: EMBED_MODEL,
    totalEntities,
    totalSummaries,
    avgSearchTimeMs: Math.round(avgSearchTime),
    totalSearches,
  };
}
