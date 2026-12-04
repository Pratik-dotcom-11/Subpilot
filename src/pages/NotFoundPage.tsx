import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/common'
import { Button } from '@/components/ui/button'
import { AppLayout } from '@/layouts/AppLayout'
import { ROUTES } from '@/lib/constants'

export function NotFoundPage() {
  return (
    <AppLayout title="Page Not Found">
      <EmptyState
        icon={Compass}
        scriptAccent="off course"
        title="Route not found"
        description="The page you requested does not exist in this Subpilot workspace."
        action={
          <Button asChild>
            <Link to={ROUTES.dashboard}>Return to Overview</Link>
          </Button>
        }
      />
    </AppLayout>
  )
}
