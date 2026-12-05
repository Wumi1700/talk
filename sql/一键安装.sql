-- =====================================================================
-- TALK 一次性安装（复制全部 → 粘贴到 Supabase SQL Editor → 点 Run）
--
-- 这个文件只做「新增」，不会删除你已有的任何东西，跑两遍也没问题。
-- 包含：
--   1. 搜索词统计（搜索页的「其他人在搜」）
--   2. 管理员名单（让后台的权限判断有一个正经依据）
-- =====================================================================

-- ---------------------------------------------------------------------
-- 一、搜索词统计
-- ---------------------------------------------------------------------
create table if not exists public.search_terms (
  term       text primary key,
  hits       integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.search_terms enable row level security;

drop policy if exists "search_terms_read" on public.search_terms;
create policy "search_terms_read"
  on public.search_terms for select
  using (true);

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

-- ---------------------------------------------------------------------
-- 二、管理员名单
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

drop policy if exists "admins_select_self" on public.admins;
create policy "admins_select_self"
  on public.admins for select
  using (auth.uid() = user_id);

create or replace function public.is_talk_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

grant execute on function public.is_talk_admin() to anon, authenticated;

-- 把站长账号加进管理员名单（邮箱可改，跑多少次都不会重复插入）
insert into public.admins (user_id, note)
select id, email from auth.users where email = 'wuumii@outlook.com'
on conflict (user_id) do nothing;

-- 给用户表加一个 role 字段（前端 isAdmin() 会优先读它）
alter table public.profiles add column if not exists role text not null default 'user';

update public.profiles p
   set role = 'admin'
  from auth.users u
 where p.id = u.id and u.email = 'wuumii@outlook.com';

-- 给管理员开「这些表都能写」的权限
-- 说明：Supabase 的权限规则是「多条规定之间取并集」，所以这里加规定
-- 只会让管理员多一份权限，不会影响普通用户已有的规则。
do $$
declare
  t text;
begin
  foreach t in array array['posts','comments','reports','characters','hotsearch','messages','profiles']
  loop
    execute format('drop policy if exists %I on public.%I', 'talk_admin_all_' || t, t);
    execute format(
      'create policy %I on public.%I for all using (public.is_talk_admin()) with check (public.is_talk_admin())',
      'talk_admin_all_' || t, t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 三、跑完自检（会自动显示结果，看到 t / true 就对了）
-- ---------------------------------------------------------------------
select
  (select count(*) from public.admins)                as 管理员人数,
  (select count(*) from public.search_terms)          as 已记录搜索词,
  (select count(*) from pg_proc where proname = 'is_talk_admin') as 权限函数存在;
