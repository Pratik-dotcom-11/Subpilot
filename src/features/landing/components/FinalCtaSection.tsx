import { Link } from 'react-router-dom'
import { ROUTES } from '@/lib/constants'
import { scrollToSection } from '../utils/scroll'
import { MotionSection } from './MotionSection'

export function FinalCtaSection() {
  return (
    <MotionSection className="border-t border-black/[0.06] bg-[#F4F4F5] px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-[1160px] rounded-[26px] border border-black/10 bg-white px-6 py-16 text-center shadow-[0_24px_60px_rgba(0,0,0,0.06)] sm:px-12 sm:py-20">
        <span className="inline-flex items-center rounded-full border border-[#FF6B1A]/25 bg-[#FF6B1A]/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF6B1A]">
          Start With Clarity
        </span>
        <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-black leading-[0.98] tracking-[-0.04em] text-[#18191B] sm:text-5xl lg:text-6xl">
          Make every subscription <span className="text-[#FF6B1A]">count.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#52525B] sm:text-base">
          Bring your recurring expenses into focus and take control of what you pay for.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <Link
            to={`${ROUTES.auth}?mode=signup`}
            className="group inline-flex rounded-[18px] bg-gradient-to-b from-[#E4E4E7] to-[#D4D4D8] p-[3px] shadow-[0_14px_30px_rgba(24,25,27,0.18)] transition-transform active:scale-[0.98]"
          >
            <span className="relative inline-flex h-12 items-center justify-center overflow-hidden rounded-[15px] bg-[#18191B] px-9 text-sm font-semibold text-white transition-colors group-hover:bg-[#242529]">
              <span>Get Started with Subpilot</span>
              <span
                aria-hidden="true"
                className="absolute right-2 top-2 h-5 w-5 rounded-[3px] bg-[#FF6B1A] transition-transform group-hover:scale-110"
                style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
              />
            </span>
          </Link>

          <button
            type="button"
            onClick={() => scrollToSection('solution')}
            className="inline-flex h-[54px] items-center justify-center rounded-[16px] border border-black/12 bg-white px-6 text-sm font-semibold text-[#18191B] transition-colors hover:bg-zinc-50 active:scale-[0.98]"
          >
            Explore the Product
          </button>
        </div>
      </div>
    </MotionSection>
  )
}

