'use client';

import type { ReactNode } from 'react';

export type ShippingFilter = 'all' | 'ar' | 'local';

export type SidebarSectionKey =
  | 'price'
  | 'prefs'
  | 'shipping'
  | 'sizes'
  | 'discount'
  | 'age'
  | 'leagueClub';

export const SIDEBAR_SECTION_KEYS: SidebarSectionKey[] = [
  'price',
  'prefs',
  'shipping',
  'sizes',
  'discount',
  'age',
  'leagueClub',
];

export const DEFAULT_OPEN_SECTIONS: Record<SidebarSectionKey, boolean> = {
  price: true,
  prefs: true,
  shipping: true,
  sizes: true,
  discount: false,
  age: false,
  leagueClub: false,
};

export const AGE_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 7, label: '7d' },
  { value: 14, label: '14d' },
  { value: 30, label: '30d' },
  { value: 0, label: 'Todo' },
];

export const SIZE_FILTER_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'] as const;

export const PRICE_SLIDER_MIN = 20;
export const PRICE_SLIDER_MAX = 150;
const PRICE_SLIDER_UNLIMITED = PRICE_SLIDER_MAX + 5;

const PRICE_PRESETS: Array<{ value: number | null; label: string }> = [
  { value: 40, label: '≤ $40' },
  { value: 60, label: '≤ $60' },
  { value: 80, label: '≤ $80' },
  { value: null, label: 'Todos' },
];

const DISCOUNT_PRESETS = [20, 30, 40, 50] as const;

interface CollapsibleSectionProps {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  badgeText?: string;
  badgeHighlight?: boolean;
  children: ReactNode;
}

