import {
  JarvisChatHeader,
  JarvisComposer,
  JarvisHistoryPanel,
  JarvisMessagesPanel,
  JarvisUnavailableBanner,
} from "./components";
import type { ProviderJarvisController } from "./types";

interface JarvisChatViewProps {
  controller: ProviderJarvisController;
}

export function JarvisChatView({ controller }: JarvisChatViewProps) {
  return (
    <main className="grid h-full min-h-0 gap-5 overflow-hidden px-3 py-4 md:px-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <JarvisHistoryPanel
        conversations={controller.conversations}
        conversationsIsLoading={controller.conversationsIsLoading}
        selectedConversationId={controller.selectedConversationId}
        beginNewChat={controller.beginNewChat}
        selectConversation={controller.selectConversation}
      />

      <section className="flex min-h-0 flex-col overflow-hidden rounded-[2rem] border border-slate-200/80 bg-linear-to-b from-white via-slate-50 to-white shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_18px_42px_rgba(15,23,42,0.08)]">
        <JarvisChatHeader provider={controller.provider} />
        <JarvisUnavailableBanner
          provider={controller.provider}
          providerReady={controller.providerReady}
          startProvider={controller.startProvider}
          startProviderIsPending={controller.startProviderIsPending}
        />

        <div className="min-h-0 flex-1 overflow-auto px-5 py-5">
          <JarvisMessagesPanel
            selectedConversationId={controller.selectedConversationId}
            messages={controller.messages}
            messagesIsLoading={controller.messagesIsLoading}
            messagesIsError={controller.messagesIsError}
            messagesError={controller.messagesError}
            refetchMessages={controller.refetchMessages}
            suggestions={controller.suggestions}
            setDraft={controller.setDraft}
          />
        </div>

        {controller.sendError ? (
          <div className="border-t border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-700">
            {controller.sendError}
          </div>
        ) : null}

        <JarvisComposer
          draft={controller.draft}
          providerReady={controller.providerReady}
          isStreaming={controller.isStreaming}
          voice={controller.voice}
          setDraft={controller.setDraft}
          submit={controller.submit}
          abort={controller.abort}
        />
      </section>
    </main>
  );
}
