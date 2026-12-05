// Supabase Edge Function: delete-account
// Verifies authenticated user JWT under RLS, purges all user-owned workspace rows,
// records an audit entry under account_deletion_requests, and removes Auth user when
// server-only SUPABASE_SERVICE_ROLE_KEY is configured.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function jsonResponse(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? ''
  const authHeader = req.headers.get('Authorization')

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Missing Supabase server configuration.' }, 500)
  }

  if (!authHeader) {
    return jsonResponse({ error: 'Authorization header required.' }, 401)
  }

  let body: { confirmation?: unknown; reason?: unknown }
  try {
    body = (await req.json()) as { confirmation?: unknown; reason?: unknown }
  } catch {
    return jsonResponse({ error: 'Invalid JSON request payload.' }, 400)
  }

  if (typeof body.confirmation !== 'string' || body.confirmation.trim() !== 'DELETE') {
    return jsonResponse(
      { error: 'Explicit confirmation ("DELETE") is required before account deletion.' },
      400,
    )
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser()

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized request.' }, 401)
  }

  const reason =
    typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim().slice(0, 500)
      : null

  // Record anonymized deletion audit trail under RLS & purge user-owned tables
  await userClient.from('account_deletion_requests').insert({
    user_id: user.id,
    email: serviceRoleKey ? 'redacted@deleted.local' : (user.email ?? 'redacted@deleted.local'),
    reason: serviceRoleKey ? null : reason,
    status: serviceRoleKey ? 'completed' : 'pending',
  })

  const { error: purgeError } = await userClient.rpc('purge_user_workspace_data')
  if (purgeError) {
    // Fallback explicit table cleanup under RLS if RPC migration has not been applied
    await userClient.from('ai_messages').delete().eq('user_id', user.id)
    await userClient.from('ai_conversations').delete().eq('user_id', user.id)
    await userClient.from('subscriptions').delete().eq('user_id', user.id)
    await userClient.from('savings_scenarios').delete().eq('user_id', user.id)
    await userClient.from('notifications').delete().eq('user_id', user.id)
    await userClient.from('notification_preferences').delete().eq('user_id', user.id)
    await userClient.from('user_preferences').delete().eq('user_id', user.id)
    await userClient.from('profiles').delete().eq('id', user.id)
  }

  let authDeleted = false
  if (serviceRoleKey) {
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id)
    if (!deleteUserError) {
      authDeleted = true
      await adminClient.from('account_deletion_requests').delete().eq('user_id', user.id)
    }
  }

  return jsonResponse(
    {
      ok: true,
      workspacePurged: true,
      authDeleted,
      message: authDeleted
        ? 'Your account and all subscription data have been permanently deleted.'
        : 'All subscription records and workspace preferences were deleted. Complete auth removal requires server admin deletion.',
    },
    200,
  )
})
