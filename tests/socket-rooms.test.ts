import { describe, expect, it } from "vitest";
import { getSocketRoomsForUser } from "../backend/socket";

describe("socket room resolution", () => {
  it("joins individual users to their account broadcast room", () => {
    expect(
      getSocketRoomsForUser({
        id: "individual-user",
        role: "individual",
        school_id: null,
        individual_account_id: "individual-account",
      }),
    ).toEqual([
      "user:individual-user",
      "role:individual",
      "individual:individual-account",
    ]);
  });

  it("does not join stale school rooms for individual users", () => {
    expect(
      getSocketRoomsForUser({
        id: "legacy-individual-user",
        role: "individual",
        school_id: "legacy-school",
        individual_account_id: "legacy-account",
      }),
    ).toEqual([
      "user:legacy-individual-user",
      "role:individual",
      "individual:legacy-account",
    ]);
  });

  it("keeps school users on the tenant broadcast room", () => {
    expect(
      getSocketRoomsForUser({
        id: "school-admin",
        role: "admin",
        school_id: "school-one",
        individual_account_id: null,
      }),
    ).toEqual(["school:school-one", "user:school-admin", "role:admin"]);
  });

  it("keeps provider users detached from school and individual tenancy rooms", () => {
    expect(
      getSocketRoomsForUser({
        id: "provider-user",
        role: "provider",
        school_id: null,
        individual_account_id: null,
      }),
    ).toEqual(["user:provider-user", "role:provider"]);
  });
});
