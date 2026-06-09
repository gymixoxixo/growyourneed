import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("ConfirmModal wires", () => {
  it("keeps shared modal labels translation-backed and overrideable", () => {
    const modal = read("apps/web/src/components/ConfirmModal.tsx");

    expect(modal).toContain("useTranslation");
    expect(modal).toContain("cancelLabel?: string");
    expect(modal).toContain("closeLabel?: string");
    expect(modal).toContain('t("common.delete", "Delete")');
    expect(modal).toContain('t("common.cancel", "Cancel")');
    expect(modal).toContain('t("common.close", "Close")');
    expect(modal).toContain("closeLabel={resolvedCloseLabel}");
    expect(modal).toContain("aria-label={closeLabel}");
    expect(modal).toContain("{resolvedCancelLabel}");
    expect(modal).toContain("{resolvedConfirmLabel}");
    expect(modal).not.toContain('confirmLabel = "Delete"');
    expect(modal).not.toContain('aria-label="Close"');
    expect(modal).not.toContain(">Cancel<");
  });
});
