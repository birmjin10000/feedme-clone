import type { SupabaseClient } from "@supabase/supabase-js";

export type SavedArticleInput = {
  url: string;
  title: string;
  author: string;
  published: string;
  site: string;
  wordCount: number;
  markdown: string;
};

export type SavedArticle = SavedArticleInput & { id: string; savedAt: string };

/** 목록에 보이는 요약. 본문은 가져오지 않는다. */
export type SavedSummary = {
  id: string;
  title: string;
  site: string;
  url: string;
  savedAt: string;
};

type Row = {
  id: string;
  url: string;
  title: string;
  author: string;
  published: string;
  site: string;
  word_count: number;
  markdown: string;
  saved_at: string;
};

const TABLE = "saved_articles";

/** 같은 사용자의 같은 URL은 한 건만 남긴다. 이미 있으면 최신 스냅샷으로 덮어쓴다. */
export async function saveArticle(
  client: SupabaseClient,
  doc: SavedArticleInput,
): Promise<{ ok: boolean }> {
  const { error } = await client.from(TABLE).upsert(
    {
      url: doc.url,
      title: doc.title,
      author: doc.author,
      published: doc.published,
      site: doc.site,
      word_count: doc.wordCount,
      markdown: doc.markdown,
    },
    { onConflict: "user_id,url" },
  );
  return { ok: !error };
}

export async function listSavedArticles(
  client: SupabaseClient,
): Promise<{ ok: true; items: SavedSummary[] } | { ok: false }> {
  const { data, error } = await client
    .from(TABLE)
    .select("id,title,site,url,saved_at")
    .order("saved_at", { ascending: false });
  if (error || !data) return { ok: false };
  return {
    ok: true,
    items: (data as Pick<Row, "id" | "title" | "site" | "url" | "saved_at">[]).map((row) => ({
      id: row.id,
      title: row.title,
      site: row.site,
      url: row.url,
      savedAt: row.saved_at,
    })),
  };
}

/** 행이 없으면 article이 null이다. 없는 id와 남의 글은 구분되지 않는다. */
export async function getSavedArticle(
  client: SupabaseClient,
  id: string,
): Promise<{ ok: true; article: SavedArticle | null } | { ok: false }> {
  const { data, error } = await client.from(TABLE).select("*").eq("id", id).maybeSingle();
  if (error) return { ok: false };
  if (!data) return { ok: true, article: null };
  const row = data as Row;
  return {
    ok: true,
    article: {
      id: row.id,
      url: row.url,
      title: row.title,
      author: row.author,
      published: row.published,
      site: row.site,
      wordCount: row.word_count,
      markdown: row.markdown,
      savedAt: row.saved_at,
    },
  };
}

export async function deleteSavedArticle(
  client: SupabaseClient,
  id: string,
): Promise<{ ok: boolean }> {
  const { error } = await client.from(TABLE).delete().eq("id", id);
  return { ok: !error };
}

/** 로그인한 뒤 같은 URL을 다시 변환한 결과 화면으로 돌아오는 로그인 경로. */
export function loginPathForSave(url: string): string {
  const back = `/?url=${encodeURIComponent(url)}`;
  return `/auth/login?next=${encodeURIComponent(back)}`;
}

/** 목록과 열기 화면에 보이는 저장 날짜. 서버와 브라우저의 시간대가 달라도 같은 날짜가 나오도록 한국 시간으로 고정한다. */
export function formatSavedDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Seoul",
  });
}
