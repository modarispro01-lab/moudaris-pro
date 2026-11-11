import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasAllowedSignature,
  MAX_RESOURCE_UPLOAD_BYTES,
  resourceExtension,
  safeResourceFileName,
  UploadValidationError,
  validateResourceFile,
} from '../../src/lib/uploads';

function fileFrom(bytes: Uint8Array, name: string): File {
  // TypeScript 5.9 narrows Uint8Array to ArrayBufferLike, while BlobPart
  // requires a plain ArrayBuffer view. The runtime accepts both.
  return new File([bytes as unknown as BlobPart], name, { type: 'application/octet-stream' });
}

test('resource extensions are allow-listed and case-insensitive', () => {
  assert.equal(resourceExtension('lesson.PDF'), 'pdf');
  assert.equal(resourceExtension('C:\\fakepath\\sheet.XLSX'), 'xlsx');
  assert.equal(resourceExtension('../../evil.docx'), 'docx');
  assert.equal(resourceExtension('payload.exe'), null);
  assert.equal(resourceExtension('archive.zip'), null);
  assert.equal(resourceExtension('no-extension'), null);
});

test('storage names never reuse the uploaded file name', () => {
  const name = safeResourceFileName('../../My Lesson 1.pdf', 1700000000000, 0.5);
  assert.match(name, /^1700000000000-[a-z0-9]{6}\.pdf$/);
  assert.ok(!name.includes('My Lesson'));
  assert.throws(() => safeResourceFileName('payload.exe'), UploadValidationError);
});

test('magic bytes must match the declared family', () => {
  const pdf = new TextEncoder().encode('%PDF-1.7\n');
  const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  const text = new TextEncoder().encode('not a document');

  assert.equal(hasAllowedSignature(pdf, 'pdf'), true);
  assert.equal(hasAllowedSignature(zip, 'docx'), true);
  assert.equal(hasAllowedSignature(zip, 'pptx'), true);
  assert.equal(hasAllowedSignature(ole, 'doc'), true);
  assert.equal(hasAllowedSignature(text, 'pdf'), false);
  assert.equal(hasAllowedSignature(text, 'docx'), false);
  assert.equal(hasAllowedSignature(text, 'doc'), false);
});

test('validateResourceFile accepts a real PDF and returns safe metadata', async () => {
  const bytes = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');
  const result = await validateResourceFile(fileFrom(bytes, 'خطة.pdf'));
  assert.equal(result.contentType, 'application/pdf');
  assert.match(result.fileName, /^\d+-[a-z0-9]{6}\.pdf$/);
  assert.ok(!result.fileName.includes('خطة'));
});

test('validateResourceFile rejects a spoofed extension and an empty file', async () => {
  const exe = new TextEncoder().encode('MZ\u0090\u0000');
  await assert.rejects(
    validateResourceFile(fileFrom(exe, 'lesson.pdf')),
    /لا يطابق صيغته المعلنة/,
  );
  await assert.rejects(
    validateResourceFile(fileFrom(new Uint8Array(), 'empty.pdf')),
    /الملف فارغ/,
  );
});

test('validateResourceFile enforces the 15 MB limit', async () => {
  const oversized = new Uint8Array(MAX_RESOURCE_UPLOAD_BYTES + 1);
  oversized.set(new TextEncoder().encode('%PDF-'));
  await assert.rejects(
    validateResourceFile(fileFrom(oversized, 'large.pdf')),
    /15 ميغابايت/,
  );
});
