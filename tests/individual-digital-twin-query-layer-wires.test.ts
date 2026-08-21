import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("individual digital twin query layer wires", () => {
  it("keeps the digital twin route on async query helpers", () => {
    const route = read("backend/routes/individual/digital-twin.ts");

    expect(route).toContain('from "../../db-query"');
    expect(route).toContain("qAll<TimestampRow>");
    expect(route).toContain("qGet<CountRow>");
    expect(route).toContain("qGet<SumRow>");
    expect(route).toContain("Promise<IndividualTwinSignals>");
    expect(route).not.toContain('from "../../db"');
    expect(route).not.toContain("db.prepare");
  });

  it("keeps digital twin time windows portable across database drivers", () => {
    const route = read("backend/routes/individual/digital-twin.ts");

    expect(route).toContain("daysAgoIso");
    expect(route).toContain("parseDatabaseTimestampMs");
    expect(route).toContain("countDistinctUtcDays");
    expect(route).toContain("readBestHour");
    expect(route).not.toContain("datetime('now'");
    expect(route).not.toContain("strftime");
  });
});
