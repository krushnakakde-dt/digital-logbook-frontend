import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { components } from "@/api/schema.gen";

export type FillSetup = components["schemas"]["FillSetup"];
export type TodayItem = components["schemas"]["TodayItem"];
export type EntryDetail = components["schemas"]["EntryDetail"];
export type SaveResult = components["schemas"]["SaveResult"];
export type HistoryItem = components["schemas"]["HistoryItem"];
export type EntryData = components["schemas"]["Data"];

export function useFillSetup() {
  return useQuery({ queryKey: ["fill", "setup"], queryFn: () => unwrap(api.GET("/api/fill/setup")) });
}

export function useToday(machineId: number | null, shiftId: number | null, date: string) {
  return useQuery({
    queryKey: ["fill", "today", machineId, shiftId, date],
    queryFn: () =>
      unwrap(api.GET("/api/fill/today", { params: { query: { machine_id: machineId!, shift_id: shiftId!, date } } })),
    enabled: !!machineId && !!shiftId && !!date,
  });
}

export function useHistory() {
  return useQuery({ queryKey: ["fill", "history"], queryFn: () => unwrap(api.GET("/api/fill/history", { params: { query: { days: 7 } } })) });
}

export function useOpenEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { logsheet_id: number; machine_id: number; shift_id: number; date: string }) =>
      unwrap(api.POST("/api/entries/open", { body })),
    onSuccess: (e) => {
      qc.setQueryData(["entry", e.id], e);
      qc.invalidateQueries({ queryKey: ["fill", "today"] });
    },
  });
}

/** Loads an entry once. The fill page keeps its own copy while the operator types. */
export function useEntry(id: number) {
  return useQuery({
    queryKey: ["entry", id],
    queryFn: () => unwrap(api.GET("/api/entries/{id}", { params: { path: { id } } })),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function saveEntry(id: number, data: EntryData, lockVersion: number) {
  return unwrap(api.PUT("/api/entries/{id}", { params: { path: { id } }, body: { data, lock_version: lockVersion } }));
}

export function useSubmitEntry(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { data: EntryData; lock_version: number; password: string }) =>
      unwrap(api.POST("/api/entries/{id}/submit", { params: { path: { id } }, body })),
    onSuccess: (e) => {
      qc.setQueryData(["entry", id], e);
      qc.invalidateQueries({ queryKey: ["fill"] });
    },
  });
}
