import { BookmarkIcon, CircleAlertIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatSavedDate, listSavedArticles } from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "저장한 글 - Feedme" };

export default async function SavedPage() {
  const supabase = await createClient();

  // proxy.ts의 확인은 첫 관문일 뿐이다. 접근 판단은 여기서 서버가 검증한 신원으로 다시 한다.
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/auth/login?next=/saved");

  const result = await listSavedArticles(supabase);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-[1.625rem]">
        저장한 글
      </h1>

      {!result.ok && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>저장한 글을 불러오지 못했습니다</AlertTitle>
          <AlertDescription>잠시 뒤 페이지를 새로 고쳐 다시 시도해 주세요.</AlertDescription>
        </Alert>
      )}

      {result.ok && result.items.length === 0 && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle>아직 저장한 글이 없습니다</EmptyTitle>
            <EmptyDescription>
              웹 페이지를 변환한 뒤 저장하면 이곳에서 다시 볼 수 있습니다.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants()}>
              변환하러 가기
            </Link>
          </EmptyContent>
        </Empty>
      )}

      {result.ok && result.items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {result.items.map((item) => (
            <li key={item.id}>
              <Link href={`/saved/${item.id}`} className="block">
                <Card className="gap-1.5 transition-colors hover:bg-muted/50">
                  <div className="flex flex-col gap-1 px-4">
                    <span className="font-heading leading-snug font-medium text-balance">
                      {item.title || item.url}
                    </span>
                    <span className="flex flex-wrap gap-x-1.5 text-sm text-muted-foreground">
                      <span>{item.site}</span>
                      <span aria-hidden>·</span>
                      <span>{formatSavedDate(item.savedAt)}</span>
                    </span>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
