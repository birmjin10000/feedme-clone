-- 사용자 프로필: Auth 사용자 1명당 1행. 본인만 읽고 수정할 수 있다.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text check (char_length(display_name) <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Data API 역할의 권한. 읽기는 전체 열, 수정은 display_name 열만 허용한다.
-- 삽입과 삭제는 트리거와 외래 키(on delete cascade)가 맡으므로 열어 두지 않는다.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 수정 시각은 애플리케이션이 아니라 DB가 올린다. 생성 시각은 고정한다.
create function public.set_profile_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.created_at = old.created_at;
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_profile_updated_at();

-- 가입하면 프로필을 만든다. 이메일은 이때 한 번만 Auth 사용자에게서 복사한다.
-- created_at과 updated_at은 같은 문장의 now()라서 처음에는 값이 같다.
-- security definer는 auth 스키마 트리거에 필요하다. 실행 권한은 아래에서 모두 회수한다.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 이미 있는 Auth 사용자의 프로필을 채운다. 시각은 이 마이그레이션을 적용한 때로 정해진다.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;
