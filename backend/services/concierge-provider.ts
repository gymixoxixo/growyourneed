import * as childProcess from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import config from "../config";
import { AppError } from "../utils/error-handler";
import logger from "../utils/logger";

export type ConciergeProviderStatus =
  | "connected"
  | "starting"
  | "offline"
  | "missing_model"
  | "missing_key";

export interface ConciergeProviderInfo {
  provider: "ollama" | "gemini";
  model: string;
  providerStatus: ConciergeProviderStatus;
  ready: boolean;
  statusMessage: string;
  autoStartSupported: boolean;
  manualCommand?: string;
  capabilities: {
    chat: boolean;
    training: boolean;
  };
}

const PROBE_CACHE_MS = config.env === "test" ? 0 : 3_000;
const STARTUP_TIMEOUT_MS = config.env === "test" ? 50 : 15_000;
const STARTUP_POLL_INTERVAL_MS = config.env === "test" ? 10 : 1_000;
const STARTING_WINDOW_MS = 30_000;

let cachedProbe:
  | {
      value: ConciergeProviderInfo;
      expiresAt: number;
    }
  | null = null;
let providerStartPromise: Promise<ConciergeProviderInfo> | null = null;
let providerStartRequestedAt = 0;

export const conciergeProviderRuntime = {
  spawnOllama(
    command: string,
    args: string[],
    options: childProcess.SpawnOptions,
  ) {
    return childProcess.spawn(command, args, options);
  },
};

function cacheProbe(value: ConciergeProviderInfo) {
  cachedProbe = {
    value,
    expiresAt: Date.now() + PROBE_CACHE_MS,
  };
  return value;
}

function baseInfo(
  overrides: Partial<ConciergeProviderInfo>,
): ConciergeProviderInfo {
  return {
    provider: config.aiProvider,
    model:
      config.aiProvider === "ollama" ? config.ollamaModel : "gemini-1.5-flash",
    providerStatus: "offline",
    ready: false,
    statusMessage: "Provider status unavailable.",
    autoStartSupported: false,
    manualCommand: undefined,
    capabilities: {
      chat: false,
      training: false,
    },
    ...overrides,
  };
}

function isLocalAutoStartSupported() {
  return config.aiProvider === "ollama" && !config.isProduction;
}

function getServeCommand() {
  return "ollama serve";
}

function getPullCommand() {
  return `ollama pull ${config.ollamaModel}`;
}

function recentlyRequestedStart() {
  return Date.now() - providerStartRequestedAt < STARTING_WINDOW_MS;
}

function resolveOllamaExecutable() {
  const explicitPath = process.env.OLLAMA_PATH;
  if (explicitPath) {
    return explicitPath;
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const bundledPath = path.join(
      localAppData,
      "Programs",
      "Ollama",
      "ollama.exe",
    );
    if (fs.existsSync(bundledPath)) {
      return bundledPath;
    }
  }

  return "ollama";
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function probeOllamaTrainingCapability() {
  try {
    const response = await fetchWithTimeout(
      `${config.ollamaBaseUrl}/api/embed`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: config.ollamaModel,
          input: "health-check",
        }),
      },
      5_000,
    );

    if (!response.ok) {
      return false;
    }

    const data = (await response.json()) as {
      embedding?: number[];
      embeddings?: number[][];
    };

    return Array.isArray(data.embedding) || Array.isArray(data.embeddings);
  } catch {
    return false;
  }
}

function buildGeminiInfo() {
  const connected = Boolean(config.geminiApiKey);

  return cacheProbe(
    baseInfo({
      provider: "gemini",
      model: "gemini-1.5-flash",
      providerStatus: connected ? "connected" : "missing_key",
      ready: connected,
      statusMessage: connected
        ? "Connected to Gemini. Chat is ready."
        : "Gemini API key is missing.",
      capabilities: {
        chat: connected,
        training: false,
      },
    }),
  );
}

