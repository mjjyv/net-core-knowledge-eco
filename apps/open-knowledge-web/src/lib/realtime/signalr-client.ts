"use client";

import {
  HubConnectionBuilder,
  LogLevel,
  type HubConnection
} from "@microsoft/signalr";
import { MessagePackHubProtocol } from "@microsoft/signalr-protocol-msgpack";
import { getPublicApiBaseUrl } from "@/lib/api-config";

export type HubEndpointPath = "/hubs/collaboration" | "/hubs/classroom";

export function createSignalRConnection(
  hubPath: HubEndpointPath,
  getToken: () => string | null
): HubConnection {
  const url = `${getPublicApiBaseUrl()}${hubPath}`;

  return new HubConnectionBuilder()
    .withUrl(url, {
      accessTokenFactory: () => getToken() ?? ""
    })
    .withHubProtocol(new MessagePackHubProtocol())
    .withAutomaticReconnect([0, 2000, 5000, 10000])
    .configureLogging(LogLevel.Warning)
    .build();
}

export function asRecord(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

export function readStr(
  obj: Record<string, unknown>,
  camel: string,
  pascal: string,
  fallback = ""
): string {
  const val = obj[camel] ?? obj[pascal];
  return typeof val === "string" ? val : fallback;
}

export function readOptionalStr(
  obj: Record<string, unknown>,
  camel: string,
  pascal: string
): string | null {
  const val = obj[camel] ?? obj[pascal];
  return typeof val === "string" && val.length > 0 ? val : null;
}

export function readBool(
  obj: Record<string, unknown>,
  camel: string,
  pascal: string,
  fallback = false
): boolean {
  const val = obj[camel] ?? obj[pascal];
  return typeof val === "boolean" ? val : fallback;
}

export function readNum(
  obj: Record<string, unknown>,
  camel: string,
  pascal: string,
  fallback = 0
): number {
  const val = obj[camel] ?? obj[pascal];
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}

export function readOptionalNum(
  obj: Record<string, unknown>,
  camel: string,
  pascal: string
): number | null {
  const val = obj[camel] ?? obj[pascal];
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

export function toUint8Array(data: unknown): Uint8Array | null {
  if (data instanceof Uint8Array) {
    return data;
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (Array.isArray(data)) {
    return new Uint8Array(data as number[]);
  }
  if (typeof data === "string" && data.length > 0) {
    try {
      const bin = atob(data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return bytes;
    } catch {
      return null;
    }
  }
  return null;
}
