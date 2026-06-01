import { describe, expect, it } from "vitest";
import {
  buildCorsOriginValidator,
  isCorsOriginAllowed,
  isDevelopmentLoopbackOrigin,
  parseCorsOriginList,
} from "../backend/utils/cors-origins";

describe("CORS origin helpers", () => {
  it("allows undefined or missing origin values", () => {
    expect(
      isCorsOriginAllowed(undefined, {
        isProduction: false,
        configuredOrigins: [],
      }),
    ).toBe(true);
  });

  it("allows localhost dev origins on any port", () => {
    expect(isDevelopmentLoopbackOrigin("http://localhost:5001")).toBe(true);
    expect(
      isCorsOriginAllowed("http://localhost:5001", {
        isProduction: false,
        configuredOrigins: [],
      }),
    ).toBe(true);
  });

  it("allows 127.0.0.1 dev origins on any port", () => {
    expect(isDevelopmentLoopbackOrigin("http://127.0.0.1:5173")).toBe(true);
    expect(
      isCorsOriginAllowed("http://127.0.0.1:5173", {
        isProduction: false,
        configuredOrigins: [],
      }),
    ).toBe(true);
  });

  it("rejects non-localhost origins in development unless explicitly configured", () => {
    expect(
      isCorsOriginAllowed("http://evil.example", {
        isProduction: false,
        configuredOrigins: [],
      }),
    ).toBe(false);
  });

  it("accepts configured origins in production", () => {
    expect(
      isCorsOriginAllowed("http://staging.example.com", {
        isProduction: true,
        configuredOrigins: ["http://staging.example.com"],
      }),
    ).toBe(true);
  });

  it("rejects unconfigured origins in production", () => {
    expect(
      isCorsOriginAllowed("http://localhost:5001", {
        isProduction: true,
        configuredOrigins: ["http://staging.example.com"],
      }),
    ).toBe(false);
  });

  it("parses comma-separated CORS_ORIGIN values into a normalized list", () => {
    expect(
      parseCorsOriginList(
        " http://localhost:5001, http://staging.example.com ,, http://localhost:5001 ",
      ),
    ).toEqual([
      "http://localhost:5001",
      "http://staging.example.com",
    ]);
  });

  it("returns a callback error for rejected origins", async () => {
    const validator = buildCorsOriginValidator({
      isProduction: true,
      configuredOrigins: ["http://staging.example.com"],
    });

    await expect(
      new Promise<boolean>((resolve, reject) => {
        validator("http://localhost:5001", (error, allow) => {
          if (error) {
            reject(error);
            return;
          }
          resolve(Boolean(allow));
        });
      }),
    ).rejects.toThrow("Origin http://localhost:5001 not allowed by CORS");
  });
});
