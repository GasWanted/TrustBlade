import { createServerClient } from "@/lib/supabase/server";
import type { ApiKey } from "@/lib/types";

interface ApiKeyValidation {
  valid: boolean;
  key?: ApiKey;
  error?: string;
}

export async function validateApiKey(apiKey: string): Promise<ApiKeyValidation> {
  if (!apiKey) {
    return { valid: false, error: "API key is required" };
  }

  const supabase = createServerClient();

  const { data: key, error } = await supabase
    .from("api_keys")
    .select("*")
    .eq("key_hash", apiKey)
    .single();

  if (error || !key) {
    return { valid: false, error: "Invalid API key" };
  }

  if (!key.is_active) {
    return { valid: false, error: "API key is inactive" };
  }

  // Check daily limit, reset if needed
  const now = new Date();
  const resetAt = new Date(key.daily_reset_at);

  if (now > resetAt) {
    // Reset daily counter
    await supabase
      .from("api_keys")
      .update({
        daily_count: 1,
        daily_reset_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        last_used_at: now.toISOString(),
      })
      .eq("id", key.id);

    return { valid: true, key: { ...key, daily_count: 1 } };
  }

  if (key.daily_count >= key.daily_limit) {
    return { valid: false, error: "Daily API limit exceeded" };
  }

  // Increment counter
  await supabase
    .from("api_keys")
    .update({
      daily_count: key.daily_count + 1,
      last_used_at: now.toISOString(),
    })
    .eq("id", key.id);

  return { valid: true, key: { ...key, daily_count: key.daily_count + 1 } };
}
