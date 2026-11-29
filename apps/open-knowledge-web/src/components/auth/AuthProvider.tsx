"use client";

import {
  EcosystemApiError,
  type ClientAuthSession,
  type LoginRequestDto,
  type ProblemDetails,
  type UserRegisterDto,
  type UserResponseDto,
  type UserRoleName
} from "@ecosystem/contracts";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import {
  refreshBffSessionSingleFlight,
  setInMemoryAccessToken,
  subscribeSessionSync
} from "@/lib/client-api";

interface AuthContextValue {
  user: UserResponseDto | null;
  accessToken: string | null;
  expiresAt: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasRole: (...roles: UserRoleName[]) => boolean;
  login: (dto: LoginRequestDto) => Promise<UserResponseDto>;
  register: (dto: UserRegisterDto) => Promise<UserResponseDto>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<ClientAuthSession | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function submitBffAuth<TBody>(endpoint: string, body: TBody): Promise<ClientAuthSession> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    let problem: ProblemDetails | undefined;
    try {
      problem = (await res.json()) as ProblemDetails;
    } catch {
      problem = undefined;
    }

    const message =
      (typeof problem?.detail === "string" && problem.detail) ||
      (typeof problem?.title === "string" && problem.title) ||
      `Yêu cầu xác thực thất bại (HTTP ${res.status}).`;

    throw new EcosystemApiError(message, res.status, problem);
  }

  const payload = (await res.json()) as {
    authenticated: boolean;
    session: ClientAuthSession;
  };
  return payload.session;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ClientAuthSession | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const applySession = useCallback((nextSession: ClientAuthSession | null) => {
    setInMemoryAccessToken(nextSession?.accessToken ?? null);
    setSession(nextSession);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeSessionSync((synced) => {
      setSession(synced);
    });

    let active = true;
    void refreshBffSessionSingleFlight().then((restored) => {
      if (active) {
        applySession(restored);
        setIsLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [applySession]);

  const login = useCallback(
    async (dto: LoginRequestDto) => {
      const nextSession = await submitBffAuth("/api/auth/login", dto);
      applySession(nextSession);
      return nextSession.user;
    },
    [applySession]
  );

  const register = useCallback(
    async (dto: UserRegisterDto) => {
      const nextSession = await submitBffAuth("/api/auth/register", dto);
      applySession(nextSession);
      return nextSession.user;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    const token = session?.accessToken;
    applySession(null);

    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined
    });
  }, [applySession, session?.accessToken]);

  const refreshSession = useCallback(async () => {
    const refreshed = await refreshBffSessionSingleFlight();
    applySession(refreshed);
    return refreshed;
  }, [applySession]);

  const hasRole = useCallback(
    (...roles: UserRoleName[]) => {
      const currentRole = session?.user.role;
      if (!currentRole) {
        return false;
      }

      return roles.some((r) => r.toLowerCase() === currentRole.toLowerCase());
    },
    [session?.user.role]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      expiresAt: session?.expiresAt ?? null,
      isLoading,
      isAuthenticated: Boolean(session?.user && session?.accessToken),
      hasRole,
      login,
      register,
      logout,
      refreshSession
    }),
    [session, isLoading, hasRole, login, register, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phải được sử dụng bên trong <AuthProvider />.");
  }
  return ctx;
}
