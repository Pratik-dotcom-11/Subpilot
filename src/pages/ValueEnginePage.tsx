import { SectionAmbientGlow } from '@/components/common'
import { ValueEngineWorkspace } from '@/features/value-engine'
import { AppLayout } from '@/layouts/AppLayout'

export function ValueEnginePage() {
  return (
    <AppLayout
      title="Value Engine"
      subtitle="Evaluate whether each recurring subscription is earning its cost based on your real habits."
      backgroundVariant="insights"
    >
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">
              Subscription{' '}
              <span className="font-editorial text-[1.15em] font-semibold italic text-primary">
                Value Engine.
              </span>
            </h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Score each service from 0 to 100 using transparent, weighted criteria you control.
            </p>
          </div>
        </div>

        <div className="relative">
          <SectionAmbientGlow tone="dual" />
          <ValueEngineWorkspace />
        </div>
      </div>
    </AppLayout>
  )
}
