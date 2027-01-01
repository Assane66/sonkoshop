import { NextRequest, NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Suivi de commande sans compte, côté serveur uniquement.
 * Les règles Firestore interdisent la lecture publique des commandes :
 * on ne les affaiblit pas. Ici, la clé serveur (Admin SDK, variable
 * Vercel) lit UNE commande par son numéro exact, vérifie que le
 * téléphone correspond, et ne renvoie que le minimum utile.
 * Sans clé serveur configurée : 503, la page propose WhatsApp.
 */

// Limite simple par IP (meilleur effort, mémoire du serveur).
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

function lastNineDigits(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(-9);
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'inconnu';
  if (rateLimited(ip)) {
    return NextResponse.json({ error: 'trop_de_tentatives' }, { status: 429 });
  }

  let body: { orderNumber?: unknown; phone?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'requete_invalide' }, { status: 400 });
  }
  const orderNumber = String(body.orderNumber ?? '').trim();
  const phone = lastNineDigits(body.phone);
  if (!orderNumber || orderNumber.length > 64 || orderNumber.includes('/') || phone.length !== 9) {
    return NextResponse.json({ error: 'requete_invalide' }, { status: 400 });
  }

  const db = getAdminDb();
  if (!db) {
    return NextResponse.json({ error: 'suivi_indisponible' }, { status: 503 });
  }

  try {
    const snap = await db.collection('orders').doc(orderNumber).get();
    const data = snap.exists ? snap.data() : undefined;
    // Réponse identique si numéro inconnu ou téléphone différent :
    // on ne révèle jamais si une commande existe.
    if (!data || lastNineDigits(data.customerInfo?.phone) !== phone) {
      return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    }
    const orderDate = data.orderDate?.toDate ? data.orderDate.toDate().toISOString() : null;
    return NextResponse.json({
      order: {
        id: snap.id,
        status: String(data.status ?? 'En attente'),
        paymentMethod: String(data.paymentMethod ?? ''),
        totalAmount: Number(data.totalAmount ?? 0),
        shippingCost: Number(data.shippingCost ?? 0),
        shippingAddress: String(data.shippingAddress ?? ''),
        orderDate,
        items: Array.isArray(data.items)
          ? data.items.map((item: Record<string, unknown>) => ({
              productName: String(item.productName ?? ''),
              quantity: Number(item.quantity ?? 1),
              selectedSize: String(item.selectedSize ?? ''),
              price: Number(item.price ?? 0),
              customizationCost: Number(item.customizationCost ?? 0),
            }))
          : [],
      },
    });
  } catch (error) {
    console.error('Suivi de commande impossible :', error);
    return NextResponse.json({ error: 'suivi_indisponible' }, { status: 503 });
  }
}
