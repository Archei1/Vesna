/* Vesna — Supabase connection
   Fill in after creating project at supabase.com */

const SUPABASE_CONFIG = {
  url: 'https://wkvfbhifpornrutsbmjc.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrdmZiaGlmcG9ybnJ1dHNibWpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwNTkzNzcsImV4cCI6MjA5ODYzNTM3N30.XdgU6CDyvu0Qa2hHx9i_qPm-LztyE07vss9dJBZgbn4',
};

function isSupabaseConfigured() {
  return Boolean(SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey);
}

function getSupabaseClient() {
  if (!isSupabaseConfigured()) return null;
  if (!window.supabase) {
    console.warn('Supabase JS SDK not loaded');
    return null;
  }
  return window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
}
