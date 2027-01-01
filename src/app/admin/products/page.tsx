
'use client';
import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { PlusCircle, Edit3, Trash2, Search, Eye, Package, Loader2, Tag } from 'lucide-react';
import Image from 'next/image';
import type { Product, SiteCategory } from '@/types'; 
import { categoryIcons } from '@/types';
import Link from 'next/link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import ProductForm from '@/components/admin/ProductForm';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc, onSnapshot, query, orderBy, serverTimestamp, writeBatch } from 'firebase/firestore';

import { generateSlug, getProductPricing, isProductActive, productHref, productIssues } from '@/lib/product-utils';
import { Switch } from '@/components/ui/switch';

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isDeleteAllOpen, setIsDeleteAllOpen] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setIsLoading(true);
    const productsCollection = collection(db, 'products');
    const q = query(productsCollection, orderBy('name', 'asc')); // Or orderBy('createdAt', 'desc') if you add timestamps

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedProducts: Product[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Product));
      setProducts(fetchedProducts);
      setIsLoading(false);
    }, (error) => {
      console.error("Error fetching products:", error);
      toast({ variant: "destructive", title: "Erreur de chargement", description: "Impossible de charger les produits." });
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, [toast]);

  // Doublons probables : même nom normalisé porté par plusieurs produits.
  const duplicateNameKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      const key = generateSlug(product.name || '');
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key));
  }, [products]);

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (product.category && product.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleAddProduct = () => {
    setEditingProduct(null);
    setIsFormOpen(true);
  };

  const handleEditProduct = (product: Product) => {
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  // La confirmation est déjà faite par la boîte de dialogue « Confirmer la
  // suppression » : ne pas ajouter de window.confirm par-dessus (double
  // confirmation, et la boîte native peut être annulée par le navigateur).
  const handleDeleteProduct = async (productId: string, productName: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
      toast({ title: "Produit supprimé", description: `Le produit "${productName}" a été supprimé.` });
    } catch (error) {
      console.error("Error deleting product:", error);
      toast({ variant: "destructive", title: "Erreur de suppression", description: "Impossible de supprimer le produit." });
    }
  };

  // Suppression de tout le catalogue en une fois (confirmation par la boîte
  // de dialogue dédiée, qui affiche le nombre exact de produits).
  const handleDeleteAllProducts = async () => {
    const ids = products.map((p) => p.id).filter(Boolean);
    if (ids.length === 0 || isDeletingAll) return;
    setIsDeletingAll(true);
    try {
      // Firestore limite un batch à 500 écritures : on découpe par 400.
      for (let i = 0; i < ids.length; i += 400) {
        const batch = writeBatch(db);
        ids.slice(i, i + 400).forEach((id) => batch.delete(doc(db, 'products', id)));
        await batch.commit();
      }
      setIsDeleteAllOpen(false);
      toast({ title: "Catalogue vidé", description: `${ids.length} produit(s) supprimé(s).` });
    } catch (error) {
      console.error("Error deleting all products:", error);
      toast({ variant: "destructive", title: "Erreur de suppression", description: "Impossible de supprimer tous les produits. Réessaie." });
    } finally {
      setIsDeletingAll(false);
    }
  };

  const handleToggleActive = async (product: Product, nextActive: boolean) => {
    // Retour visuel immédiat, annulé si l'écriture échoue.
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, isActive: nextActive } : p));
    try {
      await updateDoc(doc(db, 'products', product.id), { isActive: nextActive });
      toast({
        title: nextActive ? 'Produit activé' : 'Produit désactivé',
        description: nextActive
          ? `"${product.name}" est visible sur le site.`
          : `"${product.name}" est masqué du site (il reste dans l'admin).`,
      });
    } catch (error) {
      console.error('Error toggling product:', error);
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, isActive: product.isActive } : p));
      toast({ variant: 'destructive', title: 'Erreur', description: "Impossible de changer la visibilité du produit." });
    }
  };

  const handleFormSubmit = async (productData: Omit<Product, 'id'> | Product) => {
    try {
      // Ensure slug exists, generate if it doesn't
      productData.slug = generateSlug(productData.slug || productData.name) || generateSlug(productData.name);
      productData.name = productData.name.trim();
      
      // Clean up empty promotion fields to avoid storing nulls in Firestore
      if (!productData.promotionPrice || productData.promotionPrice <= 0 || productData.promotionPrice >= productData.price) {
        delete productData.promotionPrice;
        delete productData.originalPrice;
      } else if (productData.price) {
        productData.originalPrice = productData.price;
      }

      if (editingProduct && 'id' in productData && productData.id) {
        const productRef = doc(db, 'products', productData.id);
        const dataToUpdate = { ...productData };
        delete (dataToUpdate as any).id;
        await updateDoc(productRef, dataToUpdate);
        toast({ title: "Produit modifié", description: `${productData.name} a été mis à jour.` });
      } else {
        const dataToAdd = { ...productData };
        delete (dataToAdd as any).id;
        await addDoc(collection(db, 'products'), dataToAdd);
        toast({ title: "Produit ajouté", description: `${productData.name} a été ajouté.` });
      }
      setIsFormOpen(false);
      setEditingProduct(null);
    } catch (error) {
       console.error("Error saving product:", error);
       toast({ variant: "destructive", title: "Erreur de sauvegarde", description: "Impossible de sauvegarder le produit." });
    }
  };
  
  if (isLoading) {
    return (
        <div className="flex flex-col items-center justify-center h-64 space-y-3">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-muted-foreground">Chargement des produits...</p>
        </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-foreground">Gestion des Produits</h1>
        {products.length > 0 && (
          <Dialog open={isDeleteAllOpen} onOpenChange={(open) => { if (!isDeletingAll) setIsDeleteAllOpen(open); }}>
            <DialogTrigger asChild>
              <Button variant="outline" className="border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground">
                <Trash2 className="mr-2 h-4 w-4" /> Tout supprimer ({products.length})
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Supprimer tous les produits ?</DialogTitle>
                <DialogDescription>
                  Les {products.length} produits du catalogue seront supprimés définitivement.
                  Les catégories, bannières et commandes ne sont pas touchées. Cette action est irréversible.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline" disabled={isDeletingAll}>Annuler</Button>
                </DialogClose>
                <Button variant="destructive" onClick={handleDeleteAllProducts} disabled={isDeletingAll}>
                  {isDeletingAll ? 'Suppression...' : `Supprimer les ${products.length} produits`}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      
      <Dialog open={isFormOpen} onOpenChange={(open) => { setIsFormOpen(open); if (!open) setEditingProduct(null);}}>
          <div className="flex flex-wrap gap-2">
          <DialogTrigger asChild>
            <Button onClick={handleAddProduct} className="bg-primary hover:bg-primary/90">
              <PlusCircle className="mr-2 h-5 w-5" /> Ajouter un Produit
            </Button>
          </DialogTrigger>
          <Button asChild variant="outline">
            <Link href="/admin/import-masse">Import en masse (photos)</Link>
          </Button>
          </div>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? 'Modifier le Produit' : 'Ajouter un Nouveau Produit'}</DialogTitle>
              <DialogDescription>
                {editingProduct ? 'Mettez à jour les informations du produit.' : 'Remplissez les détails du nouveau produit.'}
              </DialogDescription>
            </DialogHeader>
            <ProductForm
              product={editingProduct}
              onSubmit={handleFormSubmit}
              onCancel={() => { setIsFormOpen(false); setEditingProduct(null); }}
            />
          </DialogContent>
        </Dialog>

      <Card className="shadow-sm mt-4">
        <CardHeader>
          <div className="relative">
            <Input
              type="search"
              placeholder="Rechercher par nom, catégorie..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 w-full md:w-1/3"
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Image</TableHead>
                <TableHead>Nom</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead className="text-right">Prix (FCFA)</TableHead>
                <TableHead className="text-center">Stock</TableHead>
                <TableHead className="text-center">Visible</TableHead>
                <TableHead className="text-center">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.length > 0 ? filteredProducts.map((product) => {
                const CategoryIconComponent = product.category ? categoryIcons[product.category as keyof typeof categoryIcons] || categoryIcons["Package"] : categoryIcons["Package"];
                const displayImageUrl = product.imageUrls?.[0] || 'https://placehold.co/100x100.png';
                const displayImageAiHint = product.imageAiHint || "product thumbnail";

                return (
                  <TableRow key={product.id} className={isProductActive(product) ? undefined : 'opacity-55'}>
                    <TableCell>
                      <div className="relative h-12 w-12 rounded-md overflow-hidden border">
                        <Image src={displayImageUrl} alt={product.name} fill sizes="50px" className="object-cover" data-ai-hint={displayImageAiHint} onError={(e) => e.currentTarget.src = 'https://placehold.co/100x100.png'}/>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">
                      <Link href={productHref(product)} target="_blank" className="hover:text-primary transition-colors flex items-center gap-1">
                        {product.name} <Eye className="h-4 w-4 opacity-50"/>
                      </Link>
                      {duplicateNameKeys.has(generateSlug(product.name || '')) && (
                        <span className="mt-1 block">
                          <Badge variant="outline" className="border-amber-500 text-xs text-amber-600">Doublon probable</Badge>
                          <span className="mt-0.5 block text-xs font-normal text-amber-600">
                            Un autre produit porte le même nom. Vérifie prix/catégorie, puis supprime l\'ancien avec la corbeille.
                          </span>
                        </span>
                      )}
                      {productIssues(product).length > 0 && (
                        <span className="mt-1 block">
                          <Badge variant="destructive" className="text-xs">À vérifier / supprimer</Badge>
                          <span className="mt-0.5 block text-xs font-normal text-destructive">
                            Masqué du site : {productIssues(product).join(', ')}. Corrige-le ou supprime-le avec la corbeille.
                          </span>
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {product.category && (
                        <Badge variant="secondary" className="text-xs inline-flex items-center gap-1">
                          {CategoryIconComponent && <CategoryIconComponent className="h-3 w-3" />}
                          {product.category}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {(() => { const pricing = getProductPricing(product); return pricing.isPromo ? (
                        <div className="flex flex-col items-end">
                          <span className="text-destructive font-semibold">{pricing.displayPrice.toLocaleString('fr-FR')} (-{pricing.discountPercent}%)</span>
                          <span className="text-xs text-muted-foreground line-through">{pricing.originalPrice?.toLocaleString('fr-FR')}</span>
                        </div>
                      ) : (
                        pricing.displayPrice.toLocaleString('fr-FR')
                      ); })()}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={product.stock > 0 ? 'default' : 'destructive'} className={product.stock > 0 && product.stock <= 10 ? 'bg-yellow-500 text-black' : ''}>
                        {product.stock > 0 ? product.stock : 'Épuisé'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex flex-col items-center gap-1">
                        <Switch
                          checked={isProductActive(product)}
                          onCheckedChange={(checked) => handleToggleActive(product, checked)}
                          aria-label={isProductActive(product) ? `Désactiver ${product.name}` : `Activer ${product.name}`}
                        />
                        <span className="text-xs text-muted-foreground">{isProductActive(product) ? 'Actif' : 'Masqué'}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center space-x-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEditProduct(product)} title="Modifier">
                        <Edit3 className="h-4 w-4" />
                      </Button>
                       <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive/80" title="Supprimer">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                              <DialogHeader>
                                  <DialogTitle>Confirmer la suppression</DialogTitle>
                                  <DialogDescription>
                                      Êtes-vous sûr de vouloir supprimer le produit "{product.name}" ? Cette action est irréversible.
                                  </DialogDescription>
                              </DialogHeader>
                              <DialogFooter>
                                  <DialogClose asChild>
                                      <Button variant="outline">Annuler</Button>
                                  </DialogClose>
                                  <Button variant="destructive" onClick={() => handleDeleteProduct(product.id, product.name)}>
                                      Supprimer
                                  </Button>
                              </DialogFooter>
                          </DialogContent>
                      </Dialog>
                    </TableCell>
                  </TableRow>
                );
              }) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    Aucun produit trouvé. Commencez par en ajouter un !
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

    
