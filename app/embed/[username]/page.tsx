import { createServerClient } from "@/lib/supabase/server";
import EmbedWidget from "@/components/EmbedWidget";

export const dynamic = "force-dynamic";

interface EmbedPageProps {
  params: Promise<{ username: string }>;
}

export default async function EmbedPage({ params }: EmbedPageProps) {
  const { username } = await params;
  const supabase = createServerClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, display_name, avatar_url, trust_score, trust_grade, total_claims, true_count, false_count, misleading_count")
    .eq("username", username.toLowerCase())
    .single();

  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "16px" }}>
      <EmbedWidget username={username} initialData={profile || undefined} />
    </div>
  );
}
