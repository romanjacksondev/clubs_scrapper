import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How Clubs Scrapper handles account, browsing, and scraping data.',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-10 text-gray-700 dark:text-gray-300">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400">
          Legal
        </p>
        <h1 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white">Privacy Policy</h1>
        <p className="mt-4 text-sm leading-7">
          Clubs Scrapper collects limited information necessary to provide the experience of
          browsing and tracking football merchandise deals. This includes account details used for
          sign-in and basic usage information needed to keep the platform secure.
        </p>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">What we collect</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-sm leading-7">
          <li>Account credentials used for authentication.</li>
          <li>Product and price data gathered from public store pages.</li>
          <li>Basic technical information needed to operate the site securely.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">How we use it</h2>
        <p className="mt-3 text-sm leading-7">
          We use this information to display deals, keep product history available, and maintain the
          integrity of the scraper and account access.
        </p>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Contact</h2>
        <p className="mt-3 text-sm leading-7">
          If you have questions about privacy, please contact the site owner through the available
          contact channel on the hosting platform.
        </p>
      </section>
    </div>
  );
}
