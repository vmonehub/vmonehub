import { useState, useEffect, useCallback, useMemo } from 'react';
import { useShop } from '@/context/ShopContext';
import { normalizeGstRates, resolveDefaultGstRate } from '@/utils/gstRates';

export interface Product {
  id: string;
  name: string;
  description: string;
  sku: string;
  hsn: string;
  unit: string;
  price: number;
  stock: number;
  taxRate: number;
  defaultDiscountType: 'PERCENT' | 'AMOUNT' | 'NONE';
  defaultDiscountValue: number;
}

export function useProducts() {
  const { shopDetails } = useShop();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';
  const getToken = () => localStorage.getItem('token');

  const configuredGstRates = useMemo(
    () => normalizeGstRates(shopDetails.gstRates),
    [shopDetails.gstRates],
  );

  const defaultGstRate = useMemo(
    () => resolveDefaultGstRate(configuredGstRates, shopDetails.defaultGstRate),
    [configuredGstRates, shopDetails.defaultGstRate],
  );

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getToken();
      const res = await fetch(`${API_URL}/items`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Failed to fetch products');

      const data = await res.json();
      const mapped: Product[] = Array.isArray(data)
        ? data.map((i: any) => ({
            id: i.id,
            name: i.name,
            description: String(i.description || '').trim(),
            sku: i.sku || '',
            hsn: i.hsnCode || i.hsn || '',
            unit: i.unit || 'PCS',
            price: Number(i.price || 0),
            stock: Number(i.stock || 0),
            taxRate: Number(i.taxRate ?? i.gstRate ?? defaultGstRate),
            defaultDiscountType: (['PERCENT', 'AMOUNT'].includes(
              String(i.defaultDiscountType || '').toUpperCase(),
            )
              ? String(i.defaultDiscountType).toUpperCase()
              : 'NONE') as 'PERCENT' | 'AMOUNT' | 'NONE',
            defaultDiscountValue: Number(i.defaultDiscountValue || 0),
          }))
        : [];

      setProducts(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [API_URL, defaultGstRate]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const refreshProducts = useCallback(() => {
    fetchProducts();
  }, [fetchProducts]);

  return {
    products,
    loading,
    error,
    refreshProducts,
    defaultGstRate,
  };
}
