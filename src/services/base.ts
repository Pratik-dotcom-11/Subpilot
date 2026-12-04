import type { AppErrorShape } from '@/types'
import { normalizeError } from '@/utils/error'

export interface ServiceResult<T> {
  data: T | null
  error: AppErrorShape | null
}

/**
 * Executes an async service operation and returns a uniform `{ data, error }` tuple.
 */
export async function executeService<T>(
  operation: () => Promise<T>,
  fallbackMessage?: string,
): Promise<ServiceResult<T>> {
  try {
    const data = await operation()
    return { data, error: null }
  } catch (err) {
    return { data: null, error: normalizeError(err, fallbackMessage) }
  }
}
