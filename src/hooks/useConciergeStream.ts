/**
 * useConciergeStream - shared SSE streaming hook for all role concierge pages.
 * Handles the fetch + ReadableStream lifecycle for /api/concierge/chat/stream
 * and /api/concierge/chat/stream-with-file.
 */
import { useCallback, useRef, useState } from "react";
import type {
  ConciergeAttachment,
  ConciergeCitation,
  ConciergeConfidence,
  ConciergeStreamEventPayload,
  ConciergeStreamMeta,
} from "../../shared/concierge";
import { readAuthToken } from "../lib/auth-session";

export type Citation = ConciergeCitation;
export type Confidence = ConciergeConfidence;
export type StreamAttachment = ConciergeAttachment;
export type StreamMeta = ConciergeStreamMeta;

export interface StreamCallbacks {
  onStart?: () => void;
  onDelta: (text: string) => void;
  onMeta?: (meta: StreamMeta) => void;
  onDone?: () => void;
  onError: (message: string) => void;
}

type StreamEventPayload = ConciergeStreamEventPayload;

const missingAuthMessage = "You are not logged in. Please sign in again.";

async function readErrorMessage(response: Response, fallback: string) {
  try {
    const data = (await response.json()) as { message?: string; error?: string };
    return data.message || data.error || fallback;
  } catch {
    return fallback;
  }
}

function handleStreamPayload(
  payload: StreamEventPayload,
  callbacks: StreamCallbacks,
) {
  if (payload.type === "meta") {
    callbacks.onMeta?.({
      conversationId: payload.conversationId,
      confidence: payload.confidence,
      citations: payload.citations,
      searchMethod: payload.searchMethod,
      messageId: payload.messageId,
      attachment: payload.attachment,
    });
    return;
  }

  if ((payload.type === "delta" || payload.type === "chunk") && payload.text) {
    callbacks.onDelta(payload.text);
    return;
  }

  if (payload.type === "done") {
    if (payload.messageId) {
      callbacks.onMeta?.({ messageId: payload.messageId });
    }
    callbacks.onDone?.();
    return;
  }

  if (payload.type === "error") {
    callbacks.onError(payload.error ?? "Unknown error");
  }
}

function flushEventBlock(block: string, callbacks: StreamCallbacks) {
  for (const line of block.split("\n")) {
    if (!line.startsWith("data: ")) continue;

    try {
      const payload = JSON.parse(line.slice(6)) as StreamEventPayload;
      handleStreamPayload(payload, callbacks);
    } catch {
      /* malformed SSE line - skip */
    }
  }
}

async function consumeStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  callbacks: StreamCallbacks,
) {
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() || "";

    for (const block of blocks) {
      flushEventBlock(block, callbacks);
    }

    if (done) {
      if (buffer.trim()) {
        flushEventBlock(buffer, callbacks);
      }
      break;
    }
  }
}

async function openStream(
  request: Promise<Response>,
  callbacks: StreamCallbacks,
  fallbackError: string,
) {
  const response = await request;

  if (!response.ok || !response.body) {
    callbacks.onError(await readErrorMessage(response, fallbackError));
    return false;
  }

  const responseConversationId =
    response.headers.get("X-Conversation-Id") ?? undefined;
  if (responseConversationId) {
    callbacks.onMeta?.({ conversationId: responseConversationId });
  }

  callbacks.onStart?.();
  await consumeStream(response.body.getReader(), callbacks);
  return true;
}

export function useConciergeStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const stream = useCallback(
    async (
      payload: { message: string; conversationId?: string },
      callbacks: StreamCallbacks,
    ) => {
      abortRef.current?.abort();
      const token = readAuthToken();
      if (!token) {
        callbacks.onError(missingAuthMessage);
        setIsStreaming(false);
        abortRef.current = null;
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      try {
        await openStream(
          fetch("/api/concierge/chat/stream", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token ?? ""}`,
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          }),
          callbacks,
          "Stream request failed",
        );
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        callbacks.onError("Connection lost. Please try again.");
      } finally {
        setIsStreaming(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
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
      const token = readAuthToken();
      if (!token) {
        callbacks.onError(missingAuthMessage);
        setIsStreaming(false);
        abortRef.current = null;
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const formData = new FormData();
      formData.append("file", payload.file);
      formData.append("message", payload.message);
      if (payload.conversationId) {
        formData.append("conversationId", payload.conversationId);
      }

      try {
        await openStream(
          fetch("/api/concierge/chat/stream-with-file", {
            method: "POST",
            headers: { Authorization: `Bearer ${token ?? ""}` },
            body: formData,
            signal: controller.signal,
          }),
          callbacks,
          "File stream request failed",
        );
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        callbacks.onError("Connection lost. Please try again.");
      } finally {
        setIsStreaming(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [],
  );

  return { isStreaming, stream, streamWithFile, abort };
}
