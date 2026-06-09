import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

const readRepoFile = (relativePath: string) => readFileSync(path.join(root, relativePath), "utf8");

describe("parent messages query layer wires", () => {
  it("keeps the parent messages route on async query helpers", () => {
    const route = readRepoFile("backend/routes/parent/messages.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qAll<ParentMessageRow>");
    expect(route).toContain("qGet<ParentMessageRow>");
    expect(route).toContain("qGet<MessageReadRow>");
    expect(route).toContain("await qRun");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
  });

  it("preserves parent scope, shared send policy, and read receipt behavior", () => {
    const route = readRepoFile("backend/routes/parent/messages.ts");

    expect(route).toContain('restrictTo("parent")');
    expect(route).toContain("createDirectThreadFromMessage");
    expect(route).toContain("getAccessibleParentMessage");
    expect(route).toContain("receiver_id = ?");
    expect(route).toContain("delivery_status = 'read'");
    expect(route).toContain("emitMessageRead");
  });
});
