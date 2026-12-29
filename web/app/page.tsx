import React from 'react';
import { Navbar } from './components/Navbar';
import { HeroMidnightSection } from './components/HeroMidnightSection';
import { ProductRevealSection } from './components/ProductRevealSection';
import { FeatureWalkthrough } from './components/FeatureWalkthrough';
import { InteractiveSandbox } from './components/InteractiveSandbox';
import { ArchitectureHighlights } from './components/ArchitectureHighlights';
import { DownloadSection } from './components/DownloadSection';
import { Footer } from './components/Footer';
import { SITE_DESCRIPTION, SITE_URL } from './site';

const applicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Dayfule',
  description: SITE_DESCRIPTION,
  url: SITE_URL,
  image: `${SITE_URL}/icon.png`,
  operatingSystem: 'Android',
  applicationCategory: 'ProductivityApplication',
  offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
  author: { '@type': 'Person', name: 'Anuj Acharjee' },
};

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--page-bg)] text-[var(--text)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(applicationSchema).replace(/</g, '\\u003c'),
        }}
      />
      <Navbar />

      <main className="flex-1 flex flex-col">
        <HeroMidnightSection />
        <ProductRevealSection />
        <FeatureWalkthrough />
        <InteractiveSandbox />
        <ArchitectureHighlights />
        <DownloadSection />
      </main>

      <Footer />
    </div>
  );
}
