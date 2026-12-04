import {
  AiAdvisorSection,
  CostImpactSection,
  FaqSection,
  FeatureShowcaseSection,
  FinalCtaSection,
  HowItWorksSection,
  LandingFooter,
  LandingHeroSection,
  LandingNavbar,
  PhilosophySection,
  ProblemSection,
  RenewalsTrialsSection,
  SimulatorShowcaseSection,
  SolutionShowcaseSection,
  ValueEngineSection,
} from '@/features/landing'

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#16171A] p-0 text-[#18191B] sm:p-4 lg:p-6">
      <div className="mx-auto max-w-[1280px] overflow-x-clip bg-[#F4F4F5] shadow-[0_32px_90px_rgba(0,0,0,0.55)] sm:rounded-[28px] sm:border sm:border-white/10">
        <LandingNavbar />
        <main>
          <LandingHeroSection />
          <ProblemSection />
          <CostImpactSection />
          <SolutionShowcaseSection />
          <HowItWorksSection />
          <FeatureShowcaseSection />
          <ValueEngineSection />
          <SimulatorShowcaseSection />
          <RenewalsTrialsSection />
          <AiAdvisorSection />
          <PhilosophySection />
          <FaqSection />
          <FinalCtaSection />
        </main>
        <LandingFooter />
      </div>
    </div>
  )
}
