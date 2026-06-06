import axios from "axios";
import { auth, getCurrentUserToken, logoutUser } from "../firebase";

const api = axios.create({
  // If not set, use relative URLs so Vite proxy (/api -> backend) works in dev.
  baseURL:
    import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "",
  // Treat 304 as non-fatal (some proxies/servers may still emit it).
  validateStatus: (status) => status >= 200 && status < 400,
});

api.interceptors.request.use(async (config) => {
  const token = await getCurrentUserToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || "");
    const skipLogout = Boolean(error?.config?.skipAuthLogout);
    const isAuthBootstrap =
      url.includes("/api/auth/me") || url.includes("/api/auth/sync");

    // Do not auto-logout on the auth bootstrap calls.
    // Those can legitimately 401 when the backend hasn't synced the Firebase user yet.
    if (status === 401 && !skipLogout && !isAuthBootstrap) {
      // One retry with a forced token refresh.
      // This prevents "login -> immediate logout" races when a request fires before the token is ready.
      const cfg = error?.config || {};
      if (!cfg.__retryAfterRefresh) {
        cfg.__retryAfterRefresh = true;
        try {
          const user = auth.currentUser;
          if (user) {
            const fresh = await user.getIdToken(true);
            cfg.headers = cfg.headers || {};
            cfg.headers.Authorization = `Bearer ${fresh}`;
            return api.request(cfg);
          }
        } catch (_) {
          // fall through to logout behavior
        }
      }

      try {
        await logoutUser();
      } catch (_) {
        // ignore
      }
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;

