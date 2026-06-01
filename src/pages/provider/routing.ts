import { useLocation } from "react-router-dom";

export function useProviderSubroute<T extends string>(
  allowed: readonly T[],
  fallback: T,
): T {
  const location = useLocation();
  const segment = location.pathname.split("/").filter(Boolean)[2];
  return allowed.includes(segment as T) ? (segment as T) : fallback;
}
