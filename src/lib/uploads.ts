/**
 * Safe handling for admin resource uploads.
 *
 * Rules:
 *   - an explicit extension allow-list (no executables, no archives beyond
 *     the Office Open XML packages we actually support);
 *   - a hard 15 MB size limit;
 *   - a magic-byte check so renaming an executable to `.pdf` is rejected;
 *   - a server-generated file name, so the original name can never influence
 *     the storage path.
 *
 * The file is stored in Vercel Blob as a public asset. Only authenticated
 * administrators can reach the upload action.
 */

export const MAX_RESOURCE_UPLOAD_BYTES = 15 * 1024 * 1024;

export const RESOURCE_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
] as const;

export type ResourceExtension = (typeof RESOURCE_EXTENSIONS)[number];

const CONTENT_TYPES: Record<ResourceExtension, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadValidationError';
  }
}

/** Returns the lower-case extension, or null when it is not allowed. */
export function resourceExtension(fileName: string): ResourceExtension | null {
  const base = fileName.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return null;
  const extension = base.slice(dot + 1).toLowerCase();
  return (RESOURCE_EXTENSIONS as readonly string[]).includes(extension)
    ? (extension as ResourceExtension)
    : null;
}

export function contentTypeFor(extension: ResourceExtension): string {
  return CONTENT_TYPES[extension];
}

/**
 * Builds an unpredictable, extension-preserving storage name. The caller's
 * original filename is never reused.
 */
export function safeResourceFileName(
  originalName: string,
  now = Date.now(),
  random = Math.random(),
): string {
  const extension = resourceExtension(originalName);
  if (!extension) {
    throw new UploadValidationError(
      'صيغة الملف غير مدعومة. المسموح: PDF أو Word أو Excel أو PowerPoint.',
    );
  }
  const entropy = Math.floor(random * 1e9)
    .toString(36)
    .padStart(6, '0');
  return `${now}-${entropy}.${extension}`;
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

/** Verifies that the bytes match the declared Office/PDF family. */
export function hasAllowedSignature(bytes: Uint8Array, extension: ResourceExtension): boolean {
  if (extension === 'pdf') {
    // The PDF header may appear within the first 1024 bytes (ISO 32000).
    const header = new TextDecoder('latin1').decode(bytes.slice(0, 1024));
    return header.includes('%PDF-');
  }
  if (extension === 'docx' || extension === 'xlsx' || extension === 'pptx') {
    // ZIP local-file header, empty archive, or spanned archive.
    return (
      startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
      startsWith(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
      startsWith(bytes, [0x50, 0x4b, 0x07, 0x08])
    );
  }
  // Legacy OLE compound document: .doc, .xls, .ppt
  return startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
}

/**
 * Validates size, extension and magic bytes, then returns the metadata needed
 * by the Blob client. Throws UploadValidationError with an Arabic message.
 */
export async function validateResourceFile(file: File): Promise<{
  fileName: string;
  contentType: string;
}> {
  if (file.size <= 0) {
    throw new UploadValidationError('الملف فارغ. اختر ملفاً صالحاً.');
  }
  if (file.size > MAX_RESOURCE_UPLOAD_BYTES) {
    throw new UploadValidationError('حجم الملف يتجاوز 15 ميغابايت.');
  }

  const extension = resourceExtension(file.name);
  if (!extension) {
    throw new UploadValidationError(
      'صيغة الملف غير مدعومة. المسموح: PDF أو Word أو Excel أو PowerPoint.',
    );
  }

  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  if (!hasAllowedSignature(head, extension)) {
    throw new UploadValidationError(
      'محتوى الملف لا يطابق صيغته المعلنة. أعد تصدير الملف ثم حاول مجدداً.',
    );
  }

  return {
    fileName: safeResourceFileName(file.name),
    contentType: contentTypeFor(extension),
  };
}
