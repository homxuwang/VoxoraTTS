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
import { AuthModal } from "./AuthModal";

export interface AuthUser {
  id: string;
  email: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: Profile | null;
  isAdmin: boolean;
  hasPurchasedTrialPack: boolean;
  loading: boolean;
  openAuthModal: (mode?: "login" | "register", nextPath?: string) => void;
  signInWithGoogle: (nextPath?: string) => Promise<void>;
  signInWithGitHub: (nextPath?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateCreditsBalance: (newBalance: number) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialProfile = null,
  initialIsAdmin = false,
}: {
  children: React.ReactNode;
  initialProfile?: Profile | null;
  initialIsAdmin?: boolean;
}) {
  const isStaticPreview = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "true";

  const [profile, setProfile] = useState<Profile | null>(initialProfile);
  const [isAdmin, setIsAdmin] = useState<boolean>(initialIsAdmin);
  const [hasPurchasedTrialPack, setHasPurchasedTrialPack] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(
    !initialProfile && !isStaticPreview
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"login" | "register">("register");
  const [pendingNextPath, setPendingNextPath] = useState<string>("/");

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
        setIsAdmin(false);
        setHasPurchasedTrialPack(false);
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        profile?: Profile | null;
        isAdmin?: boolean;
        hasPurchasedTrialPack?: boolean;
      };
      const authed = Boolean(data.authenticated && data.profile);
      setProfile(authed ? data.profile ?? null : null);
      setIsAdmin(authed ? Boolean(data.isAdmin) : false);
      setHasPurchasedTrialPack(authed ? Boolean(data.hasPurchasedTrialPack) : false);
    } catch {
      setProfile(null);
      setIsAdmin(false);
      setHasPurchasedTrialPack(false);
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

  const openAuthModal = useCallback(
    (mode: "login" | "register" = "register", nextPath = "/") => {
      setModalMode(mode);
      setPendingNextPath(nextPath);
      setModalOpen(true);
    },
    []
  );

  const signInWithGoogle = useCallback(
    async (nextPath = "/") => {
      if (isStaticPreview) {
        setModalMode("register");
        setPendingNextPath(nextPath);
        setModalOpen(true);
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

  const signInWithGitHub = useCallback(
    async (nextPath = "/") => {
      if (isStaticPreview) {
        setModalMode("register");
        setPendingNextPath(nextPath);
        setModalOpen(true);
        return;
      }

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";
      window.location.href = `/api/auth/github?next=${encodeURIComponent(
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
    setIsAdmin(false);
    setHasPurchasedTrialPack(false);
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
      isAdmin,
      hasPurchasedTrialPack,
      loading,
      openAuthModal,
      signInWithGoogle,
      signInWithGitHub,
      signOut,
      refreshProfile,
      updateCreditsBalance,
    }),
    [
      user,
      profile,
      isAdmin,
      hasPurchasedTrialPack,
      loading,
      openAuthModal,
      signInWithGoogle,
      signInWithGitHub,
      signOut,
      refreshProfile,
      updateCreditsBalance,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthModal
        open={modalOpen}
        mode={modalMode}
        onModeChange={setModalMode}
        onOpenChange={setModalOpen}
        onSuccess={(nextProfile) => {
          setProfile(nextProfile);
          void refreshProfile();
        }}
        onGoogleLogin={() => signInWithGoogle(pendingNextPath)}
        onGitHubLogin={() => signInWithGitHub(pendingNextPath)}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
