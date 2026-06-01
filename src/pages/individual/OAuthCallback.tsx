import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { persistAuthSession } from "../../lib/auth-session";
import {
  getDefaultRouteForUser,
  type StoredAuthUser,
} from "../../lib/auth-routing";

export default function OAuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const error = params.get("error");

    if (error || !code) {
      navigate(`/login?error=${error ?? "oauth_failed"}`, { replace: true });
      return;
    }

    const completeOAuth = async () => {
      try {
        const response = await fetch("/api/auth/oauth/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });

        const payload = (await response.json()) as {
          token?: string;
          refreshToken?: string;
          user?: StoredAuthUser;
          message?: string;
        };

        if (!response.ok || !payload.token) {
          navigate(
            `/login?error=${encodeURIComponent(payload.message || "oauth_failed")}`,
            {
              replace: true,
            },
          );
          return;
        }

        persistAuthSession({
          token: payload.token,
          refreshToken: payload.refreshToken,
          user: payload.user ?? null,
        });

        window.history.replaceState({}, document.title, "/auth/callback");
        window.location.replace(getDefaultRouteForUser(payload.user));
      } catch {
        navigate("/login?error=oauth_failed", { replace: true });
      }
    };

    void completeOAuth();
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-950">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  );
}
