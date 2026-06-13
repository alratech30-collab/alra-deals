// run-pipeline — HTTP endpoint for the admin "Run now" button.
//
// Requires a valid JWT (verify_jwt = true). It additionally checks that the
// caller is an admin (users.role = 'admin') before running the shared pipeline
// with the service-role client. Returns the pipeline_run_id + counts.

import 'jsr:@supabase/functions-js@2/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { createServiceClient } from '../_shared/db.ts'
import { runPipeline } from '../_shared/pipeline.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const authHeader = req.headers.get('Authorization') ?? ''
  if (!authHeader) return json({ error: 'Missing Authorization header' }, 401)

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

  // Identify the caller from their JWT.
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userErr } = await userClient.auth.getUser()
  if (userErr || !userData.user) return json({ error: 'Invalid or expired session' }, 401)

  // Authorize: admins only.
  const db = createServiceClient()
  const { data: profile } = await db
    .from('users')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle()
  if (!profile || (profile as { role: string }).role !== 'admin') {
    return json({ error: 'Admin access required' }, 403)
  }

  try {
    const result = await runPipeline(db, { trigger: 'manual', triggeredBy: userData.user.id })
    const status = result.status === 'failed' ? 500 : 200
    return json(result, status)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return json({ error: message }, 500)
  }
})
