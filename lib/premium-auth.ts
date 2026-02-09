import { createServerClient } from "@/lib/supabase/server";
import { validateApiKey } from "@/lib/api-key";
import type { ApiTier, BusinessAccount } from "@/lib/types";

interface PremiumValidation {
  valid: boolean;
  tier: ApiTier;
  businessAccount?: BusinessAccount;
  error?: string;
}

/**
 * Validate premium API access. Extends validateApiKey() with tier checks.
 */
export async function validatePremiumAccess(apiKey: string): Promise<PremiumValidation> {
  const keyValidation = await validateApiKey(apiKey);

  if (!keyValidation.valid || !keyValidation.key) {
    return { valid: false, tier: "free", error: keyValidation.error };
  }

  const key = keyValidation.key;
  const tier = ((key as unknown as Record<string, unknown>).tier as ApiTier) || "free";

  if (tier === "free") {
    return { valid: false, tier: "free", error: "Premium API access required" };
  }

  // Fetch business account
  const supabase = createServerClient();
  const { data: business } = await supabase
    .from("business_accounts")
    .select("*")
    .eq("user_id", key.user_id)
    .single();

  return {
    valid: true,
    tier,
    businessAccount: business || undefined,
  };
}

/**
 * Get business account for a user.
 */
export async function getBusinessAccount(userId: string): Promise<BusinessAccount | null> {
  const supabase = createServerClient();
  const { data } = await supabase
    .from("business_accounts")
    .select("*")
    .eq("user_id", userId)
    .single();

  return data;
}
