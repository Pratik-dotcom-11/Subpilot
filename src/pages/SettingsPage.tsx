import { DropdownSelect } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ThemeMode } from '@/contexts'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useTheme } from '@/hooks/useTheme'
import { env } from '@/lib/env'
import { AppLayout } from '@/layouts/AppLayout'
import type { SelectOption } from '@/types'

const THEME_OPTIONS: readonly SelectOption<ThemeMode>[] = [
  { label: 'System preference', value: 'system' },
  { label: 'Light mode', value: 'light' },
  { label: 'Dark mode', value: 'dark' },
]

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { isConfigured, user } = useAuth()
  const { notify } = useNotifications()

  return (
    <AppLayout
      title="Settings"
      subtitle="Appearance, environment verification, and workspace preferences"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Appearance & Feedback</CardTitle>
            <CardDescription>
              Customize your theme preference and verify the notification system.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <span className="block text-sm font-medium">Theme mode</span>
              <DropdownSelect
                value={theme}
                onValueChange={setTheme}
                options={THEME_OPTIONS}
                ariaLabel="Theme mode"
              />
            </div>

            <Button
              variant="outline"
              onClick={() =>
                notify({
                  title: 'Subpilot notifications ready',
                  description: 'Toast notifications and ARIA live updates are active.',
                  variant: 'success',
                })
              }
            >
              Test notification toast
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Platform Integration Status</CardTitle>
            <CardDescription>
              Runtime environment validation (only public client variables are loaded).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Environment</span>
              <Badge variant="secondary">{env.appEnv}</Badge>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Supabase Client</span>
              <Badge variant={isConfigured ? 'success' : 'warning'}>
                {isConfigured ? 'Configured' : 'Missing VITE_SUPABASE_*'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Auth Session</span>
              <Badge variant={user ? 'success' : 'outline'}>
                {user ? user.email ?? 'Signed in' : 'Signed out'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
