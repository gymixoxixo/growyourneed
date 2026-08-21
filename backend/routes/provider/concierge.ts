import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  ConciergeChatMessage,
  ConciergeChatRequest,
  ConciergeConversation,
  ProviderJarvisChatResponse,
} from "../../../shared/concierge";
import type {
  ProviderActivityItem,
  ProviderAlert,
  ProviderAnalyticsOverview,
  ProviderBillingSummary,
  ProviderComplianceOverview,
  ProviderGrowthOverview,
  ProviderMarketplaceOverview,
  ProviderOwnerCommandCenter,
  ProviderSupportSummary,
} from "../../../shared/provider";
import { qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import * as conciergeProvider from "../../services/concierge-provider";
import {
  generateConciergeResponse,
  streamConciergeResponse,
} from "../../services/concierge-runtime";
import {
  getProviderAlerts,
  getProviderAnalyticsOverview,
  getProviderBillingSummary,
  getProviderComplianceOverview,
  getProviderGrowthOverview,
  getProviderMarketplaceOverview,
  getProviderOwnerCommandCenter,
  getProviderSupportSummary,
  listProviderActivity,
} from "../../services/provider-console";
import { AppError, catchAsync } from "../../utils/error-handler";
import logger from "../../utils/logger";
import {
  chatSchema,
  conciergeEmptyRequestSchema,
  conversationParamsSchema,
  conversationSchema,
  conversationUpdateSchema,
} from "../../validations";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

interface ProviderConversationRow extends ConciergeConversation {}

interface ProviderChatMessageRow extends ConciergeChatMessage {
  conversation_id?: string;
}

type ProviderRecentActivity = Pick<
  ProviderActivityItem,
  | "id"
  | "action"
  | "entity_type"
  | "details"
  | "created_at"
  | "school_name"
  | "individual_account_name"
>;

interface ProviderJarvisSnapshot {
  generated_at: string;
  portfolio: ProviderOwnerCommandCenter["portfolio"];
  revenue: ProviderOwnerCommandCenter["revenue"];
  growth: ProviderGrowthOverview["funnel"];
  support: ProviderSupportSummary;
  compliance: {
    currentYear: ProviderComplianceOverview["currentYear"];
    summary: ProviderComplianceOverview["summary"];
    missing_reports: number;
    expected_reports_this_year?: number;
    recentActivity: ProviderComplianceOverview["recentActivity"];
  };
  readiness: ProviderOwnerCommandCenter["readiness"];
  operations: ProviderOwnerCommandCenter["operations"];
  security: ProviderOwnerCommandCenter["security"];
  adoption: ProviderOwnerCommandCenter["adoption"];
  top_schools: ProviderAnalyticsOverview["topSchools"];
  billing: ProviderBillingSummary;
  marketplace: {
    totalSchools: number;
    featured: ProviderMarketplaceOverview["featured"];
    modules: Array<{
      key: string;
      label: string;
      enabled_count: number;
      adoption_rate: number;
    }>;
  };
  alerts: ProviderAlert[];
  action_items: ProviderOwnerCommandCenter["action_items"];
  recent_activity: ProviderRecentActivity[];
}

interface PreparedProviderChat {
  convId: string;
  prompt: string;
  userMsgId: string;
  snapshot: ProviderJarvisSnapshot;
}

interface ProviderStreamLifecycle {
  abortController: AbortController;
  isDisconnected: () => boolean;
}

interface ProviderStreamResult {
  fullReply: string;
  completed: boolean;
}

const PROVIDER_CONVERSATION_SCOPE_SQL =
  "user_id = ? AND school_id IS NULL AND individual_account_id IS NULL";

const compactTitle = (message: string) => {
  const normalized = message.replace(/\s+/g, " ").trim();
  if (!normalized) return "Jarvis Session";
  return normalized.length > 80 ? `${normalized.slice(0, 77)}...` : normalized;
};

const getProviderConversation = async (conversationId: string, userId: string) => {
  return qGet<ProviderConversationRow>(
    `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
     FROM conversations
     WHERE id = ? AND ${PROVIDER_CONVERSATION_SCOPE_SQL}`,
    [conversationId, userId],
  );
};

const assertProviderConversation = async (conversationId: string, userId: string) => {
  const conversation = await getProviderConversation(conversationId, userId);
  if (!conversation) {
    throw new AppError("Conversation not found", 404);
  }
  return conversation;
};

const getProviderHistory = async (conversationId: string) => {
  const rows = await qAll<ProviderChatMessageRow>(
    `SELECT id, conversation_id, role, content, confidence_json, citations_json, search_method,
            attachment_json, created_at
     FROM chat_messages
     WHERE conversation_id = ? AND school_id IS NULL AND individual_account_id IS NULL
     ORDER BY created_at DESC
     LIMIT ?`,
    [conversationId, 8],
  );

  return rows.reverse();
};

const writeSse = (res: Response, payload: Record<string, unknown>) => {
  return res.write(`data: ${JSON.stringify(payload)}\n\n`);
};

const createProviderStreamLifecycle = (res: Response): ProviderStreamLifecycle => {
  const abortController = new AbortController();
  let clientDisconnected = false;

  res.on("close", () => {
    clientDisconnected = true;
    abortController.abort();
  });

  return {
    abortController,
    isDisconnected: () => clientDisconnected,
  };
};

const openProviderJarvisStream = (res: Response, prepared: PreparedProviderChat) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Conversation-Id": prepared.convId,
  });

  writeSse(res, {
    type: "meta",
    conversationId: prepared.convId,
    contextGeneratedAt: prepared.snapshot.generated_at,
    userMessageId: prepared.userMsgId,
  });
};

