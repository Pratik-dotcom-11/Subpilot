import { useCallback, useState } from 'react'
import type { AsyncState } from '@/types'
import { normalizeError } from '@/utils/error'

export function useAsync<TData>() {
  const [state, setState] = useState<AsyncState<TData>>({
    data: null,
    status: 'idle',
    error: null,
  })

  const execute = useCallback(async (asyncFn: () => Promise<TData>): Promise<TData | null> => {
    setState((prev) => ({ ...prev, status: 'loading', error: null }))
    try {
      const data = await asyncFn()
      setState({ data, status: 'success', error: null })
      return data
    } catch (err) {
      setState({ data: null, status: 'error', error: normalizeError(err) })
      return null
    }
  }, [])

  const reset = useCallback(() => {
    setState({ data: null, status: 'idle', error: null })
  }, [])

  return {
    ...state,
    isLoading: state.status === 'loading',
    isError: state.status === 'error',
    isSuccess: state.status === 'success',
    execute,
    reset,
  }
}
