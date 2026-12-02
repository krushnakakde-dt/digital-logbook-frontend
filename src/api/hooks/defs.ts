import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { components } from "@/api/schema.gen";

export type Logsheet = components["schemas"]["Logsheet"];
export type LogsheetDetail = components["schemas"]["LogsheetDetail"];
export type LogsheetInput = components["schemas"]["LogsheetInput"];
export type Version = components["schemas"]["Version"];
export type VersionDetail = components["schemas"]["VersionDetail"];
export type FormDef = components["schemas"]["FormDef"];
export type FormInput = components["schemas"]["FormInput"];
export type FieldDef = components["schemas"]["FieldDef"];
export type FieldInput = components["schemas"]["FieldInput"];
export type Issue = components["schemas"]["Issue"];
export type Option = components["schemas"]["Option"];
export type Lookups = components["schemas"]["Lookups"];

export const defsKeys = {
  list: (f: object) => ["defs", "logsheets", f] as const,
  logsheet: (id: number) => ["defs", "logsheet", id] as const,
  version: (id: number) => ["defs", "version", id] as const,
};

export function useLogsheets(f: { plantId?: number | null; q?: string; includeInactive?: boolean }) {
  return useQuery({
    queryKey: defsKeys.list(f),
    queryFn: () =>
      unwrap(api.GET("/api/defs/logsheets", {
        params: { query: { plant_id: f.plantId ?? undefined, q: f.q || undefined, include_inactive: f.includeInactive || undefined } },
      })),
    placeholderData: (p) => p,
  });
}

export function useLogsheet(id: number) {
  return useQuery({
    queryKey: defsKeys.logsheet(id),
    queryFn: () => unwrap(api.GET("/api/defs/logsheets/{id}", { params: { path: { id } } })),
  });
}

export function useVersion(id: number) {
  return useQuery({
    queryKey: defsKeys.version(id),
    queryFn: () => unwrap(api.GET("/api/defs/versions/{id}", { params: { path: { id } } })),
  });
}

/** After any designer change: refresh the version and the logsheet lists. */
function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["defs"] });
}

export function useCreateLogsheet() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (body: LogsheetInput) => unwrap(api.POST("/api/defs/logsheets", { body })),
    onSuccess: inv,
  });
}

export function useUpdateLogsheet(id: number) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (body: LogsheetInput) => unwrap(api.PUT("/api/defs/logsheets/{id}", { params: { path: { id } }, body })),
    onSuccess: inv,
  });
}

export function useSetLogsheetMachines(id: number) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (machine_ids: number[]) =>
      unwrap(api.PUT("/api/defs/logsheets/{id}/machines", { params: { path: { id } }, body: { machine_ids } })),
    onSuccess: inv,
  });
}

export function useNewRevision(id: number) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (from_version_id: number) =>
      unwrap(api.POST("/api/defs/logsheets/{id}/versions", { params: { path: { id } }, body: { from_version_id } })),
    onSuccess: inv,
  });
}

export function useDesigner(versionId: number) {
  const inv = useInvalidate();
  const opts = { onSuccess: inv };
  return {
    createForm: useMutation({
      mutationFn: (body: FormInput) => unwrap(api.POST("/api/defs/versions/{id}/forms", { params: { path: { id: versionId } }, body })),
      ...opts,
    }),
    updateForm: useMutation({
      mutationFn: ({ id, body }: { id: number; body: FormInput }) => unwrap(api.PUT("/api/defs/forms/{id}", { params: { path: { id } }, body })),
      ...opts,
    }),
    deleteForm: useMutation({
      mutationFn: (id: number) => unwrap(api.DELETE("/api/defs/forms/{id}", { params: { path: { id } } })),
      ...opts,
    }),
    reorderForms: useMutation({
      mutationFn: (form_ids: number[]) =>
        unwrap(api.PUT("/api/defs/versions/{id}/form-order", { params: { path: { id: versionId } }, body: { form_ids } })),
      ...opts,
    }),
    createField: useMutation({
      mutationFn: ({ formId, body }: { formId: number; body: FieldInput }) =>
        unwrap(api.POST("/api/defs/forms/{id}/fields", { params: { path: { id: formId } }, body })),
      ...opts,
    }),
    updateField: useMutation({
      mutationFn: ({ id, body }: { id: number; body: FieldInput }) => unwrap(api.PUT("/api/defs/fields/{id}", { params: { path: { id } }, body })),
      ...opts,
    }),
    deleteField: useMutation({
      mutationFn: (id: number) => unwrap(api.DELETE("/api/defs/fields/{id}", { params: { path: { id } } })),
      ...opts,
    }),
    reorderFields: useMutation({
      mutationFn: ({ formId, field_ids }: { formId: number; field_ids: number[] }) =>
        unwrap(api.PUT("/api/defs/forms/{id}/field-order", { params: { path: { id: formId } }, body: { field_ids } })),
      ...opts,
    }),
    check: useMutation({
      mutationFn: () => unwrap(api.GET("/api/defs/versions/{id}/check", { params: { path: { id: versionId } } })),
    }),
    publish: useMutation({
      mutationFn: () => unwrap(api.POST("/api/defs/versions/{id}/publish", { params: { path: { id: versionId } } })),
      ...opts,
    }),
  };
}

export function useMasterLists() {
  return useQuery({
    queryKey: ["masters", "lists"],
    queryFn: () => unwrap(api.GET("/api/masters/lists")),
    staleTime: 5 * 60_000,
  });
}