const streamProviderJarvisReply = async (
  prepared: PreparedProviderChat,
  res: Response,
  providerUserId: string,
  lifecycle: ProviderStreamLifecycle,
): Promise<ProviderStreamResult> => {
  let fullReply = "";

  try {
    for await (const text of streamConciergeResponse(
      prepared.prompt,
      lifecycle.abortController.signal,
    )) {
      if (lifecycle.isDisconnected()) break;
      fullReply += text;
      const canContinue = writeSse(res, { type: "chunk", text });
      if (!(canContinue || lifecycle.isDisconnected())) {
        await new Promise<void>((resolve) => res.once("drain", resolve));
      }
    }

    return {
      fullReply,
      completed: !lifecycle.isDisconnected(),
    };
  } catch (error) {
    if (!lifecycle.isDisconnected()) {
      logger.error("Provider Jarvis stream failed", {
        error: error instanceof Error ? error.message : String(error),
        providerUserId,
        conversationId: prepared.convId,
      });
      writeSse(res, {
        type: "error",
        error: "Jarvis could not complete the response. Please try again.",
      });
    }

    return {
      fullReply,
      completed: false,
    };
  }
};

const closeProviderJarvisStream = async (
  prepared: PreparedProviderChat,
  res: Response,
  lifecycle: ProviderStreamLifecycle,
  result: ProviderStreamResult,
) => {
  if (result.completed && result.fullReply.trim()) {
    const messageId = await saveProviderAssistantReply(prepared.convId, result.fullReply);
    if (!lifecycle.isDisconnected()) {
      writeSse(res, { type: "done", messageId });
      res.end();
    }
    return;
  }

  if (!lifecycle.isDisconnected()) {
    res.end();
  }
};

