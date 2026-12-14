import { auth } from '@/auth';
import Link from 'next/link';
import DealsSection from '../components/DealsSection';
import { DEFAULT_MAX_AGE_DAYS, getDiscountedProducts } from '../lib/deals';

export default async function Home() {
  const session = await auth();
  const isAdmin = session?.user?.role === 'admin';
  const initialDeals = await getDiscountedProducts(30, false, DEFAULT_MAX_AGE_DAYS);

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 w-full">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white">Clubs Scrapper</h1>
        {isAdmin && (
          <Link
            href="/scrape"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Scrape Products
          </Link>
        )}
      </div>
      <DealsSection initialDeals={initialDeals} />
    </div>
  );
}
