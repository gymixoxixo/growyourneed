import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JarvisMessage, ProviderJarvisVoiceController } from "./types";

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionResultList {
  length: number;
  item(index: number): BrowserSpeechRecognitionResult;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: BrowserSpeechRecognitionResultList;
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onend: (() => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface BrowserSpeechRecognitionConstructor {
  new (): BrowserSpeechRecognition;
}

type JarvisVoiceWindow = Window &
  typeof globalThis & {
    SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };

interface UseJarvisVoiceOptions {
  draft: string;
  isStreaming: boolean;
  messages: JarvisMessage[];
  providerReady: boolean;
  setDraft: (value: string) => void;
}

interface RecognitionStartOptions {
  draftRef: MutableRefObject<string>;
  isStreaming: boolean;
  providerReady: boolean;
  recognitionRef: MutableRefObject<BrowserSpeechRecognition | null>;
  setDraft: (value: string) => void;
  setInterimTranscript: (value: string) => void;
  setIsListening: (value: boolean) => void;
  setVoiceError: (value: string | null) => void;
}

const getVoiceWindow = () => (typeof window === "undefined" ? null : (window as JarvisVoiceWindow));

const getRecognitionConstructor = () => {
  const voiceWindow = getVoiceWindow();
  return voiceWindow?.SpeechRecognition ?? voiceWindow?.webkitSpeechRecognition ?? null;
};

const readRecognitionAlternative = (
  result: BrowserSpeechRecognitionResult,
): BrowserSpeechRecognitionAlternative | null => {
  if (result.length <= 0) {
    return null;
  }

  try {
    return result.item(0);
  } catch {
    return null;
  }
};

const lastSavedAssistantMessage = (messages: JarvisMessage[]) => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role === "assistant" && message.status === "saved" && message.content.trim()) {
      return message;
    }
  }

  return null;
};

function appendTranscript(draft: string, transcript: string) {
  const normalizedDraft = draft.trim();
  const normalizedTranscript = transcript.replace(/\s+/g, " ").trim();
  if (!normalizedTranscript) {
    return draft;
  }

  return normalizedDraft ? `${normalizedDraft} ${normalizedTranscript}` : normalizedTranscript;
}

function canSpeak() {
  const voiceWindow = getVoiceWindow();
  return Boolean(voiceWindow?.speechSynthesis && voiceWindow.SpeechSynthesisUtterance);
}

function speak(text: string) {
  const voiceWindow = getVoiceWindow();
  if (!(voiceWindow?.speechSynthesis && voiceWindow.SpeechSynthesisUtterance)) {
    return;
  }

  voiceWindow.speechSynthesis.cancel();
  const utterance = new voiceWindow.SpeechSynthesisUtterance(text);
  utterance.lang = navigator.language || "en-US";
  utterance.rate = 1;
  utterance.pitch = 1;
  voiceWindow.speechSynthesis.speak(utterance);
}

function cancelSpeech() {
  const voiceWindow = getVoiceWindow();
  voiceWindow?.speechSynthesis?.cancel();
}

function handleRecognitionResult(
  event: BrowserSpeechRecognitionEvent,
  options: Pick<RecognitionStartOptions, "draftRef" | "setDraft" | "setInterimTranscript">,
) {
  let finalTranscript = "";
  let nextInterimTranscript = "";

  for (let index = event.resultIndex; index < event.results.length; index += 1) {
    const result = event.results.item(index);
    const alternative = readRecognitionAlternative(result);
    if (!alternative) {
      continue;
    }

    if (result.isFinal) {
      finalTranscript = `${finalTranscript} ${alternative.transcript}`;
    } else {
      nextInterimTranscript = `${nextInterimTranscript} ${alternative.transcript}`;
    }
  }

  if (finalTranscript.trim()) {
    const nextDraft = appendTranscript(options.draftRef.current, finalTranscript);
    options.draftRef.current = nextDraft;
    options.setDraft(nextDraft);
    options.setInterimTranscript("");
    return;
  }

  options.setInterimTranscript(nextInterimTranscript.trim());
}

