'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { type DiscountedProduct, useDiscountedProducts } from '../hooks/useDiscountedProducts';
import { formatPrice } from '../lib/formatPrice';

interface DealsSectionProps {
  initialDeals?: DiscountedProduct[];
}

type ProductGroup = {
  key: string;
  clubName: string;
  leagueName: string;
  products: DiscountedProduct[];
  bestDiscount: number;
  lowestUsdPrice: number | null;
  latestFoundAt: string;
};

type SortKey = 'recent' | 'discount' | 'price';
type ViewMode = 'feed' | 'grouped';

const AGE_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 7, label: '7d' },
  { value: 14, label: '14d' },
  { value: 30, label: '30d' },
  { value: 0, label: 'All' },
];

const DEFAULT_MIN_DISCOUNT = 30;
const DEFAULT_MAX_AGE_DAYS = 7;
const DEFAULT_SORT: SortKey = 'recent';
const DEFAULT_VIEW: ViewMode = 'feed';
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

function DealCard({
  product,
  showClubHeader,
}: {
  product: DiscountedProduct;
  showClubHeader: boolean;
}) {
  const fresh = isNewDeal(product.discountFoundAt);

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition-colors hover:border-blue-300 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-blue-800">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="h-24 w-full shrink-0 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 sm:h-24 sm:w-24 dark:border-gray-700 dark:bg-gray-800">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
              <span className="text-base">📦</span>
              <span>No image</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          {showClubHeader && (
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                {product.leagueName}
              </span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                {product.clubName}
              </span>
            </div>
          )}

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-base font-semibold leading-snug text-gray-900 dark:text-white">
                {product.name}
              </h4>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                {fresh && (
                  <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 font-bold uppercase tracking-wide text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    New
                  </span>
                )}
                <span title={`Found ${formatFoundDate(product.discountFoundAt)}`}>
                  {formatRelativeAge(product.discountFoundAt)} ·{' '}
                  {formatFoundDate(product.discountFoundAt)}
                </span>
              </div>
            </div>
            <span className="inline-flex shrink-0 rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
              -{product.discountPercent}%
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-gray-400 dark:text-gray-500">Was</p>
              <p className="line-through text-gray-500 dark:text-gray-400">
                {formatPrice(product.previousPrice, product.currency)}
              </p>
            </div>
            <div>
              <p className="text-gray-400 dark:text-gray-500">Now</p>
              <p className="font-semibold text-green-700 dark:text-green-400">
                {formatPrice(product.currentPrice, product.currency)}
              </p>
            </div>
            <div>
              <p className="text-gray-400 dark:text-gray-500">~USD</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {product.currentPriceUsd != null ? formatPrice(product.currentPriceUsd, 'USD') : '—'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex gap-3">
            <a
              href={product.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
            >
              View product
            </a>
            <Link
              href={`/products/${product.id}/history`}
              className="inline-flex items-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 transition-colors hover:border-purple-400 hover:text-purple-600 dark:border-gray-600 dark:text-gray-200 dark:hover:border-purple-500 dark:hover:text-purple-300"
            >
              History
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function DealsSection({ initialDeals = [] }: DealsSectionProps) {
  const router = useRouter();

  const [minDiscount, setMinDiscount] = useState(DEFAULT_MIN_DISCOUNT);
  const [debouncedDiscount, setDebouncedDiscount] = useState(DEFAULT_MIN_DISCOUNT);
  const [maxAgeDays, setMaxAgeDays] = useState(DEFAULT_MAX_AGE_DAYS);
  const [selectedLeague, setSelectedLeague] = useState('');
  const [selectedClub, setSelectedClub] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [adultMaleShirts, setAdultMaleShirts] = useState(false);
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
    if (sortBy !== DEFAULT_SORT) params.set('sortBy', sortBy);
    if (viewMode !== DEFAULT_VIEW) params.set('view', viewMode);

    const query = params.toString();
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    router.replace(nextUrl, { scroll: false });
  }, [
    adultMaleShirts,
    maxAgeDays,
    minDiscount,
    router,
    searchQuery,
    selectedClub,
    selectedLeague,
    sortBy,
    viewMode,
  ]);

  function resetFilters() {
    setMinDiscount(DEFAULT_MIN_DISCOUNT);
    setMaxAgeDays(DEFAULT_MAX_AGE_DAYS);
    setSelectedLeague('');
    setSelectedClub('');
    setSearchQuery('');
    setAdultMaleShirts(false);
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

    return filters;
  }, [adultMaleShirts, maxAgeDays, minDiscount, searchQuery, selectedClub, selectedLeague]);

  const filteredProducts = useMemo(() => {
    let list = selectedLeague
      ? discountedProducts.filter((p) => p.leagueName === selectedLeague)
      : discountedProducts;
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
  }, [discountedProducts, searchQuery, selectedClub, selectedLeague, sortBy]);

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
    'h-11 w-full rounded-xl border border-slate-600/70 bg-slate-800/90 pl-10 pr-8 text-sm text-slate-100 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500';

  const isFiltered = activeFilters.length > 0 || sortBy !== DEFAULT_SORT;

  return (
    <section aria-label="Deals explorer">
      <div className="mb-6">
        <div className="rounded-2xl border border-slate-700/70 bg-gradient-to-br from-slate-900/95 via-slate-900 to-slate-950 p-5 shadow-[0_10px_40px_rgba(2,6,23,0.45)] space-y-4">
          {/* Header row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                Filters
              </p>
              {(loading || minDiscount !== debouncedDiscount) && (
                <span className="text-xs font-medium text-blue-300">Updating…</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* View mode segmented toggle */}
              <div
                role="group"
                aria-label="View mode"
                className="inline-flex rounded-xl border border-slate-700 bg-slate-800/80 p-0.5 text-xs font-semibold"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('feed')}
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
                  onClick={() => setViewMode('grouped')}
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
                  onClick={resetFilters}
                  className="rounded-xl border border-rose-400/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-300 hover:bg-rose-900/40"
                >
                  ✕ Reset
                </button>
              )}
            </div>
          </div>

          {/* Row 1: Min discount slider + Freshness pills */}
          <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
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
                <span className="w-16 text-right text-3xl font-bold leading-none text-blue-400">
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
                    className={`rounded-lg px-3 py-1.5 transition-colors ${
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

          {/* Row 2: 3 spacious selects (never truncated) */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                🏆
              </span>
              <select
                aria-label="Filter by league"
                value={selectedLeague}
                onChange={(e) => {
                  setSelectedLeague(e.target.value);
                  setSelectedClub('');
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
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                🛡️
              </span>
              <select
                aria-label="Filter by club"
                value={selectedClub}
                onChange={(e) => setSelectedClub(e.target.value)}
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
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                📊
              </span>
              <select
                aria-label="Sort deals"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className={selectClass}
              >
                <option value="recent">Most recent</option>
                <option value="discount">Best discounts</option>
                <option value="price">Lowest price (USD)</option>
              </select>
            </div>
          </div>

          {/* Row 3: Search + Men's shirts toggle */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                🔎
              </span>
              <input
                type="search"
                placeholder="Search product, club or league…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-600/70 bg-slate-800/90 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setAdultMaleShirts((v) => !v)}
              className={`h-11 shrink-0 rounded-xl border px-4 text-sm font-semibold transition-all ${
                adultMaleShirts
                  ? 'border-blue-400 bg-blue-500/20 text-blue-100 shadow-[0_0_0_1px_rgba(96,165,250,0.35)]'
                  : 'border-slate-600/70 bg-slate-800/90 text-slate-100 hover:border-blue-500/60'
              }`}
            >
              👕 Men&apos;s shirts
            </button>
          </div>

          {/* Active filter chips + live result summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-400">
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
            </div>
            <p className="font-medium text-slate-300">
              Showing <span className="text-white">{filteredProducts.length}</span> deal
              {filteredProducts.length === 1 ? '' : 's'} across{' '}
              <span className="text-white">{groupedProducts.length}</span> club
              {groupedProducts.length === 1 ? '' : 's'}
            </p>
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
      ) : loading && discountedProducts.length === 0 ? (
        <div className="grid gap-4 lg:grid-cols-2" role="status" aria-live="polite" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex gap-4">
                <div className="h-24 w-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
                <div className="flex-1 space-y-3">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center dark:border-gray-800 dark:bg-gray-900/60">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {maxAgeDays > 0
              ? `No deals found in the last ${maxAgeDays} days matching your filters.`
              : 'No deals match your filters.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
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
      ) : viewMode === 'feed' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredProducts.map((product) => (
            <DealCard key={product.id} product={product} showClubHeader />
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
                <div className="grid gap-4 lg:grid-cols-2">
                  {group.products.map((product) => (
                    <DealCard key={product.id} product={product} showClubHeader={false} />
                  ))}
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
