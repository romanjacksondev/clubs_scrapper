'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type DiscountedProduct, useDiscountedProducts } from '../hooks/useDiscountedProducts';
import { formatPrice } from '../lib/formatPrice';
import DealsFilterSidebar, {
  AGE_OPTIONS,
  DEFAULT_OPEN_SECTIONS,
  SIDEBAR_SECTION_KEYS,
  SIZE_FILTER_OPTIONS,
  type ShippingFilter,
  type SidebarSectionKey,
} from './DealsFilterSidebar';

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

const DEFAULT_MIN_DISCOUNT = 30;
const DEFAULT_MAX_AGE_DAYS = 7;
const DEFAULT_SORT: SortKey = 'recent';
const DEFAULT_VIEW: ViewMode = 'feed';
const DEFAULT_SHIPPING: ShippingFilter = 'all';
const NEW_DEAL_WINDOW_MS = 48 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const FEED_PAGE_SIZE = 36;
const CLUB_PAGE_SIZE = 20;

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

function isLocalArgentinaClub(
  product: Pick<DiscountedProduct, 'leagueName' | 'shipsToArgentina'>,
) {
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
      {/* Visual image stage */}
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
        <div className="mb-4 mt-3 flex flex-wrap items-center justify-between gap-2">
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
            <span className="text-xs text-gray-400 dark:text-gray-500">Talles en tienda</span>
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
            <p className="text-xs text-gray-400 line-through dark:text-gray-500">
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
  const hasHydratedUrlRef = useRef(false);
  const [mountNowMs] = useState(() => Date.now());

  // Layout / sidebar state
  const [desktopSidebarVisible, setDesktopSidebarVisible] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<SidebarSectionKey, boolean>>(
    DEFAULT_OPEN_SECTIONS,
  );

  // Filter & view state
  const [minDiscount, setMinDiscount] = useState(DEFAULT_MIN_DISCOUNT);
  const [maxAgeDays, setMaxAgeDays] = useState(DEFAULT_MAX_AGE_DAYS);
  const [maxPriceUsd, setMaxPriceUsd] = useState<number | null>(null);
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

  // Client-side pagination state keyed by active filter signature
  const [pagination, setPagination] = useState({
    sig: '',
    feedCount: FEED_PAGE_SIZE,
    clubCount: CLUB_PAGE_SIZE,
  });

  // Hydrate filters from URL once on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const nextOpen: Partial<Record<SidebarSectionKey, boolean>> = {};

    const nextMin = Number(params.get('minDiscount'));
    if (!Number.isNaN(nextMin) && nextMin >= 5 && nextMin <= 70) {
      setMinDiscount(nextMin);
      if (nextMin !== DEFAULT_MIN_DISCOUNT) nextOpen.discount = true;
    }

    const ageParam = params.get('maxAgeDays');
    if (ageParam !== null) {
      const nextAge = Number(ageParam);
      if (AGE_OPTIONS.some((o) => o.value === nextAge)) {
        setMaxAgeDays(nextAge);
        if (nextAge !== DEFAULT_MAX_AGE_DAYS) nextOpen.age = true;
      }
    }

    const priceParam = params.get('maxPriceUsd');
    if (priceParam !== null && priceParam.trim() !== '') {
      const parsedPrice = Number(priceParam);
      if (Number.isFinite(parsedPrice) && parsedPrice > 0) {
        setMaxPriceUsd(Math.round(parsedPrice));
      }
    }

    const leagueParam = params.get('league') ?? '';
    const clubParam = params.get('club') ?? '';
    setSelectedLeague(leagueParam);
    setSelectedClub(clubParam);
    if (leagueParam || clubParam) nextOpen.leagueClub = true;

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

    if (Object.keys(nextOpen).length > 0) {
      setOpenSections((prev) => ({ ...prev, ...nextOpen }));
    }

    hasHydratedUrlRef.current = true;
  }, []);

  // Sync URL params on filter changes (skip until initial hydration ran)
  useEffect(() => {
    if (!hasHydratedUrlRef.current || typeof window === 'undefined') return;

    const params = new URLSearchParams();
    if (minDiscount !== DEFAULT_MIN_DISCOUNT) params.set('minDiscount', String(minDiscount));
    if (maxAgeDays !== DEFAULT_MAX_AGE_DAYS) params.set('maxAgeDays', String(maxAgeDays));
    if (maxPriceUsd !== null) params.set('maxPriceUsd', String(maxPriceUsd));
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
    maxPriceUsd,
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

  // Lock body scroll & close mobile drawer on Escape
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileDrawerOpen]);

  // Two-step superset data hook: SSR initial slice -> silent background full catalog
  const { deals, isSupersetLoaded, isFetchingSuperset, error, lastSyncedAt } =
    useDiscountedProducts(initialDeals);

  const referenceNowMs = lastSyncedAt ?? mountNowMs;

  function toggleSize(size: string) {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size],
    );
  }

  function toggleSection(key: SidebarSectionKey) {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function toggleAllSections() {
    setOpenSections((prev) => {
      const allOpen = SIDEBAR_SECTION_KEYS.every((key) => prev[key]);
      const next = {} as Record<SidebarSectionKey, boolean>;
      for (const key of SIDEBAR_SECTION_KEYS) {
        next[key] = !allOpen;
      }
      return next;
    });
  }

  function resetFilters() {
    setMinDiscount(DEFAULT_MIN_DISCOUNT);
    setMaxAgeDays(DEFAULT_MAX_AGE_DAYS);
    setMaxPriceUsd(null);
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

  // Base window (discount + age) used to populate available leagues & clubs cleanly
  const windowedDeals = useMemo(() => {
    const cutoffMs = maxAgeDays > 0 ? referenceNowMs - maxAgeDays * DAY_MS : null;
    return deals.filter((p) => {
      if (p.discountPercent < minDiscount) return false;
      if (cutoffMs !== null && new Date(p.discountFoundAt).getTime() < cutoffMs) {
        return false;
      }
      return true;
    });
  }, [deals, maxAgeDays, minDiscount, referenceNowMs]);

  const leagues = useMemo(() => {
    const set = new Set(windowedDeals.map((p) => p.leagueName));
    if (selectedLeague) set.add(selectedLeague);
    return [...set].sort();
  }, [selectedLeague, windowedDeals]);

  const clubs = useMemo(() => {
    const source = selectedLeague
      ? windowedDeals.filter((p) => p.leagueName === selectedLeague)
      : windowedDeals;
    const set = new Set(source.map((p) => p.clubName));
    if (selectedClub) set.add(selectedClub);
    return [...set].sort();
  }, [selectedClub, selectedLeague, windowedDeals]);

  const activeFilters = useMemo(() => {
    const filters: Array<{ key: string; label: string; onClear: () => void }> = [];

    if (maxPriceUsd !== null) {
      filters.push({
        key: 'maxPriceUsd',
        label: `Hasta US$${maxPriceUsd}`,
        onClear: () => setMaxPriceUsd(null),
      });
    }
    if (adultMaleShirts) {
      filters.push({
        key: 'adultMaleShirts',
        label: '👕 Camisetas adulto',
        onClear: () => setAdultMaleShirts(false),
      });
    }
    if (!hideOutOfStock) {
      filters.push({
        key: 'oos',
        label: 'Incluyendo sin stock',
        onClear: () => setHideOutOfStock(true),
      });
    }
    if (shippingFilter === 'ar') {
      filters.push({
        key: 'shipping',
        label: '✈️ Envía a AR',
        onClear: () => setShippingFilter('all'),
      });
    } else if (shippingFilter === 'local') {
      filters.push({
        key: 'shipping',
        label: '🇦🇷 Solo tiendas AR',
        onClear: () => setShippingFilter('all'),
      });
    }
    if (selectedSizes.length > 0) {
      filters.push({
        key: 'sizes',
        label: `Talle: ${selectedSizes.join(', ')}`,
        onClear: () => setSelectedSizes([]),
      });
    }
    if (minDiscount !== DEFAULT_MIN_DISCOUNT) {
      filters.push({
        key: 'minDiscount',
        label: `Min ${minDiscount}%`,
        onClear: () => setMinDiscount(DEFAULT_MIN_DISCOUNT),
      });
    }
    if (maxAgeDays !== DEFAULT_MAX_AGE_DAYS) {
      filters.push({
        key: 'maxAgeDays',
        label: maxAgeDays === 0 ? 'Todo el historial' : `Últimos ${maxAgeDays}d`,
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
        label: `"${searchQuery}"`,
        onClear: () => setSearchQuery(''),
      });
    }

    return filters;
  }, [
    adultMaleShirts,
    hideOutOfStock,
    maxAgeDays,
    maxPriceUsd,
    minDiscount,
    searchQuery,
    selectedClub,
    selectedLeague,
    selectedSizes,
    shippingFilter,
  ]);

  // 100% in-memory filtering & sorting (< 2ms)
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = windowedDeals.filter((p) => {
      if (hideOutOfStock && p.inStock === false) return false;
      if (adultMaleShirts && !p.isAdultMaleShirt) return false;
      if (maxPriceUsd !== null && (p.currentPriceUsd == null || p.currentPriceUsd > maxPriceUsd)) {
        return false;
      }
      if (shippingFilter === 'ar' && p.shipsToArgentina !== 'YES') return false;
      if (shippingFilter === 'local' && !isLocalArgentinaClub(p)) return false;

      if (selectedSizes.length > 0) {
        const sizes = p.availableSizes ?? [];
        if (sizes.length === 0) {
          if (!includeUnknownSizes) return false;
        } else if (!sizes.some((s) => selectedSizes.includes(s))) {
          return false;
        }
      }

      if (selectedLeague && p.leagueName !== selectedLeague) return false;
      if (selectedClub && p.clubName !== selectedClub) return false;

      if (q) {
        if (
          !p.name.toLowerCase().includes(q) &&
          !p.clubName.toLowerCase().includes(q) &&
          !p.leagueName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }

      return true;
    });

    return list.sort((a, b) => {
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

      return (
        new Date(b.discountFoundAt).getTime() - new Date(a.discountFoundAt).getTime() ||
        b.discountPercent - a.discountPercent
      );
    });
  }, [
    adultMaleShirts,
    hideOutOfStock,
    includeUnknownSizes,
    maxPriceUsd,
    searchQuery,
    selectedClub,
    selectedLeague,
    selectedSizes,
    shippingFilter,
    sortBy,
    windowedDeals,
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

  // Derived pagination counters reset automatically when any filter/sort/view changes
  const filterSignature = [
    minDiscount,
    maxAgeDays,
    maxPriceUsd ?? 'none',
    selectedLeague,
    selectedClub,
    searchQuery,
    adultMaleShirts,
    selectedSizes.join(','),
    includeUnknownSizes,
    shippingFilter,
    hideOutOfStock,
    sortBy,
    viewMode,
  ].join('|');

  const visibleFeedCount =
    pagination.sig === filterSignature ? pagination.feedCount : FEED_PAGE_SIZE;
  const visibleClubCount =
    pagination.sig === filterSignature ? pagination.clubCount : CLUB_PAGE_SIZE;

  const visibleFeedProducts = useMemo(
    () => filteredProducts.slice(0, visibleFeedCount),
    [filteredProducts, visibleFeedCount],
  );
  const visibleClubGroups = useMemo(
    () => groupedProducts.slice(0, visibleClubCount),
    [groupedProducts, visibleClubCount],
  );

  const remainingFeedCount = Math.max(0, filteredProducts.length - visibleFeedProducts.length);
  const remainingClubCount = Math.max(0, groupedProducts.length - visibleClubGroups.length);

  // Only show loading if the user needs data outside the SSR default slice before background prefetch completes
  const needsSuperset =
    minDiscount < DEFAULT_MIN_DISCOUNT || maxAgeDays === 0 || maxAgeDays > DEFAULT_MAX_AGE_DAYS;
  const isWaitingForSuperset =
    !isSupersetLoaded && isFetchingSuperset && (needsSuperset || deals.length === 0);

  const isFiltered = activeFilters.length > 0 || sortBy !== DEFAULT_SORT;

  const gridColsClass = desktopSidebarVisible
    ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'
    : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

  const sidebarProps = {
    activeCount: activeFilters.length,
    openSections,
    onToggleSection: toggleSection,
    onToggleAllSections: toggleAllSections,
    onReset: resetFilters,
    maxPriceUsd,
    onMaxPriceUsdChange: setMaxPriceUsd,
    adultMaleShirts,
    onAdultMaleShirtsChange: setAdultMaleShirts,
    hideOutOfStock,
    onHideOutOfStockChange: setHideOutOfStock,
    shippingFilter,
    onShippingFilterChange: setShippingFilter,
    selectedSizes,
    onToggleSize: toggleSize,
    onClearSizes: () => setSelectedSizes([]),
    includeUnknownSizes,
    onIncludeUnknownSizesChange: setIncludeUnknownSizes,
    minDiscount,
    defaultMinDiscount: DEFAULT_MIN_DISCOUNT,
    onMinDiscountChange: setMinDiscount,
    maxAgeDays,
    defaultMaxAgeDays: DEFAULT_MAX_AGE_DAYS,
    onMaxAgeDaysChange: setMaxAgeDays,
    leagues,
    clubs,
    selectedLeague,
    selectedClub,
    onLeagueChange: (league: string) => {
      setSelectedLeague(league);
      setSelectedClub('');
    },
    onClubChange: setSelectedClub,
  };

  return (
    <section aria-label="Deals explorer">
      {/* Compact Top Catalog Toolbar */}
      <div className="relative mb-5 overflow-hidden rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm dark:border-gray-700/80 dark:bg-gray-900">
        {isWaitingForSuperset && (
          <div
            role="progressbar"
            aria-label="Cargando historial completo"
            className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-gray-200 dark:bg-gray-800"
          >
            <div className="animate-indeterminate h-full w-1/3 rounded-full bg-gradient-to-r from-blue-500 via-sky-400 to-blue-500" />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Desktop Sidebar Toggle */}
          <button
            type="button"
            onClick={() => setDesktopSidebarVisible((v) => !v)}
            aria-expanded={desktopSidebarVisible}
            aria-controls="deals-desktop-sidebar"
            className="hidden h-10 shrink-0 items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-semibold text-gray-800 transition-colors hover:border-blue-500/60 lg:inline-flex dark:border-gray-700 dark:bg-gray-800/90 dark:text-gray-100"
          >
            <svg
              className="h-4 w-4 text-gray-500 dark:text-gray-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M6 12h12M10 18h4" />
            </svg>
            <span>{desktopSidebarVisible ? 'Ocultar filtros' : 'Mostrar filtros'}</span>
            {!desktopSidebarVisible && activeFilters.length > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-xs font-bold text-white">
                {activeFilters.length}
              </span>
            )}
          </button>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-expanded={mobileDrawerOpen}
            aria-controls="deals-mobile-drawer"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-semibold text-gray-800 transition-colors hover:border-blue-500/60 lg:hidden dark:border-gray-700 dark:bg-gray-800/90 dark:text-gray-100"
          >
            <svg
              className="h-4 w-4 text-gray-500 dark:text-gray-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M6 12h12M10 18h4" />
            </svg>
            <span>Filtros</span>
            {activeFilters.length > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-xs font-bold text-white">
                {activeFilters.length}
              </span>
            )}
          </button>

          {/* Search Input */}
          <div className="relative min-w-[200px] flex-1">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path strokeLinecap="round" d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              placeholder="Buscar camiseta, club o liga…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25 dark:border-gray-700 dark:bg-gray-800/90 dark:text-gray-100 dark:placeholder:text-gray-500"
            />
          </div>

          {/* Sort Select */}
          <div className="relative shrink-0">
            <select
              aria-label="Ordenar ofertas"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-10 rounded-xl border border-gray-200 bg-gray-50 pl-3 pr-8 text-xs font-semibold text-gray-800 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25 dark:border-gray-700 dark:bg-gray-800/90 dark:text-gray-100"
            >
              <option value="recent">Ordenar: Más recientes</option>
              <option value="discount">Ordenar: Mayor descuento</option>
              <option value="price">Ordenar: Menor precio (USD)</option>
            </select>
          </div>

          {/* View Mode */}
          <div
            role="group"
            aria-label="Modo de vista"
            className="inline-flex shrink-0 rounded-xl border border-gray-200 bg-gray-50 p-0.5 text-xs font-semibold dark:border-gray-700 dark:bg-gray-800/90"
          >
            <button
              type="button"
              onClick={() => setViewMode('feed')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                viewMode === 'feed'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
              }`}
            >
              Feed
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                viewMode === 'grouped'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
              }`}
            >
              Por club
            </button>
          </div>
        </div>

        {/* Active Filter Chips + Live Summary */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2.5 text-xs dark:border-gray-800">
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Filtros activos">
            {activeFilters.length === 0 ? (
              <span className="text-gray-500 dark:text-gray-400">
                Sin filtros adicionales activos
              </span>
            ) : (
              <>
                {activeFilters.map((filter) => (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={filter.onClear}
                    className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-500/20 dark:border-blue-400/40 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
                  >
                    <span>{filter.label}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-1 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  Limpiar todo
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5" aria-live="polite">
            {isWaitingForSuperset && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/40 bg-blue-500/15 px-2.5 py-0.5 text-xs font-semibold text-blue-600 dark:text-blue-200">
                <Spinner className="h-3 w-3" />
                <span>Cargando catálogo…</span>
              </span>
            )}
            <p className="font-medium text-gray-600 dark:text-gray-300">
              Mostrando{' '}
              <strong className="text-gray-900 dark:text-white">{filteredProducts.length}</strong>{' '}
              oferta{filteredProducts.length === 1 ? '' : 's'} en{' '}
              <strong className="text-gray-900 dark:text-white">{groupedProducts.length}</strong>{' '}
              club{groupedProducts.length === 1 ? '' : 'es'}
            </p>
          </div>
        </div>
      </div>

      {/* 2-Column Workspace: Sticky Left Sidebar + Content */}
      <div className="flex items-start gap-6">
        {desktopSidebarVisible && (
          <aside
            id="deals-desktop-sidebar"
            aria-label="Panel de filtros"
            className="sidebar-scroll sticky top-20 hidden max-h-[calc(100vh-6rem)] w-[288px] shrink-0 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-4 shadow-sm lg:block dark:border-gray-700/80 dark:bg-gray-900"
          >
            <DealsFilterSidebar {...sidebarProps} />
          </aside>
        )}

        {/* Right Column: Deals Feed / Grouped Clubs */}
        <div className="min-w-0 flex-1">
          {error && deals.length === 0 ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
            >
              No pudimos cargar las ofertas en este momento. Probá de nuevo en unos segundos.
            </div>
          ) : isWaitingForSuperset && filteredProducts.length === 0 ? (
            <div className="space-y-4" role="status" aria-live="polite" aria-busy="true">
              <div className="flex items-center justify-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm font-medium text-blue-700 dark:text-blue-200">
                <Spinner className="h-4 w-4" />
                <span>Cargando el catálogo completo…</span>
              </div>
              <div className={gridColsClass}>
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
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-8 text-center dark:border-gray-800 dark:bg-gray-900/60">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {maxAgeDays > 0
                  ? `No encontramos ofertas en los últimos ${maxAgeDays} días con estos filtros.`
                  : 'No hay ofertas que coincidan con tus filtros.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {maxPriceUsd !== null && (
                  <button
                    type="button"
                    onClick={() => setMaxPriceUsd(null)}
                    className="rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    Quitar límite de US${maxPriceUsd}
                  </button>
                )}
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
                    Ampliar a últimos 30 días
                  </button>
                )}
                {maxAgeDays > 0 && (
                  <button
                    type="button"
                    onClick={() => setMaxAgeDays(0)}
                    className="rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-semibold text-gray-700 hover:border-blue-400 dark:border-gray-600 dark:text-gray-200"
                  >
                    Ver todo el historial
                  </button>
                )}
                {isFiltered && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-semibold text-gray-700 hover:border-rose-400 dark:border-gray-600 dark:text-gray-200"
                  >
                    Restablecer filtros
                  </button>
                )}
              </div>
            </div>
          ) : viewMode === 'feed' ? (
            <div className="space-y-6">
              <div className={gridColsClass}>
                {visibleFeedProducts.map((product) => (
                  <DealCard
                    key={product.id}
                    product={product}
                    showClubHeader
                    selectedSizes={selectedSizes}
                  />
                ))}
              </div>

              {remainingFeedCount > 0 && (
                <div className="flex flex-col items-center gap-2 pt-2">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Mostrando {visibleFeedProducts.length} de {filteredProducts.length} ofertas
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setPagination({
                        sig: filterSignature,
                        feedCount: visibleFeedCount + FEED_PAGE_SIZE,
                        clubCount: visibleClubCount,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-xs font-semibold text-gray-800 shadow-sm transition-colors hover:border-blue-500 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-blue-500 dark:hover:text-blue-300"
                  >
                    <span>
                      Ver {Math.min(FEED_PAGE_SIZE, remainingFeedCount)} más (quedan{' '}
                      {remainingFeedCount})
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {visibleClubGroups.map((group, groupIndex) => (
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
                          {group.products.length} producto{group.products.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <h3 className="mt-2 text-xl font-semibold text-gray-900 dark:text-white">
                        {group.clubName}
                      </h3>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4 md:text-right">
                      <div>
                        <p className="text-gray-400 dark:text-gray-500">Mejor desc.</p>
                        <p className="font-semibold text-red-600 dark:text-red-400">
                          -{group.bestDiscount}%
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-400 dark:text-gray-500">Desde (USD)</p>
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {group.lowestUsdPrice != null
                            ? `US${formatPrice(group.lowestUsdPrice, 'USD')}`
                            : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-400 dark:text-gray-500">Última oferta</p>
                        <p
                          className="font-semibold text-gray-900 dark:text-white"
                          title={formatFoundDate(group.latestFoundAt)}
                        >
                          {formatRelativeAge(group.latestFoundAt)}
                        </p>
                      </div>
                      <div className="flex items-center justify-start md:justify-end">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-sm font-medium text-gray-600 transition-colors group-open:border-blue-200 group-open:text-blue-700 dark:border-gray-700 dark:text-gray-300 dark:group-open:border-blue-900 dark:group-open:text-blue-300">
                          <span className="group-open:hidden">Ver ofertas</span>
                          <span className="hidden group-open:inline">Ocultar</span>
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
                    <div className={gridColsClass}>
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

              {remainingClubCount > 0 && (
                <div className="flex flex-col items-center gap-2 pt-2">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Mostrando {visibleClubGroups.length} de {groupedProducts.length} clubes
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setPagination({
                        sig: filterSignature,
                        feedCount: visibleFeedCount,
                        clubCount: visibleClubCount + CLUB_PAGE_SIZE,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-xs font-semibold text-gray-800 shadow-sm transition-colors hover:border-blue-500 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-blue-500 dark:hover:text-blue-300"
                  >
                    <span>
                      Ver {Math.min(CLUB_PAGE_SIZE, remainingClubCount)} clubes más (quedan{' '}
                      {remainingClubCount})
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      {mobileDrawerOpen && (
        <div
          id="deals-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Filtros de ofertas"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
          className="fixed inset-0 z-[60] flex bg-black/60 backdrop-blur-xs lg:hidden"
        >
          <div className="flex h-full w-full max-w-[320px] flex-col border-r border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3.5 dark:border-gray-800">
              <span className="text-sm font-bold text-gray-900 dark:text-white">Filtros</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900 dark:border-gray-700 dark:text-gray-300 dark:hover:text-white"
              >
                ✕ Cerrar
              </button>
            </div>
            <div className="sidebar-scroll flex-1 overflow-y-auto p-4">
              <DealsFilterSidebar {...sidebarProps} />
            </div>
            <div className="border-t border-gray-200 p-3.5 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white transition-colors hover:bg-blue-500"
              >
                Ver {filteredProducts.length} oferta{filteredProducts.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
