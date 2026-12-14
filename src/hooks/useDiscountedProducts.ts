import { useCallback, useEffect, useRef, useState } from 'react';
import type { DiscountedProduct, ShippingStatus } from '../lib/deals';

export type { DiscountedProduct, ShippingStatus };

export function useDiscountedProducts(
  minDiscount = 30,
  adultMaleShirts = false,
  maxAgeDays = 7,
  initialData: DiscountedProduct[] = [],
) {
  const [discountedProducts, setDiscountedProducts] = useState<DiscountedProduct[]>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const isInitialDefaultMount = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    const params = new URLSearchParams({
      minDiscount: String(minDiscount),
      maxAgeDays: String(maxAgeDays),
    });
    if (adultMaleShirts) params.set('adultMaleShirts', 'true');

    fetch(`/api/discounts?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load deals');
        return res.json();
      })
      .then((data: DiscountedProduct[]) => {
        if (controller.signal.aborted) return;
        setDiscountedProducts(data);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (e.name === 'AbortError' || controller.signal.aborted) return;
        setError(e.message);
        setLoading(false);
      });
  }, [minDiscount, adultMaleShirts, maxAgeDays]);

  useEffect(() => {
    // Skip the redundant initial fetch when SSR already provided data for the default filters.
    if (isInitialDefaultMount.current) {
      isInitialDefaultMount.current = false;
      if (minDiscount === 30 && !adultMaleShirts && maxAgeDays === 7 && initialData.length > 0) {
        return;
      }
    }
    refresh();
    return () => {
      abortRef.current?.abort();
    };
  }, [refresh, minDiscount, adultMaleShirts, maxAgeDays, initialData.length]);

  return { discountedProducts, loading, error, refresh };
}
