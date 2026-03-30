import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "react-hot-toast";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import CommandPalette from "./components/CommandPalette";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./index.css";
import { AuthSessionProvider } from "./lib/auth-session";
import "./lib/i18n";
import { queryClient } from "./lib/query-client";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthSessionProvider>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
          >
            <Toaster position="top-right" />
            <CommandPalette />
            <App />
          </BrowserRouter>
        </QueryClientProvider>
      </AuthSessionProvider>
    </ErrorBoundary>
  </StrictMode>,
);
