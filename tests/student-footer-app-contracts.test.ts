import type { UseQueryResult } from "@tanstack/react-query";
import { describe, expect, expectTypeOf, it } from "vitest";
import { useStudentFooterApp } from "../src/hooks/student/useStudentFooterApp";
import {
  footerAppQueryKeys,
  type FooterAppDataForId,
  type MediaAppData,
  type StudioAppData,
  type MarketAppData,
  type FoodAppData,
  type BookingAppData,
  type ReligionAppData,
  type SportAppData,
  type WalletAppData,
} from "../src/types/footer-apps";

describe("student footer app contracts", () => {
  it("uses student-specific footer app query keys", () => {
    expect(footerAppQueryKeys.app("student", "media")).toEqual([
      "student",
      "footer-apps",
      "media",
    ]);
    expect(footerAppQueryKeys.preference("student", "wallet")).toEqual([
      "student",
      "footer-apps",
      "wallet",
      "preference",
    ]);
  });

  it("maps every footer app id to its exact data contract", () => {
    expectTypeOf<FooterAppDataForId<"media">>().toEqualTypeOf<MediaAppData>();
    expectTypeOf<FooterAppDataForId<"studio">>().toEqualTypeOf<StudioAppData>();
    expectTypeOf<FooterAppDataForId<"market">>().toEqualTypeOf<MarketAppData>();
    expectTypeOf<FooterAppDataForId<"food">>().toEqualTypeOf<FoodAppData>();
    expectTypeOf<FooterAppDataForId<"booking">>().toEqualTypeOf<BookingAppData>();
    expectTypeOf<FooterAppDataForId<"religion">>().toEqualTypeOf<ReligionAppData>();
    expectTypeOf<FooterAppDataForId<"sport">>().toEqualTypeOf<SportAppData>();
    expectTypeOf<FooterAppDataForId<"wallet">>().toEqualTypeOf<WalletAppData>();
  });

  it("returns typed query results from the student role wrapper", () => {
    type StudentMediaQuery = ReturnType<typeof useStudentFooterApp<"media">>;
    type StudentWalletQuery = ReturnType<typeof useStudentFooterApp<"wallet">>;

    expectTypeOf<StudentMediaQuery>().toEqualTypeOf<
      UseQueryResult<MediaAppData, Error>
    >();
    expectTypeOf<StudentWalletQuery>().toEqualTypeOf<
      UseQueryResult<WalletAppData, Error>
    >();
  });
});
