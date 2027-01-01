
'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2, ShoppingCart } from 'lucide-react';
import { Order, OrderStatus } from '@/types'; 
import { cn } from '@/lib/utils';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, where, Timestamp } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';

const getStatusBadgeClass = (status: OrderStatus): string => {
  switch (status) {
    case OrderStatus.Delivered: return 'bg-brand-green-100 text-brand-green-700 border border-brand-green-200';
    case OrderStatus.Shipped: return 'bg-brand-blue-100 text-brand-blue-700 border border-brand-blue-200';
    case OrderStatus.Processing: return 'bg-purple-100 text-purple-700 border border-purple-200';
    case OrderStatus.Pending: return 'bg-yellow-100 text-yellow-700 border border-yellow-200';
    case OrderStatus.ReadyForPickup: return 'bg-indigo-100 text-indigo-700 border border-indigo-200';
    case OrderStatus.Cancelled: return 'bg-red-100 text-red-700 border border-red-200';
    case OrderStatus.WavePending: return 'bg-orange-100 text-orange-700 border border-orange-200';
    default: return 'bg-gray-100 text-gray-700 border border-gray-200';
  }
};

export default function UserOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const ordersCollection = collection(db, 'orders');
    const q = query(ordersCollection, where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedOrders: Order[] = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          orderDate: data.orderDate instanceof Timestamp ? data.orderDate.toDate().toISOString() : data.orderDate,
        } as Order;
      });
      fetchedOrders.sort((a, b) => new Date(b.orderDate as string).getTime() - new Date(a.orderDate as string).getTime());
      setOrders(fetchedOrders);
      setIsLoading(false);
    }, (error) => {
      console.error("Error fetching user orders:", error);
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de charger vos commandes." });
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [user, toast]);

  if (isLoading) {
    return (
        <div className="page-immersive flex h-64 flex-col items-center justify-center space-y-3">
            <Loader2 className="h-12 w-12 animate-spin text-brand-blue-600" />
            <p className="text-muted-foreground">Chargement de vos commandes...</p>
        </div>
    );
  }

  return (
    <div className="page-immersive space-y-6">
      <div className="immersive-hero-band px-6 py-8 sm:px-8 sm:py-10">
        <p aria-hidden className="text-outline pointer-events-none absolute -right-2 top-1 select-none text-6xl font-black leading-none tracking-tighter sm:text-7xl">
          COMMANDES
        </p>
        <div className="relative">
          <p className="band-kicker">Mon compte</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Mes Commandes</h1>
          <p className="mt-2 max-w-xl text-white/70">Voici la liste de toutes les commandes que vous avez passées.</p>
        </div>
      </div>
      <Card className="glass-card stagger-item overflow-hidden">
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs font-extrabold uppercase tracking-widest">ID Commande</TableHead>
                <TableHead className="text-xs font-extrabold uppercase tracking-widest">Date</TableHead>
                <TableHead className="text-xs font-extrabold uppercase tracking-widest">Total</TableHead>
                <TableHead className="text-xs font-extrabold uppercase tracking-widest">Statut</TableHead>
                <TableHead className="text-right text-xs font-extrabold uppercase tracking-widest">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.length > 0 ? orders.map((order) => (
                <TableRow key={order.id} className="transition-colors hover:bg-muted/40">
                  <TableCell className="font-bold">#{order.id.substring(0, 8)}</TableCell>
                  <TableCell>{new Date(order.orderDate as string).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</TableCell>
                  <TableCell className="font-bold">{order.totalAmount.toLocaleString('fr-FR')} FCFA</TableCell>
                  <TableCell>
                    <Badge className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold shadow-none hover:bg-transparent", getStatusBadgeClass(order.status))}>{order.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {/* Action button space, can be used for "View Details" in the future */}
                  </TableCell>
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-16">
                    <span className="relative mx-auto mb-5 flex w-fit">
                      <span aria-hidden className="absolute -left-4 -top-3 h-12 w-12 rounded-full bg-brand-blue-500/25 blur-2xl" />
                      <span aria-hidden className="absolute -bottom-3 -right-4 h-12 w-12 rounded-full bg-brand-green-500/25 blur-2xl" />
                      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-neutral-950 text-white ring-8 ring-neutral-950/10">
                        <ShoppingCart className="h-7 w-7" />
                      </span>
                    </span>
                    <p className="text-lg font-black tracking-tight text-foreground">Vous n&apos;avez aucune commande.</p>
                    <p className="text-sm">Parcourez nos produits pour commencer.</p>
                    <Button asChild size="sm" className="mt-5 h-11 rounded-full bg-brand-blue-600 px-6 font-bold text-white hover:bg-brand-blue-500">
                      <Link href="/products">Voir les produits</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
