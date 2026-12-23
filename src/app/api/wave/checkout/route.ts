import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';
import { createWaveSession, waveConfigured } from '@/lib/wave-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!waveConfigured()) return NextResponse.json({ error: 'Wave non configuré (WAVE_API_KEY manquante dans Vercel).' }, { status: 503 });
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: 'Serveur commandes non configuré.' }, { status: 503 });
  const { orderId } = await request.json().catch(() => ({}));
  if (typeof orderId !== 'string' || !orderId) return NextResponse.json({ error: 'Commande manquante.' }, { status: 400 });
  const snap = await db.collection('orders').doc(orderId).get();
  if (!snap.exists) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });
  const order = snap.data()!;
  if (order.paymentMethod !== 'wave') return NextResponse.json({ error: 'Commande non Wave.' }, { status: 400 });
  const amount = Number(order.totalAmount);
  if (!amount || amount <= 0) return NextResponse.json({ error: 'Montant invalide.' }, { status: 400 });
  try {
    const session = await createWaveSession(orderId, amount, new URL(request.url).origin);
    await snap.ref.update({ waveSessionId: session.id });
    return NextResponse.json({ checkout_url: session.wave_launch_url || session.checkout_url, wave_session_id: session.id });
  } catch (e) {
    console.error('Wave checkout', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Wave n'a pas pu créer le paiement, réessaie." }, { status: 502 });
  }
}
