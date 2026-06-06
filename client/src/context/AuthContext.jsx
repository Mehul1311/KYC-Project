import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import api from "../api/axios";
import { auth } from "../firebase";
import PageLoader from "../components/PageLoader";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user || null);
      if (!user) {
        setUserProfile(null);
        setLoading(false);
        return;
      }

      try {
        const res = await api.get("/api/auth/me", { skipAuthLogout: true });
        setUserProfile(res?.data?.data?.user ?? null);
      } catch (err) {
        // If backend doesn't know this Firebase user yet, sync it then retry /me.
        if (err?.response?.status === 401) {
          try {
            await api.post("/api/auth/sync", {
              name:
                user.displayName ||
                user.email ||
                user.phoneNumber ||
                "User",
              email: user.email || undefined,
              phone: user.phoneNumber || undefined,
              uid: user.uid,
            }, { skipAuthLogout: true });
            const res2 = await api.get("/api/auth/me", { skipAuthLogout: true });
            setUserProfile(res2?.data?.data?.user ?? null);
          } catch (_) {
            setUserProfile(null);
          }
        } else {
          setUserProfile(null);
        }
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const isAdmin = userProfile?.role === "admin";

  const value = useMemo(
    () => ({
      currentUser,
      userProfile,
      loading,
      isAdmin,
      setUserProfile,
    }),
    [currentUser, userProfile, loading, isAdmin]
  );

  if (loading) return <PageLoader />;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

