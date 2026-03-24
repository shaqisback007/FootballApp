const { createClient } = require("@supabase/supabase-js");

/**
 * Server-only Supabase client using the service role key.
 * Bypasses Row Level Security — authorization must be enforced in API handlers.
 * Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the deployment environment (never expose the service role to the browser).
 */
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

module.exports = { supabase };
