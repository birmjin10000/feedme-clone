"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await createClient().auth.signOut();
    router.push("/");
    // 공유 헤더는 서버 레이아웃에서 그려지므로, 새로고침 없이 바뀌려면 서버 UI를 다시 받아야 한다.
    router.refresh();
    setPending(false);
  }

  return (
    <Button type="button" variant="ghost" onClick={signOut} disabled={pending}>
      로그아웃
    </Button>
  );
}