const buildProviderJarvisSnapshot = async (userId: string): Promise<ProviderJarvisSnapshot> => {
  const [
    commandCenter,
    support,
    analytics,
    billing,
    growth,
    compliance,
    marketplace,
    activity,
    alerts,
  ] = await Promise.all([
    getProviderOwnerCommandCenter(userId),
    getProviderSupportSummary(),
    getProviderAnalyticsOverview(),
    getProviderBillingSummary(),
    getProviderGrowthOverview(),
    getProviderComplianceOverview(),
    getProviderMarketplaceOverview(),
    listProviderActivity({ page: 1, limit: 8 }),
    getProviderAlerts(),
  ]);

  return {
    generated_at: commandCenter.generated_at,
    portfolio: commandCenter.portfolio,
    revenue: commandCenter.revenue,
    growth: growth.funnel,
    support,
    compliance: {
      currentYear: compliance.currentYear,
      summary: compliance.summary,
      missing_reports: compliance.missing_reports,
      expected_reports_this_year: compliance.expected_reports_this_year,
      recentActivity: compliance.recentActivity.slice(0, 6),
    },
    readiness: commandCenter.readiness,
    operations: commandCenter.operations,
    security: commandCenter.security,
    adoption: commandCenter.adoption,
    top_schools: analytics.topSchools.slice(0, 5),
    billing,
    marketplace: {
      totalSchools: marketplace.totalSchools,
      featured: marketplace.featured.slice(0, 4),
      modules: marketplace.modules.slice(0, 8).map((module) => ({
        key: module.key,
        label: module.label,
        enabled_count: module.enabled_count,
        adoption_rate: module.adoption_rate,
      })),
    },
    alerts: alerts.slice(0, 8),
    action_items: commandCenter.action_items.slice(0, 8),
    recent_activity: activity.items.slice(0, 8).map((item) => ({
      id: item.id,
      action: item.action,
      entity_type: item.entity_type,
      details: item.details,
      created_at: item.created_at,
      school_name: item.school_name,
      individual_account_name: item.individual_account_name,
    })),
  };
};

const buildProviderJarvisPrompt = (
  snapshot: ProviderJarvisSnapshot,
  history: ProviderChatMessageRow[],
  message: string,
) => {
  const recentChat = history
    .map((entry) => `${entry.role === "assistant" ? "Jarvis" : "Provider"}: ${entry.content}`)
    .join("\n")
    .slice(-4_000);

  return [
    "You are Jarvis, EduFlow Pro's provider-owner AI concierge.",
    "You serve authenticated provider super-admins only.",
    "Use only the live provider telemetry snapshot below. Do not invent tenants, invoices, support tickets, integrations, counts, or health states.",
    "If the snapshot does not contain the answer, say which provider surface the owner should open instead.",
    "Keep the answer under 180 words. Be direct, operational, and use concise bullets when useful.",
    "When recommending an action, include the matching route hint such as /pv/support/tickets, /pv/billing/invoices, /pv/settings/integrations, /pv/schools/lifecycle, /pv/compliance/reports, or /pv/analytics/overview.",
    "",
    `Live provider telemetry (${snapshot.generated_at}):`,
    JSON.stringify(snapshot, null, 2),
    "",
    recentChat ? `Recent chat:\n${recentChat}` : "Recent chat: none",
    "",
    `Provider question: ${message}`,
    "",
    "Jarvis answer:",
  ].join("\n");
};

const prepareProviderChat = async (
  userId: string,
  body: ConciergeChatRequest,
): Promise<PreparedProviderChat> => {
  const message = body.message.trim();
  const requestedConversationId = body.conversationId?.trim() || null;
  const convId = requestedConversationId ?? uuidv4();

  if (requestedConversationId) {
    await assertProviderConversation(requestedConversationId, userId);
  } else {
    await qRun(
      `INSERT INTO conversations (id, user_id, title, school_id, individual_account_id)
       VALUES (?, ?, ?, NULL, NULL)`,
      [convId, userId, compactTitle(message)],
    );
  }

  const history = await getProviderHistory(convId);
  const userMsgId = uuidv4();

  await qRun(
    `INSERT INTO chat_messages (id, conversation_id, role, content, school_id, individual_account_id)
     VALUES (?, ?, 'user', ?, NULL, NULL)`,
    [userMsgId, convId, message],
  );

  const snapshot = await buildProviderJarvisSnapshot(userId);
  const prompt = buildProviderJarvisPrompt(snapshot, history, message);

  return {
    convId,
    prompt,
    userMsgId,
    snapshot,
  };
};

const saveProviderAssistantReply = async (conversationId: string, content: string) => {
  const assistMsgId = uuidv4();
  await qRun(
    `INSERT INTO chat_messages (id, conversation_id, role, content, school_id, individual_account_id)
     VALUES (?, ?, 'assistant', ?, NULL, NULL)`,
    [assistMsgId, conversationId, content],
  );
  await qRun(
    `UPDATE conversations
     SET updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND school_id IS NULL AND individual_account_id IS NULL`,
    [conversationId],
  );

  return assistMsgId;
};

router.get(
  "/ai-provider",
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (_req: AuthRequest, res: Response) => {
    res.json({
      status: "success",
      data: await conciergeProvider.probeConciergeProvider(),
    });
  }),
);

