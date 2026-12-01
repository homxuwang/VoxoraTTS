"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Profile } from "@/types/database";

export interface AuthUser {
  id: string;
  email: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  signInWithGoogle: (nextPath?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateCreditsBalance: (newBalance: number) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialProfile = null,
}: {
  children: React.ReactNode;
  initialProfile?: Profile | null;
}) {
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [loading, setLoading] = useState<boolean>(
    !initialProfile && !isStaticPreview
  );

  const user = useMemo<AuthUser | null>(
    () => (profile ? { id: profile.id, email: profile.email } : null),
    [profile]
  );

  const refreshProfile = useCallback(async () => {
    if (isStaticPreview) {
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setProfile(null);
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        profile?: Profile | null;
      };
      setProfile(data.authenticated && data.profile ? data.profile : null);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [isStaticPreview]);

  useEffect(() => {
    if (initialProfile || isStaticPreview) {
      setLoading(false);
      return;
    }
    void refreshProfile();
  }, [initialProfile, isStaticPreview, refreshProfile]);

  const signInWithGoogle = useCallback(
    async (nextPath = "/") => {
      if (isStaticPreview) {
        alert(
          "Static GitHub Pages Preview Mode: Deploy to Cloudflare Workers with Google OAuth + D1 to enable live sign-in and 100-credit provisioning."
        );
        return;
      }

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
      window.location.href = `/api/auth/google?next=${encodeURIComponent(
        safeNext
      )}`;
    },
    [isStaticPreview]
  );

  const signOut = useCallback(async () => {
    if (!isStaticPreview) {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    }
    setProfile(null);
  }, [isStaticPreview]);

  const updateCreditsBalance = useCallback((newBalance: number) => {
    setProfile((prev) =>
      prev ? { ...prev, credits_balance: newBalance } : prev
    );
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      signInWithGoogle,
      signOut,
      refreshProfile,
      updateCreditsBalance,
    }),
    [
      user,
      profile,
      loading,
      signInWithGoogle,
      signOut,
      refreshProfile,
      updateCreditsBalance,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
