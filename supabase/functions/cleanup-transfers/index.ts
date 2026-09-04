import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const bucket = "image-transfers";

Deno.serve(async (request) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (
    !supabaseUrl ||
    !serviceRoleKey ||
    request.headers.get("authorization") !== `Bearer ${serviceRoleKey}`
  ) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: rows, error } = await admin
    .from("image_transfers")
    .select("id, storage_path")
    .lte("expires_at", new Date().toISOString())
    .limit(200);
  if (error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });

  let removed = 0;
  for (const row of rows ?? []) {
    const { error: removeError } = await admin.storage.from(bucket).remove([row.storage_path]);
    if (removeError) continue;
    const { error: deleteError } = await admin.from("image_transfers").delete().eq("id", row.id);
    if (!deleteError) removed += 1;
  }
  return new Response(JSON.stringify({ found: rows?.length ?? 0, removed }), {
    headers: { "content-type": "application/json" },
  });
});
