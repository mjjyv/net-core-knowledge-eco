import { EcosystemApiClient, type ClientAuthSession } from "@ecosystem/contracts";
import { getPublicApiBaseUrl } from "./api-config";

let inMemoryAccessToken: string | null = null;
let sessionListener: ((session: ClientAuthSession | null) => void) | null = null;
let sharedRefreshPromise: Promise<ClientAuthSession | null> | null = null;

export function setInMemoryAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function subscribeSessionSync(listener: (session: ClientAuthSession | null) => void): () => void {
  sessionListener = listener;
  return () => {
    if (sessionListener === listener) {
      sessionListener = null;
    }
  };
}

/**
 * Single-Flight BFF Refresh: gom toàn bộ yêu cầu làm mới đồng thời (bao gồm React StrictMode double-mount
 * hoặc nhiều API trả 401 cùng lúc) thành đúng 1 lời gọi /api/auth/refresh nhằm bảo vệ Refresh Token Rotation.
 */
export async function refreshBffSessionSingleFlight(): Promise<ClientAuthSession | null> {
  if (!sharedRefreshPromise) {
    sharedRefreshPromise = (async () => {
      try {
        const res = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store"
        });

        if (!res.ok) {
          inMemoryAccessToken = null;
          sessionListener?.(null);
          return null;
        }

        const payload = (await res.json()) as {
          authenticated: boolean;
          session: ClientAuthSession | null;
        };

        if (!payload.authenticated || !payload.session) {
          inMemoryAccessToken = null;
          sessionListener?.(null);
          return null;
        }

        inMemoryAccessToken = payload.session.accessToken;
        sessionListener?.(payload.session);
        return payload.session;
      } catch {
        return null;
      } finally {
        sharedRefreshPromise = null;
      }
    })();
  }

  return sharedRefreshPromise;
}

export const webApiClient = new EcosystemApiClient({
  baseUrl: getPublicApiBaseUrl(),
  getAccessToken: () => inMemoryAccessToken,
  onRefreshToken: async () => {
    const refreshed = await refreshBffSessionSingleFlight();
    return refreshed?.accessToken ?? null;
  },
  onUnauthorizedFinal: () => {
    inMemoryAccessToken = null;
    sessionListener?.(null);
  }
});
