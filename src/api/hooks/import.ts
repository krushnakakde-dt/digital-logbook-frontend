import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { components } from "@/api/schema.gen";

export type ImportPreview = components["schemas"]["ImportPreview"];
export type ImportRow = components["schemas"]["ImportRow"];
export type ImportLogsheet = components["schemas"]["ImportLogsheet"];
export type ImportResult = components["schemas"]["ImportResult"];

export type ImportInput = { file: File; plant?: string; logsheets?: string[] };

// openapi-fetch cannot build a multipart body by itself, so we do it here.
function form(i: ImportInput) {
  const fd = new FormData();
  fd.append("file", i.file);
  if (i.plant) fd.append("plant", i.plant);
  if (i.logsheets?.length) fd.append("logsheets", i.logsheets.join(","));
  return fd;
}
const serialize = (body: unknown) => body as FormData;

export function useImportPreview() {
  return useMutation({
    mutationFn: (i: ImportInput) =>
      unwrap(api.POST("/api/import/preview", {
        body: { file: "" as string },
        bodySerializer: () => serialize(form(i)),
      })),
  });
}

export function useImportApply() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (i: ImportInput) =>
      unwrap(api.POST("/api/import/apply", {
        body: { file: "" as string },
        bodySerializer: () => serialize(form(i)),
      })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["defs"] }),
  });
}
