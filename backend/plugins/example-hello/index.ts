import { type Application, Router } from "express";
import type { PluginModule } from "../../services/plugin-manager";
import logger from "../../utils/logger";

export default class ExampleHelloPlugin implements PluginModule {
  public router: Router;

  constructor() {
    this.router = Router();
    this.router.get("/greet", (req, res) => {
      res.json({
        status: "success",
        data: { message: "Hello from the Example Hello Plugin!" },
      });
    });
  }

  async init(app: Application) {
    logger.info("[ExampleHelloPlugin] Initialized");
  }

  async start() {
    logger.info("[ExampleHelloPlugin] Started");
  }

  async stop() {
    logger.info("[ExampleHelloPlugin] Stopped");
  }
}
