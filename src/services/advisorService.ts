import { validateAdvisorRequest } from '@/features/advisor'
import type { AdvisorAnswer } from '@/features/analytics'
import { supabase } from '@/integrations/supabase'
import { env } from '@/lib/env'
import type { AppErrorShape } from '@/types'

export type AdvisorAvailabilityStatus = 'checking' | 'ready' | 'not_configured' | 'auth_required'

export interface AdvisorAvailability {
  status: AdvisorAvailabilityStatus
  provider: 'gemini' | 'openai' | null
  reason?: string
  message?: string
}

export interface AdvisorConversationTurnInput {
  role: 'user' | 'assistant'
  content: string
}

export interface AdvisorAskSuccess {
  answer: AdvisorAnswer
  provider: string | null
  rateLimitRemaining: number | null
}

async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export const advisorService = {
  async checkAvailability(): Promise<AdvisorAvailability> {
    if (!env.isSupabaseConfigured || !supabase) {
      return {
        status: 'not_configured',
        provider: null,
        reason: 'SUPABASE_NOT_CONFIGURED',
        message:
          'Connect Supabase and deploy the ai-advisor Edge Function with a server-side AI API key to activate conversational AI advice.',
      }
    }

    const token = await getAccessToken()
    if (!token) {
      return {
        status: 'auth_required',
        provider: null,
        reason: 'AUTH_REQUIRED',
        message: 'Sign in to ask your personal AI Subscription Advisor.',
      }
    }

    try {
      const response = await fetch(`${env.supabaseUrl}/functions/v1/ai-advisor`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        signal: AbortSignal.timeout(8000),
      })

      if (response.status === 401) {
        return {
          status: 'auth_required',
          provider: null,
          reason: 'AUTH_REQUIRED',
          message: 'Your session expired. Sign in again to access AI Advisor.',
        }
      }

      if (!response.ok) {
        return {
          status: 'not_configured',
          provider: null,
          reason: 'EDGE_FUNCTION_UNAVAILABLE',
          message:
            'The ai-advisor Supabase Edge Function is not deployed or has no server-side AI provider key configured.',
        }
      }

      const payload = (await response.json()) as {
        configured?: boolean
        provider?: 'gemini' | 'openai' | null
        reason?: string | null
      }

      if (!payload.configured) {
        return {
          status: 'not_configured',
          provider: null,
          reason: payload.reason ?? 'AI_PROVIDER_NOT_CONFIGURED',
          message:
            'No AI provider API key is configured in Supabase Edge Function Secrets (GEMINI_API_KEY or OPENAI_API_KEY).',
        }
      }

      return {
        status: 'ready',
        provider: payload.provider ?? null,
      }
    } catch {
      return {
        status: 'not_configured',
        provider: null,
        reason: 'EDGE_FUNCTION_UNREACHABLE',
        message:
          'Unable to reach the ai-advisor Edge Function. Deploy supabase/functions/ai-advisor and set GEMINI_API_KEY or OPENAI_API_KEY.',
      }
    }
  },

  async askAdvisor(
    question: string,
    conversationHistory: readonly AdvisorConversationTurnInput[],
  ): Promise<{
    data: AdvisorAskSuccess | null
    error: AppErrorShape | null
    notConfigured?: boolean
    retryAfterSeconds?: number
  }> {
    const validation = validateAdvisorRequest({ question, conversationHistory })
    if (!validation.ok) {
      return {
        data: null,
        error: { code: 'VALIDATION_ERROR', message: validation.error },
      }
    }

    if (!env.isSupabaseConfigured || !supabase) {
      return {
        data: null,
        notConfigured: true,
        error: {
          code: 'AI_PROVIDER_NOT_CONFIGURED',
          message:
            'No AI backend is configured. Connect Supabase and configure GEMINI_API_KEY or OPENAI_API_KEY on the server.',
        },
      }
    }

    const token = await getAccessToken()
    if (!token) {
      return {
        data: null,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Sign in to query your AI Subscription Advisor.',
        },
      }
    }

    try {
      const response = await fetch(`${env.supabaseUrl}/functions/v1/ai-advisor`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          apikey: env.supabaseAnonKey,
        },
        body: JSON.stringify(validation.data),
        signal: AbortSignal.timeout(20_000),
      })

      const payload = (await response.json().catch(() => ({}))) as {
        configured?: boolean
        code?: string
        provider?: string | null
        rateLimitRemaining?: number | null
        retryAfterSeconds?: number
        error?: string
        answer?: AdvisorAnswer
      }

      if (response.status === 503 || payload.configured === false) {
        return {
          data: null,
          notConfigured: true,
          error: {
            code: payload.code ?? 'AI_PROVIDER_NOT_CONFIGURED',
            message:
              payload.error ??
              'No AI provider API key is configured on the server. Set GEMINI_API_KEY or OPENAI_API_KEY.',
          },
        }
      }

      if (response.status === 429) {
        return {
          data: null,
          retryAfterSeconds: payload.retryAfterSeconds ?? 30,
          error: {
            code: 'RATE_LIMITED',
            message:
              payload.error ?? 'Too many requests in a short period. Please wait a few seconds.',
          },
        }
      }

      if (!response.ok || !payload.answer) {
        return {
          data: null,
          error: {
            code: `HTTP_${response.status}`,
            message: payload.error ?? 'AI Advisor request failed. Please try again.',
          },
        }
      }

      return {
        data: {
          answer: payload.answer,
          provider: payload.provider ?? null,
          rateLimitRemaining: payload.rateLimitRemaining ?? null,
        },
        error: null,
      }
    } catch {
      return {
        data: null,
        error: {
          code: 'NETWORK_ERROR',
          message: 'Could not reach the AI Advisor server endpoint. Check your connection and retry.',
        },
      }
    }
  },
}
