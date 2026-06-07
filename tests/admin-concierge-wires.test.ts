import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf-8");
}

describe("admin concierge frontend wires", () => {
  it("uses the shared auth-session token reader in the shared stream hook", () => {
    const hookSource = readRepoFile("src/hooks/useConciergeStream.ts");

    expect(hookSource).toContain("readAuthToken");
    expect(hookSource).toContain('from "../lib/auth-session"');
    expect(hookSource).not.toContain("localStorage.getItem");
    expect(hookSource).toContain("/api/concierge/chat/stream");
    expect(hookSource).toContain("/api/concierge/chat/stream-with-file");
    expect(hookSource).toContain("You are not logged in. Please sign in again.");
    expect(hookSource).toContain("callbacks.onMeta?.({ messageId: payload.messageId })");
  });

  it("routes admin concierge streaming through the shared hook", () => {
    const pageSource = readRepoFile(
      "src/pages/admin-school/ConciergeAI/index.tsx",
    );

    expect(pageSource).toContain("useConciergeStream");
    expect(pageSource).toContain("streamWithFile(");
    expect(pageSource).toContain("isLinkModalOpen");
    expect(pageSource).toContain("handleSubmitLinkReference");
    expect(pageSource).toContain("new URL(trimmed)");
    expect(pageSource).toContain("setInput((prev) =>");
    expect(pageSource).toContain("closeDeleteConversationModal");
    expect(pageSource).toContain("closeDeleteDocumentModal");
    expect(pageSource).toContain("closeDeleteSourceModal");
    expect(pageSource).toContain("handleDeleteTrainingSource");
    expect(pageSource).toContain("loading={deleteConversation.isPending}");
    expect(pageSource).toContain("loading={deleteDocument.isPending}");
    expect(pageSource).toContain("loading={deleteSource.isPending}");
    expect(pageSource).toContain("deleteConversation.mutateAsync(targetId)");
    expect(pageSource).toContain("deleteDocument.mutate(targetId");
    expect(pageSource).toContain("deleteSource.mutate(targetId");
    expect(pageSource).not.toContain("localStorage.getItem");
    expect(pageSource).not.toContain('/api/concierge/chat/stream"');
    expect(pageSource).not.toContain("fetch(");
    expect(pageSource).not.toContain("abortControllerRef");
    expect(pageSource).not.toContain("deleteSource.mutate(confirmDeleteSourceId)");
    expect(pageSource).not.toContain(["window", "prompt"].join("."));
    expect(pageSource).not.toContain(["prompt", "("].join(""));
    expect(pageSource).not.toContain(["window", "confirm"].join("."));
  });

  it("uses real document mutation states for admin concierge ingestion", () => {
    const pageSource = readRepoFile(
      "src/pages/admin-school/ConciergeAI/index.tsx",
    );
    const documentHookSource = readRepoFile(
      "src/hooks/admin-school/useDocuments.ts",
    );

    expect(pageSource).not.toContain("Math.random");
    expect(pageSource).not.toContain("uploadProgress");
    expect(pageSource).toContain("isDocumentIngesting");
    expect(pageSource).toContain("handleSubmitDocument");
    expect(pageSource).toContain("useDeleteConciergeDocument");
    expect(documentHookSource).toContain("export function useDeleteConciergeDocument");
    expect(documentHookSource).toContain("/concierge/documents/${id}");
  });
});
