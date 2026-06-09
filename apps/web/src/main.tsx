import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { initClientMonitoring } from "./lib/monitoring";
import { preparePwaRuntime, startPwaRuntime } from "./lib/pwa-runtime";

initClientMonitoring();

function renderBootstrapError(error: unknown) {
  const rootElement = document.getElementById("root");
  if (!rootElement) return;

  const message =
    error instanceof Error
      ? error.message
      : "The application failed to start. Please refresh the page.";

  rootElement.innerHTML = `
    <main class="min-h-screen flex items-center justify-center bg-white text-gray-800">
      <div role="alert" class="max-w-md rounded-xl border border-gray-200 p-6 text-center shadow-sm">
        <h1 class="mb-2 text-xl font-semibold">Something went wrong</h1>
        <p class="mb-4 text-sm text-gray-600">${message}</p>
        <button id="bootstrap-retry" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700">
          Reload page
        </button>
      </div>
    </main>
  `;

  rootElement
    .querySelector<HTMLButtonElement>("#bootstrap-retry")
    ?.addEventListener("click", () => window.location.reload());
}

async function bootstrap() {
  await preparePwaRuntime();

  const [
    { QueryClientProvider },
    { Toaster },
    { BrowserRouter },
    { default: App },
    { default: CommandPalette },
    { ErrorBoundary },
    { AuthSessionProvider },
    { queryClient },
  ] = await Promise.all([
    import("@tanstack/react-query"),
    import("react-hot-toast"),
    import("react-router-dom"),
    import("./App.tsx"),
    import("./components/CommandPalette"),
    import("./components/ErrorBoundary"),
    import("./lib/auth-session"),
    import("./lib/query-client"),
    import("./lib/i18n"),
  ]);

  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error("Root element was not found.");
  }

  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <AuthSessionProvider>
          <QueryClientProvider client={queryClient}>
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <Toaster position="top-right" />
              <CommandPalette />
              <App />
            </BrowserRouter>
          </QueryClientProvider>
        </AuthSessionProvider>
      </ErrorBoundary>
    </StrictMode>,
  );

  await startPwaRuntime();
}

function reportBootstrapFailure(error: unknown) {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(
    new ErrorEvent("error", {
      error,
      message: error instanceof Error ? error.message : "Bootstrap failed",
    }),
  );
}

bootstrap().catch((error) => {
  reportBootstrapFailure(error);
  renderBootstrapError(error);
});
