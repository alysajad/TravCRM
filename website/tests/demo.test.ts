import test from 'node:test';
import assert from 'node:assert/strict';
import { demoConfigured, handleDemo } from '../lib/demo';

const env = { NEXT_PUBLIC_SITE_URL: 'https://travcrm.com', RESEND_API_KEY: 'test-only', DEMO_FROM_EMAIL: 'TravCRM <demo@travcrm.com>', DEMO_TO_EMAIL: 'contact@travcrm.com', TURNSTILE_SECRET_KEY: 'test-only', NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'test-only' };
const form = { name: 'Alex Morgan', email: 'alex@example.com', company: 'Example Travel', phone: '+91 91033 21565', teamSize: '2–5', message: 'Show us quotation revisions.', consent: true, website: '', token: 'test-token', requestId: 'e5c8af80-9919-41fa-a9af-b7b355718c33' };
function request(overrides = {}, origin = 'https://travcrm.com') { return new Request('https://travcrm.com/api/demo-requests', { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, ...overrides }) }); }
const neverFetch: typeof fetch = async () => { throw new Error('Unexpected network call'); };
function provider(options: { verify?: object; deliveryStatus?: number; deliveryBody?: object } = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const send: typeof fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return String(url).includes('siteverify') ? Response.json(options.verify || { success: true, hostname: 'travcrm.com', action: 'demo' }) : Response.json(options.deliveryBody || { id: 'email-accepted' }, { status: options.deliveryStatus || 200 });
  };
  return { send, calls };
}

test('missing delivery configuration fails closed', async () => {
  assert.equal(demoConfigured({}), false);
  assert.equal((await handleDemo(request(), {}, neverFetch)).status, 503);
});

test('invalid fields, missing consent, and honeypot are rejected before providers', async () => {
  for (const invalid of [{ email: 'not-email' }, { email: 'a@example.com\nBcc:bad@example.com' }, { name: '' }, { name: 'Alex\r\nSubject: wrong' }, { company: '' }, { phone: 'not a number' }, { teamSize: 'unknown' }, { message: 'a'.repeat(2001) }, { consent: false }, { website: 'spam.example' }, { requestId: 'not-a-uuid' }, { token: '' }]) {
    assert.equal((await handleDemo(request(invalid), env, neverFetch)).status, 400, JSON.stringify(invalid).slice(0, 80));
  }
});

test('cross-origin requests cannot send email', async () => {
  assert.equal((await handleDemo(request({}, 'https://attacker.example'), env, neverFetch)).status, 403);
});

test('malformed JSON, unexpected content type and oversized bodies are rejected', async () => {
  for (const body of ['null', '[]', '{bad']) {
    const req = new Request('https://travcrm.com/api/demo-requests', { method: 'POST', headers: { origin: 'https://travcrm.com', 'Content-Type': 'application/json' }, body });
    assert.equal((await handleDemo(req, env, neverFetch)).status, 400);
  }
  assert.equal((await handleDemo(request({ message: 'a'.repeat(13_000) }), env, neverFetch)).status, 413);
  const req = request(); req.headers.set('Content-Type', 'text/plain');
  assert.equal((await handleDemo(req, env, neverFetch)).status, 400);
});

test('failed, expired, wrong-host and wrong-action challenges never reach email provider', async () => {
  for (const verify of [{ success: false }, { success: true, hostname: 'attacker.example', action: 'demo' }, { success: true, hostname: 'travcrm.com', action: 'other' }]) {
    const mock = provider({ verify });
    assert.equal((await handleDemo(request(), env, mock.send)).status, 403);
    assert.equal(mock.calls.length, 1);
  }
});

test('accepted request uses configured inbox, Reply-To, escaped-by-plain-text content, and no appointment promise', async () => {
  const mock = provider();
  const response = await handleDemo(request({ message: '<script>alert(1)</script>' }), env, mock.send);
  assert.equal(response.status, 202);
  const payload = JSON.parse(mock.calls[1].init!.body as string);
  assert.deepEqual(payload.to, ['contact@travcrm.com']);
  assert.equal(payload.reply_to, form.email);
  assert.equal(payload.html, undefined);
  assert.match(payload.text, /<script>alert\(1\)<\/script>/);
  assert.match(payload.text, /Contact consent: granted/);
  assert.match(payload.text, /no time slot has been reserved/);
  assert.match((await response.json()).message, /arrange a time/);
});

test('retry key survives a new challenge token, while edited content gets a different key', async () => {
  const mock = provider();
  await handleDemo(request(), env, mock.send);
  await handleDemo(request({ token: 'new-challenge' }), env, mock.send);
  await handleDemo(request({ company: 'Different Agency' }), env, mock.send);
  const keys = mock.calls.filter(call => call.url.includes('resend')).map(call => new Headers(call.init!.headers).get('Idempotency-Key'));
  assert.equal(keys[0], keys[1]);
  assert.notEqual(keys[0], keys[2]);
});

test('provider rejection, missing receipt, and network timeout never report success', async () => {
  for (const options of [{ deliveryStatus: 429 }, { deliveryStatus: 500 }, { deliveryBody: {} }]) {
    assert.equal((await handleDemo(request(), env, provider(options).send)).status, 502);
  }
  assert.equal((await handleDemo(request(), env, async () => { throw new Error('Timeout'); })).status, 502);
});
