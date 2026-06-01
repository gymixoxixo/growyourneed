import type {
  IndividualFinanceBillingAddress,
  IndividualFinanceDeliveryStatus,
  IndividualFinanceInvoice,
  IndividualFinanceInvoiceStatus,
  IndividualFinanceTemplateConfig,
} from "../../../types/individual";

export const financeTemplatePlaceholderCatalog = [
  "client_name",
  "client_email",
  "account_name",
  "billing_email",
  "invoice_number",
  "due_date",
  "total_amount",
  "balance_due",
  "note",
] as const;

export const financeTemplateToneOptions = [
  "professional",
  "friendly",
  "direct",
] as const;

export function financeStatusTone(
  status: IndividualFinanceInvoiceStatus | string,
): "slate" | "indigo" | "emerald" | "amber" | "rose" {
  if (status === "paid") return "emerald";
  if (status === "sent") return "indigo";
  if (status === "draft") return "amber";
  if (status === "cancelled") return "rose";
  return "slate";
}

export function financeDeliveryTone(
  status: IndividualFinanceDeliveryStatus | null,
): "slate" | "indigo" | "emerald" | "amber" | "rose" {
  if (status === "sent") return "emerald";
  if (status === "recorded") return "amber";
  if (status === "failed") return "rose";
  return "slate";
}

export function parseJsonObject<T extends object>(
  value: string | null | undefined,
  fallback: T,
) {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value) as T;
    return typeof parsed === "object" && parsed !== null ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function getInvoiceMetadata(value: string | null | undefined) {
  return parseJsonObject<{ template_id?: string; note?: string }>(value, {});
}

export function buildInvoiceMetadata(input: {
  templateId?: string | null;
  note?: string | null;
}) {
  return JSON.stringify({
    ...(input.templateId ? { template_id: input.templateId } : {}),
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
  });
}

export function createEmptyBillingAddress(): IndividualFinanceBillingAddress {
  return {
    company: "",
    contact_name: "",
    address_line1: "",
    address_line2: "",
    city: "",
    region: "",
    postal_code: "",
    country: "",
  };
}

export function parseBillingAddress(
  value: string | null | undefined,
): IndividualFinanceBillingAddress {
  const parsed = parseJsonObject<IndividualFinanceBillingAddress>(
    value,
    createEmptyBillingAddress(),
  );

  return {
    company: parsed.company ?? "",
    contact_name: parsed.contact_name ?? "",
    address_line1: parsed.address_line1 ?? "",
    address_line2: parsed.address_line2 ?? "",
    city: parsed.city ?? "",
    region: parsed.region ?? "",
    postal_code: parsed.postal_code ?? "",
    country: parsed.country ?? "",
  };
}

export function createEmptyTemplateConfig(): IndividualFinanceTemplateConfig {
  return {
    placeholders: [...financeTemplatePlaceholderCatalog],
    tone: "professional",
    footer_note: "",
    payment_instructions: "",
    reply_to: "",
    cta_label: "",
  };
}

export function parseTemplateConfig(
  value: string | null | undefined,
): IndividualFinanceTemplateConfig {
  const parsed = parseJsonObject<IndividualFinanceTemplateConfig>(
    value,
    createEmptyTemplateConfig(),
  );

  return {
    placeholders: Array.isArray(parsed.placeholders)
      ? parsed.placeholders.filter(
          (placeholder): placeholder is string =>
            typeof placeholder === "string" && placeholder.length > 0,
        )
      : [...financeTemplatePlaceholderCatalog],
    tone:
      parsed.tone === "friendly" ||
      parsed.tone === "direct" ||
      parsed.tone === "professional"
        ? parsed.tone
        : "professional",
    footer_note: parsed.footer_note ?? "",
    payment_instructions: parsed.payment_instructions ?? "",
    reply_to: parsed.reply_to ?? "",
    cta_label: parsed.cta_label ?? "",
  };
}

export function renderTemplatePreview(
  template: string,
  values: Record<string, string>,
) {
  return template.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_match, token: string) => {
    return values[token] ?? "";
  });
}

export function sumInvoiceAmounts(
  invoices: Pick<
    IndividualFinanceInvoice,
    "status" | "total_amount" | "paid_amount" | "balance_due"
  >[],
  mode: "total" | "paid" | "balance" = "total",
  statuses?: IndividualFinanceInvoiceStatus[],
) {
  return invoices.reduce((total, invoice) => {
    if (statuses && !statuses.includes(invoice.status)) {
      return total;
    }

    if (mode === "paid") {
      return total + Number(invoice.paid_amount ?? 0);
    }

    if (mode === "balance") {
      return total + Number(invoice.balance_due ?? 0);
    }

    return total + Number(invoice.total_amount ?? 0);
  }, 0);
}
