import { Router, type RequestHandler, type Response } from "express";
import { z } from "zod";
import {
  isFooterAppId,
  isFooterAppTabId,
  type FooterAppAccessContext,
  type FooterAppId,
} from "../../../shared/footer-apps";
import type { AuthRequest } from "../../middleware/auth";
import { appDataLoaders } from "../../services/footer-apps";
import {
  getFooterAppPreference,
  removeFooterAppSavedItem,
  upsertFooterAppPreference,
  upsertFooterAppSavedItem,
} from "../../services/footer-apps/state";
import { AppError, catchAsync } from "../../utils/error-handler";

const resolveAppId = (value: string): FooterAppId => {
  if (isFooterAppId(value)) {
    return value;
  }

  throw new AppError("Footer app not found.", 404);
};

const isValidJsonText = (value: string | null | undefined) => {
  if (value == null) {
    return true;
  }

  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
};

const footerAppPreferenceBodySchema = z
  .object({
    last_tab_id: z
      .string({
        invalid_type_error: "last_tab_id must be a string or null.",
      })
      .trim()
      .min(1, "last_tab_id cannot be empty.")
      .nullable()
      .optional(),
    preferences_json: z
      .string({
        invalid_type_error: "preferences_json must be a string or null.",
      })
      .refine(isValidJsonText, "preferences_json must be valid JSON text.")
      .nullable()
      .optional(),
  })
  .strict();

const footerAppSavedItemBodySchema = z
  .object({
    tab_id: z
      .string({
        required_error: "tab_id is required.",
        invalid_type_error: "tab_id must be a string.",
      })
      .trim()
      .min(1, "tab_id is required."),
    external_id: z
      .string({
        required_error: "external_id is required.",
        invalid_type_error: "external_id must be a string.",
      })
      .trim()
      .min(1, "external_id is required."),
    title: z
      .string({
        required_error: "title is required.",
        invalid_type_error: "title must be a string.",
      })
      .trim()
      .min(1, "title is required."),
    subtitle: z.string().nullable().optional(),
    image_url: z.string().nullable().optional(),
    metadata_json: z
      .string({
        invalid_type_error: "metadata_json must be a string or null.",
      })
      .refine(isValidJsonText, "metadata_json must be valid JSON text.")
      .nullable()
      .optional(),
  })
  .strict();

const parseBody = <T>(schema: z.ZodType<T>, body: AuthRequest["body"]): T => {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError(
      result.error.errors.map((error) => error.message).join(", "),
      400,
    );
  }

  return result.data;
};

const validateFooterAppTabId = (
  appId: FooterAppId,
  tabId: string,
  fieldName: "last_tab_id" | "tab_id",
) => {
  if (!isFooterAppTabId(appId, tabId)) {
    throw new AppError(
      `${fieldName} is not a valid tab for the ${appId} footer app.`,
      400,
    );
  }

  return tabId;
};

interface CreateFooterAppsRouterOptions {
  middleware: RequestHandler[];
  resolveContext: (req: AuthRequest) => FooterAppAccessContext;
}

export const createFooterAppsRouter = ({
  middleware,
  resolveContext,
}: CreateFooterAppsRouterOptions) => {
  const router = Router();
  router.use(...middleware);

  router.get(
    "/:appId",
    catchAsync(async (req: AuthRequest, res: Response) => {
      const appId = resolveAppId(req.params.appId);
      const context = resolveContext(req);
      const data = await appDataLoaders[appId](context);

      res.json({
        status: "success",
        data,
      });
    }),
  );

  router.get(
    "/:appId/preferences",
    catchAsync(async (req: AuthRequest, res: Response) => {
      const appId = resolveAppId(req.params.appId);
      const context = resolveContext(req);
      const preference = getFooterAppPreference(context, appId) ?? null;

      res.json({
        status: "success",
        data: preference,
      });
    }),
  );

  router.put(
    "/:appId/preferences",
    catchAsync(async (req: AuthRequest, res: Response) => {
      const appId = resolveAppId(req.params.appId);
      const context = resolveContext(req);
      const body = parseBody(footerAppPreferenceBodySchema, req.body);
      const lastTabId =
        body.last_tab_id === undefined || body.last_tab_id === null
          ? body.last_tab_id
          : validateFooterAppTabId(appId, body.last_tab_id, "last_tab_id");

      const preference = upsertFooterAppPreference(context, appId, {
        last_tab_id: lastTabId,
        preferences_json: body.preferences_json,
      });

      res.json({
        status: "success",
        data: preference,
      });
    }),
  );

  router.post(
    "/:appId/saved-items",
    catchAsync(async (req: AuthRequest, res: Response) => {
      const appId = resolveAppId(req.params.appId);
      const context = resolveContext(req);
      const body = parseBody(footerAppSavedItemBodySchema, req.body);
      const tabId = validateFooterAppTabId(appId, body.tab_id, "tab_id");

      const savedItems = upsertFooterAppSavedItem(context, appId, {
        tab_id: tabId,
        external_id: body.external_id,
        title: body.title,
        subtitle: body.subtitle ?? null,
        image_url: body.image_url ?? null,
        metadata_json: body.metadata_json ?? null,
      });

      res.status(201).json({
        status: "success",
        data: savedItems,
      });
    }),
  );

  router.delete(
    "/:appId/saved-items/:externalId",
    catchAsync(async (req: AuthRequest, res: Response) => {
      const appId = resolveAppId(req.params.appId);
      const context = resolveContext(req);
      const savedItems = removeFooterAppSavedItem(
        context,
        appId,
        decodeURIComponent(req.params.externalId),
      );

      res.json({
        status: "success",
        data: savedItems,
      });
    }),
  );

  return router;
};
