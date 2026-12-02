/** Saves a blob as a file in the browser. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The file name the server put in Content-Disposition, or the fallback. */
export function fileNameOf(response: Response, fallback: string) {
  const m = /filename="?([^";]+)"?/.exec(response.headers.get("Content-Disposition") ?? "");
  return m?.[1] ?? fallback;
}
