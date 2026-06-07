import type { QueryClient } from "@tanstack/react-query";
import { individualQueryKeys } from "../../types/individual";

export const individualSupportTicketsRootKey = [
  "individual",
  "support",
  "tickets",
] as const;

export const invalidateIndividualDigitalTwin = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.digitalTwin(),
  });
};

export const invalidateIndividualOverviewCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.overview(),
  });
  invalidateIndividualDigitalTwin(queryClient);
};

export const invalidateIndividualBillingUsageCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.billing(),
  });
};

export const invalidateIndividualProfileCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.accountProfile(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.accountStats(),
  });
  queryClient.invalidateQueries({
    queryKey: ["me"],
  });
};

export const invalidateIndividualSecurityCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.securitySessions(),
  });
};

export const invalidateIndividualAccountIdentityCaches = (
  queryClient: QueryClient,
) => {
  invalidateIndividualProfileCaches(queryClient);
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.subscription(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.footerApp("wallet"),
  });
  invalidateIndividualBillingUsageCaches(queryClient);
  invalidateIndividualOverviewCaches(queryClient);
};

export const invalidateIndividualNotificationCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.notifications(),
  });
  invalidateIndividualBillingUsageCaches(queryClient);
  invalidateIndividualOverviewCaches(queryClient);
};

export const invalidateIndividualDocumentCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.documentsRoot(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.accountStats(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.searchRoot(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.knowledgeVault(),
  });
  invalidateIndividualBillingUsageCaches(queryClient);
  invalidateIndividualOverviewCaches(queryClient);
};

export const invalidateIndividualKnowledgeCaches = (
  queryClient: QueryClient,
) => {
  invalidateIndividualDocumentCaches(queryClient);
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.knowledgeDocuments(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.knowledgeStats(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.assistantEntities(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.assistantGraph(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.assistantAnalytics(),
  });
};

export const invalidateIndividualTrainingCaches = (
  queryClient: QueryClient,
) => {
  invalidateIndividualKnowledgeCaches(queryClient);
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.trainingSources(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.trainingJobs(),
  });
};

export const invalidateIndividualSearchAnalyticsCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.knowledgeVault(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.assistantAnalytics(),
  });
};

export const invalidateIndividualSupportCaches = (
  queryClient: QueryClient,
  ticketId?: string | null,
) => {
  queryClient.invalidateQueries({
    queryKey: individualSupportTicketsRootKey,
  });
  if (ticketId) {
    queryClient.invalidateQueries({
      queryKey: individualQueryKeys.supportTicket(ticketId),
    });
  }
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.searchRoot(),
  });
  invalidateIndividualBillingUsageCaches(queryClient);
  invalidateIndividualOverviewCaches(queryClient);
};

export const invalidateIndividualAssistantConversationCaches = (
  queryClient: QueryClient,
  conversationId?: string | null,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.assistantConversations(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.searchRoot(),
  });
  invalidateIndividualBillingUsageCaches(queryClient);

  if (conversationId) {
    queryClient.invalidateQueries({
      queryKey: individualQueryKeys.assistantMessages(conversationId),
    });
  }

  invalidateIndividualOverviewCaches(queryClient);
};

export const invalidateIndividualFinanceSignalCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.financeInvoicesRoot(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.financeReportsRoot(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.financeClientsRoot(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.searchRoot(),
  });
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.footerApp("wallet"),
  });
  invalidateIndividualDigitalTwin(queryClient);
};

export const invalidateIndividualFinanceTemplateCaches = (
  queryClient: QueryClient,
) => {
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.financeTemplates(),
  });
  invalidateIndividualFinanceSignalCaches(queryClient);
};

export const invalidateIndividualFinanceImportCaches = (
  queryClient: QueryClient,
) => {
  invalidateIndividualFinanceSignalCaches(queryClient);
  queryClient.invalidateQueries({
    queryKey: individualQueryKeys.financeImportHistory(),
  });
};
