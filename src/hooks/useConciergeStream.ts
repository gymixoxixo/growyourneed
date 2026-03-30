/**
 * useConciergeStream — shared SSE streaming hook for all role concierge pages.
 * Handles the fetch + ReadableStream lifecycle for /api/concierge/chat/stream
 * and /api/concierge/chat/stream-with-file.
 */
import { useCallback, useRef, useState } from "react";

export interface Citation {
  index: number;
  documentId: string;
  title: string;
  snippet: string;
  relevance: number;
  docType: string;
}

export interface Confidence {
  level: "high" | "medium" | "low" | "none";
  score: number;
  reason: string;
  sourcesUsed: number;
  averageRelevance: number;
}

export interface StreamMeta {
  conversationId?: string;
  confidence?: Confidence;
  citations?: Citation[];
  searchMethod?: string;
  messageId?: string;
}

export interface StreamCallbacks {
  onDelta: (text: string) => void;
  onMeta?: (meta: StreamMeta) => void;
  onDone?: () => void;
  onError: (message: string) => void;
}

export function useConciergeStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const stream = useCallback(
    async (
      payload: { message: string; conversationId?: string },
      callbacks: StreamCallbacks,
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const token = localStorage.getItem("auth_token");
      try {
        const response = await fetch("/api/concierge/chat/stream", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token ?? ""}`,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          callbacks.onError("Stream request failed");
          setIsStreaming(false);
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            try {
              const payload = JSON.parse(line.slice(6)) as {
                type: "meta" | "delta" | "chunk" | "done" | "error";
                text?: string;
                error?: string;
                conversationId?: string;
                confidence?: Confidence;
                citations?: Citation[];
                searchMethod?: string;
                messageId?: string;
              };
              if (payload.type === "meta") {
                callbacks.onMeta?.({
                  conversationId: payload.conversationId,
                  confidence: payload.confidence,
                  citations: payload.citations,
                  searchMethod: payload.searchMethod,
                  messageId: payload.messageId,
                });
              } else if (
                (payload.type === "delta" || payload.type === "chunk") &&
                payload.text
              ) {
                callbacks.onDelta(payload.text);
              } else if (payload.type === "done") {
                callbacks.onDone?.();
              } else if (payload.type === "error") {
                callbacks.onError(payload.error ?? "Unknown error");
              }
            } catch {
              /* malformed SSE line — skip */
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        callbacks.onError("Connection lost. Please try again.");
      } finally {
        setIsStreaming(false);
      }
    },
    [],
  );

  const streamWithFile = useCallback(
    async (
      payload: { message: string; conversationId?: string; file: File },
      callbacks: StreamCallbacks,
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const token = localStorage.getItem("auth_token");
      const formData = new FormData();
      formData.append("file", payload.file);
      formData.append("message", payload.message);
      if (payload.conversationId)
        formData.append("conversationId", payload.conversationId);

      try {
        const response = await fetch("/api/concierge/chat/stream-with-file", {
          method: "POST",
          headers: { Authorization: `Bearer ${token ?? ""}` },
          body: formData,
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          callbacks.onError("File stream request failed");
          setIsStreaming(false);
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            try {
              const evt = JSON.parse(line.slice(6)) as {
                type: "meta" | "delta" | "chunk" | "done" | "error";
                text?: string;
                error?: string;
                conversationId?: string;
                confidence?: Confidence;
                citations?: Citation[];
                searchMethod?: string;
                messageId?: string;
              };
              if (evt.type === "meta") {
                callbacks.onMeta?.({
                  conversationId: evt.conversationId,
                  confidence: evt.confidence,
                  citations: evt.citations,
                  searchMethod: evt.searchMethod,
                  messageId: evt.messageId,
                });
              } else if (
                (evt.type === "delta" || evt.type === "chunk") &&
                evt.text
              ) {
                callbacks.onDelta(evt.text);
              } else if (evt.type === "done") {
                callbacks.onDone?.();
              } else if (evt.type === "error") {
                callbacks.onError(evt.error ?? "Unknown error");
              }
            } catch {
              /* malformed SSE line — skip */
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        callbacks.onError("Connection lost. Please try again.");
      } finally {
        setIsStreaming(false);
      }
    },
    [],
  );

  return { isStreaming, stream, streamWithFile, abort };
}
