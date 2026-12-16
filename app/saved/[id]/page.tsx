import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { SavedArticleView } from "@/components/saved-article-view";
import { getSavedArticle } from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata: Metadata = { title: "저장한 글 - Feedme" };

export default async function SavedArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // id 열은 uuid라서 다른 형식을 DB에 보내면 오류가 난다. 없는 주소로 취급한다.
  if (!UUID.test(id)) notFound();
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect(`/auth/login?next=/saved/${id}`);

  const result = await getSavedArticle(supabase, id);
  // 없는 id와 남의 글은 구분하지 않는다. DB의 행 단위 권한이 남의 글을 이미 걸러 준다.
  if (!result.ok) throw new Error("저장한 글을 불러오지 못했습니다");
  if (!result.article) notFound();

  return <SavedArticleView article={result.article} />;
}
