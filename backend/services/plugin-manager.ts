import { Application, Router } from "express";
import fs from "fs";
import path from "path";
import logger from "../utils/logger";

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
}

export interface PluginModule {
  manifest?: PluginManifest;
  init(app: Application): void | Promise<void>;
  start(): void | Promise<void>;
  stop(): void | Promise<void>;
  router?: Router;
}

interface PluginModuleImport {
  default?: unknown;
}

export interface PluginListItem extends PluginManifest {
  active: boolean;
}

function isPluginConstructor(
  value: unknown,
): value is new () => PluginModule {
  return typeof value === "function";
}

export class PluginManager {
  private static instance: PluginManager;
  private plugins: Map<string, PluginModule> = new Map();
  private activePlugins: Set<string> = new Set();
  public app!: Application;

  private constructor() {}

  public static getInstance(): PluginManager {
    if (!PluginManager.instance) {
      PluginManager.instance = new PluginManager();
    }
    return PluginManager.instance;
  }

  public async initialize(app: Application) {
    this.app = app;
    logger.info("[PluginManager] Initializing plugin system");
    
    const pluginsDir = path.resolve(process.cwd(), "backend/plugins");
    if (!fs.existsSync(pluginsDir)) {
      fs.mkdirSync(pluginsDir, { recursive: true });
    }

    const entries = fs.readdirSync(pluginsDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (entry.isDirectory()) {
        try {
          const pluginPath = path.join(pluginsDir, entry.name);
          const manifestPath = path.join(pluginPath, "plugin.json");
          
          if (!fs.existsSync(manifestPath)) continue;
          
          const manifest: PluginManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
          
          // Using tsx, we can import .ts directly
          let modulePath = path.join(pluginPath, "index.ts");
          if (!fs.existsSync(modulePath)) {
            modulePath = path.join(pluginPath, "index.js");
          }
          
          let modulePathStr = modulePath;
          if (process.platform === "win32") {
            const { pathToFileURL } = await import("url");
            modulePathStr = pathToFileURL(modulePath).href;
          }
          
          const imported: PluginModuleImport = await import(modulePathStr);
          const PluginClass = imported.default;
          if (!isPluginConstructor(PluginClass)) {
            throw new Error(
              `Plugin ${manifest.id} must export a default PluginModule constructor`,
            );
          }
          
          const pluginInstance: PluginModule = new PluginClass();
          pluginInstance.manifest = manifest;
          
          this.plugins.set(manifest.id, pluginInstance);
          
          await pluginInstance.init(app);
          logger.info(`[PluginManager] Loaded plugin: ${manifest.name} (${manifest.version})`);
          
          if (pluginInstance.router) {
            // Mount the router
            app.use(`/api/plugins/${manifest.id}`, pluginInstance.router);
          }
          
          // Auto-start for now
          await this.startPlugin(manifest.id);
          
        } catch (error) {
          logger.error(`[PluginManager] Failed to load plugin in ${entry.name}`, error);
        }
      }
    }
  }

  public getPluginsList(): PluginListItem[] {
    const list: PluginListItem[] = [];
    this.plugins.forEach((plugin, id) => {
      if (!plugin.manifest) {
        return;
      }
      list.push({
        ...plugin.manifest,
        active: this.activePlugins.has(id),
      });
    });
    return list;
  }

  public async startPlugin(id: string) {
    const plugin = this.plugins.get(id);
    if (!plugin) throw new Error("Plugin not found");
    if (this.activePlugins.has(id)) return;
    
    await plugin.start();
    this.activePlugins.add(id);
    logger.info(`[PluginManager] Started plugin: ${id}`);
  }

  public async stopPlugin(id: string) {
    const plugin = this.plugins.get(id);
    if (!plugin) throw new Error("Plugin not found");
    if (!this.activePlugins.has(id)) return;
    
    await plugin.stop();
    this.activePlugins.delete(id);
    logger.info(`[PluginManager] Stopped plugin: ${id}`);
  }
}
