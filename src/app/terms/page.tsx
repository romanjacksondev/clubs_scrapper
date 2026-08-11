import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms',
  description: 'Terms of use for Clubs Scrapper.',
};

export default function TermsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-10 text-gray-700 dark:text-gray-300">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400">
          Legal
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Terms</h1>
        <p className="mt-4 text-sm leading-7">
          By using Clubs Scrapper, you agree to use the site responsibly and respect the rights of
          the stores and services whose products are being tracked.
        </p>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Use of the service</h2>
        <p className="mt-3 text-sm leading-7">
          This platform is intended for informational purposes and helps users discover discounts
          and price changes. Prices and availability can change at any time.
        </p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Limitations</h2>
        <p className="mt-3 text-sm leading-7">
          We do not guarantee that prices, stock, or availability are always current, and users
          should verify the final offer on the retailer&apos;s website before purchasing.
        </p>
      </section>
    </div>
  );
}
