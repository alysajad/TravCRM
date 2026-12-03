import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { site } from '../lib/content';

const display = localFont({ src: '../node_modules/@fontsource-variable/aleo/files/aleo-latin-wght-normal.woff2', variable: '--font-display', display: 'swap', weight: '100 900' });
const body = localFont({ src: '../node_modules/@fontsource-variable/host-grotesk/files/host-grotesk-latin-wght-normal.woff2', variable: '--font-body', display: 'swap', weight: '300 800' });
const mono = localFont({ src: '../node_modules/@fontsource-variable/azeret-mono/files/azeret-mono-latin-wght-normal.woff2', variable: '--font-mono', display: 'swap', weight: '100 900' });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: 'TravCRM: CRM software for travel companies',
  description: 'Bring travel enquiries, quotations, bookings, supplier operations, and your customer trip portal together. Get to know TravCRM and request a demo.',
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'en_IN', siteName: 'TravCRM', title: 'CRM software built for travel companies.', description: site.heroDescription, images: [{ url: '/opengraph-image', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image' },
  robots: process.env.SITE_INDEXABLE === 'true' && process.env.VERCEL_ENV !== 'preview' ? { index: true, follow: true } : { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}><body>{children}</body></html>;
}
