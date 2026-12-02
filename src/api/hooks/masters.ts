import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { components } from "@/api/schema.gen";

export type Plant = components["schemas"]["Plant"];
export type Machine = components["schemas"]["Machine"];
export type Employee = components["schemas"]["Employee"];
export type Shift = components["schemas"]["Shift"];

type Scope = { plantId?: number | null; includeInactive?: boolean };

function query(s: Scope) {
  return {
    plant_id: s.plantId ?? undefined,
    include_inactive: s.includeInactive || undefined,
  };
}

export function usePlants() {
  return useQuery({
    queryKey: ["masters", "plants"],
    queryFn: () => unwrap(api.GET("/api/masters/plants")),
    staleTime: 5 * 60_000,
  });
}

export function useMachines(s: Scope, enabled = true) {
  return useQuery({
    queryKey: ["masters", "machines", s],
    queryFn: () => unwrap(api.GET("/api/masters/machines", { params: { query: query(s) } })),
    enabled,
  });
}

export function useEmployees(s: Scope, enabled = true) {
  return useQuery({
    queryKey: ["masters", "employees", s],
    queryFn: () => unwrap(api.GET("/api/masters/employees", { params: { query: query(s) } })),
    enabled,
  });
}

export function useShifts(s: Scope) {
  return useQuery({
    queryKey: ["masters", "shifts", s],
    queryFn: () => unwrap(api.GET("/api/masters/shifts", { params: { query: query(s) } })),
  });
}
