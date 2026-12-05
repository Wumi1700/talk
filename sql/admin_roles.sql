-- =====================================================================
-- TALK · 管理员权限（服务端）
-- 目的：把「谁是管理员」从前端白名单挪到数据库，并用 RLS 兜住写权限。
-- 在 Supabase → SQL Editor 执行一次。可重复执行。
-- =====================================================================

-- 1) 管理员名单表 -----------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

-- 只有管理员本人能读到自己这一行；写入只能通过 SQL Editor / service_role
drop policy if exists "admins_select_self" on public.admins;
create policy "admins_select_self"
  on public.admins for select
  using (auth.uid() = user_id);

-- 2) 判定函数 ---------------------------------------------------------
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

-- 3) 把初始管理员加入名单（邮箱按需修改，可加多行）-------------------
insert into public.admins (user_id, note)
select id, email from auth.users where email = 'wuumii@outlook.com'
on conflict (user_id) do nothing;

-- 4) profiles.role（前端 isAdmin() 会优先读它）------------------------
alter table public.profiles add column if not exists role text not null default 'user';

update public.profiles p
   set role = 'admin'
  from auth.users u
 where p.id = u.id and u.email = 'wuumii@outlook.com';

-- 5) 给管理员加「全表放行」策略 ---------------------------------------
--    说明：RLS 的多条 permissive 策略是「或」关系，这里只做加法，
--    不会影响你已有的策略；真正的收紧见下面第 6 步。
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

-- 6) 收紧普通用户的写权限（需要你确认后逐条执行）----------------------
--    先看现状：
--      select policyname, cmd, qual, with_check
--        from pg_policies where schemaname='public' and tablename='comments';
--
--    典型漏洞：策略写成 cmd='UPDATE' and qual='auth.role()=''authenticated'''，
--    等于任何登录用户都能改任意评论（包括把别人的评论 status 改成 hidden）。
--
--    收紧示例（确认列名后再取消注释）：
--      drop policy if exists "comments_update_all" on public.comments;
--      create policy "comments_update_own" on public.comments for update
--        using (auth.uid() = user_id)
--        with check (auth.uid() = user_id);
--
--    同理检查：posts / reports / characters / hotsearch 是否允许 authenticated 直接写。
--    这几张表正常情况下只应该由管理员（is_talk_admin()）写入。

-- 7) 自检 -------------------------------------------------------------
-- select public.is_talk_admin();                       -- 用管理员账号执行应返回 true
-- select * from public.admins;
