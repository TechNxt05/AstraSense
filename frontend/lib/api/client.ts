import { z } from "zod";
import {
  dashboardSummarySchema,
  healthResponseSchema,
  spacecraftChannelSchema,
  spacecraftDatasetInfoSchema,
} from "@/lib/validation/api";
import type {
  DashboardSummaryResponse,
  HealthResponse,
  SpacecraftChannelMeta,
  SpacecraftDatasetInfo,
} from "@/types/api";

/** The lab backend is opt-in, so a public deploy never makes visitors' browsers call localhost. */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
export const API_ENABLED = API_BASE_URL !== "";

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function fetchJson<T>(
  path: string,
  schema: z.ZodType<T>,
  timeoutMs = 15000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      throw new ApiError(
        `Backend returned HTTP ${res.status} for ${path}`,
        res.status
      );
    }

    const json = await res.json();
    return schema.parse(json);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError(
        "Request timed out. If using a free-tier backend, the service may be waking from cold start."
      );
    }
    throw new ApiError(
      err instanceof Error ? err.message : "Unable to reach backend service"
    );
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  getHealth: (): Promise<HealthResponse> =>
    fetchJson("/api/v1/health", healthResponseSchema),

  getDashboardSummary: (): Promise<DashboardSummaryResponse> =>
    fetchJson("/api/v1/dashboard/summary", dashboardSummarySchema),

  getSpacecraftDatasetInfo: (): Promise<SpacecraftDatasetInfo> =>
    fetchJson("/api/v1/spacecraft/dataset-info", spacecraftDatasetInfoSchema),

  getSpacecraftChannels: (): Promise<SpacecraftChannelMeta[]> =>
    fetchJson("/api/v1/spacecraft/channels", z.array(spacecraftChannelSchema)),
};
