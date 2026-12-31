import type { Metadata } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import './globals.css';
import { DemoProvider } from './state/demoStore';
import { WebThemeProvider } from './state/webTheme';
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from './site';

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
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: '%s | Dayfule',
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'Dayfule',
    'daily planner',
    'offline habit tracker',
    'Android productivity app',
    'year progress tracker',
    'wake up alarm',
  ],
  authors: [{ name: 'Anuj Acharjee' }],
  creator: 'Anuj Acharjee',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'Dayfule',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: '/icon.png', width: 1024, height: 1024, alt: 'Dayfule app icon' }],
  },
  twitter: {
    card: 'summary',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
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
        <Script id="google-tag-manager-init" strategy="beforeInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }
gtag('js', new Date());`}
        </Script>
        <Script src="https://www.googletagmanager.com/gtm.js?id=GTM-M3P23XZD" strategy="afterInteractive" />
        <WebThemeProvider>
          <DemoProvider>{children}</DemoProvider>
        </WebThemeProvider>
      </body>
    </html>
  );
}
