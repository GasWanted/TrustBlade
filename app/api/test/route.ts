import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { getGeminiModel } from "@/lib/gemini/client";

export async function GET() {
  const results: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
  };

  // Test 1: Environment variables
  results.env = {
    hasSupabaseUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
    hasSupabaseKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    hasGeminiKey: !!process.env.GEMINI_API_KEY,
  };

  // Test 2: Supabase connection
  try {
    const supabase = createServerClient();
    const { data, error } = await supabase.from("profiles").select("count").limit(1);
    if (error) {
      results.supabase = { error: error.message, code: error.code };
    } else {
      results.supabase = { success: true, data };
    }
  } catch (e) {
    results.supabase = { error: e instanceof Error ? e.message : "Unknown error" };
  }

  // Test 3: Gemini API
  try {
    const model = getGeminiModel();
    const result = await model.generateContent("Say 'OK' if you can hear me.");
    const text = result.response.text();
    results.gemini = { success: true, response: text.substring(0, 100) };
  } catch (e) {
    results.gemini = { error: e instanceof Error ? e.message : "Unknown error" };
  }

  return NextResponse.json(results);
}
