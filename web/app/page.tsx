import React from 'react';
import { Navbar } from './components/Navbar';
import { HeroMidnightSection } from './components/HeroMidnightSection';
import { FirstWeekSection } from './components/FirstWeekSection';
import { ProductRevealSection } from './components/ProductRevealSection';
import { FeatureWalkthrough } from './components/FeatureWalkthrough';
import { InteractiveSandbox } from './components/InteractiveSandbox';
import { ArchitectureHighlights } from './components/ArchitectureHighlights';
import { YearEndSection } from './components/YearEndSection';
import { DownloadSection } from './components/DownloadSection';
import { Footer } from './components/Footer';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--page-bg)] text-[var(--text)]">
      <Navbar />

      <main className="flex-1 flex flex-col">
        <HeroMidnightSection />
        <FirstWeekSection />
        <ProductRevealSection />
        <FeatureWalkthrough />
        <InteractiveSandbox />
        <ArchitectureHighlights />
        <YearEndSection />
        <DownloadSection />
      </main>

      <Footer />
    </div>
  );
}
