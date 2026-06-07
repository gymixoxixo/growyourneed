import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { StoredAuthUser } from "./auth-routing";

const AUTH_TOKEN_KEY = "auth_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const USER_KEY = "user";
export const AUTH_SESSION_EVENT = "auth-session-change";

interface PersistAuthSessionInput {
  token?: string | null;
  refreshToken?: string | null;
  user?: StoredAuthUser | null;
}

interface AuthSessionSnapshot {
  token: string | null;
  refreshToken: string | null;
  user: StoredAuthUser;
  isAuthenticated: boolean;
}

interface AuthSessionContextValue extends AuthSessionSnapshot {
  refresh: () => void;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

const canUseStorage = () =>
  typeof window !== "undefined" && typeof window.localStorage !== "undefined";

const emitAuthSessionChange = () => {
  if (!canUseStorage()) return;
  window.dispatchEvent(new CustomEvent(AUTH_SESSION_EVENT));
};

export function readAuthToken() {
  return canUseStorage() ? window.localStorage.getItem(AUTH_TOKEN_KEY) : null;
}

export function readRefreshToken() {
  return canUseStorage() ? window.localStorage.getItem(REFRESH_TOKEN_KEY) : null;
}

export function readStoredUser(): StoredAuthUser {
  if (!canUseStorage()) return {};

  try {
    return JSON.parse(window.localStorage.getItem(USER_KEY) || "{}") as StoredAuthUser;
  } catch {
    return {};
  }
}

export function persistAuthSession(input: PersistAuthSessionInput) {
  if (!canUseStorage()) return;

  if (input.token) {
    window.localStorage.setItem(AUTH_TOKEN_KEY, input.token);
  } else {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  }

  if (input.refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, input.refreshToken);
  } else {
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  }

  if (input.user) {
    window.localStorage.setItem(USER_KEY, JSON.stringify(input.user));
  } else {
    window.localStorage.removeItem(USER_KEY);
  }

  emitAuthSessionChange();
}

export function persistAuthTokens(input: {
  token?: string | null;
  refreshToken?: string | null;
}) {
  persistAuthSession({
    token: input.token,
    refreshToken: input.refreshToken,
    user: readStoredUser(),
  });
}

export function mergeStoredUser(user: Partial<StoredAuthUser>) {
  persistAuthSession({
    token: readAuthToken(),
    refreshToken: readRefreshToken(),
    user: { ...readStoredUser(), ...user },
  });
}

export function clearAuthSession() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  emitAuthSessionChange();
}

export async function logoutAuthSession() {
  const token = readAuthToken();
  const refreshToken = readRefreshToken();

  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(
        refreshToken ? { refreshToken } : {},
      ),
    });
  } catch {
    // Local logout should never be blocked by a failed network request.
  } finally {
    clearAuthSession();
  }
}

const buildSnapshot = (): AuthSessionSnapshot => {
  const token = readAuthToken();
  const refreshToken = readRefreshToken();
  const user = readStoredUser();

  return {
    token,
    refreshToken,
    user,
    isAuthenticated: Boolean(token),
  };
};

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSessionSnapshot>(buildSnapshot);

  useEffect(() => {
    const handleChange = () => setSession(buildSnapshot());
    window.addEventListener(AUTH_SESSION_EVENT, handleChange as EventListener);
    window.addEventListener("storage", handleChange);
    return () => {
      window.removeEventListener(
        AUTH_SESSION_EVENT,
        handleChange as EventListener,
      );
      window.removeEventListener("storage", handleChange);
    };
  }, []);

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      ...session,
      refresh: () => setSession(buildSnapshot()),
    }),
    [session],
  );

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession() {
  const context = useContext(AuthSessionContext);
  if (!context) {
    throw new Error("useAuthSession must be used within AuthSessionProvider");
  }
  return context;
}
