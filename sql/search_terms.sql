-- =====================================================================
-- TALK · 搜索词统计（“其他人在搜”）
-- 在 Supabase → SQL Editor 里执行一次即可。
-- 未执行也不影响搜索：前端读不到表时会自动退化到 hotsearch 热搜数据。
-- =====================================================================

create table if not exists public.search_terms (
  term       text primary key,
  hits       integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.search_terms enable row level security;

-- 所有人可读（用于展示“其他人在搜”）
drop policy if exists "search_terms_read" on public.search_terms;
create policy "search_terms_read"
  on public.search_terms for select
  using (true);

-- 搜索时自增计数（security definer：只允许 +1，不允许任意写）
create or replace function public.bump_search_term(p_term text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t text;
begin
  t := left(btrim(coalesce(p_term, '')), 40);
  if t is null or t = '' then
    return;
  end if;
  insert into public.search_terms (term, hits, updated_at)
  values (t, 1, now())
  on conflict (term) do update
    set hits = public.search_terms.hits + 1,
        updated_at = now();
end;
$$;

grant execute on function public.bump_search_term(text) to anon, authenticated;

-- 可选：只保留最近最热的 500 个词，避免表无限增长
-- delete from public.search_terms
--  where term not in (select term from public.search_terms order by hits desc limit 500);
