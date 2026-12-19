const assert = require('node:assert/strict');
const { test } = require('node:test');
const assistant = require('../api/assistant');

function makeResponse() {
  return {
    headers: {},
    statusCode: 200,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

test('assistant rejects unsupported methods', async () => {
  const res = makeResponse();
  await assistant({ method: 'GET' }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, 'POST');
});

test('assistant validates question and language before using a provider', async () => {
  const invalidQuestion = makeResponse();
  await assistant({ method: 'POST', body: { question: ' ' } }, invalidQuestion);
  assert.equal(invalidQuestion.statusCode, 400);

  const invalidLanguage = makeResponse();
  await assistant({ method: 'POST', body: { question: 'hello', language: 'xx' } }, invalidLanguage);
  assert.equal(invalidLanguage.statusCode, 400);
});

test('assistant reports missing server-side provider configuration', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const res = makeResponse();
    await assistant({ method: 'POST', body: { question: 'How do I book?', language: 'en' } }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.headers['Cache-Control'], 'no-store');
  } finally {
    if (previous !== undefined) process.env.GEMINI_API_KEY = previous;
  }
});

test('assistant enforces bounded conversation history', async () => {
  const res = makeResponse();
  await assistant({
    method: 'POST',
    body: { question: 'Help', language: 'en', history: Array(9).fill({ role: 'user', text: 'Hi' }) }
  }, res);
  assert.equal(res.statusCode, 400);
});

test('assistant returns provider content without exposing server secrets', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = global.fetch;
  process.env.GEMINI_API_KEY = 'test-secret';
  let requestBody;
  global.fetch = async (url, options) => {
    requestBody = JSON.parse(options.body);
    assert.match(url, /key=test-secret$/);
    return {
      ok: true,
      async json() {
        return { candidates: [{ content: { parts: [{ text: 'General information.' }] } }] };
      }
    };
  };
  try {
    const res = makeResponse();
    await assistant({ method: 'POST', body: { question: 'How do I book?', language: 'en' } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { answer: 'General information.' });
    assert.match(requestBody.systemInstruction.parts[0].text, /Never diagnose/);
  } finally {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
