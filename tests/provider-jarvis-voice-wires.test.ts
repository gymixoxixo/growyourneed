import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

describe("provider Jarvis voice wiring", () => {
  it("adds browser-native voice contracts to the provider Jarvis controller", () => {
    const types = read("apps/web/src/pages/provider/Jarvis/types.ts");
    const controller = read("apps/web/src/pages/provider/Jarvis/useProviderJarvisController.ts");

    expect(types).toContain("ProviderJarvisVoiceController");
    expect(types).toContain("recognitionSupported: boolean");
    expect(types).toContain("speechSupported: boolean");
    expect(types).toContain("toggleListening: () => void");
    expect(types).toContain("toggleSpeech: () => void");
    expect(controller).toContain("useJarvisVoice");
    expect(controller).toContain("voice,");
  });

  it("uses real browser speech APIs and the existing Ollama-backed Jarvis stream", () => {
    const voice = read("apps/web/src/pages/provider/Jarvis/useJarvisVoice.ts");
    const controller = read("apps/web/src/pages/provider/Jarvis/useProviderJarvisController.ts");

    expect(voice).toContain("SpeechRecognition");
    expect(voice).toContain("webkitSpeechRecognition");
    expect(voice).toContain("speechSynthesis");
    expect(voice).toContain("SpeechSynthesisUtterance");
    expect(voice).toContain("appendTranscript");
    expect(controller).toContain('streamUrl: "/api/provider/concierge/chat/stream"');
  });

  it("renders mic and spoken-reply controls in the provider Jarvis composer", () => {
    const components = read("apps/web/src/pages/provider/Jarvis/components.tsx");
    const chatView = read("apps/web/src/pages/provider/Jarvis/ChatView.tsx");

    expect(components).toContain("Mic");
    expect(components).toContain("MicOff");
    expect(components).toContain("Volume2");
    expect(components).toContain("VolumeX");
    expect(components).toContain("provider.jarvis.voice.startListening");
    expect(components).toContain("provider.jarvis.voice.enableSpeech");
    expect(components).toContain("voice.toggleListening");
    expect(components).toContain("voice.toggleSpeech");
    expect(chatView).toContain("voice={controller.voice}");
  });
});
