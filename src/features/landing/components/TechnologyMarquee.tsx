import type { ComponentType } from 'react'
import { MarqueeTrack } from '@/animations'
import { cn } from '@/lib/utils'
import {
  GitHubIcon,
  GoogleAntigravityIcon,
  MotionIcon,
  ReactIcon,
  SupabaseIcon,
  TailwindCssIcon,
  TypeScriptIcon,
  VercelIcon,
  ViteIcon,
  VSCodeIcon,
  type BrandIconProps,
} from './TechBrandIcons'

interface TechnologyItem {
  name: string
  category: string
  Icon: ComponentType<BrandIconProps>
}

const TECHNOLOGY_STACK: readonly TechnologyItem[] = [
  { name: 'Google Antigravity', category: 'Dev Tool', Icon: GoogleAntigravityIcon },
  { name: 'GitHub', category: 'Source Control', Icon: GitHubIcon },
  { name: 'Visual Studio Code', category: 'IDE', Icon: VSCodeIcon },
  { name: 'Supabase', category: 'Auth & Postgres', Icon: SupabaseIcon },
  { name: 'Vercel', category: 'Hosting', Icon: VercelIcon },
  { name: 'React', category: 'Frontend', Icon: ReactIcon },
  { name: 'TypeScript', category: 'Type Safety', Icon: TypeScriptIcon },
  { name: 'Tailwind CSS', category: 'Styling', Icon: TailwindCssIcon },
  { name: 'Vite', category: 'Build Tool', Icon: ViteIcon },
  { name: 'Motion', category: 'Animation', Icon: MotionIcon },
] as const

interface TechnologyMarqueeProps {
  speedSeconds?: number
  direction?: 'left' | 'right'
  pauseOnHover?: boolean
  className?: string
}

export function TechnologyMarquee({
  speedSeconds = 36,
  direction = 'left',
  pauseOnHover = true,
  className,
}: TechnologyMarqueeProps) {
  return (
    <section
      aria-label="Technology stack used to build Subpilot"
      className={cn('border-t border-white/[0.06] py-10 sm:py-12', className)}
    >
      <div className="mx-auto max-w-[1200px] px-5 text-center sm:px-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/30 bg-[#7C3AED]/12 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
          Subpilot Stack
        </div>
        <h2 className="type-h4 mt-2.5 text-white">
          Built with the tools{' '}
          <span className="font-editorial text-[1.2em] font-semibold italic text-[#A78BFA]">
            we trust.
          </span>
        </h2>
        <p className="mt-1 text-xs text-[#9A9AA8] sm:text-sm">
          Powered by modern technologies and tools that help bring Subpilot to life.
        </p>
      </div>

      <MarqueeTrack
        speedSeconds={speedSeconds}
        direction={direction}
        pauseOnHover={pauseOnHover}
        className="mt-6"
      >
        {TECHNOLOGY_STACK.map((tech) => {
          const BrandIcon = tech.Icon
          return (
            <div
              key={tech.name}
              className="group/item flex shrink-0 items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#121218] px-4 py-2.5 shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#8B5CF6]/40 hover:bg-[#171720]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1B1B24] text-zinc-100 transition-transform duration-300 group-hover/item:scale-110">
                <BrandIcon className="h-5 w-5" />
              </span>
              <div className="flex items-center gap-2">
                <span className="font-heading whitespace-nowrap text-[13px] font-bold tracking-tight text-zinc-100 transition-colors group-hover/item:text-white sm:text-sm">
                  {tech.name}
                </span>
                <span className="h-3 w-px bg-white/15" aria-hidden="true" />
                <span className="font-ui whitespace-nowrap text-[10px] font-medium text-zinc-400 transition-colors group-hover/item:text-[#A78BFA]">
                  {tech.category}
                </span>
              </div>
            </div>
          )
        })}
      </MarqueeTrack>
    </section>
  )
}
