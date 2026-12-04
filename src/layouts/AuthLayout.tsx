import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MotionPage } from '@/animations'
import { BrandLogo } from '@/components/common/BrandLogo'
import { PRODUCT_IDENTITY, ROUTES } from '@/lib/constants'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 py-8 text-foreground sm:px-6">
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link to={ROUTES.dashboard} className="focus-visible:outline-none">
          <BrandLogo showTagline animateOnMount />
        </Link>
      </header>
      <main className="mx-auto my-auto w-full max-w-md py-8">
        <MotionPage>{children}</MotionPage>
      </main>
      <footer className="mx-auto w-full max-w-md text-center text-xs text-muted-foreground">
        {PRODUCT_IDENTITY.name} — {PRODUCT_IDENTITY.category}
      </footer>
    </div>
  )
}
