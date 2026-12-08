import { MotionConfig } from 'framer-motion'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { StartupShell } from '@/animations'
import { ErrorBoundary, NotificationContainer, Spinner } from '@/components/common'
import { AuthProvider, NotificationProvider, ThemeProvider } from '@/contexts'
import { ProtectedRoute } from '@/features/auth'
import { ROUTES } from '@/lib/constants'
import { AuthCallbackPage } from '@/pages/AuthCallbackPage'
import { AuthPage } from '@/pages/AuthPage'
import { LandingPage } from '@/pages/LandingPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const OnboardingPage = lazy(() =>
  import('@/pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
)
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const SubscriptionsPage = lazy(() =>
  import('@/pages/SubscriptionsPage').then((m) => ({ default: m.SubscriptionsPage })),
)
const SubscriptionDetailPage = lazy(() =>
  import('@/pages/SubscriptionDetailPage').then((m) => ({ default: m.SubscriptionDetailPage })),
)
const ImportSubscriptionPage = lazy(() =>
  import('@/pages/ImportSubscriptionPage').then((m) => ({ default: m.ImportSubscriptionPage })),
)
const PlansPage = lazy(() => import('@/pages/PlansPage').then((m) => ({ default: m.PlansPage })))
const PaymentsPage = lazy(() =>
  import('@/pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })),
)
const CalendarPage = lazy(() =>
  import('@/pages/CalendarPage').then((m) => ({ default: m.CalendarPage })),
)
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)
const InsightsPage = lazy(() =>
  import('@/pages/InsightsPage').then((m) => ({ default: m.InsightsPage })),
)
const ValueEnginePage = lazy(() =>
  import('@/pages/ValueEnginePage').then((m) => ({ default: m.ValueEnginePage })),
)
const SimulatorPage = lazy(() =>
  import('@/pages/SimulatorPage').then((m) => ({ default: m.SimulatorPage })),
)
const AdvisorPage = lazy(() =>
  import('@/pages/AdvisorPage').then((m) => ({ default: m.AdvisorPage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Spinner size="lg" />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <NotificationProvider>
            <AuthProvider>
              <BrowserRouter>
                <StartupShell>
                  <Suspense fallback={<RouteLoadingFallback />}>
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
                  </Suspense>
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
