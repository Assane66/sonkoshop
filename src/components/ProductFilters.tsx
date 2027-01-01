'use client';

import { useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { formatFCFA, type CategorySummary } from '@/lib/product-utils';

export type AvailabilityFilter = 'all' | 'in-stock' | 'out-of-stock';

export interface ProductFilterState {
  categories: string[];
  sizes: string[];
  priceMin: string;
  priceMax: string;
  availability: AvailabilityFilter;
}

export const EMPTY_FILTERS: ProductFilterState = {
  categories: [],
  sizes: [],
  priceMin: '',
  priceMax: '',
  availability: 'all',
};

export function countActiveFilters(filters: ProductFilterState): number {
  return (
    filters.categories.length +
    filters.sizes.length +
    (filters.priceMin.trim() || filters.priceMax.trim() ? 1 : 0) +
    (filters.availability !== 'all' ? 1 : 0)
  );
}

interface ProductFiltersProps {
  filters: ProductFilterState;
  onChange: (filters: ProductFilterState) => void;
  categories: CategorySummary[];
  sizes: string[];
  priceBounds: { min: number; max: number } | null;
}

const chipClass = (active: boolean) =>
  `flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold ${
    active
      ? 'border-brand-green-600 bg-brand-green-600 text-white'
      : 'border-border bg-white text-neutral-800'
  }`;

const sectionTitleClass = 'text-xs font-black uppercase tracking-wider text-neutral-500';

/**
 * Filtres simples et touchables (mobile d'abord) : catégories réelles
 * avec compteurs, prix min/max, tailles présentes en boutique et
 * disponibilité. Panneau replié sur mobile, toujours visible en desktop.
 */
export default function ProductFilters({
  filters,
  onChange,
  categories,
  sizes,
  priceBounds,
}: ProductFiltersProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeCount = countActiveFilters(filters);

  const toggleInList = (key: 'categories' | 'sizes', value: string) => {
    const list = filters[key];
    onChange({
      ...filters,
      [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
    });
  };

  const priceChips: Array<{ label: string; max: string }> = [
    { label: 'Tous les prix', max: '' },
    { label: `Jusqu’à ${formatFCFA(5000)}`, max: '5000' },
    { label: `Jusqu’à ${formatFCFA(10000)}`, max: '10000' },
    { label: `Jusqu’à ${formatFCFA(15000)}`, max: '15000' },
  ];

  return (
    <div className="rounded-3xl border border-border bg-white p-4 sm:p-5 lg:sticky lg:top-32">
      <button
        type="button"
        onClick={() => setMobileOpen((open) => !open)}
        aria-expanded={mobileOpen}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-full bg-brand-blue-600 px-5 text-base font-black text-white lg:hidden"
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5" aria-hidden />
          Filtres
          {activeCount > 0 && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-xs font-black text-brand-blue-600">
              {activeCount}
            </span>
          )}
        </span>
        <ChevronDown className={`h-5 w-5 ${mobileOpen ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      <div className={`${mobileOpen ? 'mt-5 block' : 'hidden'} lg:mt-0 lg:block`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-black tracking-tight">
            <SlidersHorizontal className="h-5 w-5 text-brand-blue-600" aria-hidden />
            Filtres
            {activeCount > 0 && (
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-blue-600 px-1.5 text-xs font-black text-white">
                {activeCount}
              </span>
            )}
          </h2>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => onChange(EMPTY_FILTERS)}
              className="flex min-h-11 items-center gap-1.5 rounded-full border border-brand-blue-600 px-3.5 text-sm font-bold text-brand-blue-600"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Effacer
            </button>
          )}
        </div>

        {categories.length > 0 && (
          <div className="mt-5">
            <p className={sectionTitleClass}>Catégories</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {categories.map((category) => {
                const active = filters.categories.includes(category.name);
                return (
                  <button
                    key={category.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleInList('categories', category.name)}
                    className={chipClass(active)}
                  >
                    {category.name}
                    <span className={active ? 'text-white/80' : 'text-muted-foreground'}>
                      ({category.count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6">
          <p className={sectionTitleClass}>Prix (FCFA)</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {priceChips.map((chip) => {
              const active = filters.priceMax === chip.max && !filters.priceMin.trim();
              return (
                <button
                  key={chip.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...filters, priceMin: '', priceMax: chip.max })}
                  className={chipClass(active)}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Minimum</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={filters.priceMin}
                onChange={(event) => onChange({ ...filters, priceMin: event.target.value })}
                placeholder={priceBounds ? String(priceBounds.min) : '0'}
                className="min-h-12 w-full rounded-2xl border border-border bg-white px-3.5 text-base text-neutral-900 outline-none focus:border-brand-green-600 focus:ring-2 focus:ring-brand-green-600/30"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted-foreground">Maximum</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={filters.priceMax}
                onChange={(event) => onChange({ ...filters, priceMax: event.target.value })}
                placeholder={priceBounds ? String(priceBounds.max) : '100000'}
                className="min-h-12 w-full rounded-2xl border border-border bg-white px-3.5 text-base text-neutral-900 outline-none focus:border-brand-green-600 focus:ring-2 focus:ring-brand-green-600/30"
              />
            </label>
          </div>
        </div>

        {sizes.length > 0 && (
          <div className="mt-6">
            <p className={sectionTitleClass}>Tailles</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {sizes.map((size) => {
                const active = filters.sizes.includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleInList('sizes', size)}
                    className={`${chipClass(active)} min-w-11 justify-center`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6">
          <p className={sectionTitleClass}>Disponibilité</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2" role="group" aria-label="Disponibilité">
            {(
              [
                { value: 'all', label: 'Tous' },
                { value: 'in-stock', label: 'En stock' },
                { value: 'out-of-stock', label: 'Épuisés' },
              ] as Array<{ value: AvailabilityFilter; label: string }>
            ).map((option) => {
              const active = filters.availability === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ ...filters, availability: option.value })}
                  className={`min-h-11 rounded-full border px-2 text-sm font-bold ${
                    active
                      ? 'border-brand-blue-600 bg-brand-blue-600 text-white'
                      : 'border-border bg-white text-neutral-800'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
