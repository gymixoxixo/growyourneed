import { useLocation } from "react-router-dom";

function isAllowedSubroute<T extends string>(
  allowed: readonly T[],
  segment: string | undefined,
): segment is T {
  return typeof segment === "string" && allowed.some((item) => item === segment);
}

export function useProviderSubroute<T extends string>(
  allowed: readonly T[],
  fallback: T,
): T {
  const location = useLocation();
  const segment = location.pathname.split("/").filter(Boolean)[2];
  return isAllowedSubroute(allowed, segment) ? segment : fallback;
}
