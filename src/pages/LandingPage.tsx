import { ClosingSection } from '@/features/landing/components/ClosingSection'
import { DifferentiatorSection } from '@/features/landing/components/DifferentiatorSection'
import { FeaturesBentoSection } from '@/features/landing/components/FeaturesBentoSection'
import { HowAndFaqSection } from '@/features/landing/components/HowAndFaqSection'
import { LandingHeroSection } from '@/features/landing/components/LandingHeroSection'
import { LandingNavbar } from '@/features/landing/components/LandingNavbar'
import { ProblemSolutionSection } from '@/features/landing/components/ProblemSolutionSection'
import { TechnologyMarquee } from '@/features/landing/components/TechnologyMarquee'

export function LandingPage() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#08080B] text-[#F4F4F7]">
      <LandingNavbar />
      <main className="w-full animate-page-enter">
        {/* Section 1 — Studio Hero + Overlapping Tablet Mockup */}
        <LandingHeroSection />
        {/* Technology Stack Infinite Marquee */}
        <TechnologyMarquee />
        {/* Section 2 — The Problem + The Solution */}
        <ProblemSolutionSection />
        {/* Section 3 — Everything You Need, In One Place */}
        <FeaturesBentoSection />
        {/* Section 4 — What Makes Subpilot Different? */}
        <DifferentiatorSection />
        {/* Section 5 — How It Works + FAQ */}
        <HowAndFaqSection />
        {/* Section 6 — Final CTA + Footer */}
        <ClosingSection />
      </main>
    </div>
  )
}
