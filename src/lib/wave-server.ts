import { createHmac, timingSafeEqual } from 'node:crypto';

const WAVE_API = 'https://api.wave.com/v1/checkout/sessions';

export function waveConfigured() {
  return Boolean(process.env.WAVE_API_KEY?.trim());
}

function signedHeaders(body: string) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${process.env.WAVE_API_KEY!.trim()}`,
    'Content-Type': 'application/json',
  };
  const secret = process.env.WAVE_SIGNING_SECRET?.trim();
  if (secret) {
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', secret).update(`${t}${body}`).digest('hex');
    headers['Wave-Signature'] = `t=${t},v1=${sig}`;
  }
  return headers;
}

export async function createWaveSession(orderId: string, amount: number, origin: string) {
  const body = JSON.stringify({
    amount: String(Math.round(amount)),
    currency: 'XOF',
    success_url: `${origin}/checkout/success?session_id={checkout_session_id}`,
    error_url: `${origin}/checkout/cancel`,
    client_reference: orderId,
  });
  const res = await fetch(WAVE_API, { method: 'POST', headers: signedHeaders(body), body, cache: 'no-store' });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Wave HTTP ${res.status}`);
  return data as { id: string; wave_launch_url?: string; checkout_url?: string };
}

export async function getWaveSession(sessionId: string) {
  const res = await fetch(`${WAVE_API}/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${process.env.WAVE_API_KEY!.trim()}` },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Wave HTTP ${res.status}`);
  return data as { id: string; client_reference?: string; payment_status?: string; checkout_status?: string; amount?: string };
}

export function verifyWaveWebhook(header: string | null, rawBody: string) {
  const secret = process.env.WAVE_WEBHOOK_SECRET?.trim();
  if (!secret) return true;
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=').map((x) => x.trim())));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300 || !parts.v1) return false;
  const expected = createHmac('sha256', secret).update(`${parts.t}${rawBody}`).digest('hex');
  return expected.length === parts.v1.length && timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
}
