import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';
import { verifyWaveWebhook } from '@/lib/wave-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWaveWebhook(request.headers.get('wave-signature'), raw)) {
    return NextResponse.json({ error: 'signature invalide' }, { status: 401 });
  }
  const event = JSON.parse(raw || '{}');
  const data = event.data || {};
  const orderId = data.client_reference;
  const db = getAdminDb();
  if (db && orderId) {
    const ref = db.collection('orders').doc(orderId);
    const snap = await ref.get();
    if (snap.exists) {
      if (event.type === 'checkout.session.completed' || data.payment_status === 'succeeded') {
        await ref.update({ status: 'En traitement', wavePaymentStatus: 'succeeded', waveSessionId: data.id || '' });
      } else if (event.type === 'checkout.session.payment_failed') {
        await ref.update({ wavePaymentStatus: data.payment_status || 'failed' });
      }
    }
  }
  return NextResponse.json({ received: true });
}
