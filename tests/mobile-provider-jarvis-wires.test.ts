import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("mobile provider Jarvis workflow wiring", () => {
  it("uses shared provider concierge contracts for the native mobile workflow", () => {
    const app = read("mobile/App.tsx");
    const concierge = read("shared/concierge.ts");

    expect(concierge).toContain('provider: "ollama" | "gemini"');
    expect(concierge).toContain("export type ProviderJarvisConversation = ConciergeConversation");
    expect(concierge).toContain("export type ProviderJarvisChatMessage = ConciergeChatMessage");
    expect(concierge).toContain("export interface ProviderJarvisChatResponse");
    expect(app).toContain('from "../shared/concierge"');
    expect(app).toContain("ConciergeProviderInfo");
    expect(app).toContain("ProviderJarvisConversation");
    expect(app).toContain("ProviderJarvisChatMessage");
    expect(app).toContain("ProviderJarvisChatResponse");
    expect(app).toContain("ProviderJarvisSnapshot");
  });

  it("parses provider Jarvis runtime, conversations, messages, and chat responses strictly", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain("function parseConciergeProviderInfo");
    expect(app).toContain("function parseProviderJarvisConversation");
    expect(app).toContain("function parseProviderJarvisChatMessage");
    expect(app).toContain("function parseProviderJarvisChatResponse");
    expect(app).toContain("isOneOf(provider, conciergeProviderIds)");
    expect(app).toContain("isOneOf(providerStatus, conciergeProviderStatuses)");
    expect(app).toContain("isOneOf(role, conciergeChatRoles)");
    expect(app).toContain("schoolId === null");
    expect(app).toContain("individualAccountId === null");
  });
});

describe("mobile provider Jarvis native workflow", () => {
  it("loads and mutates provider Jarvis through real provider concierge API endpoints", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('request("/provider/concierge/ai-provider")');
    expect(app).toContain('request("/provider/concierge/conversations")');
    expect(app).toContain(
      "await request(`/provider/concierge/conversations/${latestConversation.id}/messages`)",
    );
    expect(app).toContain('request("/provider/concierge/ai-provider/start"');
    expect(app).toContain('request("/provider/concierge/chat"');
    expect(app).toContain("mobileProviderJarvisQueryKey(apiBase)");
  });

  it("routes provider Jarvis to a native workflow with truthful states", () => {
    const app = read("mobile/App.tsx");

    expect(app).toContain('id: "provider-jarvis"');
    expect(app).toContain("function ProviderJarvisWorkflow");
    expect(app).toContain('workflow.id === "provider-jarvis"');
    expect(app).toContain("<ProviderJarvisWorkflow");
    expect(app).toContain(
      "Real provider AI concierge, readiness, conversation history, and operational chat.",
    );
    expect(app).toContain("Loading provider Jarvis concierge.");
    expect(app).toContain("Retry provider Jarvis");
    expect(app).toContain("Start Jarvis provider");
    expect(app).toContain("No provider Jarvis conversations exist yet.");
    expect(app).not.toContain('from "react-native-webview"');
    expect(app).not.toContain("<WebView");
  });
});
