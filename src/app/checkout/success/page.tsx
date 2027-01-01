
'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { CheckCircle, Package, Download, Loader2, Hourglass, XCircle, MessageCircle, Tag, Copy } from 'lucide-react';
import Link from 'next/link';
import type { Order, OrderItem } from '@/types';
import { useToast } from '@/hooks/use-toast';
import { useSearchParams } from 'next/navigation';
import { useCart } from '@/context/CartContext';


function SuccessPageContent() {
  const [order, setOrder] = useState<Order | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<'verifying' | 'success' | 'failed' | 'cod'>('verifying');
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const invoiceRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const waveManual = searchParams.get('wave_manual') === '1';
  const { clearCart } = useCart();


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

  const copyOrderNumber = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.id);
      setCopied(true);
      toast({ title: 'Numéro copié', description: 'Garde-le pour suivre ta commande.' });
    } catch {
      toast({ variant: 'destructive', title: 'Copie impossible', description: 'Sélectionne le numéro et copie-le à la main.' });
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
        <Loader2 className="h-12 w-12 animate-spin text-brand-blue-600" />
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
          <Button asChild className="h-11 rounded-full bg-brand-blue-600 px-8 font-bold text-white hover:bg-brand-blue-500">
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
          <CardTitle className="text-2xl font-black tracking-tight text-brand-blue-600">Commande non trouvée</CardTitle>
          <CardDescription>Aucun détail de commande n'a été trouvé. Cela peut se produire si vous accédez directement à cette page ou après un long moment. Veuillez vérifier votre historique de commandes ou nous contacter.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="h-11 rounded-full bg-brand-blue-600 px-8 font-bold text-white hover:bg-brand-blue-500">
            <Link href="/">Retour à l'accueil</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // --- Display logic for success states ---
  let title = "Merci pour votre commande!";
  let description = "Votre commande a été enregistrée avec succès. Nous préparons votre colis.";
  let icon = <CheckCircle className="h-12 w-12 text-brand-green-600" />;
  let iconBg = "bg-brand-green-100 ring-8 ring-brand-green-500/10";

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
        <Card className="mb-6 border-2 border-brand-green-500">
          <CardHeader><CardTitle>Dernière étape : confirme ton paiement Wave</CardTitle>
          <CardDescription>1. Paie <strong>{order.totalAmount.toLocaleString('fr-FR')} FCFA</strong> sur le lien Wave qui vient de s'ouvrir. 2. Reviens ici et envoie la confirmation sur WhatsApp avec ton numéro de commande. Ta commande part dès que le paiement est vu dans notre Wave Business.</CardDescription></CardHeader>
          <CardContent>
            <Button asChild className="w-full min-h-[48px] bg-brand-green-600 hover:bg-brand-green-700">
              <a target="_blank" rel="noreferrer" href={`https://wa.me/221784513633?text=${encodeURIComponent(`Bonjour Sonko Shop, je viens de payer par Wave. Commande ${order.id}, montant ${order.totalAmount} FCFA, nom ${order.customerInfo.fullName}.`)}`}>Confirmer sur WhatsApp</a>
            </Button>
          </CardContent>
        </Card>
      )}
      <Card className="glass-card mb-8 w-full max-w-lg text-center">
        <CardHeader>
          <div className="relative mx-auto mb-4 w-fit">
            <span aria-hidden className="absolute inset-0 rounded-full bg-brand-green-500/25 blur-xl" />
            <span className={`relative flex rounded-full p-4 ${iconBg}`}>
              {icon}
            </span>
          </div>
          <CardTitle className="text-3xl font-black tracking-tight">{title}</CardTitle>
          <CardDescription className="text-muted-foreground text-base pt-2">
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-left">
          <div className="rounded-2xl bg-neutral-50 p-4">
            <p className="text-sm font-bold text-neutral-600">Ton numéro de commande</p>
            <p className="mt-1 break-all text-lg font-black text-neutral-900">{order.id}</p>
            <button type="button" onClick={copyOrderNumber}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-brand-blue-600 px-4 font-bold text-brand-blue-600">
              <Copy className="h-5 w-5" aria-hidden /> {copied ? 'Numéro copié' : 'Copier le numéro'}
            </button>
            <p className="mt-2 text-sm text-neutral-600">Garde-le : il sert pour le suivi et pour nous écrire sur WhatsApp.</p>
          </div>
          <div>
            <p className="font-black text-neutral-900">Résumé</p>
            <ul className="mt-2 space-y-1 text-sm text-neutral-700">
              {order.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="min-w-0">{item.productName} x{item.quantity}{item.selectedSize ? ` (taille ${item.selectedSize})` : ''}</span>
                  <span className="shrink-0 font-semibold">{((item.price + (item.customizationCost || 0)) * item.quantity).toLocaleString('fr-FR')} FCFA</span>
                </li>
              ))}
              <li className="flex justify-between gap-3"><span>Livraison</span><span className="font-semibold">{order.shippingCost ? `${order.shippingCost.toLocaleString('fr-FR')} FCFA` : 'Offerte'}</span></li>
              <li className="flex justify-between gap-3 text-base font-black text-neutral-900"><span>Total</span><span>{order.totalAmount.toLocaleString('fr-FR')} FCFA</span></li>
            </ul>
          </div>
          <div>
            <p className="font-black text-neutral-900">Prochaines étapes</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-neutral-700">
              {order.paymentMethod === 'wave' ? (
                <>
                  <li>Paie par Wave si ce n’est pas encore fait, puis confirme sur WhatsApp avec ton numéro de commande.</li>
                  <li>Ta commande est préparée dès que l’argent est reçu dans notre Wave Business.</li>
                  <li>On te confirme ensuite la livraison ou le retrait sur WhatsApp.</li>
                </>
              ) : order.paymentMethod === 'pickup' ? (
                <>
                  <li>On prépare ta commande.</li>
                  <li>On te prévient sur WhatsApp quand elle est prête à récupérer à Tivaouane Peulh.</li>
                  <li>Tu paies au retrait.</li>
                </>
              ) : (
                <>
                  <li>On te confirme la commande et la livraison sur WhatsApp.</li>
                  <li>Tu paies à la livraison, quand tu reçois ta commande.</li>
                </>
              )}
            </ol>
          </div>
          <Button asChild className="h-12 w-full rounded-full bg-brand-green-600 text-base font-bold text-white hover:bg-brand-green-700">
            <a target="_blank" rel="noreferrer" href={`https://wa.me/221784513633?text=${encodeURIComponent(`Bonjour Sonko Shop, je suis ${order.customerInfo.fullName}. Ma commande : ${order.id} (${order.totalAmount.toLocaleString('fr-FR')} FCFA).`)}`}>
              <MessageCircle className="mr-2 h-5 w-5" aria-hidden /> Écrire à la boutique sur WhatsApp
            </a>
          </Button>
          <Button asChild variant="outline" className="h-12 w-full rounded-full font-bold">
            <Link href="/suivi">Suivre ma commande</Link>
          </Button>
          <Button onClick={handleDownloadPdf} disabled={isGeneratingPdf || !invoiceRef.current} className="h-12 w-full rounded-full bg-brand-blue-600 text-base font-bold text-white hover:bg-brand-blue-500">
            {isGeneratingPdf ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            {isGeneratingPdf ? 'Génération...' : 'Télécharger la Facture (PDF)'}
          </Button>
          <Button asChild size="lg" className="h-12 w-full rounded-full bg-neutral-950 text-base font-bold text-white hover:bg-neutral-800">
            <Link href="/products">Continuer les achats</Link>
          </Button>
          <Button asChild variant="outline" className="h-11 w-full rounded-full font-semibold">
            <Link href="/">Retour à l'accueil</Link>
          </Button>
        </CardContent>
      </Card>

      {order && (
        <div ref={invoiceRef} className="mx-auto my-8 w-full max-w-[800px] overflow-hidden rounded-3xl border border-neutral-950/10 bg-white text-black shadow-xl">
          {/* En-tête noir/rouge */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-neutral-950 px-5 py-6 text-white sm:px-8">
            <div className="min-w-0">
              <p className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black tracking-tight">SONKO</span>
                <span className="text-3xl font-black tracking-tight text-brand-blue-500">SHOP</span>
                <span aria-hidden className="h-2 w-2 self-center rounded-full bg-brand-blue-500" />
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-[0.25em] text-white/60">Vêtements &amp; équipements sportifs</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black uppercase tracking-tight">Facture</p>
              <p className="mt-1 inline-block rounded-full bg-brand-blue-600 px-3 py-1 text-xs font-black">N° {order.id.substring(0, 8).toUpperCase()}</p>
              <p className="mt-2 text-xs text-white/70">{formatDate(order.orderDate as string)}</p>
            </div>
          </div>

          <div className="px-5 py-6 sm:px-8">
            {/* Client / boutique */}
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 rounded-2xl bg-neutral-50 p-4">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-brand-blue-600">Facturé à</p>
                <p className="mt-2 break-words text-base font-black">{order.customerInfo.fullName}</p>
                {order.customerInfo.address && <p className="break-words text-sm text-neutral-600">{order.customerInfo.address}</p>}
                <p className="text-sm font-semibold">{order.customerInfo.phone}</p>
              </div>
              <div className="min-w-0 rounded-2xl bg-neutral-50 p-4 sm:text-right">
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-brand-blue-600">Sonko Shop</p>
                <p className="mt-2 text-sm text-neutral-600">Tivaouane Peulh, Quartier Diawrine<br />Dakar, Sénégal</p>
                <p className="break-all text-sm text-neutral-600">sonkoshop1@gmail.com</p>
                <p className="text-sm font-semibold">78 451 36 33 / 78 139 58 93</p>
              </div>
            </div>

            {/* Articles : cartes lisibles sur mobile, tableau en PDF */}
            <div className="overflow-x-auto rounded-2xl border border-neutral-950/10">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-neutral-950 text-white">
                  <tr>
                    <th className="px-4 py-3 font-black">Article</th>
                    <th className="px-3 py-3 text-center font-black">Taille</th>
                    <th className="px-3 py-3 text-center font-black">Qté</th>
                    <th className="px-3 py-3 text-right font-black">Prix</th>
                    <th className="px-4 py-3 text-right font-black">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item: OrderItem, index: number) => (
                    <tr key={index} className={index % 2 ? 'bg-neutral-50' : 'bg-white'}>
                      <td className="min-w-0 px-4 py-3">
                        <p className="break-words font-bold leading-snug">{item.productName}</p>
                        {item.customization && (
                          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-brand-blue-600"><Tag className="h-3 w-3 shrink-0" />Flocage : {item.customization.name} — {item.customization.number}</p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center font-semibold">{item.selectedSize || '-'}</td>
                      <td className="px-3 py-3 text-center font-semibold">{item.quantity}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">{(item.price + (item.customizationCost || 0)).toLocaleString('fr-FR')} FCFA</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-black">{((item.price + (item.customizationCost || 0)) * item.quantity).toLocaleString('fr-FR')} FCFA</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totaux */}
            <div className="mt-6 flex justify-end">
              <div className="w-full max-w-sm space-y-2">
                <div className="flex justify-between gap-3 text-sm text-neutral-600">
                  <span>Sous-total</span>
                  <span className="whitespace-nowrap font-semibold text-black">{order.subtotal?.toLocaleString('fr-FR') || 0} FCFA</span>
                </div>
                <div className="flex justify-between gap-3 text-sm text-neutral-600">
                  <span className="min-w-0 break-words">Livraison{order.shippingAddress ? ` (${order.shippingAddress})` : ''}</span>
                  <span className="whitespace-nowrap font-semibold text-black">{order.shippingCost !== undefined ? (order.shippingCost > 0 ? `${order.shippingCost.toLocaleString('fr-FR')} FCFA` : 'Gratuite') : 'N/A'}</span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-neutral-950 px-4 py-3.5 text-white">
                  <span className="text-sm font-black uppercase tracking-wider">Total</span>
                  <span className="whitespace-nowrap text-2xl font-black tracking-tight text-brand-blue-400">{order.totalAmount.toLocaleString('fr-FR')} FCFA</span>
                </div>
                <p className="text-right text-xs font-semibold text-neutral-500">
                  Paiement : {order.paymentMethod === 'wave' ? 'Wave' : order.paymentMethod === 'pickup' ? 'Retrait en boutique' : 'À la livraison'}
                </p>
              </div>
            </div>
          </div>

          {/* Pied */}
          <div className="border-t border-neutral-950/10 bg-neutral-50 px-5 py-5 text-center sm:px-8">
            <p className="font-black tracking-tight">Merci pour ta confiance, à bientôt sur Sonko Shop !</p>
            <p className="mt-1 text-sm text-neutral-600">Une question sur ta commande ? WhatsApp : <span className="font-bold text-brand-green-700">78 451 36 33</span></p>
          </div>
        </div>
      )}
    </>
  );
}


export default function CheckoutSuccessPage() {
  return (
    <div className="page-immersive relative container mx-auto flex min-h-[calc(100vh-200px)] flex-col items-center justify-center px-4 py-12">
      <span aria-hidden className="pointer-events-none absolute left-[8%] top-8 h-44 w-44 rounded-full bg-brand-green-500/20 blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute bottom-8 right-[8%] h-44 w-44 rounded-full bg-brand-blue-500/20 blur-3xl" />
      <Suspense fallback={
        <div className="relative flex flex-col items-center justify-center py-4">
          <Loader2 className="h-12 w-12 animate-spin text-brand-blue-600" />
          <p className="ml-2 mt-4 text-xl font-semibold text-muted-foreground">Chargement...</p>
        </div>
      }>
        <SuccessPageContent />
      </Suspense>
    </div>
  );
}
