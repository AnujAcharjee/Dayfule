'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ArrowDownToLine, Menu, Moon, Sun, X } from 'lucide-react';
import { useWebTheme } from '../state/webTheme';
import { ApkDownloadButton } from './ApkDownloadButton';

const NAV_LINKS = [
  { href: '#features', label: 'Walkthrough' },
  { href: '#interactive-demo', label: 'Try it' },
  { href: '#architecture', label: 'Privacy' },
  { href: '#download', label: 'Download' },
];

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, toggleTheme } = useWebTheme();

  return (
    <header className="sticky top-0 z-50 bg-[var(--page-bg)] border-b border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-12 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
        <a href="#top" className="flex items-center gap-2 sm:gap-3 touch-target shrink-0">
          <Image
            src="/icon.png"
            alt="Dayfule"
            width={34}
            height={34}
            className="w-7 h-7 sm:w-[34px] sm:h-[34px] rounded-xl border border-[var(--rule)]"
          />
          <span className="font-display text-xl sm:text-2xl tracking-tight bg-gradient-to-r from-[#FFA000] via-[#FF6D00] to-[#E65100] bg-clip-text text-transparent">
            Dayfule
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-semibold text-[var(--muted)]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-[var(--text)] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg border border-[var(--rule)] inline-flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface)] transition-colors shadow-sm"
          >
            {theme === 'dark' ? <Sun size={14} className="sm:w-4 sm:h-4" /> : <Moon size={14} className="sm:w-4 sm:h-4" />}
          </button>

          <ApkDownloadButton
            className="h-8 px-2.5 sm:h-10 sm:px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-[11px] sm:text-sm inline-flex items-center gap-1 sm:gap-1.5 hover:opacity-90 transition-opacity shadow-sm whitespace-nowrap"
          >
            <ArrowDownToLine size={13} className="shrink-0 sm:w-3.5 sm:h-3.5" />
            <span className="sm:hidden">Get APK</span>
            <span className="hidden sm:inline">Download APK</span>
          </ApkDownloadButton>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden h-8 w-8 rounded-lg border border-[var(--rule)] inline-flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface)] transition-colors shadow-sm"
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {/* Accessible Mobile Menu */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[var(--rule)] bg-[var(--page-bg)] px-4 py-3 flex flex-col divide-y divide-[var(--rule)]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="touch-target py-3 text-sm font-semibold text-[var(--text)] flex items-center justify-between"
            >
              <span>{link.label}</span>
              <span className="text-[var(--muted)]">→</span>
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
