import { FileTextIcon } from "lucide-react";
import Link from "next/link";

import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const supabase = await createClient();
  // 서명을 검증한 토큰의 claims로 로그인 여부를 판단한다. 클라이언트 상태는 쓰지 않는다.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  return (
    <header className="flex items-center justify-between">
      <Link href="/" className="flex items-center gap-2 text-[0.9375rem] font-semibold">
        <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
          <FileTextIcon className="size-4" aria-hidden />
        </span>
        Feedme
      </Link>
      <nav className="flex items-center gap-1">
        {signedIn ? (
          <>
            <Link href="/saved" className={buttonVariants({ variant: "ghost" })}>
              저장한 글
            </Link>
            <Link href="/settings" className={buttonVariants({ variant: "ghost" })}>
              설정
            </Link>
            <SignOutButton />
          </>
        ) : (
          <Link href="/auth/login" className={buttonVariants({ variant: "ghost" })}>
            로그인
          </Link>
        )}
        <ThemeToggle />
      </nav>
    </header>
  );
}
