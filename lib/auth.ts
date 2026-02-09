// Authentication helpers for Google OAuth

import { supabase } from "@/lib/supabase/client";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface FactChecker {
  id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  total_points: number;
  claims_submitted: number;
  rank_position: number | null;
  rank_title: string;
  current_streak: number;
  created_at: string;
}

/**
 * Sign in with Google OAuth
 */
export async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Sign out the current user
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}

/**
 * Get the current authenticated user
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email || "",
    displayName: user.user_metadata?.full_name || user.user_metadata?.name || null,
    avatarUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
  };
}

/**
 * Get the current user's fact-checker profile
 */
export async function getFactCheckerProfile(): Promise<FactChecker | null> {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from("fact_checkers")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (error) {
    // If not found, create new fact-checker
    if (error.code === "PGRST116") {
      const { data: newChecker, error: createError } = await supabase
        .from("fact_checkers")
        .insert({
          user_id: user.id,
          email: user.email,
          display_name: user.displayName,
          avatar_url: user.avatarUrl,
        })
        .select()
        .single();

      if (createError) {
        console.error("Error creating fact-checker:", createError);
        return null;
      }

      return newChecker;
    }

    console.error("Error fetching fact-checker:", error);
    return null;
  }

  return data;
}

/**
 * Listen for auth state changes
 */
export function onAuthStateChange(callback: (user: AuthUser | null) => void) {
  return supabase.auth.onAuthStateChange(async (event, session) => {
    if (session?.user) {
      callback({
        id: session.user.id,
        email: session.user.email || "",
        displayName: session.user.user_metadata?.full_name || null,
        avatarUrl: session.user.user_metadata?.avatar_url || null,
      });
    } else {
      callback(null);
    }
  });
}
