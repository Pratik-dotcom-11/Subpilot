import type { AppErrorShape } from '@/types'

/**
 * Normalizes unknown thrown values (Supabase errors, network errors, strings)
 * into a predictable `AppErrorShape` for UI and logging boundaries.
 */
export function normalizeError(error: unknown, fallbackMessage = 'An unexpected error occurred.'): AppErrorShape {
  if (isAppErrorShape(error)) {
    return error
  }

  if (error instanceof Error) {
    return {
      code: error.name || 'APP_ERROR',
      message: error.message || fallbackMessage,
    }
  }

  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>
    const message = typeof record.message === 'string' ? record.message : fallbackMessage
    const code = typeof record.code === 'string' ? record.code : 'UNKNOWN_ERROR'
    const details = typeof record.details === 'string' ? record.details : undefined
    const statusCode = typeof record.status === 'number' ? record.status : undefined
    return { code, message, details, statusCode }
  }

  if (typeof error === 'string' && error.trim().length > 0) {
    return { code: 'ERROR', message: error }
  }

  return { code: 'UNKNOWN_ERROR', message: fallbackMessage }
}

function isAppErrorShape(value: unknown): value is AppErrorShape {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return typeof candidate.code === 'string' && typeof candidate.message === 'string'
}
