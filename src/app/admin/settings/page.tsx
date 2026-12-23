
'use client';

import WaveLogo from '@/components/WaveLogo';
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Globe, CreditCard, Truck, Info, Store, Loader2 } from 'lucide-react';
import type { SiteSettings } from '@/types';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const initialSettings: SiteSettings = {
  siteName: 'Sonko Shop',
  siteDescription: 'Boutique en ligne de Sonko Shop: maillots, chaussures, etc.',
  contactEmail: 'sonkoshop1@gmail.com',
  contactPhone: '784513633',
  codEnabled: true,
  waveEnabled: true,
  wavePaymentUrl: 'https://pay.wave.com/m/M_pIXmQ2smGxRM/c/sn/',
  pickupEnabled: true,
};

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const settingsDocRef = doc(db, 'site_settings', 'config');
      const docSnap = await getDoc(settingsDocRef);
      if (docSnap.exists()) {
        setSettings({ ...initialSettings, ...docSnap.data() });
      } else {
        // If no settings doc exists, use initialSettings
        setSettings(initialSettings);
        console.log("No settings document found, using initial default settings.");
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
      toast({ variant: 'destructive', title: 'Erreur', description: 'Impossible de charger les paramètres.' });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setSettings(prev => ({ ...prev, [id]: value }));
  };

  const handleSwitchChange = async (id: keyof SiteSettings, checked: boolean) => {
    const next = { ...settings, [id]: checked };
    setSettings(next);
    // Enregistrement immédiat : activer/désactiver un paiement prend effet tout de suite.
    setIsSaving(true);
    try {
      await setDoc(doc(db, 'site_settings', 'config'), next, { merge: true });
      toast({ title: checked ? 'Activé' : 'Désactivé', description: 'Le changement est actif sur le site.' });
    } catch {
      toast({ variant: 'destructive', title: 'Erreur', description: "Impossible d'enregistrer, réessaie." });
      setSettings(settings);
    } finally { setIsSaving(false); }
  };
  
  const handleSaveChanges = async () => {
    setIsSaving(true);
    try {
      const settingsDocRef = doc(db, 'site_settings', 'config');
      await setDoc(settingsDocRef, settings, { merge: true });
      toast({
        title: "Paramètres sauvegardés!",
        description: "Vos modifications ont été enregistrées avec succès.",
      });
    } catch (error: any) {
      console.error("Error saving settings:", error);
      let description = 'Impossible de sauvegarder les paramètres.';
      if (error.code === 'permission-denied') {
        description = 'Permission refusée. Veuillez vérifier vos règles de sécurité Firestore.';
      }
      toast({ variant: 'destructive', title: 'Erreur de sauvegarde', description: description });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
        <div className="flex flex-col items-center justify-center h-64 space-y-3">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-muted-foreground">Chargement des paramètres...</p>
        </div>
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold text-foreground">Paramètres du Site</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center"><Info className="mr-2 h-5 w-5 text-primary"/> Informations Générales du Site</CardTitle>
            <CardDescription>Configurez les informations de base de votre boutique.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="siteName">Nom du Site</Label>
              <Input id="siteName" value={settings.siteName} onChange={handleInputChange} disabled={isSaving} />
            </div>
            <div>
              <Label htmlFor="siteDescription">Description du Site (pour SEO)</Label>
              <Input id="siteDescription" value={settings.siteDescription} onChange={handleInputChange} disabled={isSaving} />
            </div>
            <div>
              <Label htmlFor="contactEmail">Email de Contact Principal</Label>
              <Input id="contactEmail" type="email" value={settings.contactEmail} onChange={handleInputChange} disabled={isSaving} />
            </div>
            <div>
              <Label htmlFor="contactPhone">Téléphone de Contact Principal</Label>
              <Input id="contactPhone" type="tel" value={settings.contactPhone} onChange={handleInputChange} disabled={isSaving} />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center"><CreditCard className="mr-2 h-5 w-5 text-primary"/> Options de Paiement & Livraison</CardTitle>
            <CardDescription>Gérez les méthodes disponibles pour les clients.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-3 border rounded-md">
              <div className="flex items-center">
                <Truck className="mr-3 h-6 w-6 text-muted-foreground" />
                <div>
                  <Label htmlFor="codEnabled" className="font-medium">Paiement à la livraison (COD)</Label>
                  <p className="text-xs text-muted-foreground">Permettre aux clients de payer en espèces à la livraison.</p>
                </div>
              </div>
              <Switch id="codEnabled" checked={settings.codEnabled} onCheckedChange={(checked) => handleSwitchChange('codEnabled', checked)} disabled={isSaving} />
            </div>

            <div className="flex items-center justify-between p-3 border rounded-md">
              <div className="flex items-center">
                <Store className="mr-3 h-6 w-6 text-muted-foreground" />
                <div>
                  <Label htmlFor="pickupEnabled" className="font-medium">Retrait en boutique</Label>
                  <p className="text-xs text-muted-foreground">Permettre aux clients de récupérer leur commande en magasin.</p>
                </div>
              </div>
              <Switch id="pickupEnabled" checked={settings.pickupEnabled} onCheckedChange={(checked) => handleSwitchChange('pickupEnabled', checked)} disabled={isSaving} />
            </div>

            <div className="p-3 border rounded-md space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center">
                        <div className="mr-3 h-6 w-6 flex items-center justify-center">
                           <WaveLogo className="h-7 w-7" />
                        </div>
                        <div>
                        <Label htmlFor="waveEnabled" className="font-medium">Paiement Wave (manuel)</Label>
                        <p className="text-xs text-muted-foreground">Activé : le client paie sur ton lien Wave puis confirme sur WhatsApp. La commande reste en attente tant que tu n'as pas vu l'argent dans Wave Business. Désactivé : Wave disparaît du paiement.</p>
                        </div>
                    </div>
                    <Switch id="waveEnabled" checked={settings.waveEnabled} onCheckedChange={(checked) => handleSwitchChange('waveEnabled', checked)} disabled={isSaving} />
                </div>
                {true && (
                     <div>
                        <Label htmlFor="wavePaymentUrl">Ton lien de paiement Wave (change-le ici si tu changes de numéro)</Label>
                        <Input id="wavePaymentUrl" value={settings.wavePaymentUrl} onChange={handleInputChange} placeholder="https://pay.wave.com/m/VOTRE_ID/c/sn/" disabled={isSaving} />
                        <p className="text-xs text-muted-foreground mt-1">L'application ajoutera `?amount=TOTAL` à cette URL.</p>
                    </div>
                )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button onClick={handleSaveChanges} className="bg-primary hover:bg-primary/90" disabled={isSaving || isLoading}>
          {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {isSaving ? 'Enregistrement...' : 'Enregistrer les Modifications'}
        </Button>
      </div>
    </div>
  );
}
