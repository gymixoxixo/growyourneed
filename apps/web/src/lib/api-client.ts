import axios from "axios";
import {
  clearAuthSession,
  persistAuthTokens,
  readAuthToken,
  readRefreshToken,
} from "./auth-session";

const apiClient = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

const LOGIN_ROUTE = "/login";
let authRedirectInFlight = false;

function redirectToLogin() {
  clearAuthSession();

  if (typeof window === "undefined" || authRedirectInFlight) {
    return;
  }

  authRedirectInFlight = true;

  if (window.location.pathname !== LOGIN_ROUTE) {
    window.history.replaceState(window.history.state, "", LOGIN_ROUTE);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  window.setTimeout(() => {
    authRedirectInFlight = false;
  }, 0);
}

// Request interceptor for adding auth token
apiClient.interceptors.request.use((config) => {
  const token = readAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: {
  resolve: (token: string) => void;
  reject: (err: Error) => void;
}[] = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  for (const request of failedQueue) {
    if (token) {
      request.resolve(token);
    } else {
      request.reject(error ?? new Error("Token refresh failed"));
    }
  }
  failedQueue = [];
};

// Response interceptor with token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't try to refresh on auth endpoints themselves
      if (originalRequest.url?.includes("/auth/")) {
        redirectToLogin();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return apiClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = readRefreshToken();
      if (!refreshToken) {
        redirectToLogin();
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post("/api/auth/refresh-token", {
          refreshToken,
        });
        const newToken = data.token;
        persistAuthTokens({
          token: newToken,
          refreshToken: data.refreshToken,
        });
        processQueue(null, newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(
          refreshError instanceof Error ? refreshError : new Error("Token refresh failed"),
          null,
        );
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
