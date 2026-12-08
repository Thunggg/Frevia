export const MAX_UPLOAD_FILE_SIZE_BYTES = 25 * 1024 * 1024;

const BLOCKED_EXECUTABLE_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".msi",
  ".ps1",
  ".vbs",
  ".vbe",
  ".js",
  ".jse",
  ".wsf",
  ".wsh",
  ".scr",
  ".com",
  ".pif",
  ".dll",
  ".cpl",
  ".hta",
]);

export type FileUploadValidationError = "size" | "type";

/**
 * Validates file size (<= 25MB) and blocks executable extensions before upload.
 */
export function validateUploadFile(file: File): FileUploadValidationError | null {
  if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
    return "size";
  }

  const dotIdx = file.name.lastIndexOf(".");
  if (dotIdx >= 0) {
    const ext = file.name.slice(dotIdx).toLowerCase();
    if (BLOCKED_EXECUTABLE_EXTENSIONS.has(ext)) {
      return "type";
    }
  }

  return null;
}
