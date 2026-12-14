'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { type DiscountedProduct, useDiscountedProducts } from '../hooks/useDiscountedProducts';
import { formatPrice } from '../lib/formatPrice';

function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
      />
    </svg>
  );
}

interface DealsSectionProps {
  initialDeals?: DiscountedProduct[];
}

type ProductGroup = {
  key: string;
  clubName: string;
  leagueName: string;
  shipsToArgentina: DiscountedProduct['shipsToArgentina'];
  shippingNote: string | null;
  products: DiscountedProduct[];
  bestDiscount: number;
  lowestUsdPrice: number | null;
  latestFoundAt: string;
};

type SortKey = 'recent' | 'discount' | 'price';
type ViewMode = 'feed' | 'grouped';
type ShippingFilter = 'all' | 'ar' | 'local';

const AGE_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 7, label: '7d' },
  { value: 14, label: '14d' },
  { value: 30, label: '30d' },
  { value: 0, label: 'All' },
];

const SIZE_FILTER_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'] as const;

const DEFAULT_MIN_DISCOUNT = 30;
const DEFAULT_MAX_AGE_DAYS = 7;
const DEFAULT_SORT: SortKey = 'recent';
const DEFAULT_VIEW: ViewMode = 'feed';
const DEFAULT_SHIPPING: ShippingFilter = 'all';
const NEW_DEAL_WINDOW_MS = 48 * 60 * 60 * 1000;

function formatFoundDate(value: string) {
  const date = new Date(value);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function formatRelativeAge(value: string): string {
  const diffMs = Date.now() - new Date(value).getTime();
  if (diffMs < 0) return 'Today';
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours < 24) return hours <= 1 ? 'Just now' : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 mo ago' : `${months} mo ago`;
}

function isNewDeal(value: string): boolean {
  return Date.now() - new Date(value).getTime() <= NEW_DEAL_WINDOW_MS;
}

function isLocalArgentinaClub(product: Pick<DiscountedProduct, 'leagueName' | 'shipsToArgentina'>) {
  return product.leagueName === 'Primera División' && product.shipsToArgentina === 'YES';
}

function ShippingBadge({
  leagueName,
  shipsToArgentina,
  shippingNote,
}: {
  leagueName: string;
  shipsToArgentina: DiscountedProduct['shipsToArgentina'];
  shippingNote: string | null;
}) {
  if (shipsToArgentina === 'YES') {
    if (leagueName === 'Primera División') {
      return (
        <span
          title={shippingNote ?? 'Envío local en Argentina'}
          className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm backdrop-blur-sm"
        >
          🇦🇷 Local AR
        </span>
      );
    }
    return (
      <span
        title={shippingNote ?? 'Envío internacional a Argentina'}
        className="inline-flex items-center gap-1 rounded-full bg-sky-600/95 px-2.5 py-0.5 text-xs font-semibold text-white shadow-sm backdrop-blur-sm"
      >
        ✈️ Envía a AR
      </span>
    );
  }

  if (shipsToArgentina === 'NO') {
    return (
      <span
        title={shippingNote ?? 'Solo envío en país de origen'}
        className="inline-flex items-center gap-1 rounded-full bg-slate-800/85 px-2.5 py-0.5 text-xs font-medium text-slate-200 shadow-sm backdrop-blur-sm"
      >
        Solo origen
      </span>
    );
  }

  return null;
}

