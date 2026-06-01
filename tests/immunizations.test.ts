import { describe, expect, it } from "vitest";
import {
  formatImmunizationEntry,
  hasImmunizationRecord,
  parseImmunizationEntries,
} from "../src/lib/immunizations";

describe("immunization parsing", () => {
  it("parses structured medical record immunizations", () => {
    const entries = parseImmunizationEntries(
      JSON.stringify([
        {
          name: "MMR",
          status: "complete",
          date: "2026-05-31",
          notes: "School clinic",
        },
      ]),
    );

    expect(entries).toEqual([
      {
        name: "MMR",
        status: "complete",
        date: "2026-05-31",
        notes: "School clinic",
      },
    ]);
    expect(hasImmunizationRecord(JSON.stringify(entries))).toBe(true);
    expect(formatImmunizationEntry(entries[0], "Immunization 1")).toBe(
      "MMR - complete / 2026-05-31",
    );
  });

  it("normalizes legacy strings and alternate vaccine keys", () => {
    expect(parseImmunizationEntries("MMR; Tdap")).toEqual([
      { name: "MMR", status: null, date: null, notes: null },
      { name: "Tdap", status: null, date: null, notes: null },
    ]);
    expect(
      parseImmunizationEntries(
        JSON.stringify([{ vaccine_name: "Varicella", state: "received" }]),
      ),
    ).toEqual([
      {
        name: "Varicella",
        status: "received",
        date: null,
        notes: null,
      },
    ]);
  });

  it("treats empty records as not recorded", () => {
    expect(parseImmunizationEntries("[]")).toEqual([]);
    expect(parseImmunizationEntries(JSON.stringify([{}]))).toEqual([]);
    expect(hasImmunizationRecord("[]")).toBe(false);
    expect(hasImmunizationRecord(JSON.stringify([{}]))).toBe(false);
  });
});
