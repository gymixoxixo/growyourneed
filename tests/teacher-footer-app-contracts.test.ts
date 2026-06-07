import type { UseQueryResult } from "@tanstack/react-query";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  useAiLessonPlans,
  useAiQuizzes,
  useBlueprints,
  useDifferentiatedVariants,
  useIntegritySessions,
  usePolls,
  usePortfolioStudents,
  usePtcSlots,
  useRubrics,
  useSeatingCharts,
  useSpeedGraderSubmissions,
  useStandards,
  useTeacherFooterApp,
  type TeacherFooterAppData,
} from "../src/hooks/teacher";
import {
  footerAppQueryKeys,
  type FooterAppDataForId,
  type MediaAppData,
  type WalletAppData,
} from "../src/types/footer-apps";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("teacher footer app contracts", () => {
  it("exports existing teacher feature hooks through the role barrel", () => {
    const barrelExports = {
      useAiLessonPlans,
      useAiQuizzes,
      useBlueprints,
      useDifferentiatedVariants,
      useIntegritySessions,
      usePolls,
      usePortfolioStudents,
      usePtcSlots,
      useRubrics,
      useSeatingCharts,
      useSpeedGraderSubmissions,
      useStandards,
      useTeacherFooterApp,
    };

    for (const hook of Object.values(barrelExports)) {
      expect(typeof hook).toBe("function");
    }
  });

  it("uses teacher-specific footer app query keys", () => {
    expect(footerAppQueryKeys.app("teacher", "media")).toEqual([
      "teacher",
      "footer-apps",
      "media",
    ]);
    expect(footerAppQueryKeys.preference("teacher", "wallet")).toEqual([
      "teacher",
      "footer-apps",
      "wallet",
      "preference",
    ]);
  });

  it("keeps teacher footer app data on the shared role contract", () => {
    expectTypeOf<TeacherFooterAppData<"media">>().toEqualTypeOf<
      FooterAppDataForId<"media">
    >();
    expectTypeOf<TeacherFooterAppData<"wallet">>().toEqualTypeOf<
      FooterAppDataForId<"wallet">
    >();
  });

  it("returns typed query results from the teacher role wrapper", () => {
    type TeacherMediaQuery = ReturnType<typeof useTeacherFooterApp<"media">>;
    type TeacherWalletQuery = ReturnType<typeof useTeacherFooterApp<"wallet">>;

    expectTypeOf<TeacherMediaQuery>().toEqualTypeOf<
      UseQueryResult<MediaAppData, Error>
    >();
    expectTypeOf<TeacherWalletQuery>().toEqualTypeOf<
      UseQueryResult<WalletAppData, Error>
    >();
  });

  it("keeps the teacher shell mounted on the shared route-backed footer platform", () => {
    const teacherApp = read("src/pages/teacher/TeacherApp.tsx");

    expect(teacherApp).toContain('createFooterAppPlatform("teacher")');
    expect(teacherApp).toContain('useUpdateAnyFooterAppPreference("teacher")');
    expect(teacherApp).toContain("<FooterAppsPanel");
    expect(teacherApp).toContain("FooterAppWindowFrame");
    expect(teacherApp).toContain('path="/t/apps/:appId"');
    expect(teacherApp).toContain('path="/t/apps/:appId/:tabId"');
    expect(teacherApp).not.toContain("TeacherFooterAppsPanel");
    expect(teacherApp).not.toContain("/api/teacher/apps");
  });
});
