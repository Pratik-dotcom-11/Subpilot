import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { StartupShell } from '@/animations'
import { ErrorBoundary, NotificationContainer } from '@/components/common'
import { AuthProvider, NotificationProvider, ThemeProvider } from '@/contexts'
import { ROUTES } from '@/lib/constants'
import {
  AdvisorPage,
  AuthPage,
  CalendarPage,
  DashboardPage,
  InsightsPage,
  LandingPage,
  NotFoundPage,
  SettingsPage,
  SimulatorPage,
  SubscriptionsPage,
} from '@/pages'

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <NotificationProvider>
            <AuthProvider>
              <BrowserRouter>
                <StartupShell>
                  <Routes>
                    <Route path={ROUTES.landing} element={<LandingPage />} />
                    <Route path={ROUTES.dashboard} element={<DashboardPage />} />
                    <Route path={ROUTES.subscriptions} element={<SubscriptionsPage />} />
                    <Route path={ROUTES.calendar} element={<CalendarPage />} />
                    <Route path={ROUTES.insights} element={<InsightsPage />} />
                    <Route path={ROUTES.simulator} element={<SimulatorPage />} />
                    <Route path={ROUTES.advisor} element={<AdvisorPage />} />
                    <Route path={ROUTES.settings} element={<SettingsPage />} />
                    <Route path={ROUTES.auth} element={<AuthPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </StartupShell>
                <NotificationContainer />
              </BrowserRouter>
            </AuthProvider>
          </NotificationProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  )
}
