import { describe, expect, it } from "vitest";
import {
  customFormResponseSchema,
  customFormSchema,
} from "../backend/validations";

const validFields = [
  {
    label: "Arrival window",
    type: "select",
    required: true,
    options: ["Morning", "Afternoon"],
    metadata: { audience: "parents" },
  },
  {
    id: "dietary-notes",
    label: "Dietary notes",
    type: "textarea",
    required: false,
  },
];

describe("custom form validation", () => {
  it("accepts structured field arrays and JSON-string field payloads", () => {
    const structuredResult = customFormSchema.safeParse({
      body: {
        title: "Field trip RSVP",
        form_type: "rsvp",
        fields: validFields,
      },
    });

    const stringResult = customFormSchema.safeParse({
      body: {
        title: "Field trip RSVP",
        form_type: "rsvp",
        fields: JSON.stringify(validFields),
      },
    });

    expect(structuredResult.success).toBe(true);
    expect(stringResult.success).toBe(true);
  });

  it("rejects malformed field payloads", () => {
    const objectResult = customFormSchema.safeParse({
      body: {
        title: "Broken form",
        fields: { label: "Missing array wrapper", type: "text" },
      },
    });

    const unsafeStringResult = customFormSchema.safeParse({
      body: {
        title: "Broken form",
        fields: JSON.stringify([{ type: "text" }]),
      },
    });

    expect(objectResult.success).toBe(false);
    expect(unsafeStringResult.success).toBe(false);
  });

  it("accepts primitive and primitive-array answers", () => {
    const structuredResult = customFormResponseSchema.safeParse({
      body: {
        answers: {
          attending: true,
          meal: "vegetarian",
          guests: 2,
          activities: ["museum", "lunch"],
        },
        respondent_name: "Ada Parent",
        respondent_email: "ada.parent@example.com",
      },
    });

    const stringResult = customFormResponseSchema.safeParse({
      body: {
        answers: JSON.stringify({
          attending: true,
          meal: "vegetarian",
        }),
      },
    });

    expect(structuredResult.success).toBe(true);
    expect(stringResult.success).toBe(true);
  });

  it("rejects nested answer objects and empty answer keys", () => {
    const nestedResult = customFormResponseSchema.safeParse({
      body: {
        answers: {
          attending: true,
          details: { meal: "vegetarian" },
        },
      },
    });

    const emptyKeyResult = customFormResponseSchema.safeParse({
      body: {
        answers: {
          " ": "missing field key",
        },
      },
    });

    expect(nestedResult.success).toBe(false);
    expect(emptyKeyResult.success).toBe(false);
  });
});