function bindRecognitionHandlers(
  recognition: BrowserSpeechRecognition,
  options: RecognitionStartOptions,
) {
  recognition.onresult = (event) => handleRecognitionResult(event, options);
  recognition.onerror = (event) => {
    options.setVoiceError(event.message || `Voice input stopped: ${event.error}.`);
    options.setIsListening(false);
    options.setInterimTranscript("");
    options.recognitionRef.current = null;
  };
  recognition.onend = () => {
    options.setIsListening(false);
    options.setInterimTranscript("");
    options.recognitionRef.current = null;
  };
}

function startSpeechRecognition(options: RecognitionStartOptions) {
  const Recognition = getRecognitionConstructor();
  if (!Recognition) {
    options.setVoiceError("Voice input is not supported in this browser.");
    return;
  }

  if (!options.providerReady || options.isStreaming) {
    options.setVoiceError("Jarvis must be ready and idle before voice input can start.");
    return;
  }

  const recognition = new Recognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = navigator.language || "en-US";
  bindRecognitionHandlers(recognition, options);

  try {
    recognition.start();
    options.recognitionRef.current = recognition;
    options.setVoiceError(null);
    options.setIsListening(true);
  } catch (error) {
    options.setVoiceError(error instanceof Error ? error.message : "Voice input could not start.");
    options.recognitionRef.current = null;
    options.setIsListening(false);
  }
}

function useSyncedDraftRef(draft: string) {
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  return draftRef;
}

function useSpokenJarvisReplies({
  isStreaming,
  messages,
  speechEnabled,
  speechSupported,
}: Pick<UseJarvisVoiceOptions, "isStreaming" | "messages"> & {
  speechEnabled: boolean;
  speechSupported: boolean;
}) {
  const lastSpokenMessageIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!(speechEnabled && speechSupported && !isStreaming)) {
      return;
    }

    const assistantMessage = lastSavedAssistantMessage(messages);
    if (!assistantMessage || assistantMessage.id === lastSpokenMessageIdRef.current) {
      return;
    }

    lastSpokenMessageIdRef.current = assistantMessage.id;
    speak(assistantMessage.content);
  }, [isStreaming, messages, speechEnabled, speechSupported]);
}

function useSpeechToggle(speechSupported: boolean, setVoiceError: (value: string | null) => void) {
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const toggleSpeech = useCallback(() => {
    if (!speechSupported) {
      setVoiceError("Spoken replies are not supported in this browser.");
      return;
    }

    setSpeechEnabled((enabled) => {
      if (enabled) {
        cancelSpeech();
      }
      return !enabled;
    });
    setVoiceError(null);
  }, [speechSupported, setVoiceError]);

  return { speechEnabled, toggleSpeech };
}

function useListeningToggle(options: RecognitionStartOptions) {
  const [isListening, setIsListening] = useState(false);
  const stopListening = useCallback(() => {
    options.recognitionRef.current?.stop();
    options.recognitionRef.current = null;
    setIsListening(false);
    options.setInterimTranscript("");
  }, [options]);

  const startListening = useCallback(() => {
    startSpeechRecognition({ ...options, setIsListening });
  }, [options]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
      return;
    }

    startListening();
  }, [isListening, startListening, stopListening]);

  return { isListening, toggleListening };
}

export function useJarvisVoice({
  draft,
  isStreaming,
  messages,
  providerReady,
  setDraft,
}: UseJarvisVoiceOptions): ProviderJarvisVoiceController {
  const draftRef = useSyncedDraftRef(draft);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionSupported = useMemo(() => Boolean(getRecognitionConstructor()), []);
  const speechSupported = useMemo(() => canSpeak(), []);
  const { speechEnabled, toggleSpeech } = useSpeechToggle(speechSupported, setVoiceError);
  const recognitionOptions = useMemo<RecognitionStartOptions>(
    () => ({
      draftRef,
      isStreaming,
      providerReady,
      recognitionRef,
      setDraft,
      setInterimTranscript,
      setIsListening: () => undefined,
      setVoiceError,
    }),
    [draftRef, isStreaming, providerReady, setDraft],
  );
  const { isListening, toggleListening } = useListeningToggle(recognitionOptions);

  useSpokenJarvisReplies({ isStreaming, messages, speechEnabled, speechSupported });

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      cancelSpeech();
    };
  }, []);

  return {
    recognitionSupported,
    speechSupported,
    isListening,
    speechEnabled,
    interimTranscript,
    voiceError,
    toggleListening,
    toggleSpeech,
    stopSpeaking: cancelSpeech,
  };
}
