import { hasSupabaseConfig } from "@/lib/supabase/config";
export function getAllowedEmail() {
  return process.env.PRIVATE_EMAIL?.trim().toLowerCase() ?? "";
}
export function isPortalConfigured() {
  return hasSupabaseConfig() && Boolean(getAllowedEmail());
}
