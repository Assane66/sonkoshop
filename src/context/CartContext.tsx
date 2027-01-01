'use client';

import type { Product, CustomizationData } from '@/types';
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useToast } from '@/hooks/use-toast';
import { getProductPricing } from '@/lib/product-utils';

export interface CartItem extends Product {
  quantity: number;
  selectedSize?: string;
  priceInCart: number; // Prix unitaire au moment de l'ajout (promo réelle incluse)
  customization?: CustomizationData | null;
  customizationCost: number;
}

interface CartContextType {
  cartItems: CartItem[];
  /** Vrai une fois le panier local relu : évite d'afficher « panier vide » au chargement. */
  cartReady: boolean;
  /** Retourne vrai si l'article a bien été ajouté (stock et quantité valides). */
  addToCart: (product: Product, quantity: number, size?: string, customization?: CustomizationData | null, customizationCost?: number) => boolean;
  removeFromCart: (productId: string, size?: string, customization?: CustomizationData | null) => void;
  updateQuantity: (productId: string, quantity: number, size?: string, customization?: CustomizationData | null) => void;
  clearCart: () => void;
  getCartTotalItems: () => number;
  getCartSubtotal: () => number;
  getShippingCost: (subtotal: number) => number;
  getCartGrandTotal: () => number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY = 'sonkoShopCart';

/** Livraison offerte dès 50 000 FCFA d'achat (règle boutique). */
export const FREE_SHIPPING_THRESHOLD = 50000;
/** Frais de livraison sous le seuil (frais existants du code). Retrait : 0. */
export const SHIPPING_COST = 1000;

function sameCustomization(
  a?: CustomizationData | null,
  b?: CustomizationData | null,
): boolean {
  const left = a ?? null;
  const right = b ?? null;
  if (!left || !right) return left === right;
  return (
    left.name === right.name &&
    left.number === right.number &&
    (left.bottomText ?? null) === (right.bottomText ?? null)
  );
}

function isSameLine(
  item: CartItem,
  productId: string,
  size?: string,
  customization?: CustomizationData | null,
): boolean {
  return (
    item.id === productId &&
    (item.selectedSize ?? undefined) === (size ?? undefined) &&
    sameCustomization(item.customization, customization)
  );
}

/**
 * Relit le panier local en ne gardant que des lignes saines : un ancien
 * panier abîmé (quantité 0, prix absent) ne doit ni planter la page ni
 * produire un total faux. La taille choisie est conservée telle quelle.
 */
function sanitizeStoredCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CartItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<CartItem>;
    if (typeof item.id !== 'string' || !item.id) continue;
    if (typeof item.name !== 'string' || !item.name.trim()) continue;
    const priceInCart =
      typeof item.priceInCart === 'number' && item.priceInCart > 0
        ? item.priceInCart
        : typeof item.price === 'number' && item.price > 0
          ? getProductPricing(item as Product).displayPrice
          : 0;
    if (!(priceInCart > 0)) continue;
    const stock = typeof item.stock === 'number' && item.stock > 0 ? Math.floor(item.stock) : 0;
    let quantity =
      typeof item.quantity === 'number' && item.quantity >= 1 ? Math.floor(item.quantity) : 1;
    if (stock > 0) quantity = Math.min(quantity, stock);
    const customization =
      item.customization &&
      typeof item.customization.name === 'string' &&
      typeof item.customization.number === 'string'
        ? item.customization
        : null;
    items.push({
      ...(item as CartItem),
      name: item.name,
      price: typeof item.price === 'number' && item.price > 0 ? item.price : priceInCart,
      stock,
      imageUrls: Array.isArray(item.imageUrls)
        ? item.imageUrls.filter((url): url is string => typeof url === 'string' && !!url)
        : [],
      quantity,
      selectedSize: typeof item.selectedSize === 'string' && item.selectedSize ? item.selectedSize : undefined,
      priceInCart,
      customization,
      customizationCost:
        customization && typeof item.customizationCost === 'number' && item.customizationCost > 0
          ? item.customizationCost
          : 0,
    });
  }
  return items;
}

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const { toast } = useToast();

  // Lecture une seule fois, avant toute écriture : l'ancien code écrivait
  // « [] » au montage et pouvait écraser le panier sauvegardé.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setCartItems(sanitizeStoredCart(JSON.parse(stored)));
    } catch (error) {
      console.error('Panier local illisible, reparti de zéro :', error);
    } finally {
      setCartReady(true);
    }
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Stockage plein ou bloqué : le panier reste utilisable en mémoire.
    }
  }, [cartItems, cartReady]);

  const addToCart = (
    product: Product,
    quantity: number,
    size?: string,
    customization?: CustomizationData | null,
    customizationCost: number = 0,
  ): boolean => {
    if (!(product.stock > 0)) {
      toast({ variant: 'destructive', title: 'Produit épuisé' });
      return false;
    }
    // Garde-fou global : un produit avec tailles ne rentre jamais au
    // panier sans taille choisie, quelle que soit la page d'ajout.
    const productSizes = (product.sizes || []).filter(Boolean);
    if (productSizes.length > 0 && (!size || !productSizes.includes(size))) {
      toast({ variant: 'destructive', title: 'Choisis d’abord une taille' });
      return false;
    }
    const wanted = Math.max(1, Math.floor(quantity) || 1);
    const priceInCart = getProductPricing(product).displayPrice;
    if (!(priceInCart > 0)) {
      toast({ variant: 'destructive', title: 'Prix indisponible pour ce produit' });
      return false;
    }
    const cleanCustomization = customization ?? null;
    const cleanCost = cleanCustomization && customizationCost > 0 ? customizationCost : 0;

    const existing = cleanCustomization
      ? undefined
      : cartItems.find((item) => isSameLine(item, product.id, size, null));
    if ((existing?.quantity ?? 0) + wanted > product.stock) {
      toast({
        variant: 'destructive',
        title: 'Quantité limitée par le stock',
        description: `Seulement ${product.stock} unité(s) disponible(s) pour ce produit.`,
      });
    }

    setCartItems((prevItems) => {
      const index = cleanCustomization
        ? -1
        : prevItems.findIndex((item) => isSameLine(item, product.id, size, null));
      if (index > -1) {
        const updated = [...prevItems];
        updated[index] = {
          ...updated[index],
          quantity: Math.min(product.stock, updated[index].quantity + wanted),
          priceInCart,
          stock: product.stock,
          imageUrls: product.imageUrls,
        };
        return updated;
      }
      return [
        ...prevItems,
        {
          ...product,
          quantity: Math.min(product.stock, wanted),
          selectedSize: size,
          priceInCart,
          customization: cleanCustomization,
          customizationCost: cleanCost,
        },
      ];
    });
    return true;
  };

  const removeFromCart = (productId: string, size?: string, customization?: CustomizationData | null) => {
    setCartItems((prevItems) =>
      prevItems.filter((item) => !isSameLine(item, productId, size, customization)),
    );
  };

  const updateQuantity = (productId: string, quantity: number, size?: string, customization?: CustomizationData | null) => {
    setCartItems((prevItems) =>
      prevItems.map((item) => {
        if (!isSameLine(item, productId, size, customization)) return item;
        let next = Math.max(1, Math.floor(quantity) || 1);
        if (item.stock > 0) next = Math.min(next, item.stock);
        return { ...item, quantity: next };
      }),
    );
  };

  const clearCart = () => setCartItems([]);

  const getCartTotalItems = () => cartItems.reduce((total, item) => total + item.quantity, 0);

  const getCartSubtotal = () =>
    cartItems.reduce(
      (total, item) => total + (item.priceInCart + (item.customizationCost || 0)) * item.quantity,
      0,
    );

  const getShippingCost = (subtotal: number): number => {
    if (cartItems.length === 0 || subtotal <= 0) return 0;
    return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_COST;
  };

  const getCartGrandTotal = () => {
    const subtotal = getCartSubtotal();
    return subtotal + getShippingCost(subtotal);
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartReady,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getCartTotalItems,
        getCartSubtotal,
        getShippingCost,
        getCartGrandTotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
