import { useCallback, useEffect, useMemo, useState } from 'react'
import type { EvaluationFactorsInput } from '@/features/analytics'
import { useAuth } from '@/hooks/useAuth'
import { intelligenceService } from '@/services/intelligenceService'
import { subscriptionService } from '@/services/subscriptionService'
import type {
  AppErrorShape,
  CreateSubscriptionInput,
  PriceHistoryEntry,
  Subscription,
  UpdateSubscriptionInput,
} from '@/types'
import { normalizeToAnnualCents, normalizeToMonthlyCents } from '@/utils/currency'

const SYNC_EVENT_NAME = 'subpilot:subscriptions-changed'

export function broadcastSubscriptionSync(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_NAME))
  }
}

export function useSubscriptions() {
  const { user, isConfigured } = useAuth()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [priceHistory, setPriceHistory] = useState<PriceHistoryEntry[]>([])
  const [monthlyBudgetCents, setMonthlyBudgetCents] = useState<number | null>(null)
  const [userTimezone, setUserTimezone] = useState<string>('Asia/Kolkata')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<AppErrorShape | null>(null)

  const canAccessWorkspace = !isConfigured || Boolean(user)

  const loadWorkspaceData = useCallback(async () => {
    const [result, prefRes] = await Promise.all([
      subscriptionService.list(user?.id ?? null),
      intelligenceService.getPreferences(user?.id ?? null),
    ])
    if (result.error) {
      return {
        subs: null,
        history: null,
        budget: prefRes.data?.monthlyBudgetCents ?? null,
        timezone: prefRes.data?.timezone || 'Asia/Kolkata',
        err: result.error,
      }
    }
    const list = result.data ?? []
    const nameMap = new Map(list.map((s) => [s.id, s.name]))
    const historyRes = await intelligenceService.listPriceHistory(user?.id ?? null, nameMap)
    if (historyRes.error) {
      return {
        subs: list,
        history: null,
        budget: prefRes.data?.monthlyBudgetCents ?? null,
        timezone: prefRes.data?.timezone || 'Asia/Kolkata',
        err: historyRes.error,
      }
    }
    return {
      subs: list,
      history: historyRes.data ?? [],
      budget: prefRes.data?.monthlyBudgetCents ?? null,
      timezone: prefRes.data?.timezone || 'Asia/Kolkata',
      err: null,
    }
  }, [user?.id])

  const refresh = useCallback(async () => {
    if (!canAccessWorkspace) {
      setSubscriptions([])
      setPriceHistory([])
      setMonthlyBudgetCents(null)
      setError(null)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)
    const { subs, history, budget, timezone, err } = await loadWorkspaceData()
    setIsLoading(false)

    if (err) {
      setError(err)
      return
    }
    setSubscriptions(subs ?? [])
    setPriceHistory(history ?? [])
    setMonthlyBudgetCents(budget)
    setUserTimezone(timezone)
  }, [canAccessWorkspace, loadWorkspaceData])

  useEffect(() => {
    let isMounted = true
    if (!canAccessWorkspace) {
      void Promise.resolve().then(() => {
        if (!isMounted) return
        setSubscriptions([])
        setPriceHistory([])
        setMonthlyBudgetCents(null)
        setError(null)
        setIsLoading(false)
      })
      return () => {
        isMounted = false
      }
    }

    const runLoad = () => {
      void loadWorkspaceData().then(({ subs, history, budget, timezone, err }) => {
        if (!isMounted) return
        if (err) {
          setError(err)
        } else {
          setSubscriptions(subs ?? [])
          setPriceHistory(history ?? [])
          setMonthlyBudgetCents(budget)
          setUserTimezone(timezone)
        }
        setIsLoading(false)
      })
    }

    runLoad()
    window.addEventListener(SYNC_EVENT_NAME, runLoad)

    return () => {
      isMounted = false
      window.removeEventListener(SYNC_EVENT_NAME, runLoad)
    }
  }, [canAccessWorkspace, loadWorkspaceData])

  const createSubscription = useCallback(
    async (input: CreateSubscriptionInput) => {
      const result = await subscriptionService.create(user?.id ?? null, input)
      if (!result.error && result.data) {
        setSubscriptions((prev) =>
          [...prev, result.data!].sort((a, b) =>
            a.nextBillingDate.localeCompare(b.nextBillingDate),
          ),
        )
        broadcastSubscriptionSync()
      }
      return result
    },
    [user?.id],
  )

  const updateSubscription = useCallback(
    async (id: string, input: UpdateSubscriptionInput) => {
      const previous = subscriptions.find((s) => s.id === id)
      const result = await subscriptionService.update(id, input, previous)
      if (!result.error && result.data) {
        setSubscriptions((prev) => {
          const updated = prev
            .map((item) => (item.id === id ? result.data! : item))
            .sort((a, b) => a.nextBillingDate.localeCompare(b.nextBillingDate))
          const nameMap = new Map(updated.map((s) => [s.id, s.name]))
          void intelligenceService.listPriceHistory(user?.id ?? null, nameMap).then((res) => {
            if (!res.error) setPriceHistory(res.data ?? [])
          })
          return updated
        })
        broadcastSubscriptionSync()
      }
      return result
    },
    [subscriptions, user?.id],
  )

  const saveEvaluation = useCallback(
    async (subscriptionId: string, factors: EvaluationFactorsInput) => {
      const targetSub = subscriptions.find((s) => s.id === subscriptionId)
      const monthlyCostCents =
        factors.monthlyCostCents ??
        (targetSub ? normalizeToMonthlyCents(targetSub.amountCents, targetSub.billingCycle) : 0)
      const annualizedCostCents =
        factors.annualizedCostCents ??
        (targetSub ? normalizeToAnnualCents(targetSub.amountCents, targetSub.billingCycle) : 0)

      const result = await intelligenceService.saveEvaluation(user?.id ?? null, subscriptionId, {
        ...factors,
        monthlyCostCents,
        annualizedCostCents,
        monthlyBudgetCents:
          factors.monthlyBudgetCents !== undefined
            ? factors.monthlyBudgetCents
            : monthlyBudgetCents,
      })
      if (!result.error && result.data) {
        setSubscriptions((prev) =>
          prev.map((item) =>
            item.id === subscriptionId ? { ...item, evaluation: result.data } : item,
          ),
        )
        broadcastSubscriptionSync()
      }
      return result
    },
    [monthlyBudgetCents, subscriptions, user?.id],
  )

  const deleteSubscription = useCallback(async (id: string) => {
    const result = await subscriptionService.remove(id)
    if (!result.error) {
      setSubscriptions((prev) => prev.filter((item) => item.id !== id))
      setPriceHistory((prev) => prev.filter((item) => item.subscriptionId !== id))
      broadcastSubscriptionSync()
    }
    return result
  }, [])

  const unarchivedSubscriptions = useMemo(
    () => subscriptions.filter((sub) => !sub.archivedAt),
    [subscriptions],
  )

  const archivedSubscriptions = useMemo(
    () => subscriptions.filter((sub) => Boolean(sub.archivedAt)),
    [subscriptions],
  )

  return {
    subscriptions: canAccessWorkspace ? unarchivedSubscriptions : [],
    allSubscriptions: canAccessWorkspace ? subscriptions : [],
    archivedSubscriptions: canAccessWorkspace ? archivedSubscriptions : [],
    priceHistory: canAccessWorkspace ? priceHistory : [],
    monthlyBudgetCents: canAccessWorkspace ? monthlyBudgetCents : null,
    userTimezone,
    isLoading,
    error: canAccessWorkspace ? error : null,
    isLocalMode: !isConfigured,
    refresh,
    createSubscription,
    updateSubscription,
    saveEvaluation,
    deleteSubscription,
  }
}
