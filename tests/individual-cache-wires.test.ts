import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { invalidateFooterAppSavedItemCaches } from "../apps/web/src/hooks/footer-apps/useFooterApps";
import {
  individualSupportTicketsRootKey,
  invalidateIndividualAccountIdentityCaches,
  invalidateIndividualAssistantConversationCaches,
  invalidateIndividualBillingUsageCaches,
  invalidateIndividualDocumentCaches,
  invalidateIndividualFinanceImportCaches,
  invalidateIndividualFinanceSignalCaches,
  invalidateIndividualFinanceTemplateCaches,
  invalidateIndividualNotificationCaches,
  invalidateIndividualProfileCaches,
  invalidateIndividualSearchAnalyticsCaches,
  invalidateIndividualSecurityCaches,
  invalidateIndividualSupportCaches,
  invalidateIndividualTrainingCaches,
} from "../apps/web/src/hooks/individual/cache";
import { footerAppQueryKeys } from "../apps/web/src/types/footer-apps";
import { individualQueryKeys } from "../apps/web/src/types/individual";

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

describe("Individual cache wires", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("refreshes billing usage and Digital Twin when document and training caches change", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateIndividualDocumentCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.documentsRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.knowledgeVault(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });

    invalidateSpy.mockClear();
    invalidateIndividualTrainingCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.trainingSources(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.trainingJobs(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });
  });

  it("refreshes billing usage and Digital Twin when support, notifications, and assistant conversations change", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const conversationId = "conversation-cache-wire";

    invalidateIndividualSupportCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualSupportTicketsRootKey,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.searchRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });

    invalidateSpy.mockClear();
    invalidateIndividualNotificationCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.notifications(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });

    invalidateSpy.mockClear();
    invalidateIndividualAssistantConversationCaches(queryClient, conversationId);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.assistantConversations(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.searchRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.assistantMessages(conversationId),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.overview(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });
  });

  it("refreshes the billing summary key through the usage cache helper", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateIndividualBillingUsageCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });
  });

  it("refreshes profile-only and account identity caches separately", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateIndividualProfileCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.accountProfile(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.accountStats(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["me"],
    });
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });

    invalidateSpy.mockClear();
    invalidateIndividualAccountIdentityCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.accountProfile(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.accountStats(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["me"],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.subscription(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.footerApp("wallet"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.billing(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.overview(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });
  });

  it("refreshes security sessions after account security mutations", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateIndividualSecurityCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.securitySessions(),
    });
  });

  it("refreshes analytics consumers after global search records analytics", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateIndividualSearchAnalyticsCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.knowledgeVault(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.assistantAnalytics(),
    });
  });

  it("refreshes Digital Twin when finance invoice signal caches change", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateIndividualFinanceSignalCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeInvoicesRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeReportsRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeClientsRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.searchRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.footerApp("wallet"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });
  });

  it("refreshes finance templates, imports, search, wallet, and signals after non-invoice finance mutations", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateIndividualFinanceTemplateCaches(queryClient);
    invalidateIndividualFinanceImportCaches(queryClient);

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeTemplates(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeImportHistory(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeInvoicesRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeReportsRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.financeClientsRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.searchRoot(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.footerApp("wallet"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.digitalTwin(),
    });
  });

  it("refreshes Individual global search after footer saved-item mutations", () => {
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    invalidateFooterAppSavedItemCaches(queryClient, "individual", "media");

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: footerAppQueryKeys.app("individual", "media"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: individualQueryKeys.searchRoot(),
    });

    invalidateSpy.mockClear();
    invalidateFooterAppSavedItemCaches(queryClient, "teacher", "media");

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: footerAppQueryKeys.app("teacher", "media"),
    });
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: individualQueryKeys.searchRoot(),
    });
  });
});
