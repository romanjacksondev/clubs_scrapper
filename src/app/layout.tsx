import { Analytics } from '@vercel/analytics/next';
import type { Metadata } from 'next';
import AuthProvider from '../components/AuthProvider';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://clubs-scrapper.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Clubs Scrapper',
    template: '%s | Clubs Scrapper',
  },
  description:
    'Track football club merchandise deals, compare discounts, and explore the latest price drops from official stores.',
  keywords: ['football deals', 'club merch', 'discount tracker', 'football shirts'],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Clubs Scrapper',
    description:
      'Track football club merchandise deals, compare discounts, and explore the latest price drops from official stores.',
    url: '/',
    siteName: 'Clubs Scrapper',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Clubs Scrapper',
    description:
      'Track football club merchandise deals, compare discounts, and explore the latest price drops from official stores.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-white dark:bg-gray-900 min-h-screen flex flex-col font-sans">
        <AuthProvider>
          <div className="sticky top-0 z-50">
            <Navbar />
          </div>
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
