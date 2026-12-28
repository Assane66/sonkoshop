'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Review } from '@/types';
import ProductReviews from '@/components/ProductReviews';

// Avis réels du produit (collection Firestore `reviews`, lecture publique).
// Aucun avis = section entièrement masquée : on ne fabrique aucun faux avis.
// Si un avis contient des photos (champ photoUrls), elles s'affichent.
export default function ProductReviewsSection({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<Review[] | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'reviews'), where('productId', '==', productId));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Review[];
        fetched.sort((a, b) => {
          const ta = typeof a.createdAt === 'string' ? a.createdAt : '';
          const tb = typeof b.createdAt === 'string' ? b.createdAt : '';
          return tb.localeCompare(ta);
        });
        setReviews(fetched);
      },
      () => setReviews([]),
    );
    return () => unsubscribe();
  }, [productId]);

  if (!reviews || reviews.length === 0) return null;
  return (
    <section className="mx-auto mt-12 max-w-3xl">
      <ProductReviews reviews={reviews} isLoading={false} />
    </section>
  );
}
