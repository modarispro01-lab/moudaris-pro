import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ApiError,
  assertSameOrigin,
  checkWriteLimit,
  handleApiError,
  jsonError,
  jsonOk,
  queryObject,
  readJson,
} from '@/lib/api';
import { PlanServiceError } from '@/lib/plans';
import { ZodError, z } from 'zod';

test('readJson parses valid JSON and rejects malformed or oversized bodies', async () => {
  const valid = new Request('http://localhost/api/test', {
    method: 'POST',
    body: JSON.stringify({ ok: true }),
    headers: { 'content-type': 'application/json' },
  });
  assert.deepEqual(await readJson(valid), { ok: true });

  const malformed = new Request('http://localhost/api/test', { method: 'POST', body: '{' });
  await assert.rejects(readJson(malformed), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    return true;
  });

  const oversizedHeader = new Request('http://localhost/api/test', {
    method: 'POST',
    body: '{}',
    headers: { 'content-length': String(600 * 1024) },
  });
  await assert.rejects(readJson(oversizedHeader), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 413);
    return true;
  });

  const oversizedBody = new Request('http://localhost/api/test', {
    method: 'POST',
    body: 'x'.repeat(1024),
  });
  await assert.rejects(readJson(oversizedBody, 100), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 413);
    return true;
  });
});

test('same-origin guard accepts same host and configured origin only', () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = 'https://modarispro.com';
  try {
    assert.doesNotThrow(() =>
      assertSameOrigin(
        new Request('http://localhost/api/plans', {
          headers: { origin: 'http://localhost:3000', host: 'localhost:3000' },
        }),
      ),
    );
    assert.doesNotThrow(() =>
      assertSameOrigin(
        new Request('http://localhost/api/plans', {
          headers: { origin: 'https://modarispro.com', host: 'localhost:3000' },
        }),
      ),
    );
    assert.doesNotThrow(() =>
      assertSameOrigin(new Request('http://localhost/api/plans', { headers: { host: 'localhost:3000' } })),
    );
    assert.throws(
      () =>
        assertSameOrigin(
          new Request('http://localhost/api/plans', {
            headers: { origin: 'https://evil.example', host: 'localhost:3000' },
          }),
        ),
      (error: unknown) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.status, 403);
        return true;
      },
    );
    assert.throws(
      () =>
        assertSameOrigin(
          new Request('http://localhost/api/plans', {
            headers: { origin: 'not a url', host: 'localhost:3000' },
          }),
        ),
      ApiError,
    );
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});

test('queryObject drops blank values and keeps the rest', () => {
  const request = new Request(
    'http://localhost/api/lessons?levelId=2&q=%D8%AC%D9%85%D8%B9&pathway=&empty=+',
  );
  assert.deepEqual(queryObject(request), { levelId: '2', q: 'جمع' });
});

test('write limiter allows 60 writes then blocks the same key', () => {
  const key = `test-${Math.random()}`;
  for (let index = 0; index < 60; index += 1) {
    assert.doesNotThrow(() => checkWriteLimit(key));
  }
  assert.throws(
    () => checkWriteLimit(key),
    (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 429);
      return true;
    },
  );
});

test('API errors preserve status and hide unexpected internals', async () => {
  const validation = handleApiError(
    new ZodError([
      {
        code: 'custom',
        message: 'قيمة غير صالحة',
        path: ['title'],
      },
    ]),
  );
  assert.equal(validation.status, 422);
  const validationBody = await validation.json();
  assert.equal(validationBody.ok, false);
  assert.match(validationBody.error, /قيمة غير صالحة/);

  const service = handleApiError(new PlanServiceError('المذكرة غير موجودة.', 404));
  assert.equal(service.status, 404);

  const api = handleApiError(new ApiError('طلب غير مصرح به.', 403));
  assert.equal(api.status, 403);

  const internal = handleApiError(new Error('database password leaked'));
  assert.equal(internal.status, 500);
  const internalBody = await internal.json();
  assert.doesNotMatch(JSON.stringify(internalBody), /password/);

  assert.equal(jsonError('خطأ', 400).status, 400);
  assert.equal(jsonOk({ ok: true }).status, 200);
  assert.equal(jsonOk({ ok: true }, 201).status, 201);
});

test('zod schemas can be used to validate unknown JSON safely', () => {
  const schema = z.object({ name: z.string().trim().min(2) });
  assert.equal(schema.safeParse({ name: 'نص' }).success, true);
  assert.equal(schema.safeParse({ name: ' ' }).success, false);
});
