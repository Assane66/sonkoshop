
'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { CheckCircle, Package, Download, Loader2, Hourglass, XCircle, MessageCircle, Tag } from 'lucide-react';
import Link from 'next/link';
import type { Order, OrderItem } from '@/types';
import Image from 'next/image';
import { useToast } from '@/hooks/use-toast';
import { useSearchParams } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';


function SuccessPageContent() {
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'verifying' | 'success' | 'failed' | 'cod'>('verifying');
  const [errorMessage, setErrorMessage] = useState('');

  const invoiceRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const waveManual = searchParams.get('wave_manual') === '1';
  const { clearCart } = useCart();
  const { user } = useAuth();


  useEffect(() => {
    const waveSessionId = searchParams.get('session_id');

    const handleVerification = async (sessionId: string) => {
      try {
        const res = await fetch('/api/wave/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId }) });
        const result = await res.json().catch(() => ({ success: false, error: 'Vérification impossible.' }));
        if (result.success && result.order) {
          setOrder(result.order);
          setVerificationStatus('success');
          // Clear cart and session storage only on successful verification
          clearCart();
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('lastSuccessfulOrder', JSON.stringify(result.order));
          }
        } else {
          setVerificationStatus('failed');
          setErrorMessage(result.error || "La vérification du paiement a échoué. Veuillez contacter le support.");
        }
      } catch (error: any) {
        setVerificationStatus('failed');
        setErrorMessage(error.message || "Une erreur critique est survenue lors de la vérification.");
      } finally {
        setIsLoading(false);
      }
    };

    // If waveSessionId is present, it's a Wave payment callback
    if (waveSessionId) {
      handleVerification(waveSessionId);
    } else {
      // It's a COD/Pickup order, load from sessionStorage
      setIsLoading(true);
      try {
        if (typeof window !== 'undefined') {
          const storedOrder = sessionStorage.getItem('lastSuccessfulOrder');
          if (storedOrder) {
            const parsedOrder = JSON.parse(storedOrder) as Order;
            setOrder(parsedOrder);
            setVerificationStatus('cod');
            // The WhatsApp notification is now handled on the checkout page, so we don't need to do anything here.
          } else {
            console.warn("CheckoutSuccessPage: No order data found in sessionStorage for non-Wave payment.");
            setVerificationStatus('failed');
            setErrorMessage("Détails de la commande non trouvés. Votre session a peut-être expiré.");
          }
        }
      } catch (error) {
        console.error("Failed to retrieve or parse order from sessionStorage:", error);
        setVerificationStatus('failed');
        setErrorMessage("Impossible de récupérer les détails de la commande.");
      } finally {
        setIsLoading(false);
      }
    }
  }, [searchParams, toast, clearCart]);


  const handleDownloadPdf = async () => {
    if (!invoiceRef.current || !order) {
      toast({ variant: "destructive", title: "Erreur PDF", description: "Contenu de la facture non disponible." });
      return;
    }
    setIsGeneratingPdf(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: html2canvas } = await import('html2canvas');

      // Force the invoice to have a fixed width for consistent PDF generation
      const originalWidth = invoiceRef.current.style.width;
      invoiceRef.current.style.width = '800px';
      invoiceRef.current.style.maxWidth = '800px';

      const canvas = await html2canvas(invoiceRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        width: 800,
        windowWidth: 800,
      });

      // Restore original width
      invoiceRef.current.style.width = originalWidth;
      invoiceRef.current.style.maxWidth = '';

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'pt',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      const imgX = (pdfWidth - imgWidth * ratio) / 2;
      const imgY = 10;

      pdf.addImage(imgData, 'PNG', imgX, imgY, imgWidth * ratio, imgHeight * ratio);
      pdf.save(`facture-${order.id.substring(0, 8)}.pdf`);
      toast({ title: "Facture téléchargée", description: "Votre facture PDF a été téléchargée." });
    } catch (error) {
      console.error("Erreur lors de la génération du PDF:", error);
      toast({ variant: "destructive", title: "Erreur PDF", description: "Impossible de générer le PDF." });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const formatDate = (dateString: string | Date) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className="page-immersive flex flex-col items-center justify-center py-4">
        <Loader2 className="h-12 w-12 animate-spin text-red-600" />
        <p className="ml-2 mt-4 text-xl font-semibold text-muted-foreground">Vérification du paiement en cours...</p>
      </div>
    );
  }

  if (verificationStatus === 'failed') {
    return (
      <Card className="glass-card w-full max-w-lg text-center">
        <CardHeader>
          <div className="relative mx-auto mb-4 w-fit">
            <span aria-hidden className="absolute inset-0 rounded-full bg-red-500/25 blur-xl" />
            <span className="relative flex rounded-full bg-red-100 p-4 ring-8 ring-red-500/10">
              <XCircle className="h-12 w-12 text-red-600" />
            </span>
          </div>
          <CardTitle className="text-2xl font-black tracking-tight text-red-600">Échec de la Transaction</CardTitle>
          <CardDescription>{errorMessage || "Une erreur est survenue."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="h-11 rounded-full bg-red-600 px-8 font-bold text-white hover:bg-red-500">
            <Link href="/cart">Retour au panier</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!order) {
    return (
      <Card className="glass-card w-full max-w-lg text-center">
        <CardHeader>
          <CardTitle className="text-2xl font-black tracking-tight text-red-600">Commande non trouvée</CardTitle>
          <CardDescription>Aucun détail de commande n'a été trouvé. Cela peut se produire si vous accédez directement à cette page ou après un long moment. Veuillez vérifier votre historique de commandes ou nous contacter.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="h-11 rounded-full bg-red-600 px-8 font-bold text-white hover:bg-red-500">
            <Link href="/">Retour à l'accueil</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // --- Display logic for success states ---
  let title = "Merci pour votre commande!";
  let description = "Votre commande a été enregistrée avec succès. Nous préparons votre colis.";
  let icon = <CheckCircle className="h-12 w-12 text-green-600" />;
  let iconBg = "bg-green-100 ring-8 ring-green-500/10";

  if (verificationStatus === 'success' && order.paymentMethod === 'wave') {
    title = "Paiement confirmé !";
    description = "Merci ! Votre paiement a été validé et votre commande est maintenant en cours de traitement.";
  } else if (order.paymentMethod === 'cod') {
    title = "Commande (Paiement à la livraison) Réussie!";
    description = "Votre commande a été enregistrée. Vous serez contacté(e) sous peu pour la confirmation et la livraison. Merci de préparer le montant exact.";
  } else if (order.paymentMethod === 'pickup') {
    title = "Commande (Retrait en boutique) Enregistrée!";
    description = "Votre commande est en cours de préparation. Nous vous informerons dès qu'elle sera prête à être récupérée.";
  }


  return (
    <>
      {waveManual && order && (
        <Card className="mb-6 border-2 border-green-500">
          <CardHeader><CardTitle>Dernière étape : confirme ton paiement Wave</CardTitle>
          <CardDescription>1. Paie <strong>{order.totalAmount.toLocaleString('fr-FR')} FCFA</strong> sur le lien Wave qui vient de s'ouvrir. 2. Reviens ici et envoie la confirmation sur WhatsApp avec ton numéro de commande. Ta commande part dès que le paiement est vu dans notre Wave Business.</CardDescription></CardHeader>
          <CardContent>
            <Button asChild className="w-full min-h-[48px] bg-green-600 hover:bg-green-700">
              <a target="_blank" rel="noreferrer" href={`https://wa.me/221784513633?text=${encodeURIComponent(`Bonjour Sonko Shop, je viens de payer par Wave. Commande ${order.id}, montant ${order.totalAmount} FCFA, nom ${order.customerInfo.fullName}.`)}`}>Confirmer sur WhatsApp</a>
            </Button>
          </CardContent>
        </Card>
      )}
      <Card className="glass-card mb-8 w-full max-w-lg text-center">
        <CardHeader>
          <div className="relative mx-auto mb-4 w-fit">
            <span aria-hidden className="absolute inset-0 rounded-full bg-green-500/25 blur-xl" />
            <span className={`relative flex rounded-full p-4 ${iconBg}`}>
              {icon}
            </span>
          </div>
          <CardTitle className="text-3xl font-black tracking-tight">{title}</CardTitle>
          <CardDescription className="text-muted-foreground text-base pt-2">
            {description}
            {order.id && <p className="mt-2">Votre numéro de commande est : <strong>{order.id.substring(0, 8)}...</strong></p>}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={handleDownloadPdf} disabled={isGeneratingPdf || !invoiceRef.current} className="h-12 w-full rounded-full bg-red-600 text-base font-bold text-white hover:bg-red-500">
            {isGeneratingPdf ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            {isGeneratingPdf ? 'Génération...' : 'Télécharger la Facture (PDF)'}
          </Button>
          {user ? (
            <div className="flex items-center justify-center text-muted-foreground">
              <Package className="h-5 w-5 mr-2 shrink-0" />
              <span>Tu peux suivre le statut de ta commande dans ton compte.</span>
            </div>
          ) : (
            <div className="rounded-2xl border border-red-100 bg-red-50/60 p-4 text-left">
              <p className="font-black tracking-tight">Crée ton compte pour suivre tes commandes</p>
              <p className="mt-1 text-sm text-muted-foreground">Optionnel, 1 minute : historique, adresses et paiement plus rapide la prochaine fois.</p>
              <Button asChild variant="outline" className="mt-3 h-11 w-full rounded-full border-red-600/40 font-bold text-red-600 hover:bg-red-600 hover:text-white">
                <Link href="/register">Créer un compte (optionnel)</Link>
              </Button>
            </div>
          )}
          <Button asChild size="lg" className="h-12 w-full rounded-full bg-neutral-950 text-base font-bold text-white hover:bg-neutral-800">
            <Link href="/products">Continuer les achats</Link>
          </Button>
          <Button asChild variant="outline" className="h-11 w-full rounded-full font-semibold">
            <Link href="/">Retour à l'accueil</Link>
          </Button>
        </CardContent>
      </Card>

      {order && (
        <div ref={invoiceRef} className="mx-auto my-8 w-full max-w-[800px] rounded-lg border bg-white p-4 text-black shadow-lg sm:p-8">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div className="w-1/3">
              <Image src="https://res.cloudinary.com/dm6yuokre/image/upload/v1751785241/logo_noqoct.png" alt="Sonko Shop Logo" width={150} height={75} data-ai-hint="shop logo" className="object-contain" />
            </div>
            <div className="text-right">
              <h2 className="text-2xl font-bold text-gray-800">FACTURE</h2>
              <p className="text-sm text-gray-600">Commande #: {order.id.substring(0, 8)}...</p>
              <p className="text-sm text-gray-600">Date: {formatDate(order.orderDate as string)}</p>
            </div>
          </div>
          <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold text-gray-700 mb-1">Facturé à :</h3>
              <p className="text-sm text-gray-600">{order.customerInfo.fullName}</p>
              {order.customerInfo.address && <p className="text-sm text-gray-600">{order.customerInfo.address}</p>}
              <p className="text-sm text-gray-600">{order.customerInfo.phone}</p>
            </div>
            <div className="sm:text-right">
              <h3 className="font-semibold text-gray-700 mb-1">Sonko Shop</h3>
              <p className="text-sm text-gray-600">Tivaouane Peulh, Quartier Diawrine</p>
              <p className="text-sm text-gray-600">Dakar, Sénégal</p>
              <p className="text-sm text-gray-600">sonkoshop1@gmail.com</p>
              <p className="text-sm text-gray-600">78 451 36 33 / 78 139 58 93</p>
            </div>
          </div>
          <div className="mb-8 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm text-gray-600">
              <thead className="bg-gray-100">
                <tr>
                  <th className="py-2 px-2 font-semibold w-[35%]">Article</th>
                  <th className="py-2 px-2 font-semibold text-center w-[10%]">Taille</th>
                  <th className="py-2 px-2 font-semibold text-center w-[10%]">Qté</th>
                  <th className="py-2 px-2 font-semibold text-right w-[22%]">Prix Unitaire</th>
                  <th className="py-2 px-2 font-semibold text-right w-[23%]">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item: OrderItem, index: number) => (
                  <tr key={index} className="border-b border-gray-200">
                    <td className="py-2 px-2">
                      <p className="text-xs leading-tight">{item.productName}</p>
                      {item.customization && (
                        <div className="text-xs text-blue-600 pl-1 mt-1">
                          <p className="flex items-center gap-1"><Tag className="h-3 w-3" />Flocage: {item.customization.name}, {item.customization.number}</p>
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-2 text-center text-xs">{item.selectedSize || '-'}</td>
                    <td className="py-2 px-2 text-center text-xs">{item.quantity}</td>
                    <td className="py-2 px-2 text-right text-xs whitespace-nowrap">{(item.price + (item.customizationCost || 0)).toLocaleString('fr-FR')} FCFA</td>
                    <td className="py-2 px-2 text-right text-xs whitespace-nowrap">{((item.price + (item.customizationCost || 0)) * item.quantity).toLocaleString('fr-FR')} FCFA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end mb-8">
            <div className="w-full md:w-1/2">
              <div className="flex justify-between text-sm text-gray-600 mb-1">
                <span>Sous-total :</span>
                <span className="whitespace-nowrap">{order.subtotal?.toLocaleString('fr-FR') || 0} FCFA</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span>Livraison ({order.shippingAddress}):</span>
                <span className="whitespace-nowrap">{order.shippingCost !== undefined ? (order.shippingCost > 0 ? `${order.shippingCost.toLocaleString('fr-FR')} FCFA` : 'Gratuite') : 'N/A'}</span>
              </div>
              <hr className="my-2 border-gray-300" />
              <div className="flex justify-between font-bold text-base text-gray-800">
                <span>TOTAL :</span>
                <span className="whitespace-nowrap">{order.totalAmount.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </div>
          </div>
          <div className="text-center text-sm text-gray-500">
            <p>Merci pour votre confiance et à bientôt sur Sonko Shop !</p>
          </div>
        </div>
      )}
    </>
  );
}


export default function CheckoutSuccessPage() {
  return (
    <div className="page-immersive relative container mx-auto flex min-h-[calc(100vh-200px)] flex-col items-center justify-center px-4 py-12">
      <span aria-hidden className="pointer-events-none absolute left-[8%] top-8 h-44 w-44 rounded-full bg-green-500/20 blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute bottom-8 right-[8%] h-44 w-44 rounded-full bg-red-500/20 blur-3xl" />
      <Suspense fallback={
        <div className="relative flex flex-col items-center justify-center py-4">
          <Loader2 className="h-12 w-12 animate-spin text-red-600" />
          <p className="ml-2 mt-4 text-xl font-semibold text-muted-foreground">Chargement...</p>
        </div>
      }>
        <SuccessPageContent />
      </Suspense>
    </div>
  );
}
