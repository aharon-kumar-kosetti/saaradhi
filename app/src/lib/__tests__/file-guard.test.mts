import assert from 'node:assert/strict';
import test from 'node:test';

import {
  estimateBase64Bytes,
  isLikelyMemoryError,
  isSafeUri,
  MAX_FILE_BYTES,
  mimeFromExtension,
  normalizeMimeType,
  validatePickedFile,
} from '../file-guard.ts';
import {
  clearPendingExtraction,
  peekPendingExtraction,
  setPendingExtraction,
  takePendingExtraction,
} from '../pending-extraction.ts';
import {
  clearPendingFile,
  peekPendingFile,
  setPendingFile,
  takePendingFile,
} from '../pending-file.ts';

test('accepts valid JPEG, PNG, WEBP, HEIC, and PDF files', () => {
  const cases = [
    { uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', size: 1024 },
    { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png', size: 2048 },
    { uri: 'file:///a.webp', name: 'a.webp', mimeType: 'image/webp', size: 4096 },
    { uri: 'file:///a.heic', name: 'a.heic', mimeType: 'image/heic', size: 4096 },
    { uri: 'content://doc/1', name: 'notice.pdf', mimeType: 'application/pdf', size: 50_000, requirePdf: true },
  ];

  for (const input of cases) {
    const result = validatePickedFile(input);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.file.uri, input.uri);
      assert.equal(result.file.mimeType, input.mimeType);
    }
  }
});

test('normalizes MIME aliases and parameters', () => {
  assert.equal(normalizeMimeType('image/jpg; charset=utf-8'), 'image/jpeg');
  assert.equal(normalizeMimeType('application/x-pdf'), 'application/pdf');
  assert.equal(mimeFromExtension('SCAN.PDF'), 'application/pdf');
  assert.equal(mimeFromExtension('noext'), '');
});

test('rejects missing, empty, or whitespace URIs', () => {
  assert.equal(isSafeUri(''), false);
  assert.equal(isSafeUri('   '), false);
  assert.equal(isSafeUri(null), false);
  assert.deepEqual(validatePickedFile({ uri: '   ', name: 'a.jpg', mimeType: 'image/jpeg' }), {
    ok: false,
    reason: 'unreadable',
  });
});

test('rejects 0-byte files and empty base64 payloads', () => {
  assert.deepEqual(validatePickedFile({ uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', size: 0 }), {
    ok: false,
    reason: 'empty',
  });
  assert.deepEqual(validatePickedFile({ uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', base64: '   ' }), {
    ok: false,
    reason: 'empty',
  });
});

test('rejects files and base64 payloads exceeding 8 MB', () => {
  assert.deepEqual(
    validatePickedFile({
      uri: 'file:///big.pdf',
      name: 'big.pdf',
      mimeType: 'application/pdf',
      size: MAX_FILE_BYTES + 1,
      requirePdf: true,
    }),
    { ok: false, reason: 'too_large' },
  );

  const oversizedBase64 = 'A'.repeat(Math.ceil(((MAX_FILE_BYTES + 10) * 4) / 3));
  assert.deepEqual(
    validatePickedFile({
      uri: 'file:///big.jpg',
      name: 'big.jpg',
      mimeType: 'image/jpeg',
      base64: oversizedBase64,
    }),
    { ok: false, reason: 'too_large' },
  );
});

test('rejects unsupported MIME types and disguised files', () => {
  assert.deepEqual(
    validatePickedFile({ uri: 'file:///video.mp4', name: 'video.mp4', mimeType: 'video/mp4', size: 100 }),
    { ok: false, reason: 'unsupported_type' },
  );
  assert.deepEqual(
    validatePickedFile({
      uri: 'file:///fake.pdf',
      name: 'fake.pdf',
      mimeType: 'text/plain',
      size: 100,
      requirePdf: true,
    }),
    { ok: false, reason: 'unsupported_type' },
  );
  assert.deepEqual(
    validatePickedFile({
      uri: 'file:///photo.jpg',
      name: 'photo.jpg',
      mimeType: 'image/jpeg',
      size: 100,
      requirePdf: true,
    }),
    { ok: false, reason: 'unsupported_type' },
  );
});

test('falls back to extension when OS reports application/octet-stream', () => {
  const result = validatePickedFile({
    uri: 'content://downloads/123',
    name: 'letter.pdf',
    mimeType: 'application/octet-stream',
    size: 1024,
    requirePdf: true,
  });
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.file.mimeType, 'application/pdf');
});

test('estimates base64 byte length and detects memory errors', () => {
  assert.equal(estimateBase64Bytes(''), 0);
  assert.equal(estimateBase64Bytes('SGVsbG8='), 5);
  assert.equal(estimateBase64Bytes('data:image/jpeg;base64,SGVsbG8='), 5);
  assert.equal(isLikelyMemoryError(new Error('java.lang.OutOfMemoryError: Failed to allocate')), true);
  assert.equal(isLikelyMemoryError(new RangeError('Invalid string length')), true);
  assert.equal(isLikelyMemoryError(new Error('Permission denied')), false);
});

test('pending file and extraction helpers clear memory cleanly', () => {
  setPendingFile({ uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', base64: 'abc' });
  assert.equal(peekPendingFile()?.name, 'a.jpg');
  clearPendingFile();
  assert.equal(peekPendingFile(), null);

  setPendingFile({ uri: 'file:///b.jpg', name: 'b.jpg', mimeType: 'image/jpeg' });
  assert.equal(takePendingFile()?.name, 'b.jpg');
  assert.equal(peekPendingFile(), null);

  const sample = { fileName: 'notice.pdf', result: { source: 'gemini' } as never };
  setPendingExtraction(sample);
  assert.equal(peekPendingExtraction()?.fileName, 'notice.pdf');
  clearPendingExtraction();
  assert.equal(peekPendingExtraction(), null);

  setPendingExtraction(sample);
  assert.equal(takePendingExtraction()?.fileName, 'notice.pdf');
  assert.equal(peekPendingExtraction(), null);
});