async function buildOllamaInfo(force = false, includeTrainingCapability = true) {
  if (!force && cachedProbe && cachedProbe.expiresAt > Date.now()) {
    return cachedProbe.value;
  }

  try {
    const response = await fetchWithTimeout(
      `${config.ollamaBaseUrl}/api/tags`,
      { method: "GET" },
      4_000,
    );

    if (!response.ok) {
      const info = baseInfo({
        provider: "ollama",
        providerStatus: recentlyRequestedStart() ? "starting" : "offline",
        statusMessage: recentlyRequestedStart()
          ? "Starting Ollama locally..."
          : "Ollama is offline. Start it to enable chat.",
        autoStartSupported: isLocalAutoStartSupported(),
        manualCommand: getServeCommand(),
      });
      return includeTrainingCapability ? cacheProbe(info) : info;
    }

    const data = (await response.json()) as {
      models?: Array<{ name?: string; model?: string }>;
    };
    const availableModels = new Set(
      (data.models ?? []).flatMap((model) =>
        [model.name, model.model].filter(
          (value): value is string => typeof value === "string" && value.length > 0,
        ),
      ),
    );

    if (!availableModels.has(config.ollamaModel)) {
      const info = baseInfo({
        provider: "ollama",
        providerStatus: "missing_model",
        statusMessage: `Model ${config.ollamaModel} is not installed locally.`,
        autoStartSupported: isLocalAutoStartSupported(),
        manualCommand: getPullCommand(),
      });
      return includeTrainingCapability ? cacheProbe(info) : info;
    }

    const trainingReady = includeTrainingCapability
      ? await probeOllamaTrainingCapability()
      : cachedProbe?.value.capabilities.training ?? false;

    const info = baseInfo({
      provider: "ollama",
      providerStatus: "connected",
      ready: true,
      statusMessage: trainingReady
        ? "Connected to Ollama. Chat and training are ready."
        : includeTrainingCapability
          ? `Connected to Ollama. Chat is ready, but embeddings and training are unavailable for ${config.ollamaModel}.`
          : "Connected to Ollama. Chat is ready.",
      autoStartSupported: isLocalAutoStartSupported(),
      capabilities: {
        chat: true,
        training: trainingReady,
      },
    });
    return includeTrainingCapability ? cacheProbe(info) : info;
  } catch {
    const info = baseInfo({
      provider: "ollama",
      providerStatus: recentlyRequestedStart() ? "starting" : "offline",
      statusMessage: recentlyRequestedStart()
        ? "Starting Ollama locally..."
        : "Ollama is offline. Start it to enable chat.",
      autoStartSupported: isLocalAutoStartSupported(),
      manualCommand: getServeCommand(),
    });
    return includeTrainingCapability ? cacheProbe(info) : info;
  }
}

async function spawnDetachedOllama() {
  const executable = resolveOllamaExecutable();

  await new Promise<void>((resolve, reject) => {
    try {
      const child = conciergeProviderRuntime.spawnOllama(
        executable,
        ["serve"],
        {
          detached: true,
          stdio: "ignore",
          windowsHide: true,
        },
      );

      let settled = false;
      child.once("error", (error) => {
        if (settled) return;
        settled = true;
        reject(error);
      });
      child.unref();

      setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve();
      }, 50);
    } catch (error) {
      reject(error);
    }
  });
}

export function invalidateConciergeProviderProbe() {
  cachedProbe = null;
  providerStartRequestedAt = 0;
  providerStartPromise = null;
}

export async function probeConciergeProvider(options?: {
  force?: boolean;
  includeTrainingCapability?: boolean;
}) {
  const force = options?.force ?? false;
  const includeTrainingCapability =
    options?.includeTrainingCapability ?? true;

  if (!force && cachedProbe && cachedProbe.expiresAt > Date.now()) {
    return cachedProbe.value;
  }

  if (config.aiProvider === "gemini") {
    return buildGeminiInfo();
  }

  return buildOllamaInfo(force, includeTrainingCapability);
}

export async function startConciergeProvider() {
  if (config.aiProvider !== "ollama") {
    throw new AppError("Local provider start is only available for Ollama.", 400);
  }

  if (!isLocalAutoStartSupported()) {
    throw new AppError(
      "Local Ollama auto-start is only available outside production.",
      403,
    );
  }

  const current = await probeConciergeProvider({ force: true });
  if (current.ready || current.providerStatus === "missing_model") {
    return current;
  }

  if (providerStartPromise) {
    return providerStartPromise;
  }

  providerStartRequestedAt = Date.now();
  cacheProbe(
    baseInfo({
      provider: "ollama",
      providerStatus: "starting",
      statusMessage: "Starting Ollama locally...",
      autoStartSupported: true,
      manualCommand: getServeCommand(),
    }),
  );

  providerStartPromise = (async () => {
    try {
      await spawnDetachedOllama();
    } catch (error) {
      logger.warn("Failed to auto-start Ollama", {
        error: error instanceof Error ? error.message : String(error),
      });

      return cacheProbe(
        baseInfo({
          provider: "ollama",
          providerStatus: "offline",
          statusMessage:
            "Couldn't start Ollama automatically. Run ollama serve and try again.",
          autoStartSupported: true,
          manualCommand: getServeCommand(),
        }),
      );
    }

    const deadline = Date.now() + STARTUP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      await new Promise((resolve) =>
        setTimeout(resolve, STARTUP_POLL_INTERVAL_MS),
      );
      const probe = await probeConciergeProvider({ force: true });
      if (probe.ready || probe.providerStatus === "missing_model") {
        return probe;
      }
    }

    return probeConciergeProvider({ force: true });
  })().finally(() => {
    providerStartPromise = null;
  });

  return providerStartPromise;
}

export async function assertConciergeChatReady() {
  const provider = await probeConciergeProvider({
    force: true,
    includeTrainingCapability: false,
  });
  if (provider.ready && provider.capabilities.chat) {
    return provider;
  }

  throw new AppError(provider.statusMessage, 503);
}

export async function assertConciergeTrainingReady() {
  const provider = await probeConciergeProvider({ force: true });
  if (provider.ready && provider.capabilities.training) {
    return provider;
  }

  throw new AppError(provider.statusMessage, 503);
}
