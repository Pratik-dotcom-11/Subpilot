import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { subscriptionService } from '@/services/subscriptionService'
import type {
  AppErrorShape,
  CreateSubscriptionInput,
  Subscription,
  UpdateSubscriptionInput,
} from '@/types'

export function useSubscriptions() {
  const { user, isConfigured } = useAuth()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<AppErrorShape | null>(null)

  const canAccessWorkspace = !isConfigured || Boolean(user)

  const refresh = useCallback(async () => {
    if (!canAccessWorkspace) {
      setSubscriptions([])
      setError(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)
    const result = await subscriptionService.list(user?.id ?? null)
    setIsLoading(false)

    if (result.error) {
      setError(result.error)
      return
    }
    setSubscriptions(result.data ?? [])
  }, [canAccessWorkspace, user?.id])

  useEffect(() => {
    if (!canAccessWorkspace) {
      return
    }

    let isMounted = true
    void subscriptionService.list(user?.id ?? null).then((result) => {
      if (!isMounted) return
      if (result.error) {
        setError(result.error)
      } else {
        setSubscriptions(result.data ?? [])
      }
      setIsLoading(false)
    })

    return () => {
      isMounted = false
    }
  }, [canAccessWorkspace, user?.id])

  const createSubscription = useCallback(
    async (input: CreateSubscriptionInput) => {
      const result = await subscriptionService.create(user?.id ?? null, input)
      if (!result.error && result.data) {
        setSubscriptions((prev) =>
          [...prev, result.data!].sort((a, b) =>
            a.nextBillingDate.localeCompare(b.nextBillingDate),
          ),
        )
      }
      return result
    },
    [user?.id],
  )

  const updateSubscription = useCallback(
    async (id: string, input: UpdateSubscriptionInput) => {
      const result = await subscriptionService.update(id, input)
      if (!result.error && result.data) {
        setSubscriptions((prev) =>
          prev
            .map((item) => (item.id === id ? result.data! : item))
            .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate)),
        )
      }
      return result
    },
    [],
  )

  const deleteSubscription = useCallback(async (id: string) => {
    const result = await subscriptionService.remove(id)
    if (!result.error) {
      setSubscriptions((prev) => prev.filter((item) => item.id !== id))
    }
    return result
  }, [])

  return {
    subscriptions: canAccessWorkspace ? subscriptions : [],
    isLoading,
    error: canAccessWorkspace ? error : null,
    isLocalMode: !isConfigured,
    refresh,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  }
}
