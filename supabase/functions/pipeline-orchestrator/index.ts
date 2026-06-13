// pipeline-orchestrator — invoked by pg_cron (via pg_net) on a daily schedule.
//
// Custom auth (verify_jwt is disabled so cron can call it): the caller must
// present, as a Bearer token, EITHER the service-role key OR the Vault-stored
// `pipeline_cron_secret` (validated through the verify_cron_secret RPC). This
// keeps the service-role key out of the cron SQL — cron sends the Vault secret.
// The lock in runPipeline() guarantees a single execution per cycle.

import 'jsr:@supabase/functions-js@2/edge-runtime.d.ts'
import { createServiceClient } from '../_shared/db.ts'
import { runPipeline } from '../_shared/pipeline.ts'

Deno.serve(async (req: Request) => {
  const auth = req.headers.get('Authorization') ?? ''
  const token = auth.replace(/^Bearer\s+/i, '').trim()
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

  const db = createServiceClient()

  let authorized = serviceKey.length > 0 && token === serviceKey
  if (!authorized && token) {
    const { data } = await db.rpc('verify_cron_secret', { p_token: token })
    authorized = data === true
  }
  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const result = await runPipeline(db, { trigger: 'cron' })
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
