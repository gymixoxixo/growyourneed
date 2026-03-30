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
    const token = params.get("token");
    const refreshToken = params.get("refreshToken");
    const userStr = params.get("user");
    const error = params.get("error");

    if (error || !token) {
      navigate(`/login?error=${error ?? "oauth_failed"}`, { replace: true });
      return;
    }

    let user: StoredAuthUser | null = null;
    if (userStr) {
      try {
        user = JSON.parse(userStr) as StoredAuthUser;
      } catch {
        user = null;
      }
    }

    persistAuthSession({
      token,
      refreshToken,
      user,
    });

    window.location.href = getDefaultRouteForUser(user);
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-950">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  );
}
