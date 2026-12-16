import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/profile-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "설정 - Feedme" };

export default async function SettingsPage() {
  const supabase = await createClient();

  // proxy.ts의 확인은 첫 관문일 뿐이다. 접근 판단은 여기서 서버가 검증한 신원으로 다시 한다.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/auth/login?next=/settings");

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", claims.sub)
    .single();

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 pt-8">
      <h1 className="text-xl font-semibold">설정</h1>
      <ProfileForm
        userId={claims.sub}
        email={profile?.email ?? (claims.email as string | undefined) ?? ""}
        initialDisplayName={profile?.display_name ?? ""}
      />
    </div>
  );
}
