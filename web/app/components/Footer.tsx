'use client';

import React from 'react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="py-10 bg-[var(--page-bg)] border-t border-[var(--rule)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 text-xs font-mono-date text-[var(--muted)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <div className="text-[var(--text)] font-bold text-sm">DAYFULE</div>
            <p className="leading-relaxed">Offline Productivity Tracker.</p>
            <p className="leading-relaxed">Built by Anuj Acharjee.</p>
          </div>

          <div className="space-y-2">
            <div className="text-[var(--text)] font-bold uppercase tracking-wider">Explore</div>
            <ul className="space-y-1.5">
              <li>
                <Link href="/#features" className="hover:text-[var(--text)] transition-colors">
                  Walkthrough
                </Link>
              </li>
              <li>
                <Link
                  href="/#interactive-demo"
                  className="hover:text-[var(--text)] transition-colors"
                >
                  Try it
                </Link>
              </li>
              <li>
                <Link href="/#architecture" className="hover:text-[var(--text)] transition-colors">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/#download" className="hover:text-[var(--text)] transition-colors">
                  Download APK
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="text-[var(--text)] font-bold uppercase tracking-wider">Legal</div>
            <ul className="space-y-1.5">
              <li>
                <Link href="/copyright" className="hover:text-[var(--text)] transition-colors">
                  Copyright &amp; License
                </Link>
              </li>
              <li>
                <a href="#top" className="hover:text-[var(--text)] transition-colors">
                  Back to top ↑
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="text-[var(--text)] font-bold uppercase tracking-wider">Connect</div>
            <ul className="space-y-1.5">
              <li>
                <a
                  href="mailto:anujacharjee37@gmail.com"
                  className="text-[var(--text)] hover:text-[var(--accent)] transition-colors font-semibold break-all"
                >
                  anujacharjee37@gmail.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[var(--rule)] pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>© 2026 Dayfule · Anuj Acharjee. All rights reserved.</div>
          <Link href="/copyright" className="hover:text-[var(--text)] transition-colors">
            View copyright terms →
          </Link>
        </div>
      </div>
    </footer>
  );
}
