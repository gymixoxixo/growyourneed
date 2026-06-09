import { GoogleGenAI } from "@google/genai";
import config from "../config";

interface OllamaGenerateResponse {
  response?: string;
}

const parseOllamaResponseLine = (line: string): string | null => {
  if (!line.trim()) {
    return null;
  }

  const json = JSON.parse(line) as OllamaGenerateResponse;
  return json.response ?? null;
};

const parseOllamaResponseLines = (lines: string[]) => {
  return lines.flatMap((line) => {
    const response = parseOllamaResponseLine(line);
    return response ? [response] : [];
  });
};

const splitCompleteLines = (buffer: string) => {
  const lines = buffer.split("\n");
  return {
    lines,
    remainder: lines.pop() ?? "",
  };
};

async function generateWithGemini(prompt: string): Promise<string> {
  const genAI = new GoogleGenAI({ apiKey: config.geminiApiKey });
  const result = await genAI.models.generateContent({
    model: "gemini-1.5-flash",
    contents: prompt,
  });
  return result.text ?? "";
}

async function* streamWithGemini(prompt: string): AsyncGenerator<string> {
  const genAI = new GoogleGenAI({ apiKey: config.geminiApiKey });
  const result = await genAI.models.generateContentStream({
    model: "gemini-1.5-flash",
    contents: prompt,
  });
  for await (const chunk of result) {
    const text = chunk.text;
    if (text) yield text;
  }
}

async function generateWithOllama(prompt: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollamaModel,
        prompt,
        stream: false,
        options: {
          num_predict: 256,
          temperature: 0.4,
          top_p: 0.9,
          num_ctx: 1536,
        },
        keep_alive: "10m",
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Ollama error: ${res.status} ${res.statusText}`);
    const json = (await res.json()) as OllamaGenerateResponse;
    return json.response ?? "";
  } finally {
    clearTimeout(timer);
  }
}

async function* streamWithOllama(prompt: string, signal?: AbortSignal): AsyncGenerator<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    const res = await fetch(`${config.ollamaBaseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollamaModel,
        prompt,
        stream: true,
        options: {
          num_predict: 256,
          temperature: 0.4,
          top_p: 0.9,
          num_ctx: 1536,
        },
        keep_alive: "10m",
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Ollama error: ${res.status} ${res.statusText}`);
    if (!res.body) throw new Error("Ollama returned no body");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunk = splitCompleteLines(buffer);
      buffer = chunk.remainder;
      for (const text of parseOllamaResponseLines(chunk.lines)) {
        yield text;
      }
    }

    for (const text of parseOllamaResponseLines([buffer])) {
      yield text;
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function generateConciergeResponse(prompt: string): Promise<string> {
  if (config.aiProvider === "gemini") return generateWithGemini(prompt);
  return generateWithOllama(prompt);
}

export function streamConciergeResponse(
  prompt: string,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  if (config.aiProvider === "gemini") return streamWithGemini(prompt);
  return streamWithOllama(prompt, signal);
}
