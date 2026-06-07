import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import type { StudentProfileUser } from "../shared/student-profile";
import type { StoredAuthUser } from "../src/lib/auth-routing";
import {
  buildStudentProfileAuthUserPatch,
  syncStudentProfileAuthSession,
} from "../src/hooks/student/useStudentProfile";

class MemoryStorage implements Storage {
  private readonly rows = new Map<string, string>();

  get length() {
    return this.rows.size;
  }

  clear() {
    this.rows.clear();
  }

  getItem(key: string) {
    return this.rows.get(key) ?? null;
  }

  key(index: number) {
    return Array.from(this.rows.keys())[index] ?? null;
  }

  removeItem(key: string) {
    this.rows.delete(key);
  }

  setItem(key: string, value: string) {
    this.rows.set(key, value);
  }
}

const profile: StudentProfileUser = {
  id: "student-user-id",
  name: "Updated Student",
  email: "updated-student@example.com",
  role: "student",
  phone: null,
  avatar_url: "/uploads/avatars/student.png",
  school_id: "school-1",
  created_at: "2026-06-01T00:00:00.000Z",
  updated_at: "2026-06-02T00:00:00.000Z",
  student_record: null,
};

const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
const originalWindow = globalThis.window;
const hadCustomEvent = Object.prototype.hasOwnProperty.call(
  globalThis,
  "CustomEvent",
);
const originalCustomEvent = globalThis.CustomEvent;

describe("student profile auth-session contract", () => {
  afterEach(() => {
    if (hadWindow) {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: originalWindow,
      });
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }

    if (hadCustomEvent) {
      Object.defineProperty(globalThis, "CustomEvent", {
        configurable: true,
        value: originalCustomEvent,
      });
    } else {
      Reflect.deleteProperty(globalThis, "CustomEvent");
    }
  });

  it("derives the shell auth-user patch from the updated student profile", () => {
    const patch = buildStudentProfileAuthUserPatch(profile);

    expectTypeOf(patch).toEqualTypeOf<Partial<StoredAuthUser>>();
    expect(patch).toEqual({
      id: "student-user-id",
      name: "Updated Student",
      email: "updated-student@example.com",
      role: "student",
      school_id: "school-1",
      avatar_url: "/uploads/avatars/student.png",
    });
  });

  it("merges the updated profile into stored auth session without dropping tokens", () => {
    const storage = new MemoryStorage();
    const events: Event[] = [];

    storage.setItem("auth_token", "token-1");
    storage.setItem("refresh_token", "refresh-1");
    storage.setItem(
      "user",
      JSON.stringify({
        id: "student-user-id",
        name: "Old Student",
        email: "old-student@example.com",
        role: "student",
        school_id: "school-1",
        is_super_admin: 0,
      } satisfies StoredAuthUser),
    );

    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: storage,
        dispatchEvent: (event: Event) => {
          events.push(event);
          return true;
        },
      },
    });
    Object.defineProperty(globalThis, "CustomEvent", {
      configurable: true,
      value:
        class TestCustomEvent extends Event {
        constructor(type: string) {
          super(type);
        }
      },
    });

    syncStudentProfileAuthSession(profile);

    expect(storage.getItem("auth_token")).toBe("token-1");
    expect(storage.getItem("refresh_token")).toBe("refresh-1");
    expect(JSON.parse(storage.getItem("user") ?? "{}")).toEqual({
      id: "student-user-id",
      name: "Updated Student",
      email: "updated-student@example.com",
      role: "student",
      school_id: "school-1",
      avatar_url: "/uploads/avatars/student.png",
      is_super_admin: 0,
    });
    expect(events.map((event) => event.type)).toEqual(["auth-session-change"]);
  });
});
