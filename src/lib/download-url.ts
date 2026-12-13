/**
 * Append a `?download` param so the CDN responds with
 * `Content-Disposition: attachment` instead of inline.
 */
export function withDownload(publicUrl: string, filename?: string): string {
  try {
    const url = new URL(publicUrl);
    url.searchParams.set("download", filename ?? "");
    return url.toString();
  } catch {
    return publicUrl;
  }
}
