import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Keep app usable in demo mode while env vars are not set yet.
  console.warn("Supabase environment variables are missing.");
}

export const supabase = createClient(
  supabaseUrl ?? "https://mrrdfvxpcijhxgqhduli.supabase.co",
  supabaseAnonKey ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1ycmRmdnhwY2lqaHhncWhkdWxpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcxOTgyNTMsImV4cCI6MjA5Mjc3NDI1M30.Hx2K3NglDdhSzbycimF53XipIQrfTzezkIgveHMJPN4",
);