function CollapsibleSection({
  title,
  isOpen,
  onToggle,
  badgeText,
  badgeHighlight = false,
  children,
}: CollapsibleSectionProps) {
  return (
    <div className="border-t border-gray-200 pt-3 dark:border-gray-800">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="group flex w-full items-center justify-between gap-2 py-0.5 text-left"
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 transition-colors group-hover:text-gray-900 dark:text-gray-400 dark:group-hover:text-white">
          {title}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {badgeText ? (
            <span
              className={`max-w-[116px] truncate rounded-full border px-2 py-0.5 text-xs font-semibold ${
                badgeHighlight
                  ? 'border-blue-500/35 bg-blue-500/15 text-blue-600 dark:border-blue-400/40 dark:text-blue-300'
                  : 'border-gray-200 bg-gray-100 text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
              }`}
            >
              {badgeText}
            </span>
          ) : null}
          <svg
            className={`h-4 w-4 text-gray-400 transition-transform duration-200 group-hover:text-gray-700 dark:text-gray-500 dark:group-hover:text-gray-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
        </span>
      </button>
      {isOpen && <div className="mt-2.5 space-y-2.5">{children}</div>}
    </div>
  );
}

export interface DealsFilterSidebarProps {
  activeCount: number;
  openSections: Record<SidebarSectionKey, boolean>;
  onToggleSection: (key: SidebarSectionKey) => void;
  onToggleAllSections: () => void;
  onReset: () => void;

  maxPriceUsd: number | null;
  onMaxPriceUsdChange: (value: number | null) => void;

  adultMaleShirts: boolean;
  onAdultMaleShirtsChange: (checked: boolean) => void;

  hideOutOfStock: boolean;
  onHideOutOfStockChange: (checked: boolean) => void;

  shippingFilter: ShippingFilter;
  onShippingFilterChange: (value: ShippingFilter) => void;

  selectedSizes: string[];
  onToggleSize: (size: string) => void;
  onClearSizes: () => void;
  includeUnknownSizes: boolean;
  onIncludeUnknownSizesChange: (checked: boolean) => void;

  minDiscount: number;
  defaultMinDiscount: number;
  onMinDiscountChange: (value: number) => void;

  maxAgeDays: number;
  defaultMaxAgeDays: number;
  onMaxAgeDaysChange: (value: number) => void;

  leagues: string[];
  clubs: string[];
  selectedLeague: string;
  selectedClub: string;
  onLeagueChange: (league: string) => void;
  onClubChange: (club: string) => void;
}

export default function DealsFilterSidebar({
  activeCount,
  openSections,
  onToggleSection,
  onToggleAllSections,
  onReset,
  maxPriceUsd,
  onMaxPriceUsdChange,
  adultMaleShirts,
  onAdultMaleShirtsChange,
  hideOutOfStock,
  onHideOutOfStockChange,
  shippingFilter,
  onShippingFilterChange,
  selectedSizes,
  onToggleSize,
  onClearSizes,
  includeUnknownSizes,
  onIncludeUnknownSizesChange,
  minDiscount,
  defaultMinDiscount,
  onMinDiscountChange,
  maxAgeDays,
  defaultMaxAgeDays,
  onMaxAgeDaysChange,
  leagues,
  clubs,
  selectedLeague,
  selectedClub,
  onLeagueChange,
  onClubChange,
}: DealsFilterSidebarProps) {
  const allOpen = SIDEBAR_SECTION_KEYS.every((key) => openSections[key]);

  const sliderPriceVal =
    maxPriceUsd === null
      ? PRICE_SLIDER_UNLIMITED
      : Math.min(Math.max(maxPriceUsd, PRICE_SLIDER_MIN), PRICE_SLIDER_MAX);
  const pricePct =
    ((sliderPriceVal - PRICE_SLIDER_MIN) / (PRICE_SLIDER_UNLIMITED - PRICE_SLIDER_MIN)) * 100;
  const discPct = ((minDiscount - 5) / 65) * 100;

  const priceBadge =
    maxPriceUsd !== null ? `≤ $${maxPriceUsd}` : !openSections.price ? 'Sin límite' : undefined;

  const prefsCount = (adultMaleShirts ? 1 : 0) + (!hideOutOfStock ? 1 : 0);
  const prefsBadge = !openSections.prefs
    ? adultMaleShirts
      ? 'Camisetas'
      : !hideOutOfStock
        ? 'Con agotados'
        : 'En stock'
    : prefsCount > 0
      ? `${prefsCount} act.`
      : undefined;

  const shippingBadge =
    shippingFilter === 'ar'
      ? '✈️ A AR'
      : shippingFilter === 'local'
        ? '🇦🇷 Local'
        : !openSections.shipping
          ? 'Todas'
          : undefined;

  const sizesBadge =
    selectedSizes.length > 0
      ? selectedSizes.length <= 2
        ? selectedSizes.join(', ')
        : `${selectedSizes.length} talles`
      : undefined;

  const discountBadge = `${minDiscount}%+`;
  const ageBadge = maxAgeDays === 0 ? 'Todo' : `${maxAgeDays}d`;
  const leagueClubBadge =
    selectedClub || selectedLeague || (!openSections.leagueClub ? 'Todos' : undefined);

  const rangeClass =
    'h-2 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-[18px] [&::-webkit-slider-thumb]:w-[18px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-blue-600 [&::-webkit-slider-thumb]:shadow [&::-moz-range-thumb]:h-[18px] [&::-moz-range-thumb]:w-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-blue-600';

  const selectClass =
    'h-9 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-medium text-gray-900 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25 dark:border-gray-700 dark:bg-gray-800/90 dark:text-gray-100';

  return (
    <div className="space-y-3.5">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">Filtros</h2>
          {activeCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-xs font-bold text-white">
              {activeCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleAllSections}
            className="text-xs font-medium text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
          >
            {allOpen ? 'Colapsar' : 'Expandir'}
          </button>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Section 1: Max Price (USD) */}
      <CollapsibleSection
        title="Precio máx. (USD)"
        isOpen={openSections.price}
        onToggle={() => onToggleSection('price')}
        badgeText={priceBadge}
        badgeHighlight={maxPriceUsd !== null}
      >
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500 dark:text-gray-400">
              US$
            </span>
            <input
              type="number"
              min={5}
              max={1000}
              step={5}
              inputMode="numeric"
              aria-label="Precio máximo en dólares"
              placeholder="Sin límite"
              value={maxPriceUsd ?? ''}
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                  onMaxPriceUsdChange(null);
                  return;
                }
                const parsed = Number(raw);
                if (Number.isFinite(parsed) && parsed > 0) {
                  onMaxPriceUsdChange(Math.round(parsed));
                }
              }}
              className="h-9 w-full rounded-xl border border-gray-200 bg-gray-50 pl-11 pr-3 text-xs font-semibold text-gray-900 placeholder:font-normal placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25 dark:border-gray-700 dark:bg-gray-800/90 dark:text-gray-100 dark:placeholder:text-gray-500"
            />
          </div>
          {maxPriceUsd !== null && (
            <button
              type="button"
              onClick={() => onMaxPriceUsdChange(null)}
              title="Quitar límite de precio"
              aria-label="Quitar límite de precio"
              className="h-9 shrink-0 rounded-xl border border-gray-200 bg-gray-50 px-2.5 text-xs font-semibold text-gray-500 transition-colors hover:text-gray-900 dark:border-gray-700 dark:bg-gray-800/90 dark:text-gray-400 dark:hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        <input
          type="range"
          min={PRICE_SLIDER_MIN}
          max={PRICE_SLIDER_UNLIMITED}
          step={5}
          aria-label="Deslizador de precio máximo en dólares"
          value={sliderPriceVal}
          onChange={(e) => {
            const val = Number.parseInt(e.target.value, 10);
            onMaxPriceUsdChange(val > PRICE_SLIDER_MAX ? null : val);
          }}
          style={{
            background: `linear-gradient(to right, #0ea5e9 0%, #0ea5e9 ${pricePct}%, rgba(148,163,184,0.3) ${pricePct}%, rgba(148,163,184,0.3) 100%)`,
          }}
          className={rangeClass}
        />

        <div className="grid grid-cols-4 gap-1">
          {PRICE_PRESETS.map((opt) => {
            const active = maxPriceUsd === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onMaxPriceUsdChange(opt.value)}
                className={`rounded-lg border py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'border-gray-200 bg-gray-50 text-gray-600 hover:text-gray-900 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-300 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* Section 2: Preferences */}
      <CollapsibleSection
        title="Preferencias"
        isOpen={openSections.prefs}
        onToggle={() => onToggleSection('prefs')}
        badgeText={prefsBadge}
        badgeHighlight={adultMaleShirts || !hideOutOfStock}
      >
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-800 transition-colors hover:border-blue-500/50 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-100">
            <span>👕 Solo camisetas adulto</span>
            <input
              type="checkbox"
              checked={adultMaleShirts}
              onChange={(e) => onAdultMaleShirtsChange(e.target.checked)}
              className="h-4 w-4 rounded accent-blue-600"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-800 transition-colors hover:border-emerald-500/50 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-100">
            <span>✓ Solo en stock</span>
            <input
              type="checkbox"
              checked={hideOutOfStock}
              onChange={(e) => onHideOutOfStockChange(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-600"
            />
          </label>
        </div>
      </CollapsibleSection>

      {/* Section 3: Shipping to Argentina */}
      <CollapsibleSection
        title="Envío a Argentina"
        isOpen={openSections.shipping}
        onToggle={() => onToggleSection('shipping')}
        badgeText={shippingBadge}
        badgeHighlight={shippingFilter !== 'all'}
      >
        <div className="grid gap-1.5">
          {(
            [
              { value: 'all', label: 'Todas las tiendas' },
              { value: 'ar', label: '✈️ Envía a AR' },
              { value: 'local', label: '🇦🇷 Solo tiendas AR' },
            ] as const
          ).map((opt) => {
            const active = shippingFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onShippingFilterChange(opt.value)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                    : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-blue-500/40 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-200'
                }`}
              >
                <span>{opt.label}</span>
                {active && <span className="text-xs">●</span>}
              </button>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* Section 4: Sizes */}
      <CollapsibleSection
        title="Tu talle"
        isOpen={openSections.sizes}
        onToggle={() => onToggleSection('sizes')}
        badgeText={sizesBadge}
        badgeHighlight={selectedSizes.length > 0}
      >
        <div className="grid grid-cols-4 gap-1.5">
          {SIZE_FILTER_OPTIONS.map((size) => {
            const active = selectedSizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                onClick={() => onToggleSize(size)}
                className={`rounded-lg border py-1.5 text-center text-xs font-semibold transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600 text-white shadow-sm'
                    : 'border-gray-200 bg-gray-50 text-gray-700 hover:border-blue-500/50 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-200'
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>
        {selectedSizes.length > 0 && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
              <input
                type="checkbox"
                checked={includeUnknownSizes}
                onChange={(e) => onIncludeUnknownSizesChange(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-blue-600"
              />
              <span>Incluir sin talle</span>
            </label>
            <button
              type="button"
              onClick={onClearSizes}
              className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Quitar
            </button>
          </div>
        )}
      </CollapsibleSection>

      {/* Section 5: Min Discount */}
      <CollapsibleSection
        title="Descuento mín."
        isOpen={openSections.discount}
        onToggle={() => onToggleSection('discount')}
        badgeText={discountBadge}
        badgeHighlight={minDiscount !== defaultMinDiscount}
      >
        <input
          type="range"
          min={5}
          max={70}
          step={5}
          aria-label="Descuento mínimo"
          value={minDiscount}
          onChange={(e) => onMinDiscountChange(Number.parseInt(e.target.value, 10))}
          style={{
            background: `linear-gradient(to right, #2563eb 0%, #2563eb ${discPct}%, rgba(148,163,184,0.3) ${discPct}%, rgba(148,163,184,0.3) 100%)`,
          }}
          className={rangeClass}
        />
        <div className="grid grid-cols-4 gap-1">
          {DISCOUNT_PRESETS.map((preset) => {
            const active = minDiscount === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onMinDiscountChange(preset)}
                className={`rounded-lg border py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:border-blue-400 dark:text-blue-300'
                    : 'border-gray-200 bg-gray-50 text-gray-600 hover:text-gray-900 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-300 dark:hover:text-white'
                }`}
              >
                {preset}%+
              </button>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* Section 6: Found within */}
      <CollapsibleSection
        title="Encontradas en"
        isOpen={openSections.age}
        onToggle={() => onToggleSection('age')}
        badgeText={ageBadge}
        badgeHighlight={maxAgeDays !== defaultMaxAgeDays}
      >
        <div
          role="group"
          aria-label="Antigüedad de la oferta"
          className="grid grid-cols-4 gap-1 rounded-xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-800/80"
        >
          {AGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onMaxAgeDaysChange(opt.value)}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                maxAgeDays === opt.value
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </CollapsibleSection>

      {/* Section 7: League & Club */}
      <CollapsibleSection
        title="Liga y Club"
        isOpen={openSections.leagueClub}
        onToggle={() => onToggleSection('leagueClub')}
        badgeText={leagueClubBadge}
        badgeHighlight={Boolean(selectedLeague || selectedClub)}
      >
        <select
          aria-label="Filtrar por liga"
          value={selectedLeague}
          onChange={(e) => onLeagueChange(e.target.value)}
          className={selectClass}
        >
          <option value="">Todas las ligas</option>
          {leagues.map((league) => (
            <option key={league} value={league}>
              {league}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por club"
          value={selectedClub}
          onChange={(e) => onClubChange(e.target.value)}
          className={selectClass}
        >
          <option value="">Todos los clubes</option>
          {clubs.map((club) => (
            <option key={club} value={club}>
              {club}
            </option>
          ))}
        </select>
      </CollapsibleSection>
    </div>
  );
}
