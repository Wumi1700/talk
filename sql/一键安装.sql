-- =====================================================================
-- TALK 一次性安装（复制全部 → 粘贴到 Supabase SQL Editor → 点 Run）
--
-- 只做「新增」，不会删除你已有的任何东西，跑两遍也没问题。
-- 包含 3 块：
--   1. 搜索词统计（搜索页的「其他人在搜」）
--   2. 管理员名单（后台权限，替代前端邮箱白名单）
--   3. 航线配置（后台「🗺️ 航线」页的数据表）
-- =====================================================================


-- =====================================================================
-- 一、搜索词统计
-- =====================================================================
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


-- =====================================================================
-- 二、管理员名单
-- =====================================================================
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

-- 把站长账号加进管理员名单（邮箱按需修改；跑多少次都不会重复插入）
insert into public.admins (user_id, note)
select id, email from auth.users where email = 'wuumii@outlook.com'
on conflict (user_id) do nothing;

-- 用户表加 role 字段（前端 isAdmin() 会优先读它）
alter table public.profiles add column if not exists role text not null default 'user';

update public.profiles p
   set role = 'admin'
  from auth.users u
 where p.id = u.id and u.email = 'wuumii@outlook.com';

-- 给管理员开「这些表都能写」的权限
-- Supabase 的多条策略是「或」关系，这里只做加法，不影响你已有的规则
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


