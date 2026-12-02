import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { components } from "@/api/schema.gen";

export type SearchRow = components["schemas"]["SearchRow"];
export type LogItem = components["schemas"]["LogItem"];
export type Overview = components["schemas"]["Overview"];
export type OverviewItem = components["schemas"]["OverviewItem"];

export type EntryFilter = {
  plant_id?: number;
  logsheet_id?: number;
  machine_id?: number;
  shift_id?: number;
  operator_id?: number;
  status?: "draft" | "reopened" | "submitted" | "void";
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
};

export function useSearchEntries(f: EntryFilter) {
  return useQuery({
    queryKey: ["entries", "search", f],
    queryFn: () => unwrap(api.GET("/api/entries", { params: { query: f } })),
    placeholderData: (p) => p,
  });
}

/** One entry for the admin view (refetched normally; the admin never types into it). */
export function useAdminEntry(id: number) {
  return useQuery({
    queryKey: ["entries", "detail", id],
    queryFn: () => unwrap(api.GET("/api/entries/{id}", { params: { path: { id } } })),
  });
}

export function useEntryLog(id: number) {
  return useQuery({
    queryKey: ["entries", "log", id],
    queryFn: () => unwrap(api.GET("/api/entries/{id}/log", { params: { path: { id } } })),
  });
}

function useInvalidateEntries() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["entries"] });
    qc.invalidateQueries({ queryKey: ["overview"] });
  };
}

export function useReopenEntry(id: number) {
  const inv = useInvalidateEntries();
  return useMutation({
    mutationFn: (reason: string) => unwrap(api.POST("/api/entries/{id}/reopen", { params: { path: { id } }, body: { reason } })),
    onSuccess: inv,
  });
}

export function useVoidEntry(id: number) {
  const inv = useInvalidateEntries();
  return useMutation({
    mutationFn: (reason: string) => unwrap(api.POST("/api/entries/{id}/void", { params: { path: { id } }, body: { reason } })),
    onSuccess: inv,
  });
}

export function useOverview(plantId: number | null, date: string) {
  return useQuery({
    queryKey: ["overview", plantId, date],
    queryFn: () => unwrap(api.GET("/api/overview", { params: { query: { plant_id: plantId!, date } } })),
    enabled: !!plantId,
    refetchInterval: 60_000,
  });
}
