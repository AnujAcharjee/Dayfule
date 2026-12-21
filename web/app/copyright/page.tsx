import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';

export const metadata: Metadata = {
  title: 'Copyright & License',
  description: 'Copyright, personal-use license, and privacy information for the Dayfule Android app.',
  alternates: { canonical: '/copyright' },
  openGraph: {
    title: 'Dayfule Copyright & License',
    description: 'Copyright, personal-use license, and privacy information for Dayfule.',
    url: '/copyright',
    siteName: 'Dayfule',
    images: [{ url: '/icon.png', width: 1024, height: 1024, alt: 'Dayfule app icon' }],
  },
  twitter: {
    card: 'summary',
    title: 'Dayfule Copyright & License',
    description: 'Copyright, personal-use license, and privacy information for Dayfule.',
    images: ['/icon.png'],
  },
};

export default function CopyrightPage() {
  return (
    <div id="top" className="min-h-screen flex flex-col bg-[var(--page-bg)] text-[var(--text)]">
      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 space-y-8">
        <div className="space-y-3 border-b border-[var(--rule)] pb-6">
          <div className="font-mono-date text-xs text-[var(--accent)] font-bold">
            Copyright &amp; License
          </div>
          <h1 className="font-display text-4xl sm:text-5xl uppercase leading-[0.95]">
            Dayfule Copyright Notice
          </h1>
          <p className="text-sm font-mono-date text-[var(--muted)]">
            © 2026 Anuj Acharjee. All rights reserved.
          </p>
        </div>

        <div className="space-y-5 text-sm sm:text-base text-[var(--muted)] leading-relaxed">
          <p>
            Dayfule is free to download and use for personal, non-commercial planning on your Android
            device.
          </p>
          <p>
            All rights to the Dayfule name, brand, application design, source code, and distribution
            belong to the creator, <strong className="text-[var(--text)]">Anuj Acharjee</strong>.
            You may not redistribute, repackage, or sell the app or its code as your own product
            without permission.
          </p>
          <p>
            Dayfule runs 100% offline on your device and does not collect, transmit, or store
            personal data on external servers.
          </p>
          <p>
            For questions or permissions, contact{' '}
            <a
              href="mailto:anujacharjee37@gmail.com"
              className="text-[var(--text)] underline underline-offset-4 hover:text-[var(--accent)]"
            >
              anujacharjee37@gmail.com
            </a>
            .
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="touch-target px-4 rounded-lg border border-[var(--rule)] text-xs font-mono-date font-bold inline-flex items-center hover:border-[var(--text)] transition-colors"
          >
            ← Back to home
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
