import type { MessageAttachment } from "@/lib/store/session/types";
import { appCacheDir, join } from "@tauri-apps/api/path";
import { writeFile, remove, BaseDirectory } from "@tauri-apps/plugin-fs";

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const MAX_MEDIA_SIZE = 5 * 1024 * 1024;
export const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024;

/** Single extension → MIME table for everything the app reads or attaches. */
const MIME_BY_EXT: Record<string, string> = {
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  bmp: "image/bmp",
  avif: "image/avif",
  pdf: "application/pdf",
};

const extOf = (name: string): string =>
  name.split(".").pop()?.toLowerCase() ?? "";

export function getMimeTypeFromPath(path: string): string {
  return MIME_BY_EXT[extOf(path)] || "image/png";
}

export const getMimeTypeFromExtension = (name: string): string | null =>
  MIME_BY_EXT[extOf(name)] ?? null;

/**
 * Resolve the MIME type for an attachment, preferring the browser-provided
 * `file.type` and falling back to the file extension.
 */
export const resolveAttachmentMime = (file: File): string => {
  if (file.type) return file.type;
  return getMimeTypeFromExtension(file.name) ?? "application/octet-stream";
};

/** Whether a file can be attached to a chat message (images and PDFs only). */
export const isSupportedAttachment = (file: File): boolean => {
  const mime = resolveAttachmentMime(file);
  return mime.startsWith("image/") || mime === "application/pdf";
};

/** File extensions accepted by the attach dialog, grouped by type. */
export const ATTACHMENT_DIALOG_FILTERS = [
  {
    name: `Images & PDFs (max ${Math.round(MAX_ATTACHMENT_SIZE / (1024 * 1024))} MB)`,
    extensions: [...Object.keys(MIME_BY_EXT)],
  },
];

/** Human-readable label for a MIME type (e.g. "image/png" → "PNG"). */
export const attachmentTypeLabel = (mimeType: string): string =>
  mimeType.split("/")[1]?.toUpperCase() ?? "FILE";

export const isImageMedia = (mediaType: string): boolean =>
  mediaType.startsWith("image/");

export const isPdfMedia = (mediaType: string): boolean =>
  mediaType === "application/pdf";

/** Extensions the file tools read back into the model as media. */
const READABLE_EXTS = new Set([
  "jpeg",
  "jpg",
  "png",
  "gif",
  "webp",
  "svg",
  "pdf",
]);

export const getReadableMediaType = (path: string): string | null => {
  const ext = extOf(path);
  return READABLE_EXTS.has(ext) ? (MIME_BY_EXT[ext] ?? null) : null;
};

export async function rgbaToPng(
  rgba: Uint8Array,
  width: number,
  height: number,
): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not create canvas context");
  }

  const imageData = new ImageData(new Uint8ClampedArray(rgba), width, height);

  context.putImageData(imageData, 0, 0);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error("Could not encode clipboard image as PNG"));
      }
    }, "image/png");
  });

  return new Uint8Array(await blob.arrayBuffer());
}

export async function saveTempClipboardImage(
  bytes: Uint8Array,
): Promise<string> {
  const fileName = `clipboard-${crypto.randomUUID()}.png`;
  await writeFile(fileName, bytes, { baseDir: BaseDirectory.AppCache });
  return join(await appCacheDir(), fileName);
}

export async function removeTempClipboardImage(path: string): Promise<void> {
  await remove(path);
}

export const arrayBufferToBase64 = (
  buffer: ArrayBuffer | Uint8Array,
): string => {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = "";
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

export const base64DataUrlToBytes = (dataUrl: string): Uint8Array => {
  const comma = dataUrl.indexOf(",");
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

export const previewUrl = (attachment: MessageAttachment): string =>
  `data:${attachment.mediaType};base64,${attachment.base64}`;
