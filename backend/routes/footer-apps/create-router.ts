import { Router, type RequestHandler, type Response } from "express";
import {
  footerAppIds,
  type FooterAppAccessContext,
  type FooterAppId,
} from "../../../shared/footer-apps";
import type { AuthRequest } from "../../middleware/auth";
import { appDataLoaders } from "../../services/footer-apps";
import {
  removeFooterAppSavedItem,
  upsertFooterAppPreference,
  upsertFooterAppSavedItem,
} from "../../services/footer-apps/state";
import { AppError, catchAsync } from "../../utils/error-handler";

const resolveAppId = (value: string): FooterAppId => {
  if ((footerAppIds as readonly string[]).includes(value)) {
    return value as FooterAppId;
  }

  throw new AppError("Footer app not found.", 404);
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

  router.put(
    "/:appId/preferences",
    catchAsync(async (req: AuthRequest, res: Response) => {
      const appId = resolveAppId(req.params.appId);
      const context = resolveContext(req);
      const lastTabId =
        req.body &&
        typeof req.body === "object" &&
        "last_tab_id" in req.body &&
        (typeof req.body.last_tab_id === "string" ||
          req.body.last_tab_id === null)
          ? req.body.last_tab_id
          : undefined;
      const preferencesJson =
        req.body &&
        typeof req.body === "object" &&
        "preferences_json" in req.body &&
        (typeof req.body.preferences_json === "string" ||
          req.body.preferences_json === null)
          ? req.body.preferences_json
          : undefined;

      const preference = upsertFooterAppPreference(context, appId, {
        last_tab_id: lastTabId,
        preferences_json: preferencesJson,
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
      const tabId =
        req.body &&
        typeof req.body === "object" &&
        "tab_id" in req.body &&
        typeof req.body.tab_id === "string"
          ? req.body.tab_id.trim()
          : "";
      const externalId =
        req.body &&
        typeof req.body === "object" &&
        "external_id" in req.body &&
        typeof req.body.external_id === "string"
          ? req.body.external_id.trim()
          : "";
      const title =
        req.body &&
        typeof req.body === "object" &&
        "title" in req.body &&
        typeof req.body.title === "string"
          ? req.body.title.trim()
          : "";

      if (!tabId || !externalId || !title) {
        throw new AppError(
          "tab_id, external_id, and title are required to save an item.",
          400,
        );
      }

      const savedItems = upsertFooterAppSavedItem(context, appId, {
        tab_id: tabId,
        external_id: externalId,
        title,
        subtitle:
          req.body &&
          typeof req.body === "object" &&
          "subtitle" in req.body &&
          typeof req.body.subtitle === "string"
            ? req.body.subtitle
            : null,
        image_url:
          req.body &&
          typeof req.body === "object" &&
          "image_url" in req.body &&
          typeof req.body.image_url === "string"
            ? req.body.image_url
            : null,
        metadata_json:
          req.body &&
          typeof req.body === "object" &&
          "metadata_json" in req.body &&
          typeof req.body.metadata_json === "string"
            ? req.body.metadata_json
            : null,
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
