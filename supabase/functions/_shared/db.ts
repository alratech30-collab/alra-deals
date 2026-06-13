// Service-role Supabase client for edge functions.
//
// Reads SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from the function environment.
// The service-role key is NEVER shipped to the browser; it lives only here.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

export type { SupabaseClient }

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in function environment')
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
