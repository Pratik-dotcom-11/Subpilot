export type AuthMode =
  | 'signin'
  | 'signup'
  | 'gmail-otp'
  | 'forgot-password'
  | 'update-password'
  | 'verify-email'

export { ProtectedRoute } from './components/ProtectedRoute'