function DealCard({
  product,
  showClubHeader,
  selectedSizes,
}: {
  product: DiscountedProduct;
  showClubHeader: boolean;
  selectedSizes: string[];
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const fresh = isNewDeal(product.discountFoundAt);
  const outOfStock = product.inStock === false;
  const sizes = product.availableSizes ?? [];
  const lowStock = !outOfStock && sizes.length > 0 && sizes.length <= 2;

  return (
    <article
      className={`group/card flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-all hover:border-blue-400 hover:shadow-md dark:border-gray-700/80 dark:bg-gray-900 dark:hover:border-blue-600 ${
        outOfStock ? 'opacity-65' : ''
      }`}
    >
      {/* Visual image stage (Propuesta B) */}
      <a
        href={product.productUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block h-52 w-full overflow-hidden border-b border-gray-100 bg-white dark:border-gray-800 dark:bg-slate-100"
      >
        {product.imageUrl && !imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain p-3 transition-transform duration-200 group-hover/card:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gray-50 text-xs font-medium uppercase tracking-wide text-gray-400 dark:bg-gray-800 dark:text-gray-500">
            <span className="text-2xl">📦</span>
            <span>No image</span>
          </div>
        )}

        {/* Top-left: Shipping badge */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          <ShippingBadge
            leagueName={product.leagueName}
            shipsToArgentina={product.shipsToArgentina}
            shippingNote={product.shippingNote}
          />
        </div>

        {/* Top-right: Discount badge */}
        <span className="pointer-events-none absolute right-3 top-3 inline-flex rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
          -{product.discountPercent}%
        </span>

        {/* Bottom-left: Stock / freshness pill */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 flex items-center gap-1.5">
          {outOfStock ? (
            <span className="inline-flex rounded-full bg-rose-600/95 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
              Sin stock
            </span>
          ) : fresh ? (
            <span
              title={`Found ${formatFoundDate(product.discountFoundAt)}`}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2.5 py-0.5 text-xs font-bold text-white shadow-sm backdrop-blur-sm"
            >
              NEW · {formatRelativeAge(product.discountFoundAt)}
            </span>
          ) : (
            <span
              title={`Found ${formatFoundDate(product.discountFoundAt)}`}
              className="inline-flex rounded-full bg-slate-900/75 px-2.5 py-0.5 text-xs font-medium text-slate-100 backdrop-blur-sm"
            >
              {formatRelativeAge(product.discountFoundAt)}
            </span>
          )}
        </div>
      </a>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        {showClubHeader && (
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-blue-600 dark:text-blue-400">
              {product.clubName}
            </span>
            <span className="shrink-0 truncate text-gray-500 dark:text-gray-400">
              {product.leagueName}
            </span>
          </div>
        )}

        <h4
          title={product.name}
          className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-gray-900 dark:text-white"
        >
          {product.name}
        </h4>

        {/* Sizes & stock indicator */}
        <div className="mt-3 mb-4 flex flex-wrap items-center justify-between gap-2">
          {outOfStock ? (
            <span className="text-xs italic text-rose-500 dark:text-rose-400">
              Agotado en tienda
            </span>
          ) : sizes.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1" aria-label="Available sizes">
              {sizes.map((size) => {
                const matched = selectedSizes.includes(size);
                return (
                  <span
                    key={size}
                    className={`inline-flex min-w-[26px] items-center justify-center rounded-md border px-1.5 py-0.5 text-xs font-semibold ${
                      matched
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-gray-200 bg-gray-100 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200'
                    }`}
                  >
                    {size}
                  </span>
                );
              })}
            </div>
          ) : (
            <span className="text-xs text-gray-400 dark:text-gray-500">
              Talles en tienda
            </span>
          )}

          {!outOfStock && lowStock && (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
              ● Últimos talles
            </span>
          )}
          {!outOfStock && !lowStock && product.inStock === true && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              ● En stock
            </span>
          )}
        </div>

        {/* Price + Actions footer pinned to bottom */}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-gray-100 pt-3.5 dark:border-gray-800">
          <div className="min-w-0">
            <p className="text-xs line-through text-gray-400 dark:text-gray-500">
              {formatPrice(product.previousPrice, product.currency)}
            </p>
            <p className="text-base font-bold leading-tight text-green-700 dark:text-green-400">
              {formatPrice(product.currentPrice, product.currency)}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
              {product.currentPriceUsd != null
                ? product.currency.toUpperCase() === 'USD'
                  ? `US${formatPrice(product.currentPriceUsd, 'USD')}`
                  : `≈ US${formatPrice(product.currentPriceUsd, 'USD')}`
                : 'USD —'}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={product.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Ver tienda
            </a>
            <Link
              href={`/products/${product.id}/history`}
              title="Ver historial de precios"
              className="inline-flex items-center rounded-lg border border-gray-300 px-2.5 py-2 text-xs font-semibold text-gray-700 transition-colors hover:border-purple-400 hover:text-purple-600 dark:border-gray-600 dark:text-gray-200 dark:hover:border-purple-500 dark:hover:text-purple-300"
            >
              Hist.
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function DealsSection({ initialDeals = [] }: DealsSectionProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [minDiscount, setMinDiscount] = useState(DEFAULT_MIN_DISCOUNT);
  const [debouncedDiscount, setDebouncedDiscount] = useState(DEFAULT_MIN_DISCOUNT);
  const [maxAgeDays, setMaxAgeDays] = useState(DEFAULT_MAX_AGE_DAYS);
  const [selectedLeague, setSelectedLeague] = useState('');
  const [selectedClub, setSelectedClub] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [adultMaleShirts, setAdultMaleShirts] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [includeUnknownSizes, setIncludeUnknownSizes] = useState(false);
  const [shippingFilter, setShippingFilter] = useState<ShippingFilter>(DEFAULT_SHIPPING);
  const [hideOutOfStock, setHideOutOfStock] = useState(true);
  const [sortBy, setSortBy] = useState<SortKey>(DEFAULT_SORT);
  const [viewMode, setViewMode] = useState<ViewMode>(DEFAULT_VIEW);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const nextMin = Number(params.get('minDiscount'));
    if (!Number.isNaN(nextMin) && nextMin >= 5 && nextMin <= 70) {
      setMinDiscount(nextMin);
      setDebouncedDiscount(nextMin);
    }

    const ageParam = params.get('maxAgeDays');
    if (ageParam !== null) {
      const nextAge = Number(ageParam);
      if (AGE_OPTIONS.some((o) => o.value === nextAge)) {
        setMaxAgeDays(nextAge);
      }
    }

    setSelectedLeague(params.get('league') ?? '');
    setSelectedClub(params.get('club') ?? '');
    setSearchQuery(params.get('q') ?? '');
    setAdultMaleShirts(params.get('adultMaleShirts') === 'true');

    const sizesParam = params.get('sizes');
    if (sizesParam) {
      const valid = sizesParam
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s) => (SIZE_FILTER_OPTIONS as readonly string[]).includes(s));
      setSelectedSizes(valid);
    }

    if (params.get('includeUnknownSizes') === 'true') {
      setIncludeUnknownSizes(true);
    }

    const shipParam = params.get('shipping');
    if (shipParam === 'ar' || shipParam === 'local') {
      setShippingFilter(shipParam);
    }

    if (params.get('includeOos') === 'true') {
      setHideOutOfStock(false);
    }

    const sortParam = params.get('sortBy');
    if (sortParam === 'discount' || sortParam === 'price' || sortParam === 'recent') {
      setSortBy(sortParam);
    }

    const viewParam = params.get('view');
    if (viewParam === 'feed' || viewParam === 'grouped') {
      setViewMode(viewParam);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedDiscount(minDiscount), 350);
    return () => clearTimeout(t);
  }, [minDiscount]);

  useEffect(() => {
    const params = new URLSearchParams();

    if (minDiscount !== DEFAULT_MIN_DISCOUNT) params.set('minDiscount', String(minDiscount));
    if (maxAgeDays !== DEFAULT_MAX_AGE_DAYS) params.set('maxAgeDays', String(maxAgeDays));
    if (selectedLeague) params.set('league', selectedLeague);
    if (selectedClub) params.set('club', selectedClub);
    if (searchQuery) params.set('q', searchQuery);
    if (adultMaleShirts) params.set('adultMaleShirts', 'true');
    if (selectedSizes.length > 0) params.set('sizes', selectedSizes.join(','));
    if (includeUnknownSizes && selectedSizes.length > 0) {
      params.set('includeUnknownSizes', 'true');
    }
    if (shippingFilter !== DEFAULT_SHIPPING) params.set('shipping', shippingFilter);
    if (!hideOutOfStock) params.set('includeOos', 'true');
    if (sortBy !== DEFAULT_SORT) params.set('sortBy', sortBy);
    if (viewMode !== DEFAULT_VIEW) params.set('view', viewMode);

    const query = params.toString();
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    router.replace(nextUrl, { scroll: false });
  }, [
    adultMaleShirts,
    hideOutOfStock,
    includeUnknownSizes,
    maxAgeDays,
    minDiscount,
    router,
    searchQuery,
    selectedClub,
    selectedLeague,
    selectedSizes,
    shippingFilter,
    sortBy,
    viewMode,
  ]);

  function toggleSize(size: string) {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size],
    );
  }

  function resetFilters() {
    setMinDiscount(DEFAULT_MIN_DISCOUNT);
    setMaxAgeDays(DEFAULT_MAX_AGE_DAYS);
    setSelectedLeague('');
    setSelectedClub('');
    setSearchQuery('');
    setAdultMaleShirts(false);
    setSelectedSizes([]);
    setIncludeUnknownSizes(false);
    setShippingFilter(DEFAULT_SHIPPING);
    setHideOutOfStock(true);
    setSortBy(DEFAULT_SORT);
  }

  const { discountedProducts, loading, error } = useDiscountedProducts(
    debouncedDiscount,
    adultMaleShirts,
    maxAgeDays,
    initialDeals,
  );

  const leagues = useMemo(
    () => [...new Set(discountedProducts.map((p) => p.leagueName))].sort(),
    [discountedProducts],
  );

  const clubs = useMemo(() => {
    const source = selectedLeague
      ? discountedProducts.filter((p) => p.leagueName === selectedLeague)
      : discountedProducts;
    return [...new Set(source.map((p) => p.clubName))].sort();
  }, [discountedProducts, selectedLeague]);

  const activeFilters = useMemo(() => {
    const filters: Array<{ key: string; label: string; onClear: () => void }> = [];

    if (minDiscount !== DEFAULT_MIN_DISCOUNT) {
      filters.push({
        key: 'minDiscount',
        label: `Min ${minDiscount}%`,
        onClear: () => setMinDiscount(DEFAULT_MIN_DISCOUNT),
      });
    }
    if (maxAgeDays !== DEFAULT_MAX_AGE_DAYS) {
      const label = maxAgeDays === 0 ? 'All time' : `Last ${maxAgeDays}d`;
      filters.push({
        key: 'maxAgeDays',
        label,
        onClear: () => setMaxAgeDays(DEFAULT_MAX_AGE_DAYS),
      });
    }
    if (selectedLeague) {
      filters.push({
        key: 'league',
        label: selectedLeague,
        onClear: () => {
          setSelectedLeague('');
          setSelectedClub('');
        },
      });
    }
    if (selectedClub) {
      filters.push({
        key: 'club',
        label: selectedClub,
        onClear: () => setSelectedClub(''),
      });
    }
    if (searchQuery) {
      filters.push({
        key: 'search',
        label: `Search: ${searchQuery}`,
        onClear: () => setSearchQuery(''),
      });
    }
    if (adultMaleShirts) {
      filters.push({
        key: 'adultMaleShirts',
        label: "Men's shirts",
        onClear: () => setAdultMaleShirts(false),
      });
    }
    if (selectedSizes.length > 0) {
      filters.push({
        key: 'sizes',
        label: `Talle: ${selectedSizes.join(', ')}`,
        onClear: () => setSelectedSizes([]),
      });
    }
    if (shippingFilter === 'ar') {
      filters.push({
        key: 'shipping',
        label: '🇦🇷 Envía a AR',
        onClear: () => setShippingFilter('all'),
      });
    } else if (shippingFilter === 'local') {
      filters.push({
        key: 'shipping',
        label: '🇦🇷 Solo tiendas AR',
        onClear: () => setShippingFilter('all'),
      });
    }
    if (!hideOutOfStock) {
      filters.push({
        key: 'oos',
        label: 'Incluyendo sin stock',
        onClear: () => setHideOutOfStock(true),
      });
    }

    return filters;
  }, [
    adultMaleShirts,
    hideOutOfStock,
    maxAgeDays,
    minDiscount,
    searchQuery,
    selectedClub,
    selectedLeague,
    selectedSizes,
    shippingFilter,
  ]);

  const filteredProducts = useMemo(() => {
    let list = discountedProducts;

    if (hideOutOfStock) {
      list = list.filter((p) => p.inStock !== false);
    }

    if (shippingFilter === 'ar') {
      list = list.filter((p) => p.shipsToArgentina === 'YES');
    } else if (shippingFilter === 'local') {
      list = list.filter((p) => isLocalArgentinaClub(p));
    }

    if (selectedSizes.length > 0) {
      list = list.filter((p) => {
        const sizes = p.availableSizes ?? [];
        if (sizes.length === 0) return includeUnknownSizes;
        return sizes.some((s) => selectedSizes.includes(s));
      });
    }

    if (selectedLeague) {
      list = list.filter((p) => p.leagueName === selectedLeague);
    }
    if (selectedClub) {
      list = list.filter((p) => p.clubName === selectedClub);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.clubName.toLowerCase().includes(q) ||
          p.leagueName.toLowerCase().includes(q),
      );
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'price') {
        const aPrice = a.currentPriceUsd ?? Number.POSITIVE_INFINITY;
        const bPrice = b.currentPriceUsd ?? Number.POSITIVE_INFINITY;
        return aPrice - bPrice || b.discountPercent - a.discountPercent;
      }

      if (sortBy === 'discount') {
        return (
          b.discountPercent - a.discountPercent ||
          new Date(b.discountFoundAt).getTime() - new Date(a.discountFoundAt).getTime()
        );
      }

      // Default: most recent first, tie-break by highest discount
      return (
        new Date(b.discountFoundAt).getTime() - new Date(a.discountFoundAt).getTime() ||
        b.discountPercent - a.discountPercent
      );
    });
  }, [
    discountedProducts,
    hideOutOfStock,
    includeUnknownSizes,
    searchQuery,
    selectedClub,
    selectedLeague,
    selectedSizes,
    shippingFilter,
    sortBy,
  ]);

  const groupedProducts = useMemo(() => {
    const groups = new Map<string, ProductGroup>();

    for (const product of filteredProducts) {
      const key = `${product.leagueName}::${product.clubName}`;
      const existing = groups.get(key);

      if (existing) {
        existing.products.push(product);
        existing.bestDiscount = Math.max(existing.bestDiscount, product.discountPercent);
        existing.lowestUsdPrice =
          existing.lowestUsdPrice == null
            ? product.currentPriceUsd
            : product.currentPriceUsd == null
              ? existing.lowestUsdPrice
              : Math.min(existing.lowestUsdPrice, product.currentPriceUsd);
        if (
          new Date(product.discountFoundAt).getTime() > new Date(existing.latestFoundAt).getTime()
        ) {
          existing.latestFoundAt = product.discountFoundAt;
        }
      } else {
        groups.set(key, {
          key,
          clubName: product.clubName,
          leagueName: product.leagueName,
          shipsToArgentina: product.shipsToArgentina,
          shippingNote: product.shippingNote,
          products: [product],
          bestDiscount: product.discountPercent,
          lowestUsdPrice: product.currentPriceUsd,
          latestFoundAt: product.discountFoundAt,
        });
      }
    }

    return [...groups.values()].sort((a, b) => {
      if (sortBy === 'price') {
        const ap = a.lowestUsdPrice ?? Number.POSITIVE_INFINITY;
        const bp = b.lowestUsdPrice ?? Number.POSITIVE_INFINITY;
        return ap - bp;
      }
      if (sortBy === 'discount') {
        return b.bestDiscount - a.bestDiscount;
      }
      return (
        new Date(b.latestFoundAt).getTime() - new Date(a.latestFoundAt).getTime() ||
        b.bestDiscount - a.bestDiscount
      );
    });
  }, [filteredProducts, sortBy]);

  const selectClass =
    'h-10 w-full rounded-xl border border-slate-600/70 bg-slate-800/90 pl-9 pr-8 text-sm text-slate-100 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500';

  const isFiltered = activeFilters.length > 0 || sortBy !== DEFAULT_SORT;
  const isDebouncing = minDiscount !== debouncedDiscount;
  const isUpdating = loading || isDebouncing || isPending;

  return (
    <section aria-label="Deals explorer">
      {/* Propuesta B: Collapsible e-commerce filter toolbar */}
      <div className="mb-6">
        <div className="relative overflow-hidden rounded-2xl border border-slate-700/70 bg-gradient-to-br from-slate-900/95 via-slate-900 to-slate-950 p-4 shadow-[0_10px_40px_rgba(2,6,23,0.45)] sm:p-5">
          {/* Top indeterminate progress bar whenever filters/fetch are updating */}
          {isUpdating && (
            <div
              role="progressbar"
              aria-label="Actualizando resultados"
              className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-slate-800"
            >
              <div className="animate-indeterminate h-full w-1/3 rounded-full bg-gradient-to-r from-blue-500 via-sky-400 to-blue-500" />
            </div>
          )}

          {/* Always-visible compact top row: Collapse toggle + Search + View mode + Reset */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="flex flex-1 items-center gap-2.5">
              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="deals-filters-panel"
                onClick={() => setFiltersOpen((open) => !open)}
                className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-all ${
                  filtersOpen || activeFilters.length > 0
                    ? 'border-blue-400/70 bg-blue-500/15 text-blue-100 hover:bg-blue-500/25'
                    : 'border-slate-600/70 bg-slate-800/90 text-slate-100 hover:border-blue-500/60'
                }`}
              >
                <span aria-hidden="true">⚙️</span>
                <span>Filtros</span>
                {activeFilters.length > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-xs font-bold text-white">
                    {activeFilters.length}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={`inline-block text-xs transition-transform duration-200 ${
                    filtersOpen ? 'rotate-180' : ''
                  }`}
                >
                  ▾
                </span>
              </button>

              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  🔎
                </span>
                <input
                  type="search"
                  placeholder="Buscar camiseta, club o liga…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-600/70 bg-slate-800/90 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-400 transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
              <div
                role="group"
                aria-label="View mode"
                className="inline-flex rounded-xl border border-slate-700 bg-slate-800/80 p-0.5 text-xs font-semibold"
              >
                <button
                  type="button"
                  onClick={() => startTransition(() => setViewMode('feed'))}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    viewMode === 'feed'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Feed
                </button>
                <button
                  type="button"
                  onClick={() => startTransition(() => setViewMode('grouped'))}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    viewMode === 'grouped'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  By club
                </button>
              </div>

              {isFiltered && (
                <button
                  type="button"
                  onClick={() => startTransition(() => resetFilters())}
                  className="rounded-xl border border-rose-400/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-300 hover:bg-rose-900/40"
                >
                  ✕ Reset
                </button>
              )}
            </div>
          </div>

          {/* Collapsible filter controls body */}
          <div
            id="deals-filters-panel"
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
              filtersOpen ? 'mt-4 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="space-y-4 border-t border-slate-800 pt-4">
                {/* Row 1: Primary quick toggles */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAdultMaleShirts((v) => !v)}
                    className={`h-10 rounded-xl border px-3.5 text-xs font-semibold transition-all sm:text-sm ${
                      adultMaleShirts
                        ? 'border-blue-400 bg-blue-500/20 text-blue-100 shadow-[0_0_0_1px_rgba(96,165,250,0.35)]'
                        : 'border-slate-600/70 bg-slate-800/90 text-slate-100 hover:border-blue-500/60'
                    }`}
                  >
                    👕 Men&apos;s shirts
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      startTransition(() =>
                        setShippingFilter((prev) =>
                          prev === 'all' ? 'ar' : prev === 'ar' ? 'local' : 'all',
                        ),
                      )
                    }
                    title="Clic para alternar: Todas → Envía a AR → Solo tiendas AR"
                    className={`h-10 rounded-xl border px-3.5 text-xs font-semibold transition-all sm:text-sm ${
                      shippingFilter !== 'all'
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100 shadow-[0_0_0_1px_rgba(56,189,248,0.35)]'
                        : 'border-slate-600/70 bg-slate-800/90 text-slate-100 hover:border-sky-500/60'
                    }`}
                  >
                    {shippingFilter === 'local'
                      ? '🇦🇷 Solo tiendas AR'
                      : shippingFilter === 'ar'
                        ? '🇦🇷 Envía a AR'
                        : '🇦🇷 Envío a AR'}
                  </button>

                  <button
                    type="button"
                    onClick={() => startTransition(() => setHideOutOfStock((v) => !v))}
                    className={`h-10 rounded-xl border px-3.5 text-xs font-semibold transition-all sm:text-sm ${
                      hideOutOfStock
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-100'
                        : 'border-slate-600/70 bg-slate-800/90 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {hideOutOfStock ? '✓ Solo en stock' : 'Con sin stock'}
                  </button>
                </div>

                {/* Row 2: Size pill strip */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-3.5">
                  <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Tu talle
                  </span>
                  {SIZE_FILTER_OPTIONS.map((size) => {
                    const active = selectedSizes.includes(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => startTransition(() => toggleSize(size))}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-blue-400 bg-blue-600 text-white shadow-sm'
                            : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-blue-400/70 hover:text-white'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}

                  {selectedSizes.length > 0 && (
                    <label className="ml-2 inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={includeUnknownSizes}
                        onChange={(e) =>
                          startTransition(() => setIncludeUnknownSizes(e.target.checked))
                        }
                        className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Incluir sin talle informado</span>
                    </label>
                  )}
                </div>

                {/* Row 3: Discount slider + Freshness pills */}
                <div className="grid gap-4 border-t border-slate-800 pt-3.5 md:grid-cols-[1fr_auto] md:items-end">
                  <div className="space-y-1.5">
                    <span className="text-xs uppercase tracking-[0.12em] text-slate-400">
                      Min. discount
                    </span>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="5"
                        max="70"
                        step="5"
                        value={minDiscount}
                        onChange={(e) => setMinDiscount(parseInt(e.target.value, 10))}
                        style={{
                          background: `linear-gradient(to right, #3b82f6 0%, #3b82f6 ${((minDiscount - 5) / 65) * 100}%, #334155 ${((minDiscount - 5) / 65) * 100}%, #334155 100%)`,
                        }}
                        className="h-2 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:shadow-lg [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-blue-500"
                      />
                      <span className="w-16 text-right text-2xl font-bold leading-none text-blue-400">
                        {minDiscount}%
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs uppercase tracking-[0.12em] text-slate-400">
                      Found within
                    </span>
                    <div
                      role="group"
                      aria-label="Deal freshness window"
                      className="inline-flex rounded-xl border border-slate-700 bg-slate-800/80 p-1 text-xs font-semibold"
                    >
                      {AGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setMaxAgeDays(opt.value)}
                          className={`rounded-lg px-3 py-1 transition-colors ${
                            maxAgeDays === opt.value
                              ? 'bg-blue-600 text-white shadow-sm'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row 4: 3 spacious selects */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      🏆
                    </span>
                    <select
                      aria-label="Filter by league"
                      value={selectedLeague}
                      onChange={(e) => {
                        const val = e.target.value;
                        startTransition(() => {
                          setSelectedLeague(val);
                          setSelectedClub('');
                        });
                      }}
                      className={selectClass}
                    >
                      <option value="">All leagues</option>
                      {leagues.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      🛡️
                    </span>
                    <select
                      aria-label="Filter by club"
                      value={selectedClub}
                      onChange={(e) => {
                        const val = e.target.value;
                        startTransition(() => setSelectedClub(val));
                      }}
                      className={selectClass}
                    >
                      <option value="">All clubs</option>
                      {clubs.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      📊
                    </span>
                    <select
                      aria-label="Sort deals"
                      value={sortBy}
                      onChange={(e) => {
                        const val = e.target.value as SortKey;
                        startTransition(() => setSortBy(val));
                      }}
                      className={selectClass}
                    >
                      <option value="recent">Most recent</option>
                      <option value="discount">Best discounts</option>
                      <option value="price">Lowest price (USD)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Always-visible footer: Active filter chips + updating pill + live result summary */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
              {activeFilters.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={filter.onClear}
                  className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/40 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-100 transition-colors hover:bg-blue-500/25"
                >
                  <span>{filter.label}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              {!filtersOpen && activeFilters.length === 0 && (
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  className="text-xs text-slate-400 underline decoration-slate-600 underline-offset-2 transition-colors hover:text-slate-200"
                >
                  Filtrar por talle, envío a AR, liga o descuento…
                </button>
              )}
            </div>

            <div className="flex items-center gap-3" aria-live="polite">
              {isUpdating && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/40 bg-blue-500/20 px-2.5 py-1 text-xs font-semibold text-blue-200">
                  <Spinner className="h-3.5 w-3.5" />
                  <span>Actualizando…</span>
                </span>
              )}
              <p className="font-medium text-slate-300">
                Showing <span className="text-white">{filteredProducts.length}</span> deal
                {filteredProducts.length === 1 ? '' : 's'} across{' '}
                <span className="text-white">{groupedProducts.length}</span> club
                {groupedProducts.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {error && discountedProducts.length === 0 ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
        >
          We could not load the deals right now. Please try again in a moment.
        </div>
      ) : (loading || isDebouncing) && filteredProducts.length === 0 ? (
        <div className="space-y-4" role="status" aria-live="polite" aria-busy="true">
          <div className="flex items-center justify-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm font-medium text-blue-700 dark:text-blue-200">
            <Spinner className="h-4 w-4" />
            <span>Buscando ofertas con tus filtros…</span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="h-52 w-full animate-pulse bg-slate-100 dark:bg-slate-800" />
                <div className="space-y-3 p-4">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-8 w-1/2 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center dark:border-gray-800 dark:bg-gray-900/60">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {maxAgeDays > 0
              ? `No deals found in the last ${maxAgeDays} days matching your filters.`
              : 'No deals match your filters.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {selectedSizes.length > 0 && !includeUnknownSizes && (
              <button
                type="button"
                onClick={() => setIncludeUnknownSizes(true)}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Incluir clubes sin talle informado
              </button>
            )}
            {maxAgeDays > 0 && maxAgeDays < 30 && (
              <button
                type="button"
                onClick={() => setMaxAgeDays(30)}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Expand to last 30 days
              </button>
            )}
            {maxAgeDays > 0 && (
              <button
                type="button"
                onClick={() => setMaxAgeDays(0)}
                className="rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-semibold text-gray-700 hover:border-blue-400 dark:border-gray-600 dark:text-gray-200"
              >
                Show all time
              </button>
            )}
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-semibold text-gray-700 hover:border-rose-400 dark:border-gray-600 dark:text-gray-200"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="relative" aria-busy={isUpdating}>
          {/* Prominent floating status overlay while refreshing existing results */}
          {isUpdating && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none sticky top-4 z-20 mb-3 flex justify-center"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/60 bg-slate-900/95 px-4 py-2 text-sm font-semibold text-blue-100 shadow-lg backdrop-blur-md">
                <Spinner className="h-4 w-4 text-blue-400" />
                <span>Actualizando resultados…</span>
              </div>
            </div>
          )}

          <div
            className={`transition-opacity duration-200 ${
              isUpdating ? 'pointer-events-none select-none opacity-45' : 'opacity-100'
            }`}
          >
            {viewMode === 'feed' ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredProducts.map((product) => (
                  <DealCard
                    key={product.id}
                    product={product}
                    showClubHeader
                    selectedSizes={selectedSizes}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {groupedProducts.map((group, groupIndex) => (
                  <details
                    key={group.key}
                    open={groupIndex === 0}
                    className="group overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-colors hover:border-blue-200 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-blue-900"
                  >
                    <summary className="flex cursor-pointer list-none flex-col gap-4 px-5 py-4 marker:hidden md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                            {group.leagueName}
                          </span>
                          <ShippingBadge
                            leagueName={group.leagueName}
                            shipsToArgentina={group.shipsToArgentina}
                            shippingNote={group.shippingNote}
                          />
                          <span className="text-xs text-gray-400 dark:text-gray-500">
                            {group.products.length} product{group.products.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        <h3 className="mt-2 text-xl font-semibold text-gray-900 dark:text-white">
                          {group.clubName}
                        </h3>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4 md:text-right">
                        <div>
                          <p className="text-gray-400 dark:text-gray-500">Best discount</p>
                          <p className="font-semibold text-red-600 dark:text-red-400">
                            -{group.bestDiscount}%
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-400 dark:text-gray-500">Lowest USD</p>
                          <p className="font-semibold text-gray-900 dark:text-white">
                            {group.lowestUsdPrice != null
                              ? formatPrice(group.lowestUsdPrice, 'USD')
                              : '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-400 dark:text-gray-500">Latest found</p>
                          <p
                            className="font-semibold text-gray-900 dark:text-white"
                            title={formatFoundDate(group.latestFoundAt)}
                          >
                            {formatRelativeAge(group.latestFoundAt)}
                          </p>
                        </div>
                        <div className="flex items-center justify-start md:justify-end">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-sm font-medium text-gray-600 transition-colors group-open:border-blue-200 group-open:text-blue-700 dark:border-gray-700 dark:text-gray-300 dark:group-open:border-blue-900 dark:group-open:text-blue-300">
                            <span className="group-open:hidden">Show deals</span>
                            <span className="hidden group-open:inline">Hide deals</span>
                            <span
                              aria-hidden="true"
                              className="inline-block transition-transform group-open:rotate-180"
                            >
                              ▾
                            </span>
                          </span>
                        </div>
                      </div>
                    </summary>

                    <div className="border-t border-gray-200 bg-gray-50/70 px-5 py-5 dark:border-gray-800 dark:bg-gray-950/40">
                      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {group.products.map((product) => (
                          <DealCard
                            key={product.id}
                            product={product}
                            showClubHeader={false}
                            selectedSizes={selectedSizes}
                          />
                        ))}
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
