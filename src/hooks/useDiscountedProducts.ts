import { useCallback, useEffect, useRef, useState } from 'react';

export interface DiscountedProduct {
  id: number;
  name: string;
  currentPrice: number;
  previousPrice: number;
  discountPercent: number;
  currency: string;
  productUrl: string;
  imageUrl: string | null;
  clubName: string;
  leagueName: string;
  currentPriceUsd: number | null;
  previousPriceUsd: number | null;
  discountFoundAt: string;
}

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

  const refresh = useCallback(() => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({
      minDiscount: String(minDiscount),
      maxAgeDays: String(maxAgeDays),
    });
    if (adultMaleShirts) params.set('adultMaleShirts', 'true');

    fetch(`/api/discounts?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load deals');
        return res.json();
      })
      .then((data: DiscountedProduct[]) => {
        setDiscountedProducts(data);
        setLoading(false);
      })
      .catch((e: Error) => {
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
  }, [refresh, minDiscount, adultMaleShirts, maxAgeDays, initialData.length]);

  return { discountedProducts, loading, error, refresh };
}
