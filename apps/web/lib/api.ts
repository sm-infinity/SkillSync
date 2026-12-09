"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback } from "react";

type ApiEnvelope<T> = { success: true; data: T };

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export function useApi() {
  const { getToken } = useAuth();

  return useCallback(async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = await getToken();
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
    const response = await fetch(new URL(path, baseUrl), {
      ...init,
      headers: {
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
      cache: "no-store",
    });

    if (response.status === 204) return undefined as T;
    const payload = await response.json() as ApiEnvelope<T> | { success?: false; error?: { message?: string } };
    if (!response.ok || !payload.success) {
      throw new ApiError(("error" in payload ? payload.error?.message : undefined) ?? "The request could not be completed.", response.status);
    }
    return payload.data;
  }, [getToken]);
}
