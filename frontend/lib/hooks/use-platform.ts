"use client";

import { useQuery } from "@tanstack/react-query";
import { API_ENABLED, apiClient } from "@/lib/api/client";

export function useHealthQuery() {
  return useQuery({
    queryKey: ["health"],
    queryFn: apiClient.getHealth,
    refetchInterval: 30000,
    retry: 1,
    enabled: API_ENABLED,
  });
}

export function useDashboardSummaryQuery() {
  return useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: apiClient.getDashboardSummary,
    retry: 1,
    enabled: API_ENABLED,
  });
}

export function useSpacecraftDatasetInfo() {
  return useQuery({
    queryKey: ["spacecraft-dataset-info"],
    queryFn: apiClient.getSpacecraftDatasetInfo,
    retry: 1,
    enabled: API_ENABLED,
  });
}

export function useSpacecraftChannels() {
  return useQuery({
    queryKey: ["spacecraft-channels"],
    queryFn: apiClient.getSpacecraftChannels,
    retry: 1,
    enabled: API_ENABLED,
  });
}
