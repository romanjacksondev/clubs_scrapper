import { useCallback, useEffect, useState } from 'react';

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
  initialData: DiscountedProduct[] = [],
) {
  const [discountedProducts, setDiscountedProducts] = useState<DiscountedProduct[]>(initialData);
  const [loading, setLoading] = useState(initialData.length === 0);
  const [error, setError] = useState('');

  const refresh = useCallback(() => {
    if (initialData.length === 0) {
      setLoading(true);
    }
    setError('');
    const url = `/api/discounts?minDiscount=${minDiscount}${adultMaleShirts ? '&adultMaleShirts=true' : ''}`;
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load deals');
        return res.json();
      })
      .then((data) => {
        setDiscountedProducts(data);
        setLoading(false);
      })
      .catch((e: Error) => {
        setError(e.message);
        setLoading(false);
      });
  }, [initialData.length, minDiscount, adultMaleShirts]);

  useEffect(() => {
    setDiscountedProducts(initialData);
    setLoading(initialData.length === 0);
    setError('');
  }, [initialData]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { discountedProducts, loading, error, refresh };
}
