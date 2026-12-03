import { createHash } from 'node:crypto';

type Environment = Record<string, string | undefined>;
type Fetcher = typeof fetch;
export function demoConfigured(env: Environment = process.env) {
  return Boolean(env.RESEND_API_KEY && env.DEMO_FROM_EMAIL && env.DEMO_TO_EMAIL && env.TURNSTILE_SECRET_KEY && env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

const reply = (message: string, status: number) => Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } });
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const teamSizes = ['', 'Just me', '2–5', '6–15', '16–50', '51+'];

export async function handleDemo(request: Request, env: Environment = process.env, send: Fetcher = fetch): Promise<Response> {
  if (!demoConfigured(env)) return reply('Demo requests are temporarily unavailable. Please call or email our team.', 503);
  const origin = request.headers.get('origin');
  const allowedOrigin = new URL(env.NEXT_PUBLIC_SITE_URL || request.url).origin;
  if (!origin || origin !== allowedOrigin) return reply('Please submit the form from our website.', 403);
  if (!request.headers.get('content-type')?.includes('application/json')) return reply('Send a JSON request.', 400);
  let data: Record<string, unknown>;
  try {
    // Bound the streamed body as well as Content-Length (which clients can omit).
    const reader = request.body?.getReader();
    if (!reader) return reply('Please complete the form.', 400);
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 12_000) { await reader.cancel(); return reply('Your request is too large.', 413); }
      chunks.push(value);
    }
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid form');
  } catch { return reply('Please check your form and try again.', 400); }
  const field = (key: string) => typeof data[key] === 'string' ? (data[key] as string).trim() : '';
  const name = field('name'), email = field('email'), company = field('company');
  const phone = field('phone'), teamSize = field('teamSize'), message = field('message');
  const token = field('token'), requestId = field('requestId');
  if (field('website')) return reply('Unable to accept this request.', 400);
  if (!name || name.length > 100 || /[\r\n]/.test(name) || !company || company.length > 160 || /[\r\n]/.test(company) || !emailPattern.test(email) || email.length > 254 || phone.length > 40 || (phone && !/^[+\d\s().-]{5,40}$/.test(phone)) || !teamSizes.includes(teamSize) || message.length > 2000 || data.consent !== true || !token || token.length > 2048 || !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(requestId)) {
    return reply('Check your name, email, company, and contact consent, then try again.', 400);
  }
  try {
    const verification = await send('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY!, response: token }), signal: AbortSignal.timeout(8000),
    });
    const verified = await verification.json() as { success?: boolean; action?: string; hostname?: string };
    if (!verification.ok || !verified.success || verified.action !== 'demo' || verified.hostname !== new URL(origin).hostname) return reply('Verification expired or failed. Please verify again and retry.', 403);
    const text = [
      'New TravCRM demo request', '', `Name: ${name}`, `Email: ${email}`, `Agency / company: ${company}`,
      `Phone: ${phone || 'Not provided'}`, `Team size: ${teamSize || 'Not provided'}`, '', 'Message:', message || 'No message provided.', '',
      'Contact consent: granted', 'This is a request to arrange a demo; no time slot has been reserved.',
    ].join('\n');
    const fingerprint = createHash('sha256').update(text).digest('hex').slice(0, 24);
    const delivery = await send('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `demo-${requestId}-${fingerprint}` },
      body: JSON.stringify({ from: env.DEMO_FROM_EMAIL, to: [env.DEMO_TO_EMAIL], reply_to: email, subject: `Demo request · ${company}`, text }), signal: AbortSignal.timeout(8000),
    });
    if (!delivery.ok) return reply('We couldn’t send your request. Please retry or contact us directly.', 502);
    const accepted = await delivery.json() as { id?: string };
    if (!accepted.id) return reply('We couldn’t confirm your request. Please retry or contact us directly.', 502);
    return reply('Demo request received. Our team will contact you to arrange a time.', 202);
  } catch { return reply('We couldn’t send your request. Please retry or contact us directly.', 502); }
}
