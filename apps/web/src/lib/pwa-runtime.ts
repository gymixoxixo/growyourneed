const LEGACY_CACHE_NAME = "eduflow-v1";
const RUNTIME_CACHE_PREFIX = "eduflow-runtime-";
const DEV_RESET_SESSION_KEY = "eduflow-dev-runtime-reset";
const DEV_RESET_QUERY_PARAM = "eduflow-dev-runtime-reset";
const DEV_RESET_WINDOW_NAME_PREFIX = "__eduflow_dev_runtime_reset__=";
const SERVICE_WORKER_PATH = "/sw.js";
const CURRENT_CACHE_NAME = `${RUNTIME_CACHE_PREFIX}${__APP_VERSION__}`;

interface DevResetState {
  version: string;
  attempted: boolean;
}

function canUseBrowserApis() {
  return typeof window !== "undefined";
}

function canUseServiceWorkers() {
  return canUseBrowserApis() && "serviceWorker" in navigator;
}

function canUseCacheStorage() {
  return canUseBrowserApis() && "caches" in window;
}

function dispatchPwaRuntimeEvent(type: string, detail: object) {
  if (!canUseBrowserApis()) {
    return;
  }

  window.dispatchEvent(new CustomEvent(type, { detail }));
}

function isEduflowCache(name: string) {
  return name === LEGACY_CACHE_NAME || name.startsWith(RUNTIME_CACHE_PREFIX);
}

function isCurrentRuntimeCache(name: string) {
  return name === CURRENT_CACHE_NAME;
}

function isEduflowServiceWorker(registration: ServiceWorkerRegistration): boolean {
  const scriptUrl =
    registration.active?.scriptURL ||
    registration.waiting?.scriptURL ||
    registration.installing?.scriptURL;

  if (!scriptUrl) return false;

  try {
    return new URL(scriptUrl).pathname === SERVICE_WORKER_PATH;
  } catch {
    return false;
  }
}

async function deleteCaches(shouldDelete: (cacheName: string) => boolean): Promise<number> {
  if (!canUseCacheStorage()) return 0;

  const cacheNames = await caches.keys();
  const matching = cacheNames.filter(shouldDelete);
  await Promise.all(matching.map((name) => caches.delete(name)));
  return matching.length;
}

async function unregisterEduflowServiceWorkers(): Promise<number> {
  if (!canUseServiceWorkers()) return 0;

  const registrations = await navigator.serviceWorker.getRegistrations();
  const matching = registrations.filter(isEduflowServiceWorker);
  await Promise.all(matching.map((registration) => registration.unregister()));
  return matching.length;
}

function parseDevResetState(value: string | null | undefined): DevResetState | null {
  if (!value) return null;

  if (value === __APP_VERSION__) {
    return {
      version: value,
      attempted: true,
    };
  }

  try {
    const parsed = JSON.parse(value) as Partial<DevResetState>;
    if (typeof parsed.version !== "string") {
      return null;
    }

    return {
      version: parsed.version,
      attempted: parsed.attempted !== false,
    };
  } catch {
    return null;
  }
}

function serializeDevResetState(state: DevResetState) {
  return JSON.stringify(state);
}

function readSessionDevResetState() {
  if (!canUseBrowserApis()) return null;

  try {
    return parseDevResetState(sessionStorage.getItem(DEV_RESET_SESSION_KEY));
  } catch {
    return null;
  }
}

function writeSessionDevResetState(state: DevResetState) {
  if (!canUseBrowserApis()) return;

  try {
    sessionStorage.setItem(DEV_RESET_SESSION_KEY, serializeDevResetState(state));
  } catch {
    // Some embedded preview environments do not persist sessionStorage.
  }
}

function readWindowNameDevResetState() {
  if (!canUseBrowserApis()) return null;

  const marker = window.name
    .split("\n")
    .find((entry) => entry.startsWith(DEV_RESET_WINDOW_NAME_PREFIX));

  return marker ? parseDevResetState(marker.slice(DEV_RESET_WINDOW_NAME_PREFIX.length)) : null;
}

function writeWindowNameDevResetState(state: DevResetState) {
  if (!canUseBrowserApis()) return;

  const entries = window.name
    .split("\n")
    .filter(Boolean)
    .filter((entry) => !entry.startsWith(DEV_RESET_WINDOW_NAME_PREFIX));

  entries.push(`${DEV_RESET_WINDOW_NAME_PREFIX}${serializeDevResetState(state)}`);

  window.name = entries.join("\n");
}