router.post(
  "/ai-provider/start",
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (_req: AuthRequest, res: Response) => {
    res.json({
      status: "success",
      data: await conciergeProvider.startConciergeProvider(),
    });
  }),
);

router.get(
  "/conversations",
  validate(conciergeEmptyRequestSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await qAll<ProviderConversationRow>(
      `SELECT id, user_id, title, school_id, individual_account_id, created_at, updated_at
       FROM conversations
       WHERE ${PROVIDER_CONVERSATION_SCOPE_SQL}
       ORDER BY updated_at DESC`,
      [req.user.id],
    );

    res.json({ status: "success", data });
  }),
);

router.post(
  "/conversations",
  validate(conversationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const id = uuidv4();
    const title = compactTitle((req.body as { title?: string }).title ?? "Jarvis Session");

    await qRun(
      `INSERT INTO conversations (id, user_id, title, school_id, individual_account_id)
       VALUES (?, ?, ?, NULL, NULL)`,
      [id, req.user.id, title],
    );

    const conversation = await assertProviderConversation(id, req.user.id);
    res.status(201).json({ status: "success", data: conversation });
  }),
);

router.get(
  "/conversations/:id/messages",
  validate(conversationParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    await assertProviderConversation(req.params.id, req.user.id);
    const messages = await qAll<ProviderChatMessageRow>(
      `SELECT id, role, content, confidence_json, citations_json, search_method,
              attachment_json, created_at
       FROM chat_messages
       WHERE conversation_id = ? AND school_id IS NULL AND individual_account_id IS NULL
       ORDER BY created_at ASC`,
      [req.params.id],
    );

    res.json({ status: "success", data: messages });
  }),
);

router.put(
  "/conversations/:id",
  validate(conversationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    await assertProviderConversation(req.params.id, req.user.id);
    const title = (req.body as { title?: string }).title?.trim();

    if (title) {
      await qRun(
        `UPDATE conversations
         SET title = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND ${PROVIDER_CONVERSATION_SCOPE_SQL}`,
        [compactTitle(title), req.params.id, req.user.id],
      );
    }

    const conversation = await assertProviderConversation(req.params.id, req.user.id);
    res.json({ status: "success", data: conversation });
  }),
);

router.delete(
  "/conversations/:id",
  validate(conversationParamsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    await assertProviderConversation(req.params.id, req.user.id);
    await qRun("DELETE FROM chat_messages WHERE conversation_id = ?", [req.params.id]);
    await qRun(
      `DELETE FROM conversations
       WHERE id = ? AND ${PROVIDER_CONVERSATION_SCOPE_SQL}`,
      [req.params.id, req.user.id],
    );

    res.status(204).send();
  }),
);

router.post(
  "/chat",
  validate(chatSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    await conciergeProvider.assertConciergeChatReady();

    const prepared = await prepareProviderChat(req.user.id, req.body as ConciergeChatRequest);

    let reply: string;
    try {
      reply = await generateConciergeResponse(prepared.prompt);
    } catch (error) {
      logger.error("Provider Jarvis chat failed", {
        error: error instanceof Error ? error.message : String(error),
        providerUserId: req.user.id,
        conversationId: prepared.convId,
      });
      throw new AppError("Jarvis could not complete the response. Please try again.", 502);
    }

    const messageId = await saveProviderAssistantReply(prepared.convId, reply);

    const data: ProviderJarvisChatResponse = {
      reply,
      conversationId: prepared.convId,
      messageId,
      userMessageId: prepared.userMsgId,
      contextGeneratedAt: prepared.snapshot.generated_at,
    };

    res.json({
      status: "success",
      data,
    });
  }),
);

router.post(
  "/chat/stream",
  validate(chatSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    await conciergeProvider.assertConciergeChatReady();

    const prepared = await prepareProviderChat(req.user.id, req.body as ConciergeChatRequest);
    const lifecycle = createProviderStreamLifecycle(res);
    openProviderJarvisStream(res, prepared);
    const result = await streamProviderJarvisReply(prepared, res, req.user.id, lifecycle);
    await closeProviderJarvisStream(prepared, res, lifecycle, result);
  }),
);

export default router;
