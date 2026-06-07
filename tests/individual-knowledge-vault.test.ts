import request from "supertest";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { v4 as uuidv4 } from "uuid";
import db from "../backend/db";
import individualRouter from "../backend/routes/individual";
import type { IndividualKnowledgeVaultData } from "../shared/individual";
import {
  buildApp,
  cleanupIndividualWorkspace,
  createIndividualTestWorkspace,
} from "./helpers";

let app: ReturnType<typeof buildApp>;
const createdAccountIds = new Set<string>();

describe("Individual knowledge vault", () => {
  beforeAll(() => {
    app = buildApp({ path: "/api/individual", router: individualRouter });
  });

  afterEach(() => {
    for (const accountId of createdAccountIds) {
      cleanupIndividualWorkspace(accountId);
    }
    createdAccountIds.clear();
  });

  it("returns account-scoped document, training, graph, and search signals", async () => {
    const workspace = createIndividualTestWorkspace({
      email: `knowledge-vault-${Date.now()}@example.com`,
    });
    const otherWorkspace = createIndividualTestWorkspace({
      email: `knowledge-vault-other-${Date.now()}@example.com`,
    });
    createdAccountIds.add(workspace.individual_account_id);
    createdAccountIds.add(otherWorkspace.individual_account_id);

    const documentId = uuidv4();
    const noteId = uuidv4();
    const otherDocumentId = uuidv4();
    const sourceId = uuidv4();
    const jobId = uuidv4();
    const entityA = uuidv4();
    const entityB = uuidv4();

    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, status, school_id, individual_account_id, chunk_count, embedded
       ) VALUES (?, 'Knowledge brief', 'Stored knowledge body', 'knowledge', 'active', NULL, ?, 2, 1)`,
    ).run(documentId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, status, school_id, individual_account_id, chunk_count, embedded
       ) VALUES (?, 'Personal note', 'Note body', 'note', 'active', NULL, ?, 1, 0)`,
    ).run(noteId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO documents (
         id, title, content, type, status, school_id, individual_account_id, chunk_count, embedded
       ) VALUES (?, 'Other brief', 'Other body', 'knowledge', 'active', NULL, ?, 1, 1)`,
    ).run(otherDocumentId, otherWorkspace.individual_account_id);

    db.prepare(
      `INSERT INTO document_chunks (
         id, document_id, chunk_index, content, embedding, token_count, school_id, individual_account_id
       ) VALUES (?, ?, 0, 'First chunk', '[0.1,0.2]', 2, NULL, ?)`,
    ).run(uuidv4(), documentId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO document_chunks (
         id, document_id, chunk_index, content, embedding, token_count, school_id, individual_account_id
       ) VALUES (?, ?, 1, 'Second chunk', NULL, 2, NULL, ?)`,
    ).run(uuidv4(), documentId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO document_chunks (
         id, document_id, chunk_index, content, embedding, token_count, school_id, individual_account_id
       ) VALUES (?, ?, 0, 'Note chunk', '[0.3,0.4]', 2, NULL, ?)`,
    ).run(uuidv4(), noteId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO document_chunks (
         id, document_id, chunk_index, content, embedding, token_count, school_id, individual_account_id
       ) VALUES (?, ?, 0, 'Other chunk', '[0.5,0.6]', 2, NULL, ?)`,
    ).run(uuidv4(), otherDocumentId, otherWorkspace.individual_account_id);

    db.prepare(
      `INSERT INTO document_summaries (
         id, document_id, school_id, individual_account_id, summary, key_topics
       ) VALUES (?, ?, NULL, ?, 'A concise stored summary.', 'brief, knowledge')`,
    ).run(uuidv4(), documentId, workspace.individual_account_id);

    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, status, chunk_count, embedded
       ) VALUES (?, NULL, ?, 'text', 'Vault source', 'Training content', 'active', 2, 1)`,
    ).run(sourceId, workspace.individual_account_id);
    db.prepare(
      `INSERT INTO training_sources (
         id, school_id, individual_account_id, source_type, title, content, status, chunk_count, embedded
       ) VALUES (?, NULL, ?, 'text', 'Other source', 'Other content', 'active', 1, 1)`,
    ).run(uuidv4(), otherWorkspace.individual_account_id);

    db.prepare(
      `INSERT INTO training_jobs (
         id, school_id, individual_account_id, started_by, status, total_docs, processed_docs,
         total_chunks, embedded_chunks, model_name
       ) VALUES (?, NULL, ?, ?, 'processing', 2, 1, 3, 2, 'nomic-embed-text')`,
    ).run(jobId, workspace.individual_account_id, workspace.id);

    db.prepare(
      `INSERT INTO knowledge_entities (
         id, school_id, individual_account_id, name, entity_type, description, source_document_id, mentions
       ) VALUES (?, NULL, ?, 'Knowledge brief', 'document', 'Stored entity', ?, 4)`,
    ).run(entityA, workspace.individual_account_id, documentId);
    db.prepare(
      `INSERT INTO knowledge_entities (
         id, school_id, individual_account_id, name, entity_type, description, source_document_id, mentions
       ) VALUES (?, NULL, ?, 'Personal note', 'topic', 'Second entity', ?, 2)`,
    ).run(entityB, workspace.individual_account_id, noteId);
    db.prepare(
      `INSERT INTO knowledge_entities (
         id, school_id, individual_account_id, name, entity_type, description, source_document_id, mentions
       ) VALUES (?, NULL, ?, 'Other entity', 'topic', 'Other account', ?, 9)`,
    ).run(uuidv4(), otherWorkspace.individual_account_id, otherDocumentId);
    db.prepare(
      `INSERT INTO entity_relations (
         id, school_id, individual_account_id, source_entity_id, target_entity_id, relation_type, confidence
       ) VALUES (?, NULL, ?, ?, ?, 'references', 0.82)`,
    ).run(uuidv4(), workspace.individual_account_id, entityA, entityB);

    db.prepare(
      `INSERT INTO search_analytics (
         id, school_id, individual_account_id, query, results_count, top_score, search_method, response_time_ms
       ) VALUES (?, NULL, ?, 'knowledge brief', 2, 0.91, 'hybrid', 143)`,
    ).run(uuidv4(), workspace.individual_account_id);
    db.prepare(
      `INSERT INTO search_analytics (
         id, school_id, individual_account_id, query, results_count, top_score, search_method, response_time_ms
       ) VALUES (?, NULL, ?, 'other query', 1, 0.99, 'hybrid', 100)`,
    ).run(uuidv4(), otherWorkspace.individual_account_id);

    const res = await request(app)
      .get("/api/individual/knowledge-vault")
      .set("Authorization", `Bearer ${workspace.token}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("success");

    const data = res.body.data as IndividualKnowledgeVaultData;
    expect(data.overview).toEqual(
      expect.objectContaining({
        documents_total: 2,
        knowledge_documents: 1,
        chunks_total: 3,
        embedded_chunks: 2,
        embedding_coverage: 67,
        summaries_total: 1,
        training_sources_total: 1,
        training_sources_embedded: 1,
        training_jobs_total: 1,
        training_jobs_processing: 1,
        entities_total: 2,
        relations_total: 1,
        searches_total: 1,
      }),
    );
    expect(data.documents.map((document) => document.id)).toEqual(
      expect.arrayContaining([documentId, noteId]),
    );
    expect(data.documents.some((document) => document.id === otherDocumentId)).toBe(
      false,
    );
    expect(data.documents.find((document) => document.id === documentId)).toEqual(
      expect.objectContaining({
        summary: "A concise stored summary.",
        chunk_count: 2,
        embedded_chunks: 1,
      }),
    );
    expect(data.training_sources).toEqual([
      expect.objectContaining({
        id: sourceId,
        title: "Vault source",
        embedded: 1,
      }),
    ]);
    expect(data.training_jobs).toEqual([
      expect.objectContaining({
        id: jobId,
        status: "processing",
        processed_docs: 1,
      }),
    ]);
    expect(data.entities.map((entity) => entity.name)).toEqual(
      expect.arrayContaining(["Knowledge brief", "Personal note"]),
    );
    expect(data.entities.map((entity) => entity.name)).not.toContain(
      "Other entity",
    );
    expect(data.recent_searches).toEqual([
      expect.objectContaining({
        query: "knowledge brief",
        results_count: 2,
        search_method: "hybrid",
      }),
    ]);
  });
});
