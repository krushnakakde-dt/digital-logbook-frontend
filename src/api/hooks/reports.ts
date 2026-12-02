import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import { fileNameOf, saveBlob } from "@/lib/download";
import { toApiError } from "@/lib/errors";
import type { components } from "@/api/schema.gen";

export type Report = components["schemas"]["Report"];
export type ReportName = "production" | "downtime" | "scrap" | "compliance" | "readings";

export type ReportFilter = {
  from?: string;
  to?: string;
  plant_id?: number;
  machine_id?: number;
  group_by?: string;
  parameter?: string;
};

export function useReport(name: ReportName, f: ReportFilter) {
  return useQuery({
    queryKey: ["reports", name, f],
    queryFn: () => unwrap(api.GET("/api/reports/{name}", { params: { path: { name }, query: f } })) as Promise<Report>,
    placeholderData: (p) => p,
  });
}

/** Downloads the same report as an Excel file. */
export async function downloadReport(name: ReportName, f: ReportFilter) {
  const { data, error, response } = await api.GET("/api/reports/{name}", {
    params: { path: { name }, query: { ...f, format: "xlsx" } },
    parseAs: "blob",
  });
  if (!response.ok) throw toApiError(response.status, error);
  saveBlob(data as Blob, fileNameOf(response, `${name}.xlsx`));
}

/** Downloads one entry as an Excel file. */
export async function downloadEntry(id: number) {
  const { data, error, response } = await api.GET("/api/entries/{id}/export", {
    params: { path: { id } },
    parseAs: "blob",
  });
  if (!response.ok) throw toApiError(response.status, error);
  saveBlob(data as Blob, fileNameOf(response, `entry-${id}.xlsx`));
}
