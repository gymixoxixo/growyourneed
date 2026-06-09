import { useTranslation } from "react-i18next";
import { getProviderErrorMessage } from "../api";
import { InlineErrorState, InlineLoadingState } from "../ui";
import { JarvisChatView } from "./ChatView";
import { JarvisReadinessView } from "./ReadinessView";
import { useProviderJarvisController } from "./useProviderJarvisController";

export default function ProviderJarvis() {
  const { t } = useTranslation();
  const controller = useProviderJarvisController();

  if (controller.providerIsLoading) {
    return (
      <InlineLoadingState
        label={t("provider.jarvis.loading", { defaultValue: "Loading Jarvis" })}
      />
    );
  }

  if (controller.providerIsError) {
    return (
      <InlineErrorState
        title={t("provider.jarvis.loadErrorTitle", { defaultValue: "Jarvis is unavailable" })}
        description={getProviderErrorMessage(
          controller.providerError,
          t("provider.jarvis.loadErrorDescription", {
            defaultValue: "The provider concierge status could not be loaded.",
          }),
        )}
        onRetry={controller.refetchProvider}
      />
    );
  }

  if (controller.activeTab === "readiness") {
    return (
      <JarvisReadinessView
        provider={controller.provider}
        providerReady={controller.providerReady}
        refetchProvider={controller.refetchProvider}
        startProvider={controller.startProvider}
        startProviderIsPending={controller.startProviderIsPending}
        startProviderIsError={controller.startProviderIsError}
        startProviderError={controller.startProviderError}
      />
    );
  }

  return <JarvisChatView controller={controller} />;
}
