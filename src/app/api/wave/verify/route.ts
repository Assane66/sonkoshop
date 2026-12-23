import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';
import { getWaveSession, waveConfigured } from '@/lib/wave-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!waveConfigured()) return NextResponse.json({ success: false, error: 'Wave non configuré.' }, { status: 503 });
  const db = getAdminDb();
  if (!db) return NextResponse.json({ success: false, error: 'Serveur commandes non configuré.' }, { status: 503 });
  const { sessionId } = await request.json().catch(() => ({}));
  if (typeof sessionId !== 'string' || !sessionId) return NextResponse.json({ success: false, error: 'Session manquante.' }, { status: 400 });
  try {
    const session = await getWaveSession(sessionId);
    const orderId = session.client_reference;
    if (!orderId) return NextResponse.json({ success: false, error: 'Référence commande manquante.' });
    const ref = db.collection('orders').doc(orderId);
    const snap = await ref.get();
    if (!snap.exists) return NextResponse.json({ success: false, error: 'Commande introuvable.' });
    const order = snap.data()!;
    if (session.payment_status === 'succeeded') {
      if (order.status === 'En attente de paiement Wave') {
        await ref.update({ status: 'En traitement', wavePaymentStatus: 'succeeded', waveSessionId: session.id });
      }
      const date = order.orderDate?.toDate ? order.orderDate.toDate().toISOString() : new Date().toISOString();
      return NextResponse.json({ success: true, order: { ...order, id: orderId, status: 'En traitement', orderDate: date } });
    }
    return NextResponse.json({ success: false, error: `Paiement Wave non confirmé (statut : ${session.payment_status || 'inconnu'}).` });
  } catch (e) {
    console.error('Wave verify', e instanceof Error ? e.message : e);
    return NextResponse.json({ success: false, error: 'Vérification Wave impossible, réessaie.' }, { status: 502 });
  }
}
