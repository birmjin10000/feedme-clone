-- 저장한 글: 변환 결과의 스냅샷. 사용자 1명이 같은 URL을 한 건만 가진다.
create table public.saved_articles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null check (char_length(url) <= 2048),
  title text not null default '',
  author text not null default '',
  published text not null default '',
  site text not null default '',
  word_count integer not null default 0 check (word_count >= 0),
  markdown text not null,
  created_at timestamptz not null default now(),
  saved_at timestamptz not null default now(),
  unique (user_id, url)
);

alter table public.saved_articles enable row level security;

-- Data API 역할의 권한. 소유자 확인은 아래 정책이 맡고, 여기서는 열 단위로 범위를 좁힌다.
-- 갱신은 스냅샷 열만 허용한다. user_id와 created_at은 바꿀 수 없다.
-- url은 upsert(ON CONFLICT DO UPDATE)가 충돌 키 열도 SET에 넣기 때문에 갱신 권한이 필요하다.
revoke all on public.saved_articles from anon, authenticated;
grant select, delete on public.saved_articles to authenticated;
grant insert (url, title, author, published, site, word_count, markdown)
  on public.saved_articles to authenticated;
grant update (url, title, author, published, site, word_count, markdown)
  on public.saved_articles to authenticated;

create policy "saved_articles_select_own"
  on public.saved_articles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "saved_articles_insert_own"
  on public.saved_articles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "saved_articles_update_own"
  on public.saved_articles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "saved_articles_delete_own"
  on public.saved_articles for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 갱신 시각은 DB가 올린다. 같은 URL을 다시 저장하면 목록 맨 위로 올라와야 한다.
create function public.set_saved_article_saved_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.created_at = old.created_at;
  new.saved_at = now();
  return new;
end;
$$;

create trigger saved_articles_set_saved_at
  before update on public.saved_articles
  for each row execute function public.set_saved_article_saved_at();

-- 목록은 최신순으로 읽는다.
create index saved_articles_user_saved_at_idx
  on public.saved_articles (user_id, saved_at desc);
