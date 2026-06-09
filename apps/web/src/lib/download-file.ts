export interface DownloadFileResult {
  filename: string;
}

export function getFilenameFromContentDisposition(
  contentDisposition: string | undefined,
  fallback: string,
): string {
  if (!contentDisposition) {
    return fallback;
  }

  const utf8FilenameMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8FilenameMatch?.[1]) {
    return decodeURIComponent(utf8FilenameMatch[1].replace(/["]/g, ""));
  }

  const filenameMatch = contentDisposition.match(/filename="?(.*?)"?(?:;|$)/i);
  return filenameMatch?.[1]?.trim() || fallback;
}

export function downloadBlob(blob: Blob, filename: string): DownloadFileResult {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return { filename };
}
