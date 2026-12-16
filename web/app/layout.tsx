import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { DemoProvider } from './state/demoStore';
import { WebThemeProvider } from './state/webTheme';

const barlowCondensed = localFont({
  src: '../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2',
  weight: '800',
  style: 'normal',
  variable: '--font-display',
  preload: true,
  display: 'swap',
});

const manrope = localFont({
  src: [
    { path: '../node_modules/@fontsource/manrope/files/manrope-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/@fontsource/manrope/files/manrope-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../node_modules/@fontsource/manrope/files/manrope-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../node_modules/@fontsource/manrope/files/manrope-latin-700-normal.woff2', weight: '700', style: 'normal' },
    { path: '../node_modules/@fontsource/manrope/files/manrope-latin-800-normal.woff2', weight: '800', style: 'normal' },
  ],
  variable: '--font-sans',
  preload: false,
  display: 'swap',
});

const instrumentSerifItalic = localFont({
  src: '../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2',
  weight: '400',
  style: 'italic',
  variable: '--font-serif-italic',
  preload: false,
  display: 'swap',
});

const ibmPlexMono = localFont({
  src: [
    { path: '../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-mono',
  preload: false,
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://dayfule.anujacharjee.com'),
  title: 'Dayfule | What Happens on January 8th?',
  description:
    'Plan your days, track your progress across the year, and keep your data on your phone. Offline Android daily planner & wake-up alarm.',
  keywords: [
    'Dayfule',
    'daily planner',
    'offline habit tracker',
    'Android productivity app',
    'year progress tracker',
    'wake up alarm math',
  ],
  authors: [{ name: 'Anuj Acharjee', url: 'https://dayfule.anujacharjee.com' }],
  creator: 'Anuj Acharjee',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/icon.png',
    apple: '/icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://dayfule.anujacharjee.com',
    siteName: 'Dayfule',
    title: 'Dayfule | Daily Planner & Year Progress',
    description:
      'Plan your days, track your progress across the year, and keep your data on your phone.',
    images: ['/icon.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Dayfule | Daily Planner & Year Progress',
    description:
      'Plan your days, track your progress across the year, and keep your data on your phone.',
    images: ['/icon.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`dark ${barlowCondensed.variable} ${manrope.variable} ${instrumentSerifItalic.variable} ${ibmPlexMono.variable} antialiased`}
    >
      <body className="min-h-screen flex flex-col bg-[var(--page-bg)] text-[var(--text)] font-sans selection:bg-[var(--accent)] selection:text-[var(--accent-fg)]">
        <WebThemeProvider>
          <DemoProvider>{children}</DemoProvider>
        </WebThemeProvider>
      </body>
    </html>
  );
}
