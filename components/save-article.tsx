"use client";

import { BookmarkCheckIcon, BookmarkIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { loginPathForSave, saveArticle, type SavedArticleInput } from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/client";

type State = "idle" | "saving" | "saved";

/** 변환 결과를 저장한다. 로그인하지 않았으면 로그인 뒤 같은 URL로 돌아오도록 보낸다. */
export function SaveArticle({ doc }: { doc: SavedArticleInput }) {
  const router = useRouter();
  const [state, setState] = useState<State>("idle");

  async function save() {
    setState("saving");
    const client = createClient();
    // 표시용 판단일 뿐이다. 실제 소유자 확인은 DB의 행 단위 권한이 한다.
    const { data } = await client.auth.getClaims();
    if (!data?.claims) {
      router.push(loginPathForSave(doc.url));
      setState("idle");
      return;
    }
    const result = await saveArticle(client, doc);
    if (result.ok) {
      setState("saved");
    } else {
      setState("idle");
      toast.add({
        type: "error",
        title: "저장하지 못했습니다",
        description: "잠시 뒤 다시 시도해 주세요.",
      });
    }
  }

  if (state === "saved") {
    return (
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <BookmarkCheckIcon className="size-4" aria-hidden />
          저장됨
        </span>
        <Link href="/saved" className={buttonVariants({ variant: "link", size: "sm" })}>
          저장한 글 보기
        </Link>
      </div>
    );
  }

  return (
    <Button variant="outline" onClick={() => void save()} disabled={state === "saving"}>
      {state === "saving" ? (
        <Spinner data-icon="inline-start" aria-hidden />
      ) : (
        <BookmarkIcon data-icon="inline-start" />
      )}
      저장
    </Button>
  );
}