function readQueryDevResetState() {
  if (!canUseBrowserApis()) return null;

  try {
    const url = new URL(window.location.href);
    const version = url.searchParams.get(DEV_RESET_QUERY_PARAM);

    return version
      ? {
          version,
          attempted: true,
        }
      : null;
  } catch {
    return null;
  }
}

function readStoredDevResetState() {
  return readWindowNameDevResetState() || readSessionDevResetState() || readQueryDevResetState();
}

function markDevResetAttempted() {
  const state: DevResetState = {
    version: __APP_VERSION__,
    attempted: true,
  };

  writeSessionDevResetState(state);
  writeWindowNameDevResetState(state);
}

function hasAttemptedCurrentDevReset() {
  const state = readStoredDevResetState();

  return Boolean(state?.attempted && state.version === __APP_VERSION__);
}

function reloadAfterDevReset() {
  if (!canUseBrowserApis()) return;

  markDevResetAttempted();

  try {
    const url = new URL(window.location.href);
    url.searchParams.set(DEV_RESET_QUERY_PARAM, __APP_VERSION__);
    window.location.replace(url.toString());
    return;
  } catch {
    window.location.replace(window.location.href);
  }
}

function clearPendingDevResetUrlMarker() {
  if (!canUseBrowserApis()) return;

  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(DEV_RESET_QUERY_PARAM)) return;

    url.searchParams.delete(DEV_RESET_QUERY_PARAM);
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  } catch {
    // Ignore URL cleanup failures and continue bootstrapping.
  }
}

export async function preparePwaRuntime() {
  if (!canUseBrowserApis()) return;

  if (import.meta.env.DEV) {
    const attemptedDevReset = hasAttemptedCurrentDevReset();
    const [removedRegistrations, removedCaches] = await Promise.all([
      unregisterEduflowServiceWorkers(),
      deleteCaches(isEduflowCache),
    ]);

    const hadController = canUseServiceWorkers()
      ? Boolean(navigator.serviceWorker.controller)
      : false;
    const needsCleanupReload = hadController || removedRegistrations > 0 || removedCaches > 0;

    if (needsCleanupReload && !attemptedDevReset) {
      reloadAfterDevReset();
      await new Promise(() => {});
    }

    if (needsCleanupReload && attemptedDevReset) {
      dispatchPwaRuntimeEvent("eduflow:pwa-dev-reset-skipped", {
        hadController,
        message:
          "EduFlow dev runtime cleanup already forced one reload in this tab; continuing without another reload to avoid an infinite loop.",
        removedCaches,
        removedRegistrations,
      });
    }

    clearPendingDevResetUrlMarker();
    return;
  }

  await deleteCaches(
    (cacheName) =>
      cacheName === LEGACY_CACHE_NAME ||
      (isEduflowCache(cacheName) && !isCurrentRuntimeCache(cacheName)),
  );
}

function registerServiceWorkerWhenReady() {
  if (!(canUseServiceWorkers() && import.meta.env.PROD)) return;

  const workerUrl = `${SERVICE_WORKER_PATH}?v=${encodeURIComponent(__APP_VERSION__)}`;
  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
  let reloadedForControllerChange = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadControllerAtBoot || reloadedForControllerChange) return;
    reloadedForControllerChange = true;
    window.location.reload();
  });

  const registerWorker = async () => {
    try {
      const registration = await navigator.serviceWorker.register(workerUrl, {
        scope: "/",
      });

      if (registration.waiting) {
        registration.waiting.postMessage({ type: "SKIP_WAITING" });
      }

      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        if (!installing) return;

        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            installing.postMessage({ type: "SKIP_WAITING" });
          }
        });
      });
    } catch (error) {
      dispatchPwaRuntimeEvent("eduflow:pwa-registration-failed", {
        error,
        message: error instanceof Error ? error.message : "Failed to register the service worker",
      });
    }
  };

  if (document.readyState === "complete") {
    registerWorker();
    return;
  }

  window.addEventListener(
    "load",
    () => {
      registerWorker();
    },
    { once: true },
  );
}

export async function startPwaRuntime() {
  registerServiceWorkerWhenReady();
}
