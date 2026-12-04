import {
  ClosingSection,
  DifferentiatorSection,
  FeaturesBentoSection,
  HowAndFaqSection,
  LandingHeroSection,
  LandingNavbar,
  ProblemSolutionSection,
  TechnologyMarquee,
} from '@/features/landing'

export function LandingPage() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F4F4F5] text-[#18191B]">
      {/* Section 1 — Navigation + Hero */}
      <LandingNavbar />
      <main className="w-full animate-page-enter">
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
