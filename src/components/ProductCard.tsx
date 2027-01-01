
'use client';

import type { Product } from '@/types';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ShoppingCart } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/hooks/use-toast';
import ProductImage from '@/components/ProductImage';
import { getProductPricing, productHref } from '@/lib/product-utils';
import FavoriteButton from '@/components/FavoriteButton';
import { flyToCart } from '@/lib/fly-to-cart';
import { useRef } from 'react';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addToCart } = useCart();
  const { toast } = useToast();
  const imageRef = useRef<HTMLDivElement>(null);

  const { isPromo, displayPrice, originalPrice, discountPercent } = getProductPricing(product);
  const displayImageUrl = product.imageUrls?.[0] || 'https://placehold.co/600x400.png';

  const handleAddToCart = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (product.stock === 0) {
      toast({
        variant: "destructive",
        title: "Produit épuisé",
        description: `${product.name} n'est plus en stock.`,
      });
      return;
    }

    // Taille obligatoire : on envoie vers la fiche pour choisir.
    if (product.sizes && product.sizes.length > 0) {
      window.location.href = productHref(product);
      return;
    }
    addToCart(product, 1, undefined);
    flyToCart(displayImageUrl, imageRef.current);
  };

  const productLink = productHref(product);

  return (
    <Link href={productLink} className="block group h-full">
      <div className="flex h-full flex-col overflow-hidden rounded-3xl bg-white transition-shadow duration-300 hover:shadow-md">
        {/* Image Container */}
        <div ref={imageRef} className="relative aspect-square w-full overflow-hidden rounded-3xl bg-neutral-100">
          {product.videoUrl ? (
            <video
              src={product.videoUrl}
              poster={displayImageUrl}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={`Vidéo de ${product.name}`}
              className="absolute inset-0 h-full w-full object-contain p-2"
            />
          ) : (
          <ProductImage
            src={displayImageUrl}
            alt={product.name}
            width={600}
            sizes="(max-width: 640px) 50vw, (max-width: 1200px) 50vw, 33vw"
            className="product-shadow object-contain transition-transform duration-500 group-hover:scale-105 p-2"
            loading="lazy"
          />
          )}

          {/* Badges */}
          <div className="absolute left-2 top-2 flex flex-col gap-1.5 sm:left-4 sm:top-4 sm:gap-2">
            {isPromo && (
              <Badge className="bg-brand-blue-600 text-white border-0 font-bold px-3 py-1 text-xs">
                -{discountPercent}%
              </Badge>
            )}
          </div>

          <FavoriteButton
            productId={product.id}
            productName={product.name}
            className="absolute right-2 top-2 z-10 sm:right-3 sm:top-3"
          />

          {/* Stock Overlay */}
          {product.stock === 0 && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <Badge variant="destructive" className="text-base px-4 py-2 font-semibold">
                Épuisé
              </Badge>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex flex-grow flex-col px-1 pb-1 pt-3">

          {/* Product Name */}
          <h3 className="mb-2 line-clamp-2 flex-grow text-sm font-medium leading-snug text-neutral-800 sm:text-base">
            {product.name}
          </h3>
          {/* Pricing */}
          <div className="mb-3 mt-auto sm:mb-4">
            {isPromo ? (
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground line-through">
                  {originalPrice?.toLocaleString('fr-FR')} FCFA
                </p>
                <p className="text-lg font-black tracking-tight text-brand-green-600 sm:text-xl">
                  {displayPrice.toLocaleString('fr-FR')} FCFA
                </p>
              </div>
            ) : (
              <p className="text-lg font-black tracking-tight text-brand-green-600 sm:text-xl">
                {displayPrice.toLocaleString('fr-FR')} FCFA
              </p>
            )}
          </div>

          {/* Add to Cart Button */}
          <Button
            className="h-11 w-full bg-primary text-primary-foreground font-semibold rounded-full hover:bg-primary/90 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleAddToCart}
            disabled={product.stock === 0}
          >
            <ShoppingCart className="mr-2 h-4 w-4" />
            {product.stock === 0 ? 'Épuisé' : product.sizes && product.sizes.length > 0 ? 'Choisir la taille' : 'Ajouter'}
          </Button>
        </div>
      </div>
    </Link>
  );
}