-- =====================================================================
-- 三、航线配置（后台「航线」页）
-- =====================================================================
create table if not exists public.routes (
  id          text primary key,               -- 唯一标识，写进 profiles.route
  name        text not null,                  -- 显示名，例如「417号航线」
  description text,                           -- 选航线页上的一行说明
  enabled     boolean not null default true,  -- 是否开放
  sort        integer not null default 0,     -- 排序，小的在前
  factions    jsonb   not null default '[]'::jsonb,
  questions   jsonb   not null default '[]'::jsonb,
  locations   jsonb   not null default '[]'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table public.routes add column if not exists locations jsonb not null default '[]'::jsonb;

alter table public.routes enable row level security;

-- 所有人可读（注册页要展示航线）
drop policy if exists "routes_read" on public.routes;
create policy "routes_read" on public.routes for select using (true);

-- 只有管理员能写
drop policy if exists "routes_admin_write" on public.routes;
create policy "routes_admin_write" on public.routes
  for all using (public.is_talk_admin()) with check (public.is_talk_admin());


-- ---------------------------------------------------------------------
-- 内置航线（417 / 240）：第一次执行时自动写入，已存在则跳过
-- ---------------------------------------------------------------------
insert into public.routes (id, name, description, enabled, sort, factions, questions, locations)
values
  ('417号航线', '417号航线', '奇幻大陆 · 精灵 / 矮人 / 人类 / 异人', true, 10, '[{"key":"精灵","name":"精灵","title":"旅人","icon":"🦌","desc":"森林、弓与风","intro":"<b>精灵主用鹿角种下绿草，风将草种散播到各地。</b><br><br>
    落到森林里的种子，生长成为了善用弓箭狩猎的<b>绿林精灵</b>，他们将树苗养育成参天大树，将森林筑成城墙，他们生性热情，心怀泥土，树木，就是他们的家。<br><br>
    落到雪地里的种子，生长成为了善用法术伪装的<b>白地精灵</b>，他们将白雪铺就于身，在的冰原中躲避敌人，雪原的苍茫铸就了他们纯真的性格，白雪，就是他们的衣。<br><br>
    落到山地里的种子，生长成为了精于奔走追捕的<b>山间精灵</b>，他们行走于峭石间，奔走于陡壁中，石林的多变使他们善于算计，难以亲近，石头，就是他们的路。","color":"#3F8F63","weak":"#E8F4ED"},{"key":"矮人","name":"矮人","title":"锻造学徒","icon":"⚒️","desc":"熔炉、塔与铁","intro":"<b>高筑之山的崩塌让紧密相连的石头滚落于地。</b><br><br>
    低处的石头最早停住脚步，落在了高筑之山的遗骸旁，成为了<b>高地矮人</b>，他们遵循先祖的志愿，遗传先祖的技能，精通与武器铸造，勤勤恳恳造塔，如果你不敬于高塔，你会被驱逐。<br><br>
    中间的石头四处停留，形成了<b>平地矮人</b>，在运送石头回到高筑之塔的旅途上学会了商贾之术，他们处事圆滑，机灵狡诈，唯一遵循的准则是：不欺骗高塔，如果你违背准则，你的会被审判。<br><br>
    高处的石头种种落下，打穿地层，停在矿洞里，成为了<b>低地矮人</b>，他们善于迷宫制造却不会制作轨道，为了让石头重见于世，他们锻炼出了超强的记忆力，为了方便运输，他们求助精灵建造铁轨，别和他们吵架，他们嗓门大。","color":"#A9763F","weak":"#F7EFE4"},{"key":"人类","name":"人类","title":"见习法师","icon":"⭐","desc":"学院、书与火","intro":"<b>在夹缝中生存与繁荣的种族。</b><br><br>
    人类没有精灵与生俱来的自然亲和，也没有矮人坚如磐石的体魄。但人类拥有极强的适应力和求知欲，他们在城镇中建立学院，钻研魔法，用智慧与应变在这个世界立足。见习法师们，正在探索这个世界的更多可能。","color":"#3E6BA0","weak":"#E9F0F9"},{"key":"异人","name":"异人","title":"泥娃娃","icon":"🌲","desc":"荒野、部落与本能","intro":"<b>荒野与部落的守望者。</b><br><br>
    他们游离于文明边缘，生性狂野，信奉本能。在荒野深处，他们与自然、与未知的古老力量共生，被其他种族敬畏地称为“泥娃娃”。他们相信生存就是最高的法则。","color":"#7B5BA8","weak":"#F1EBF9"}]'::jsonb, '[{"q":"你更向往哪种环境？","options":[{"text":"森林与远方","faction":"精灵"},{"text":"熔炉与家园","faction":"矮人"},{"text":"城镇与学院","faction":"人类"},{"text":"荒野与部落","faction":"异人"}]},{"q":"面对冲突，你倾向于？","options":[{"text":"回避观察","faction":"精灵"},{"text":"正面硬刚","faction":"矮人"},{"text":"谈判周旋","faction":"人类"},{"text":"直接扑上去","faction":"异人"}]},{"q":"你认为自己最大的优势是？","options":[{"text":"感知与敏捷","faction":"精灵"},{"text":"力量与耐力","faction":"矮人"},{"text":"智慧与应变","faction":"人类"},{"text":"野性与本能","faction":"异人"}]},{"q":"周末你更可能做什么？","options":[{"text":"独自远行","faction":"精灵"},{"text":"打磨手艺","faction":"矮人"},{"text":"泡图书馆","faction":"人类"},{"text":"在野外奔跑","faction":"异人"}]},{"q":"你最看重什么？","options":[{"text":"自由","faction":"精灵"},{"text":"忠诚","faction":"矮人"},{"text":"求知","faction":"人类"},{"text":"生存","faction":"异人"}]},{"q":"对待陌生人的态度？","options":[{"text":"观察后再接近","faction":"精灵"},{"text":"保持警惕但可合作","faction":"矮人"},{"text":"先交流了解","faction":"人类"},{"text":"凭本能决定","faction":"异人"}]}]'::jsonb, '["绿林","荒芜地","红叶镇","石地","白地","洞穴","山地","绿林边缘","白地哨塔","月光林地","高地第一塔楼","低地矿工营","平地贸易站"]'::jsonb),
  ('240号航线', '240号航线', '现实社会 · 240 / 246 / 240-1', true, 20, '[{"key":"240","name":"240","title":"人类","icon":"⚖️","desc":"上城与下城，法与乱","intro":"<b>混乱的都市。</b><br><br>
    这里分为上城和下城，上城的人尽情欢乐，下城的人无限作恶，这里没有法律可言，警察只是一个美观机构，你可以在这里做任何你想做的事，当然，也要注意保护好你自己的生命。","color":"#B8912A","weak":"#FAF3DC"},{"key":"246","name":"246","title":"规训者","icon":"🔳","desc":"只有方，没有圆","intro":"<b>规则之城。</b><br><br>
    这里没有圆，只有方，任何一件事情，都是由规则构成，任何一步，都走向的是一条怪谈，请遵循规则，或者用尽生命力去打破规则。","color":"#B8912A","weak":"#FAF3DC"},{"key":"240-1","name":"240-1","title":"人类","icon":"💥","desc":"正常又不正常的社会","intro":"<b>正常又不正常的人类社会。</b>","color":"#B8912A","weak":"#FAF3DC"}]'::jsonb, '[{"q":"当你看见钱，你会做什么？","options":[{"text":"交给警察","faction":"240-1"},{"text":"自己捡了","faction":"240"},{"text":"无视","faction":"246"}]},{"q":"你经常违规吗？","options":[{"text":"经常","faction":"240"},{"text":"偶尔","faction":"240-1"},{"text":"很少","faction":"246"}]},{"q":"你乐于尝试新事物吗？","options":[{"text":"我喜欢创新","faction":"240"},{"text":"一般","faction":"240-1"},{"text":"我恐惧新事物","faction":"246"}]},{"q":"如果下一秒你会死，你会怎么做？","options":[{"text":"我不想死","faction":"240-1"},{"text":"哦","faction":"240"},{"text":"再活一次","faction":"246"}]},{"q":"你更相信什么？","options":[{"text":"自己","faction":"240"},{"text":"规则","faction":"246"},{"text":"同伴","faction":"240-1"}]}]'::jsonb, '["72号老城","圣彼得庄园","白社区","阿姆斯门特","幸福泉","下城警局","混乱世界管理局","中央法院","黑皇后社区","王城东区","下城区","自由港口"]'::jsonb)
on conflict (id) do nothing;

-- 老数据补上地区（表里已有这两条、但 locations 是空的）
update public.routes set locations = '["绿林","荒芜地","红叶镇","石地","白地","洞穴","山地","绿林边缘","白地哨塔","月光林地","高地第一塔楼","低地矿工营","平地贸易站"]'::jsonb where id = '417号航线' and (locations is null or locations = '[]'::jsonb);
update public.routes set locations = '["72号老城","圣彼得庄园","白社区","阿姆斯门特","幸福泉","下城警局","混乱世界管理局","中央法院","黑皇后社区","王城东区","下城区","自由港口"]'::jsonb where id = '240号航线' and (locations is null or locations = '[]'::jsonb);

-- =====================================================================
-- 四、跑完自检（下面会显示一张小表，数字 > 0 就说明装好了）
-- =====================================================================
select
  (select count(*) from public.admins)                          as 管理员人数,
  (select count(*) from public.search_terms)                    as 已记录搜索词,
  (select count(*) from public.routes)                          as 航线条数,
  (select coalesce(sum(jsonb_array_length(locations)),0) from public.routes) as 地区总数,
  (select count(*) from pg_proc where proname = 'is_talk_admin') as 权限函数,
  (select count(*) from pg_proc where proname = 'bump_search_term') as 搜索函数;
