import { MotionConfig } from 'framer-motion'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { StartupShell } from '@/animations'
import { ErrorBoundary, NotificationContainer } from '@/components/common'
import { AuthProvider, NotificationProvider, ThemeProvider } from '@/contexts'
import { ProtectedRoute } from '@/features/auth'
import { ROUTES } from '@/lib/constants'
import {
  AdvisorPage,
  AnalyticsPage,
  AuthCallbackPage,
  AuthPage,
  CalendarPage,
  DashboardPage,
  ImportSubscriptionPage,
  InsightsPage,
  LandingPage,
  NotFoundPage,
  OnboardingPage,
  PaymentsPage,
  PlansPage,
  SettingsPage,
  SimulatorPage,
  SubscriptionDetailPage,
  SubscriptionsPage,
  ValueEnginePage,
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
                    <Route path={ROUTES.auth} element={<AuthPage />} />
                    <Route path={ROUTES.authCallback} element={<AuthCallbackPage />} />
                    <Route
                      path={ROUTES.onboarding}
                      element={
                        <ProtectedRoute requireOnboarded={false}>
                          <OnboardingPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.dashboard}
                      element={
                        <ProtectedRoute>
                          <DashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.subscriptions}
                      element={
                        <ProtectedRoute>
                          <SubscriptionsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={`${ROUTES.subscriptions}/:id`}
                      element={
                        <ProtectedRoute>
                          <SubscriptionDetailPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.import}
                      element={
                        <ProtectedRoute>
                          <ImportSubscriptionPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.plans}
                      element={
                        <ProtectedRoute>
                          <PlansPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.payments}
                      element={
                        <ProtectedRoute>
                          <PaymentsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.calendar}
                      element={
                        <ProtectedRoute>
                          <CalendarPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.analytics}
                      element={
                        <ProtectedRoute>
                          <AnalyticsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.insights}
                      element={
                        <ProtectedRoute>
                          <InsightsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.valueEngine}
                      element={
                        <ProtectedRoute>
                          <ValueEnginePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.simulator}
                      element={
                        <ProtectedRoute>
                          <SimulatorPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.advisor}
                      element={
                        <ProtectedRoute>
                          <AdvisorPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path={ROUTES.settings}
                      element={
                        <ProtectedRoute>
                          <SettingsPage />
                        </ProtectedRoute>
                      }
                    />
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
