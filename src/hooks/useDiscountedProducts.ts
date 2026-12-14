import { useCallback, useEffect, useRef, useState } from 'react';
import type { DiscountedProduct, ShippingStatus } from '../lib/deals';

export type { DiscountedProduct, ShippingStatus };

export const SUPERSET_MIN_DISCOUNT = 5;
export const SUPERSET_MAX_AGE_DAYS = 0;

const BACKGROUND_REFRESH_INTERVAL_MS = 7 * 60 * 1000; // 7 minutes
const VISIBILITY_STALE_MS = 5 * 60 * 1000; // 5 minutes

export function useDiscountedProducts(initialData: DiscountedProduct[] = []) {
  const [deals, setDeals] = useState<DiscountedProduct[]>(initialData);
  const [isSupersetLoaded, setIsSupersetLoaded] = useState(false);
  const [isFetchingSuperset, setIsFetchingSuperset] = useState(false);
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const isSupersetLoadedRef = useRef(false);
  const lastSyncedAtRef = useRef<number>(0);

  const fetchSuperset = useCallback((silent: boolean) => {
    if (inFlightRef.current && silent) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightRef.current = true;

    if (!silent && !isSupersetLoadedRef.current) {
      setIsFetchingSuperset(true);
    }
    setError('');

    const params = new URLSearchParams({
      minDiscount: String(SUPERSET_MIN_DISCOUNT),
      maxAgeDays: String(SUPERSET_MAX_AGE_DAYS),
    });

    fetch(`/api/discounts?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load deals');
        return res.json();
      })
      .then((data: DiscountedProduct[]) => {
        if (controller.signal.aborted) return;
        const now = Date.now();
        inFlightRef.current = false;
        isSupersetLoadedRef.current = true;
        lastSyncedAtRef.current = now;
        setDeals(Array.isArray(data) ? data : []);
        setIsSupersetLoaded(true);
        setIsFetchingSuperset(false);
        setLastSyncedAt(now);
      })
      .catch((e: Error) => {
        if (e.name === 'AbortError' || controller.signal.aborted) {
          inFlightRef.current = false;
          return;
        }
        inFlightRef.current = false;
        setIsFetchingSuperset(false);
        // Only surface an error if we have not yet loaded the superset
        if (!isSupersetLoadedRef.current) {
          setError(e.message);
        }
      });
  }, []);

  useEffect(() => {
    // Immediately prefetch the full superset (minDiscount=5, maxAgeDays=0) in background
    // while the UI is already interactive with SSR initialData.
    fetchSuperset(false);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchSuperset(true);
      }
    }, BACKGROUND_REFRESH_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastSyncedAtRef.current >= VISIBILITY_STALE_MS
      ) {
        fetchSuperset(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      abortRef.current?.abort();
    };
  }, [fetchSuperset]);

  const refresh = useCallback(() => {
    fetchSuperset(false);
  }, [fetchSuperset]);

  return {
    deals,
    isSupersetLoaded,
    isFetchingSuperset,
    error,
    lastSyncedAt,
    refresh,
  };
}
