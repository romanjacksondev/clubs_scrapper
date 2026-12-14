import { auth } from '@/auth';
import Link from 'next/link';
import DealsSection from '../components/DealsSection';
import { DEFAULT_MAX_AGE_DAYS, getDiscountedProducts } from '../lib/deals';

export default async function Home() {
  const session = await auth();
  const isAdmin = session?.user?.role === 'admin';
  const initialDeals = await getDiscountedProducts(30, false, DEFAULT_MAX_AGE_DAYS);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl dark:text-white">
          Clubs Scrapper
        </h1>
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
