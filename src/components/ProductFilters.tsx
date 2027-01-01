'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { categoryIcons, type SiteCategory } from '@/types';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { X, SlidersHorizontal, RotateCcw, ChevronDown } from 'lucide-react';
import { debounce } from 'lodash';
import { prettyCategoryLabel, resolveCategoryName } from '@/lib/product-utils';

interface ProductFiltersProps {
  onFilterChange: (filters: any) => void;
  initialCategory?: string | null;
  initialCategories: SiteCategory[];
  /** Catégories présentes dans les produits, utilisées si la collection
   *  "categories" est vide (repli pour ne jamais afficher un filtre vide). */
  fallbackCategories?: string[];
}

const SIZES = ['S', 'M', 'L', 'XL', 'XXL', '38', '39', '40', '41', '42', '43', '44', '45'];
const MAX_PRICE = 100000;

const sectionTitleClass =
  'py-4 text-xs font-extrabold uppercase tracking-[0.2em] text-neutral-950 transition-colors hover:text-brand-blue-600 hover:no-underline';

const countBadgeClass =
  'ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-blue-600 px-1 text-[11px] font-black normal-case tracking-normal text-white';

export default function ProductFilters({ onFilterChange, initialCategory, initialCategories = [], fallbackCategories = [] }: ProductFiltersProps) {
  const displayedCategories: SiteCategory[] = initialCategories.length > 0
    ? initialCategories
    : fallbackCategories.map((name) => ({ id: `fallback-${name}`, name }));
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, MAX_PRICE]);
  // Mobile : panneau replié par défaut pour voir les produits tout de
  // suite ; desktop : toujours visible (lg:block).
  const [mobileOpen, setMobileOpen] = useState(false);

  const { toast } = useToast();

  useEffect(() => {
    if (initialCategory) {
      // Résout vers le nom réel affiché pour que la case soit cochée
      // (données avec espaces en trop, liens au pluriel…).
      const resolved = resolveCategoryName(
        initialCategory,
        displayedCategories.map((c) => c.name),
      ) || decodeURIComponent(initialCategory);
      setSelectedCategories((prev) =>
        prev.length === 1 && prev[0] === resolved ? prev : [resolved],
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCategory, displayedCategories.length]);

  const debouncedFilterChange = useCallback(debounce(onFilterChange, 300), [onFilterChange]);

  useEffect(() => {
    debouncedFilterChange({
      categories: selectedCategories,
      sizes: selectedSizes,
      priceRange,
    });
    return () => debouncedFilterChange.cancel();
  }, [selectedCategories, selectedSizes, priceRange, debouncedFilterChange]);

  const handleCategoryChange = (categoryName: string) => {
    setSelectedCategories(prev =>
      prev.includes(categoryName) ? prev.filter(c => c !== categoryName) : [...prev, categoryName]
    );
  };

  const handleSizeChange = (size: string) => {
    setSelectedSizes(prev =>
      prev.includes(size) ? prev.filter(s => s !== size) : [...prev, size]
    );
  };

  const handlePriceSliderChange = (value: number[]) => {
    if (Array.isArray(value) && value.length === 2) {
      setPriceRange([value[0], value[1]]);
    }
  };

  const handleResetFilters = () => {
    setSelectedCategories([]);
    setSelectedSizes([]);
    setPriceRange([0, MAX_PRICE]);
  };

  const hasActiveFilters = selectedCategories.length > 0 || selectedSizes.length > 0 ||
    priceRange[0] > 0 || priceRange[1] < MAX_PRICE;

  const activeCount = selectedCategories.length + selectedSizes.length +
    (priceRange[0] > 0 || priceRange[1] < MAX_PRICE ? 1 : 0);

  return (
    <div className="glass-card w-full p-4 sm:p-5 lg:sticky lg:top-32">
      <button
        type="button"
        onClick={() => setMobileOpen((o) => !o)}
        aria-expanded={mobileOpen}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-full bg-neutral-950 px-5 text-base font-black text-white lg:hidden"
      >
        <span className="flex items-center gap-2.5">
          <SlidersHorizontal className="h-5 w-5 text-brand-blue-400" />
          Filtres
          {hasActiveFilters && <span className={countBadgeClass}>{activeCount}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 transition-transform duration-300 ${mobileOpen ? 'rotate-180' : ''}`} />
      </button>
      <div className={`${mobileOpen ? 'mt-4 block' : 'hidden'} lg:mt-0 lg:block`}>
      {/* En-tête + réinitialiser */}
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-xl font-black tracking-tight text-neutral-950">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-950 text-white">
            <SlidersHorizontal className="h-4 w-4" />
          </span>
          Filtres
          {hasActiveFilters && <span className={countBadgeClass}>{activeCount}</span>}
        </h3>
        {hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleResetFilters}
            className="h-11 shrink-0 rounded-full border-brand-blue-600/40 px-3 text-xs font-bold text-brand-blue-600 transition-colors hover:bg-brand-blue-600 hover:text-white"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Réinitialiser
          </Button>
        )}
      </div>

      {/* Filtres actifs, retirables un par un */}
      {(selectedCategories.length > 0 || selectedSizes.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {selectedCategories.map((categoryName) => (
            <button
              key={`active-${categoryName}`}
              type="button"
              onClick={() => handleCategoryChange(categoryName)}
              className="flex min-h-11 items-center gap-1 rounded-full bg-neutral-950 py-2 pl-3.5 pr-2.5 text-xs font-bold text-white transition-colors hover:bg-brand-blue-600"
              aria-label={`Retirer le filtre ${prettyCategoryLabel(categoryName)}`}
            >
              {prettyCategoryLabel(categoryName)}
              <X className="h-3.5 w-3.5" />
            </button>
          ))}
          {selectedSizes.map((size) => (
            <button
              key={`active-size-${size}`}
              type="button"
              onClick={() => handleSizeChange(size)}
              className="flex min-h-11 items-center gap-1 rounded-full bg-brand-blue-600 py-2 pl-3.5 pr-2.5 text-xs font-bold text-white transition-colors hover:bg-neutral-950"
              aria-label={`Retirer la taille ${size}`}
            >
              {size}
              <X className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      )}

      <Accordion type="multiple" defaultValue={['categories', 'price']} className="mt-2 w-full">
        {/* Catégories */}
        <AccordionItem value="categories" className="border-b border-dashed border-neutral-950/15">
          <AccordionTrigger className={sectionTitleClass}>
            <span className="flex items-center">
              Catégories
              {selectedCategories.length > 0 && <span className={countBadgeClass}>{selectedCategories.length}</span>}
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-5 pt-1">
            {displayedCategories.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {displayedCategories.map(category => {
                  const IconComponent = category.iconName ? categoryIcons[category.iconName] : categoryIcons["Default"];
                  const isActive = selectedCategories.includes(category.name);
                  return (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleCategoryChange(category.name)}
                      className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold transition-all duration-300 active:scale-95 ${
                        isActive
                          ? 'border-neutral-950 bg-neutral-950 text-white shadow-[0_10px_20px_-10px_rgba(0,0,0,0.6)]'
                          : 'border-neutral-950/15 bg-white text-neutral-700 hover:-translate-y-0.5 hover:border-neutral-950 hover:text-neutral-950'
                      }`}
                    >
                      {IconComponent && (
                        <IconComponent className={`h-4 w-4 ${isActive ? 'text-brand-blue-400' : 'text-brand-blue-600'}`} />
                      )}
                      {prettyCategoryLabel(category.name)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Aucune catégorie disponible.</p>
            )}
          </AccordionContent>
        </AccordionItem>

        {/* Prix */}
        <AccordionItem value="price" className="border-b border-dashed border-neutral-950/15">
          <AccordionTrigger className={sectionTitleClass}>
            Prix (FCFA)
          </AccordionTrigger>
          <AccordionContent className="pb-5 pt-2">
            <Slider
              min={0}
              max={MAX_PRICE}
              step={1000}
              onValueChange={handlePriceSliderChange}
              value={priceRange}
              className="mb-5"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-neutral-950 px-3 py-1.5 text-sm font-bold tabular-nums text-white">
                {priceRange[0].toLocaleString('fr-FR')} FCFA
              </span>
              <span aria-hidden className="h-px flex-1 bg-neutral-950/15" />
              <span className="rounded-full bg-neutral-950 px-3 py-1.5 text-sm font-bold tabular-nums text-white">
                {priceRange[1].toLocaleString('fr-FR')} FCFA
              </span>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Tailles */}
        <AccordionItem value="sizes" className="border-0">
          <AccordionTrigger className={sectionTitleClass}>
            <span className="flex items-center">
              Tailles
              {selectedSizes.length > 0 && <span className={countBadgeClass}>{selectedSizes.length}</span>}
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-2 pt-1">
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-4">
              {SIZES.map(size => {
                const isActive = selectedSizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSizeChange(size)}
                    className={`min-h-11 rounded-full border px-2 py-2 text-sm font-bold tabular-nums transition-all duration-300 active:scale-95 ${
                      isActive
                        ? 'border-brand-blue-600 bg-brand-blue-600 text-white shadow-[0_10px_20px_-10px_rgba(22,69,115,0.7)]'
                        : 'border-neutral-950/15 bg-white text-neutral-700 hover:-translate-y-0.5 hover:border-neutral-950 hover:text-neutral-950'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      </div>
    </div>
  );
}
