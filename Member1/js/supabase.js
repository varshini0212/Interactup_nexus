// js/supabase.js
// ---------------------------------------------------------------
// PASTE YOUR VALUES HERE (Supabase Dashboard > Project Settings > API Keys)
// Use the Project URL and the PUBLISHABLE key (starts with sb_publishable_).
// NEVER put the service_role / secret key in this file.
// ---------------------------------------------------------------
const SUPABASE_URL = 'https://niwhxjitqgulqisdtzzy.supabase.co/rest/v1/';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_KS-KCGaS78moc2DskEMNbQ_sAndL0Rz';

if (SUPABASE_URL.includes('YOUR-PROJECT-REF') || SUPABASE_PUBLISHABLE_KEY.includes('YOUR_')) {
  console.error('InteractUp: paste your Supabase URL and publishable key into js/supabase.js');
}

// Requires the supabase-js UMD script to be loaded first (see index.html).
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

window.supabaseClient = supabaseClient;
