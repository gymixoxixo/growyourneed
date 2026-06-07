import type { UseQueryResult } from "@tanstack/react-query";
import { describe, expect, expectTypeOf, it } from "vitest";
import { appearanceReadSchema } from "../backend/validations";
import type { AppearanceSettings, AppearanceSettingsResponse } from "../shared/appearance";
import {
  STUDENT_APPEARANCE_QUERY_KEY,
  useStudentAppearanceSettings,
} from "../src/hooks/student/useStudentAppearance";

describe("student appearance contracts", () => {
  it("uses a student-scoped appearance query key", () => {
    expect(STUDENT_APPEARANCE_QUERY_KEY).toEqual([
      "student",
      "settings",
      "appearance",
    ]);
  });

  it("keeps the appearance read endpoint free of unsupported query/body input", () => {
    expect(
      appearanceReadSchema.safeParse({
        params: {},
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      appearanceReadSchema.safeParse({
        params: {},
        query: { preview: "true" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      appearanceReadSchema.safeParse({
        params: {},
        query: {},
        body: { theme: "dark" },
      }).success,
    ).toBe(false);
  });

  it("returns the shared appearance settings response through the student hook", () => {
    type StudentAppearanceQuery = ReturnType<typeof useStudentAppearanceSettings>;

    expectTypeOf<StudentAppearanceQuery>().toEqualTypeOf<
      UseQueryResult<AppearanceSettings, Error>
    >();
    expectTypeOf<AppearanceSettingsResponse["data"]>().toEqualTypeOf<
      AppearanceSettings
    >();
    expectTypeOf<AppearanceSettingsResponse["data"]["primary_color"]>().toEqualTypeOf<
      string
    >();
  });
});
