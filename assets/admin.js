// ===== 版本标记（用于确认浏览器加载的是不是最新文件）=====
const ADMIN_BUILD = '2026-12-05-2320';

// ===== 初始化 =====
let currentCharTab = 'main'; // 'main' 代表主要角色，'npc' 代表 NPC
const SUPABASE_URL = 'https://nsoyywbuqpfhhrezdcly.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zb3l5d2J1cXBmaGhyZXpkY2x5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4MzMyODIsImV4cCI6MjEwNjQwOTI4Mn0.L17d0locmWHjQFykzv9bTjTyLZAk8LDyfSmpxbEnTgg';
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let _unreadCache = { count: 0, t: 0 };

const ADMIN_EMAILS = ['wuumii@outlook.com'];

const ADMIN_LOCATIONS = {
  '417号航线': ['绿林', '荒芜地', '红叶镇', '石地', '白地', '洞穴', '山地', '绿林边缘', '白地哨塔', '月光林地', '高地第一塔楼', '低地矿工营', '平地贸易站'],
  '240号航线': ['72号老城', '圣彼得庄园', '白社区', '阿姆斯门特', '幸福泉', '下城警局', '混乱世界管理局', '中央法院', '黑皇后社区', '王城东区', '下城区', '自由港口'],
  '无定所': ['流浪旅者', '无定所'],
  '未知之地': ['未标记区域']
};
// 当前可用的阵营（来自 routes 配置，读不到就用内置）
function adminFactions() {
  const out = [];
  (EDIT_ROUTES || []).forEach(r => (r.factions || []).forEach(f => {
    if (f && f.key && out.indexOf(f.key) === -1) out.push(f.key);
  }));
  if (!out.length) return ['精灵', '矮人', '人类', '异人', '240', '246', '240-1'];
  return out;
}

// 阵营 → 航线（用于取地区）
function adminRouteOfFaction(faction) {
  return (EDIT_ROUTES || []).find(r => (r.factions || []).some(f => f.key === faction)) || null;
}

// 地区表：航线配置优先，缺失时退回内置常量
function getAdminLocationMap() {
  const map = {};
  (EDIT_ROUTES || []).forEach(r => {
    map[r.name || r.id] = r.locations || [];
  });
  Object.keys(ADMIN_LOCATIONS).forEach(k => {
    if (!map[k] || !map[k].length) map[k] = ADMIN_LOCATIONS[k];
  });
  return map;
}

// ===== 从 app.js 复制的工具函数 =====
function factionIcon(faction) {
  if (faction === '精灵') return '🦌';
  if (faction === '矮人') return '⚒️';
  if (faction === '人类') return '⭐';
  if (faction === '异人') return '🌲';
  if (faction === '240') return '⚖️';
  if (faction === '246') return '🔳';
  if (faction === '240-1') return '💥';
  return '';
}

function factionTitle(faction) {
  if (faction === '精灵') return '旅人';
  if (faction === '矮人') return '锻造学徒';
  if (faction === '人类') return '见习法师';
  if (faction === '异人') return '泥娃娃';
  if (faction === '240' || faction === '246' || faction === '240-1') return '人类';
  return '';
}

let currentUser = null;
let currentProfile = null;
let currentChat = null;
let CHARACTERS = {};
let inboxConversations = [];

// ===== 工具 =====
function $(s, r = document) { return r.querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
function escAttr(s) { return esc(s); }
// 只放行 http(s) / 站内相对路径 / data:image（与 app.js 保持一致）
function safeUrl(url) {
  const u = String(url == null ? '' : url).trim();
  if (!u) return '';
  if (/^(javascript|vbscript|file|blob):/i.test(u)) return '';
  if (/^data:/i.test(u)) return /^data:image\//i.test(u) ? u : '';
  if (/^https?:\/\//i.test(u)) return u;
  if (/^\/\//.test(u)) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
  return u;
}
function showToast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._timer); t._timer = setTimeout(() => t.classList.remove('show'), 2000);
}
function timeAgo(d) {
  if (!d) return '';
  const t = new Date(d);
  const s = Math.floor((Date.now() - t.getTime()) / 1000);
  if (s < 60) return '刚刚';
  if (s < 3600) return Math.floor(s/60) + '分前';
  if (s < 86400) return Math.floor(s/3600) + '小时前';
  if (s < 86400*7) return Math.floor(s/86400) + '天前';
  return t.toLocaleDateString('zh-CN');
}

// ===== 认证 =====
let ADMIN_VERIFIED = false;

// 前端校验只是体验层：真正的边界靠 Supabase RLS（见 sql/admin_roles.sql）
function requireAdmin() {
  if (!ADMIN_VERIFIED) {
    showToast('无权执行该操作');
    return false;
  }
  return true;
}

function isAdminIdentity(user, profile) {
  if (!user) return false;
  if (profile && profile.role === 'admin') return true;
  const metaRole = user.app_metadata && user.app_metadata.role;
  if (metaRole === 'admin') return true;
  return ADMIN_EMAILS.map(e => e.toLowerCase()).includes(String(user.email || '').toLowerCase());
}

async function checkAdmin() {
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    $('#admin-app').innerHTML = '<div class="empty">请先 <a href="index.html">登录</a></div>';
    return false;
  }
  currentUser = user;
  let profile = null;
  try {
    const { data } = await db.from('profiles').select('id, username, faction, role').eq('id', user.id).single();
    profile = data;
  } catch (e) {}
  currentProfile = profile;

  if (!isAdminIdentity(user, profile)) {
    $('#admin-app').innerHTML = '<div class="empty">无权访问</div>';
    return false;
  }
  ADMIN_VERIFIED = true;
  try { EDIT_ROUTES = await fetchRoutesAdmin(); } catch (e) { EDIT_ROUTES = null; }
  $('#admin-email').textContent = user.email;
  try {
    const { data: chars } = await db.from('characters').select('*');
    CHARACTERS = {};
    (chars || []).forEach(c => {
      CHARACTERS[c.handle] = {
        handle: c.handle,
        name: c.name,
        nameEn: c.name_en || '',
        avatar: c.avatar || '',
        banner: c.banner || '',
        bio: c.bio || '',
        baseFollowers: c.base_followers || 0,
        following: c.following || 0,
        location: c.location || '',
        verified: c.verified || '',
        faction: c.faction || '',
        isNPC: c.is_npc || false,
        privacy: c.privacy || { follows: true, likes: true, bookmarks: true },
        follows: c.follows_list || [],
        likes: c.likes_list || [],
        bookmarks: c.bookmarks_list || [],
      };
    });
  } catch (e) {}
  return true;
}

// ===== 导航 =====
function renderNav() {
  const nav = $('#admin-nav');
  const cur = location.hash.slice(1) || 'todo';
  const items = [
    { key: 'todo', icon: '📋', text: '待办' },
    { key: 'inbox', icon: '✉️', text: '私信' },
    { key: 'content', icon: '📝', text: '内容' },
    { key: 'routes', icon: '🗺️', text: '航线' },
    { key: 'characters', icon: '🎭', text: '角色' },
    { key: 'reports', icon: '🚨', text: '举报' },
    { key: 'users', icon: '👥', text: '用户' },
    { key: 'stats', icon: '📊', text: '数据' },
  ];
  nav.innerHTML = items.map(it => `
    <a href="#${it.key}" class="${cur === it.key ? 'active' : ''}">
      <span aria-hidden="true">${it.icon}</span> ${it.text}
    </a>
  `).join('') + `
    <a href="guide.html" target="_blank" rel="noopener" class="nav-guide">
      <span aria-hidden="true">📘</span> 管理员手册
    </a>
  `;
}

// ===== 路由 =====
async function router() {
  const cur = location.hash.slice(1) || 'todo';
  window.scrollTo(0, 0);
  renderNav();
  $('#admin-app').innerHTML = '<div class="empty" style="padding:40px;text-align:center;color:var(--muted);">⏳ 正在加载数据…</div>';
  if (cur === 'todo') return renderTodo();
  if (cur === 'inbox') return renderInbox();
  if (cur === 'content') return renderContent();
  if (cur === 'routes') return renderRoutes();
  if (cur === 'characters') return renderCharacters();
  if (cur === 'reports') return renderReports();
  if (cur === 'users') return renderUsers();
  if (cur === 'stats') return renderStats();
  $('#admin-app').innerHTML = '<div class="empty">未知页面</div>';
}

// ===== 待办首页 =====
async function renderTodo() {
  const root = $('#admin-app');
  root.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const today = new Date(); today.setHours(0,0,0,0);
  const todayISO = today.toISOString();

  const [inbox, reports, comments, users, roleReplies] = await Promise.all([
    db.from('messages').select('*', { count: 'exact', head: true }).eq('is_from_character', false).gte('created_at', todayISO),
    db.from('reports').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    db.from('comments').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
    db.from('profiles').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
    // 查最近 50 条父评论是角色发的，且子评论是用户发的
    db.from('comments').select('id, content, parent_id, created_at')
      .not('parent_id', 'is', null)
      .eq('status', 'visible')
      .order('created_at', { ascending: false })
      .limit(50)
  ]);

  // 过滤出用户回复角色的评论（父评论的 as_character 不为空）
  let userReplyRoleCount = 0;
  if (roleReplies.data && roleReplies.data.length) {
    const parentIds = [...new Set(roleReplies.data.map(c => c.parent_id))];
    const { data: parents } = await db.from('comments').select('id, as_character').in('id', parentIds);
    const parentMap = {};
    (parents || []).forEach(p => { parentMap[p.id] = p; });
    
    // 统计有多少是用户回复了角色
    userReplyRoleCount = roleReplies.data.filter(c => parentMap[c.parent_id] && parentMap[c.parent_id].as_character).length;
  }

  const cards = [
    { icon: '✉️', label: '今日新私信', num: inbox.count || 0, href: '#inbox' },
    { icon: '🚨', label: '待处理举报', num: reports.count || 0, href: '#reports' },
    { icon: '💬', label: '今日新评论', num: comments.count || 0, href: '#content' }, // 跳转到内容管理
    { icon: '👥', label: '今日新用户', num: users.count || 0, href: '#users' },     // 跳转到用户管理
    { icon: '🎭', label: '待看：回复角色', num: userReplyRoleCount, href: '#content' }
  ];

  root.innerHTML = `
    <div class="card"><h3>待办</h3><p style="font-size:13px;color:var(--muted);margin-top:6px;">今天要做的事，一屏看完。</p></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;">
      ${cards.map(c => `
        <div class="card" style="${c.href?'cursor:pointer;':''}" ${c.href?`onclick="location.hash='${c.href}'"`:''}>
          <div style="font-size:28px;margin-bottom:8px;">${c.icon}</div>
          <div style="font-size:30px;font-weight:800;color:var(--primary-dark);">${c.num}</div>
          <div style="font-size:13px;color:var(--muted);margin-top:4px;">${c.label}</div>
        </div>
      `).join('')}
    </div>
  `;
}

// ===== 私信收件箱 =====
async function renderInbox() {
  const root = $('#admin-app');
  root.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const { data: msgs, error } = await db.from('messages')
    .select('id, user_id, character_id, content, created_at, is_from_character')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) { root.innerHTML = '<div class="empty">加载失败：' + esc(error.message) + '</div>'; return; }

  const map = {};
  (msgs || []).forEach(m => {
    const key = m.user_id + '::' + m.character_id;
    if (!map[key]) {
      map[key] = {
        user_id: m.user_id,
        character_id: m.character_id,
        last_at: m.created_at,
        last_msg: m.content,
        last_from: m.is_from_character ? 'role' : 'user',
      };
    }
  });
  inboxConversations = Object.values(map).sort((a, b) => new Date(b.last_at) - new Date(a.last_at));

  const userIds = [...new Set(inboxConversations.map(c => c.user_id))];
  const profileMap = {};
  if (userIds.length) {
    const { data: profiles } = await db.from('profiles').select('id, username, avatar_url').in('id', userIds);
    (profiles || []).forEach(p => { profileMap[p.id] = p; });
  }

  root.innerHTML = `
    <div class="card" style="padding:12px 16px;"><h3>私信收件箱</h3></div>
    <div style="display:grid;grid-template-columns:280px 1fr;gap:16px;height:calc(100vh - 220px);">
      <div class="card" style="overflow-y:auto;padding:8px;" id="inbox-list">
        ${inboxConversations.length === 0 ? '<div class="empty">还没有私信</div>' : inboxConversations.map((c, i) => {
          const p = profileMap[c.user_id] || {};
          const ch = CHARACTERS[c.character_id] || {};
          const name = p.username || '匿名旅者';
          const charName = ch.name || c.character_id;
          const isActive = currentChat && currentChat.user_id === c.user_id && currentChat.character_id === c.character_id;
          return `
            <div onclick="openChat(${i})" style="cursor:pointer;padding:10px;border-radius:8px;margin-bottom:4px;${isActive?'background:var(--primary-light);':''}">
              <div style="font-size:13px;font-weight:600;">${esc(name)} → ${esc(charName)}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                ${c.last_from === 'role' ? '我：' : ''}${esc(c.last_msg.slice(0, 30))}
              </div>
              <div style="font-size:11px;color:var(--muted);margin-top:2px;">${timeAgo(c.last_at)}</div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="card" style="display:flex;flex-direction:column;padding:0;" id="chat-panel">
        <div class="empty" style="margin:auto;padding:40px;">选择左侧一个会话开始回复</div>
      </div>
    </div>
  `;

  if (currentChat) openChat(inboxConversations.findIndex(c => c.user_id === currentChat.user_id && c.character_id === currentChat.character_id));
}

async function openChat(index) {
  if (index < 0 || index >= inboxConversations.length) return;
  const c = inboxConversations[index];
  currentChat = { user_id: c.user_id, character_id: c.character_id };

  // 刷新列表高亮
  document.querySelectorAll('#inbox-list > div').forEach((el, i) => {
    el.style.background = i === index ? 'var(--primary-light)' : '';
  });

  const panel = $('#chat-panel');
  panel.innerHTML = '<div class="empty" style="margin:auto;">加载中…</div>';

  const { data: msgs } = await db.from('messages')
    .select('id, content, created_at, is_from_character')
    .eq('user_id', c.user_id)
    .eq('character_id', c.character_id)
    .order('created_at', { ascending: true });

  const ch = CHARACTERS[c.character_id] || {};
  const p = (await db.from('profiles').select('username').eq('id', c.user_id).single()).data || {};
  const charName = ch.name || c.character_id;
  const userName = p.username || '匿名旅者';

  panel.innerHTML = `
    <div style="padding:12px 16px;border-bottom:1px solid var(--border);">
      <div style="font-size:14px;font-weight:600;">${esc(userName)} → ${esc(charName)}</div>
      <div style="font-size:12px;color:var(--muted);margin-top:2px;">共 ${(msgs||[]).length} 条消息</div>
    </div>
    <div id="chat-messages" style="flex:1;overflow-y:auto;padding:16px;">
      ${(msgs||[]).map(m => {
        const isRole = m.is_from_character;
        const time = new Date(m.created_at).toLocaleString('zh-CN');
        return `
          <div style="margin-bottom:10px;text-align:${isRole?'right':'left'};">
            <div style="display:inline-block;padding:8px 12px;border-radius:12px;background:${isRole?'var(--primary-light)':'var(--bg)'};max-width:70%;text-align:left;font-size:14px;">
              ${esc(m.content)}
            </div>
            <div style="font-size:11px;color:var(--muted);margin-top:4px;">${isRole?'我（'+esc(charName)+'）':esc(userName)} · ${time}</div>
          </div>
        `;
      }).join('')}
    </div>
    <div style="border-top:1px solid var(--border);padding:12px;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        ${['你好，旅者。','收到你的信，我会尽快回复。','很高兴收到你的来信。','请稍等，我需要一点时间。'].map(q => `
          <button class="btn" style="font-size:12px;padding:4px 10px;" onclick="fillQuick('${esc(q)}')">${esc(q)}</button>
        `).join('')}
      </div>
      <div style="display:flex;gap:8px;">
        <textarea id="chat-input" rows="2" placeholder="输入回复…" style="flex:1;padding:8px;border:1px solid var(--border);border-radius:8px;font-family:inherit;resize:none;font-size:14px;"></textarea>
        <button class="btn btn-primary" onclick="sendReply()">发送</button>
      </div>
      <div style="font-size:11px;color:var(--muted);margin-top:6px;">回车发送，Shift+Enter 换行</div>
    </div>
  `;

  const ta = $('#chat-input');
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendReply();
    }
  });
  ta.focus();
  $('#chat-messages').scrollTop = $('#chat-messages').scrollHeight;
}

function fillQuick(text) {
  const ta = $('#chat-input');
  if (ta) { ta.value = text; ta.focus(); }
}

async function sendReply() {
  if (!currentChat) return;
  const ta = $('#chat-input');
  const content = ta.value.trim();
  if (!content) return;
  ta.disabled = true;

  const { error } = await db.from('messages').insert({
    user_id: currentChat.user_id,
    character_id: currentChat.character_id,
    content: content,
    is_from_character: true,
    notified: false
  });

  ta.disabled = false;

  if (error) { showToast('发送失败：' + error.message); return; }
  showToast('已发送');
  ta.value = '';

  // 刷新聊天窗
  const idx = inboxConversations.findIndex(c => c.user_id === currentChat.user_id && c.character_id === currentChat.character_id);
  await renderInbox();
  if (idx >= 0) openChat(idx);
}

// ===== 角色管理 =====
let _charAvatarTmp = '';
let _charFollowsTmp = [];
let _charLikesTmp = [];
let _charBookmarksTmp = [];
let _charBannerTmp = '';

let _allPostsCache = [];

async function renderCharacters() {
  const root = $('#admin-app');
  root.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const [charsRes, postsRes] = await Promise.all([
    db.from('characters').select('*').order('created_at'),
    db.from('posts').select('id, content, character').order('date', { ascending: false }).limit(500)
  ]);

  if (charsRes.error) { root.innerHTML = '<div class="empty">加载失败：' + esc(charsRes.error.message) + '</div>'; return; }

  const allChars = charsRes.data || [];
  _allPostsCache = postsRes.data || [];

  // 根据当前 Tab 筛选角色
  const filteredChars = allChars.filter(c => {
    if (currentCharTab === 'npc') return !!c.is_npc;
    return !c.is_npc; // main
  });

  root.innerHTML = `
    <div class="card" style="padding:12px 16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <!-- 切换 Tab -->
      <div style="display:flex; gap:10px;">
        <button class="btn ${currentCharTab === 'main' ? 'btn-primary' : ''}" onclick="switchCharTab('main')" style="padding:6px 16px; border-radius:20px;">👑 主要角色</button>
        <button class="btn ${currentCharTab === 'npc' ? 'btn-primary' : ''}" onclick="switchCharTab('npc')" style="padding:6px 16px; border-radius:20px;">🤖 NPC角色</button>
      </div>
      <!-- 新建按钮 -->
      <button class="btn" onclick="openCharacterEditor(null)" style="background:var(--text); color:#fff; border:none;">+ 新建角色</button>
    </div>

    <div id="char-list-container">
      ${filteredChars.length === 0 
        ? `<div class="card"><div class="empty">还没有${currentCharTab === 'npc' ? 'NPC' : '主要'}角色</div></div>` 
        : filteredChars.map(c => {
          const initial = (c.name || '?').slice(0, 1);
          const fac = c.faction ? factionIcon(c.faction) + ' ' + c.faction : '中立';
          return `
            <div class="card" style="display:flex;align-items:center;gap:12px;">
              ${c.avatar
                ? `<img src="${esc(c.avatar)}" style="width:44px;height:44px;border-radius:50%;object-fit:cover;flex-shrink:0;">`
                : `<div style="width:44px;height:44px;border-radius:50%;background:var(--primary-light);color:var(--primary-dark);display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;">${esc(initial)}</div>`}
              <div style="flex:1;min-width:0;">
                <div style="font-weight:600;font-size:14px;">
                  ${esc(c.name)}
                  ${c.verified ? `<span class="verified">✓ ${esc(c.verified)}</span>` : ''}
                  ${c.is_npc ? '<span style="font-size:11px;background:#e0e0e0;color:#666;padding:1px 6px;border-radius:10px;margin-left:6px;">NPC</span>' : ''}
                </div>
                <div style="font-size:12px;color:var(--muted);margin-top:2px;">@${esc(c.handle)} · ${fac} · ${c.base_followers || 0} 粉丝</div>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                <button class="btn" style="font-size:12px;padding:4px 10px;" onclick='openCharacterEditor(${JSON.stringify(JSON.stringify(c))})'>编辑</button>
                <button class="btn" style="font-size:12px;padding:4px 10px;border-color:#dc3545;color:#dc3545;" onclick="deleteCharacter('${esc(c.handle)}')">删除</button>
              </div>
            </div>
          `;
        }).join('')
      }
    </div>
  `;
}

// 切换角色分类 Tab
function switchCharTab(tab) {
  if (currentCharTab === tab) return;
  currentCharTab = tab;
  renderCharacters();
}

function openCharacterEditor(jsonStr, preset) {
  preset = preset || null;
  let c = null;
  if (jsonStr) {
    const raw = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
    c = typeof raw === 'string' ? JSON.parse(raw) : raw;
  }

  const isNew = !c;
  const p = c || {
    handle: '', name: '', name_en: '', avatar: '', banner: '', bio: '',
    base_followers: 0, following: 0, location: '', verified: '',
    faction: (preset && preset.faction) || '',
    is_npc: !!(preset && preset.isNPC),
    privacy: { follows: true, likes: true, bookmarks: true }
  };

  _charAvatarTmp = p.avatar || '';
  _charBannerTmp = p.banner || '';
  _charFollowsTmp = [...(p.follows_list || [])];
  _charLikesTmp = [...(p.likes_list || [])];
  _charBookmarksTmp = [...(p.bookmarks_list || [])];
  const privacy = p.privacy || { follows: true, likes: true, bookmarks: true };

  const modal = document.createElement('div');
  modal.id = 'character-editor-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:9999;overflow-y:auto;padding:20px;box-sizing:border-box;';
  modal.innerHTML = `
    <div style="background:#fff;padding:20px;border-radius:12px;max-width:700px;margin:0 auto;box-sizing:border-box;">
      <h3 style="margin-bottom:16px;">${isNew ? '新建角色' : '编辑角色 · ' + esc(p.name)}</h3>

      <div style="margin-bottom:12px;">
        <label style="font-size:12px;color:var(--muted);">背景图（Banner）</label>
        <div style="margin-top:6px;">
          <div id="ce-banner-box" style="width:100%;height:120px;border-radius:8px;background:${_charBannerTmp ? `url('${esc(_charBannerTmp)}') center/cover` : 'var(--bg)'};border:1px solid var(--border);"></div>
          <div style="margin-top:6px;display:flex;gap:6px;">
            <button class="btn" style="font-size:12px;padding:4px 10px;" onclick="pickCharacterImage('banner')">更换背景</button>
            <button class="btn" style="font-size:12px;padding:4px 10px;" onclick="clearCharacterImage('banner')">清除</button>
          </div>
        </div>
      </div>

      <div style="margin-bottom:12px;">
        <label style="font-size:12px;color:var(--muted);">头像</label>
        <div style="margin-top:6px;display:flex;align-items:center;gap:10px;">
          <div id="ce-avatar-box" style="width:72px;height:72px;border-radius:50%;overflow:hidden;background:var(--bg);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;">
            ${_charAvatarTmp ? `<img src="${esc(_charAvatarTmp)}" style="width:100%;height:100%;object-fit:cover;">` : '<span style="color:var(--muted);font-size:12px;">无</span>'}
          </div>
          <button class="btn" style="font-size:12px;padding:4px 10px;" onclick="pickCharacterImage('avatar')">更换头像</button>
          <button class="btn" style="font-size:12px;padding:4px 10px;" onclick="clearCharacterImage('avatar')">清除</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;color:var(--muted);">handle（唯一标识，英文小写）</label>
          <input id="ce-handle" type="text" value="${esc(p.handle)}" ${isNew ? '' : 'disabled'} placeholder="如 daniel" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;${isNew ? '' : 'background:#f5f5f5;'}">
        </div>
        <div>
          <label style="font-size:12px;color:var(--muted);">名字</label>
          <input id="ce-name" type="text" value="${esc(p.name)}" placeholder="如 布兰森·丹尼尔" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;color:var(--muted);">英文名</label>
          <input id="ce-name-en" type="text" value="${esc(p.name_en)}" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
        <div>
          <label style="font-size:12px;color:var(--muted);">认证文字（留空=不认证）</label>
          <input id="ce-verified" type="text" value="${esc(p.verified)}" placeholder="如 高级福灵" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;color:var(--muted);">阵营${preset ? '（在航线页新建，已锁定）' : '（留空=中立）'}</label>
          <select id="ce-faction" ${preset ? 'disabled' : ''} style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;background:${preset ? '#f5f5f5' : '#fff'};">
            <option value="" ${p.faction === '' ? 'selected' : ''}>中立</option>
            ${adminFactions().map(k => `<option value="${escAttr(k)}" ${p.faction === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:12px;color:var(--muted);">地点</label>
          <select id="ce-location" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;background:#fff;">
            <option value="">未选择</option>
            ${Object.entries(getAdminLocationMap()).filter(([region]) => {
              if (!preset || !preset.faction) return true;
              const rt = adminRouteOfFaction(preset.faction);
              return !rt || region === rt.name || region === rt.id;
            }).map(([region, places]) => `
              <optgroup label="${escAttr(region)}">
                ${(places || []).map(place => `<option value="${escAttr(place)}" ${p.location === place ? 'selected' : ''}>${esc(place)}</option>`).join('')}
              </optgroup>
            `).join('')}
          </select>
        </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;color:var(--muted);">基础粉丝数</label>
          <input id="ce-followers" type="number" value="${p.base_followers || 0}" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
        <div>
          <label style="font-size:12px;color:var(--muted);">是否 NPC</label>
          <label style="display:flex;align-items:center;gap:6px;margin-top:10px;font-size:14px;">
            <input id="ce-is-npc" type="checkbox" ${p.is_npc ? 'checked' : ''} ${preset ? 'disabled' : ''}> 是 NPC（不参与用户互动）
          </label>
        </div>
      </div>

      <div style="margin-bottom:12px;">
        <label style="font-size:12px;color:var(--muted);">简介</label>
        <textarea id="ce-bio" rows="3" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;font-family:inherit;resize:vertical;">${esc(p.bio)}</textarea>
      </div>

      <div style="margin-bottom:16px;">
        <label style="font-size:12px;color:var(--muted);">隐私设置（是否公开）</label>
        <div style="display:flex;gap:16px;margin-top:8px;font-size:14px;">
          <label><input type="checkbox" id="ce-p-follows" ${privacy.follows ? 'checked' : ''}> 关注列表</label>
          <label><input type="checkbox" id="ce-p-likes" ${privacy.likes ? 'checked' : ''}> 点赞列表</label>
          <label><input type="checkbox" id="ce-p-bookmarks" ${privacy.bookmarks ? 'checked' : ''}> 收藏列表</label>
        </div>
      </div>

      <details style="margin-bottom:12px;padding:10px;border:1px solid var(--border);border-radius:8px;">
        <summary style="cursor:pointer;font-weight:600;font-size:14px;">关注列表 <span id="ce-follows-count" style="color:var(--muted);font-weight:400;">(${_charFollowsTmp.length})</span></summary>
        <input type="text" placeholder="搜索角色…" oninput="filterList('ce-follows-list', this.value)" style="width:100%;padding:6px;border:1px solid var(--border);border-radius:6px;margin:8px 0 6px;font-size:13px;box-sizing:border-box;">
        <div id="ce-follows-list" style="max-height:240px;overflow-y:auto;">
          ${Object.values(CHARACTERS).filter(c => c.handle !== p.handle).map(c => `
            <label style="display:flex;align-items:center;gap:8px;padding:4px;font-size:13px;cursor:pointer;">
              <input type="checkbox" ${_charFollowsTmp.includes(c.handle) ? 'checked' : ''} onchange="toggleFollowItem('${c.handle}', this.checked)">
              ${factionIcon(c.faction)} ${esc(c.name)} <span style="color:var(--muted);font-size:11px;">@${esc(c.handle)}</span>
            </label>
          `).join('') || '<div style="font-size:13px;color:var(--muted);">没有其他角色</div>'}
        </div>
      </details>

      <details style="margin-bottom:12px;padding:10px;border:1px solid var(--border);border-radius:8px;">
        <summary style="cursor:pointer;font-weight:600;font-size:14px;">点赞列表 <span id="ce-likes-count" style="color:var(--muted);font-weight:400;">(${_charLikesTmp.length})</span></summary>
        <input type="text" placeholder="搜索帖子…" oninput="filterList('ce-likes-list', this.value)" style="width:100%;padding:6px;border:1px solid var(--border);border-radius:6px;margin:8px 0 6px;font-size:13px;box-sizing:border-box;">
        <div id="ce-likes-list" style="max-height:240px;overflow-y:auto;">
          ${_allPostsCache.map(p2 => {
            const ch = CHARACTERS[p2.character] || { name: p2.character };
            const preview = p2.content.slice(0, 60).replace(/\n/g, ' ');
            return `
              <label style="display:flex;align-items:flex-start;gap:8px;padding:4px;font-size:13px;cursor:pointer;">
                <input type="checkbox" ${_charLikesTmp.includes(p2.id) ? 'checked' : ''} onchange="toggleLikeItem('${p2.id}', this.checked)" style="margin-top:3px;">
                <span><b>${esc(ch.name)}</b> · ${esc(preview)}</span>
              </label>
            `;
          }).join('') || '<div style="font-size:13px;color:var(--muted);">没有帖子</div>'}
        </div>
      </details>

      <details style="margin-bottom:12px;padding:10px;border:1px solid var(--border);border-radius:8px;">
        <summary style="cursor:pointer;font-weight:600;font-size:14px;">收藏列表 <span id="ce-bookmarks-count" style="color:var(--muted);font-weight:400;">(${_charBookmarksTmp.length})</span></summary>
        <input type="text" placeholder="搜索帖子…" oninput="filterList('ce-bookmarks-list', this.value)" style="width:100%;padding:6px;border:1px solid var(--border);border-radius:6px;margin:8px 0 6px;font-size:13px;box-sizing:border-box;">
        <div id="ce-bookmarks-list" style="max-height:240px;overflow-y:auto;">
          ${_allPostsCache.map(p2 => {
            const ch = CHARACTERS[p2.character] || { name: p2.character };
            const preview = p2.content.slice(0, 60).replace(/\n/g, ' ');
            return `
              <label style="display:flex;align-items:flex-start;gap:8px;padding:4px;font-size:13px;cursor:pointer;">
                <input type="checkbox" ${_charBookmarksTmp.includes(p2.id) ? 'checked' : ''} onchange="toggleBookmarkItem('${p2.id}', this.checked)" style="margin-top:3px;">
                <span><b>${esc(ch.name)}</b> · ${esc(preview)}</span>
              </label>
            `;
          }).join('') || '<div style="font-size:13px;color:var(--muted);">没有帖子</div>'}
        </div>
      </details>

      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="saveCharacter('${isNew ? 'new' : 'edit'}')">保存</button>
        <button class="btn" onclick="document.getElementById('character-editor-modal').remove()">取消</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function pickCharacterImage(type) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const dialog = document.createElement('div');
    dialog.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
    dialog.innerHTML = `
      <div style="width:100%;max-width:600px;background:#fff;border-radius:12px;padding:16px;box-sizing:border-box;">
        <h3 style="margin-bottom:12px;font-size:16px;">调整${type === 'avatar' ? '头像' : '背景图'}</h3>
        <div style="max-height:60vh;overflow:hidden;background:#f0f0f0;border-radius:8px;">
          <img id="admin-cropper-img" src="${url}" style="max-width:100%;display:block;">
        </div>
        <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;">
          <button class="btn" id="admin-crop-cancel">取消</button>
          <button class="btn btn-primary" id="admin-crop-confirm">确认上传</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);

    const imgEl = dialog.querySelector('#admin-cropper-img');
    let cropper = null;

    imgEl.onload = () => {
      cropper = new Cropper(imgEl, {
        aspectRatio: type === 'avatar' ? 1 : 3, // 头像 1:1，背景 3:1
        viewMode: 1,
        autoCropArea: 0.85,
        background: false,
      });
    };

    dialog.querySelector('#admin-crop-cancel').onclick = () => {
      if (cropper) cropper.destroy();
      URL.revokeObjectURL(url);
      dialog.remove();
    };

    dialog.querySelector('#admin-crop-confirm').onclick = () => {
      if (!cropper) return showToast('图片加载中，请稍候');
      const maxW = type === 'avatar' ? 400 : 1200;
      const maxH = type === 'avatar' ? 400 : 400;
      
      const canvas = cropper.getCroppedCanvas({ width: maxW, height: maxH, imageSmoothingQuality: 'high' });
      
      canvas.toBlob(async (blob) => {
        if (!blob) return showToast('裁剪失败');
        try {
          const path = `characters/${type}s/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
          const { error } = await db.storage.from('post-images').upload(path, blob, { contentType: 'image/webp' });
          if (error) throw error;
          
          const { data: { publicUrl } } = db.storage.from('post-images').getPublicUrl(path);
          
          if (type === 'avatar') {
            _charAvatarTmp = publicUrl;
            document.getElementById('ce-avatar-box').innerHTML = `<img src="${esc(publicUrl)}" style="width:100%;height:100%;object-fit:cover;">`;
          } else {
            _charBannerTmp = publicUrl;
            document.getElementById('ce-banner-box').style.background = `url('${publicUrl}') center/cover`;
          }
          showToast('已上传');
          if (cropper) cropper.destroy();
          URL.revokeObjectURL(url);
          dialog.remove();
        } catch (e) {
          showToast('上传失败：' + (e.message || '未知错误'));
        }
      }, 'image/webp', 0.8);
    };
  };
  input.click();
}

function clearCharacterImage(type) {
  if (type === 'avatar') {
    _charAvatarTmp = '';
    document.getElementById('ce-avatar-box').innerHTML = '<span style="color:var(--muted);font-size:12px;">无</span>';
  } else {
    _charBannerTmp = '';
    document.getElementById('ce-banner-box').style.background = 'var(--bg)';
  }
}

function toggleFollowItem(handle, checked) {
  if (checked) {
    if (!_charFollowsTmp.includes(handle)) _charFollowsTmp.push(handle);
  } else {
    _charFollowsTmp = _charFollowsTmp.filter(h => h !== handle);
  }
  document.getElementById('ce-follows-count').textContent = '(' + _charFollowsTmp.length + ')';
}

function toggleLikeItem(postId, checked) {
  if (checked) {
    if (!_charLikesTmp.includes(postId)) _charLikesTmp.push(postId);
  } else {
    _charLikesTmp = _charLikesTmp.filter(id => id !== postId);
  }
  document.getElementById('ce-likes-count').textContent = '(' + _charLikesTmp.length + ')';
}

function toggleBookmarkItem(postId, checked) {
  if (checked) {
    if (!_charBookmarksTmp.includes(postId)) _charBookmarksTmp.push(postId);
  } else {
    _charBookmarksTmp = _charBookmarksTmp.filter(id => id !== postId);
  }
  document.getElementById('ce-bookmarks-count').textContent = '(' + _charBookmarksTmp.length + ')';
}

function filterList(listId, q) {
  const list = document.getElementById(listId);
  if (!list) return;
  const lower = q.toLowerCase();
  list.querySelectorAll('label').forEach(lbl => {
    lbl.style.display = lbl.textContent.toLowerCase().includes(lower) ? '' : 'none';
  });
}

async function saveCharacter(mode) {
  if (!requireAdmin()) return;
  const handle = document.querySelector('#ce-handle').value.trim();
  const name = document.querySelector('#ce-name').value.trim();
  if (!handle) return showToast('请填写 handle');
  if (!name) return showToast('请填写名字');
  if (!/^[a-z0-9\-]+$/.test(handle)) return showToast('handle 只能用小写字母、数字、短横线');

  const payload = {
    handle,
    name,
    name_en: document.querySelector('#ce-name-en').value.trim(),
    avatar: _charAvatarTmp,
    banner: _charBannerTmp,
    bio: document.querySelector('#ce-bio').value,
    base_followers: parseInt(document.querySelector('#ce-followers').value) || 0,
    location: document.querySelector('#ce-location').value.trim(),
    verified: document.querySelector('#ce-verified').value.trim(),
    faction: document.querySelector('#ce-faction').value,
    is_npc: document.querySelector('#ce-is-npc').checked,
    privacy: {
      follows: document.querySelector('#ce-p-follows').checked,
      likes: document.querySelector('#ce-p-likes').checked,
      bookmarks: document.querySelector('#ce-p-bookmarks').checked
    },
    follows_list: _charFollowsTmp,
    likes_list: _charLikesTmp,
    bookmarks_list: _charBookmarksTmp,
  };

  let err;
  if (mode === 'new') {
    const { error } = await db.from('characters').insert(payload);
    err = error;
  } else {
    const { error } = await db.from('characters').update(payload).eq('handle', handle);
    err = error;
  }

  if (err) return showToast('保存失败：' + err.message);
  showToast('已保存');
  document.getElementById('character-editor-modal').remove();
  sessionStorage.removeItem('talk_data_cache_v2');
  localStorage.setItem('talk_data_version', Date.now().toString());
  renderCharacters();
}

async function deleteCharacter(handle) {
  if (!requireAdmin()) return;
  const { count: postCount } = await db.from('posts').select('*', { count: 'exact', head: true }).eq('character', handle);
  const msg = (postCount > 0)
    ? `该角色有 ${postCount} 条帖子，删除后这些帖子的作者会显示成未知角色。\n\n确定删除「${handle}」吗？`
    : `确定删除角色「${handle}」吗？`;
  if (!confirm(msg)) return;

  const { error } = await db.from('characters').delete().eq('handle', handle);
  if (error) return showToast('删除失败：' + error.message);
  showToast('已删除');
  sessionStorage.removeItem('talk_data_cache_v2');
  localStorage.setItem('talk_data_version', Date.now().toString());
  renderCharacters();
}

// ===== 内容管理 =====
let contentSubTab = 'main';   // main | forum | hotsearch
let contentFilter = '';        // 角色 handle 或 阵营名，空=全部

async function renderContent() {
  const root = $('#admin-app');
  root.innerHTML = `
    <div class="card" style="padding:12px 16px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn ${contentSubTab==='main'?'btn-primary':''}" onclick="switchContentTab('main')">📝 主页帖子</button>
        <button class="btn ${contentSubTab==='forum'?'btn-primary':''}" onclick="switchContentTab('forum')">⚔️ 论坛帖子</button>
        <button class="btn ${contentSubTab==='hotsearch'?'btn-primary':''}" onclick="switchContentTab('hotsearch')">🔥 热搜</button>
      </div>
    </div>
    <div id="content-body"></div>
  `;
  if (contentSubTab === 'main') return renderMainPosts();
  if (contentSubTab === 'forum') return renderForumPosts();
  if (contentSubTab === 'hotsearch') return renderHotsearchEdit();
}

function switchContentTab(tab) {
  contentSubTab = tab;
  contentFilter = '';
  renderContent();
}

// ===== 主页帖子 =====
async function renderMainPosts() {
  const body = $('#content-body');
  body.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const { data: posts, error } = await db.from('posts')
    .select('id, character, date, content, faction, post_type, is_pinned')
    .eq('post_type', 'main')
    .order('date', { ascending: false });

  if (error) { body.innerHTML = '<div class="empty">加载失败：' + esc(error.message) + '</div>'; return; }

  // 按角色分组
  const grouped = {};
  (posts || []).forEach(p => {
    if (!grouped[p.character]) grouped[p.character] = [];
    grouped[p.character].push(p);
  });

  const allChars = Object.keys(CHARACTERS).sort();
  
  // 👈 核心：区分主要角色和 NPC
  const mainChars = Object.values(CHARACTERS).filter(c => !c.isNPC);
  const npcChars = Object.values(CHARACTERS).filter(c => c.isNPC);

  body.innerHTML = `
    <div class="card" style="padding:16px;">
      <!-- 搜索框 -->
      <div style="margin-bottom:12px;">
        <input id="admin-role-search" type="text" placeholder="输入角色名字搜索…" oninput="filterAdminRoles(this.value)" style="width:100%;max-width:320px;padding:8px 12px;border:1px solid var(--border);border-radius:20px;font-size:13px;outline:none;">
      </div>

      <!-- 第一排：主要角色 -->
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
        <span style="font-size:13px;color:var(--muted);font-weight:bold;width:40px;">主要：</span>
        <button class="btn role-btn ${contentFilter===''?'btn-primary':''}" data-name="全部" style="padding:4px 12px;font-size:13px;" onclick="filterContent('')">全部</button>
        ${mainChars.map(c => {
          const cnt = (grouped[c.handle] || []).length;
          return `<button class="btn role-btn ${contentFilter===c.handle?'btn-primary':''}" data-name="${esc(c.name)} ${esc(c.handle)}" style="padding:4px 12px;font-size:13px;" onclick="filterContent('${c.handle}')">${c.faction ? factionIcon(c.faction) + ' ' : ''}${esc(c.name)} (${cnt})</button>`;
        }).join('')}
      </div>

      <!-- 第二排：NPC角色 -->
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <span style="font-size:13px;color:var(--muted);font-weight:bold;width:40px;">NPC：</span>
        ${npcChars.map(c => {
          const cnt = (grouped[c.handle] || []).length;
          return `<button class="btn role-btn ${contentFilter===c.handle?'btn-primary':''}" data-name="${esc(c.name)} ${esc(c.handle)}" style="padding:4px 12px;font-size:13px;" onclick="filterContent('${c.handle}')">${c.faction ? factionIcon(c.faction) + ' ' : ''}${esc(c.name)} (${cnt})</button>`;
        }).join('')}
      </div>
    </div>

    <div id="content-list">
      ${renderMainPostsList(grouped, allChars)}
    </div>
  `;
}

// 前台搜索过滤角色按钮
function filterAdminRoles(keyword) {
  const lower = keyword.toLowerCase();
  document.querySelectorAll('.role-btn').forEach(btn => {
    const name = btn.getAttribute('data-name').toLowerCase();
    if (name.includes(lower) || !lower) {
      btn.style.display = 'inline-block';
    } else {
      btn.style.display = 'none';
    }
  });
}

function filterContent(handle) {
  contentFilter = handle;
  renderContent();
}

function renderMainPostsList(grouped, allChars) {
  const keys = contentFilter ? [contentFilter] : allChars;
  if (!keys.length) return '<div class="card"><div class="empty">还没有角色</div></div>';

  return keys.map(handle => {
    const c = CHARACTERS[handle] || { name: handle };
    const list = grouped[handle] || [];
    return `
      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="font-weight:700;font-size:15px;">
            ${factionIcon(c.faction)} ${esc(c.name)} <span style="font-size:12px;color:var(--muted);font-weight:400;">(@${esc(handle)} · ${list.length} 条)</span>
          </div>
          <button class="btn" style="padding:4px 10px;font-size:12px;" onclick="openPostEditor('', '${handle}', 'main')">+ 新建</button>
        </div>
        ${list.length === 0
          ? '<div style="font-size:13px;color:var(--muted);padding:8px 0;">还没有帖子</div>'
          : list.map(p => `
            <div style="padding:10px;border-radius:8px;background:var(--bg);margin-bottom:6px;cursor:pointer;" onclick="openPostEditor('${p.id}', '', 'main')">
              <div style="font-size:13px;color:var(--muted);margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;">
                <span>${esc(p.date || '')} ${p.is_pinned ? '<span style="color:#E76F51;font-weight:bold;margin-left:6px;">[置顶]</span>' : ''}</span>
                <button class="btn" style="padding:2px 8px;font-size:11px;" onclick="event.stopPropagation(); adminTogglePinPost('${p.id}', ${p.is_pinned || false})">${p.is_pinned ? '取消置顶' : '置顶'}</button>
              </div>
              <div style="font-size:14px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${esc(p.content.slice(0, 100))}</div>
            </div>
          `).join('')}
      </div>
    `;
  }).join('');
}

// ===== 论坛帖子（先做列表，编辑功能跟主页一样）=====
async function renderForumPosts() {
  const body = $('#content-body');
  body.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const { data: posts, error } = await db.from('posts')
    .select('id, character, date, content, faction, post_type')
    .eq('post_type', 'forum')
    .order('date', { ascending: false });

  if (error) { body.innerHTML = '<div class="empty">加载失败：' + esc(error.message) + '</div>'; return; }

  const grouped = {};
  (posts || []).forEach(p => {
    if (!grouped[p.faction]) grouped[p.faction] = [];
    grouped[p.faction].push(p);
  });

  const allFactions = ['精灵', '矮人', '人类', '异人', '240', '246', '240-1'];

  body.innerHTML = `
    <div class="card" style="padding:12px 16px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <span style="font-size:13px;color:var(--muted);">阵营：</span>
        <button class="btn ${contentFilter===''?'btn-primary':''}" style="padding:4px 12px;font-size:13px;" onclick="filterContent('')">全部</button>
        ${allFactions.map(f => `<button class="btn ${contentFilter===f?'btn-primary':''}" style="padding:4px 12px;font-size:13px;" onclick="filterContent('${f}')">${factionIcon(f)} ${f}</button>`).join('')}
      </div>
    </div>
    <div id="content-list">
      ${renderForumPostsList(grouped, allFactions)}
    </div>
  `;
}

function renderForumPostsList(grouped, allFactions) {
  const keys = contentFilter ? [contentFilter] : allFactions;
  return keys.map(f => {
    const list = grouped[f] || [];
    if (!list.length && contentFilter !== f) return '';
    return `
      <div class="card" style="padding:12px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="font-weight:700;font-size:15px;">
            ${factionIcon(f)} ${esc(f)} 论坛 <span style="font-size:12px;color:var(--muted);font-weight:400;">(${list.length} 条)</span>
          </div>
          <button class="btn" style="padding:4px 10px;font-size:12px;" onclick="openPostEditor('', '', 'forum', '${f}')">+ 新建</button>
        </div>
        ${list.length === 0 ? '<div style="font-size:13px;color:var(--muted);">暂无帖子</div>' : list.map(p => `
          <div style="padding:10px;border-radius:8px;background:var(--bg);margin-bottom:6px;cursor:pointer;" onclick="openPostEditor('${p.id}', '', 'forum')">
            <div style="font-size:13px;color:var(--muted);margin-bottom:4px;">${esc(p.date || '')} · @${esc(p.character)}</div>
            <div style="font-size:14px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${esc(p.content.slice(0, 100))}</div>
          </div>
        `).join('')}
      </div>
    `;
  }).join('');
}

// ===== 热搜编辑 =====
async function renderHotsearchEdit() {
  const body = $('#content-body');
  body.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const { data, error } = await db.from('hotsearch').select('*').order('faction').order('rank');
  if (error) { body.innerHTML = '<div class="empty">加载失败：' + esc(error.message) + '</div>'; return; }

  const byFaction = {};
  (data || []).forEach(r => {
    if (!byFaction[r.faction]) byFaction[r.faction] = [];
    byFaction[r.faction].push(r);
  });

  const factions = ['精灵', '矮人', '人类', '异人', '240'];

  body.innerHTML = factions.map(f => {
    const list = byFaction[f] || [
      { id: '', rank: 1, text: '', url: '' },
      { id: '', rank: 2, text: '', url: '' },
      { id: '', rank: 3, text: '', url: '' },
    ];
    return `
      <div class="card" id="hot-card-${f}">
        <div style="font-weight:700;margin-bottom:12px;">${factionIcon(f)} ${esc(f)} 热搜</div>
        ${[1, 2, 3].map(rank => {
          const item = list.find(x => x.rank === rank) || { text: '', url: '' };
          return `
            <div style="display:flex;gap:8px;margin-bottom:8px;align-items:center;">
              <span style="width:24px;font-weight:700;color:var(--muted);">${rank}</span>
              <input class="hot-text-${f}-${rank}" type="text" value="${esc(item.text)}" placeholder="热搜文字" style="flex:2;padding:8px;border:1px solid var(--border);border-radius:8px;">
              <input class="hot-url-${f}-${rank}" type="text" value="${esc(item.url)}" placeholder="跳转链接（可选）" style="flex:2;padding:8px;border:1px solid var(--border);border-radius:8px;">
            </div>
          `;
        }).join('')}
        <button class="btn btn-primary" style="margin-top:4px;" onclick="saveHotsearch('${f}')">保存 ${esc(f)} 热搜</button>
      </div>
    `;
  }).join('');
}

async function saveHotsearch(faction) {
  if (!requireAdmin()) return;
  const items = [];
  for (const rank of [1, 2, 3]) {
    const text = document.querySelector(`.hot-text-${faction}-${rank}`).value.trim();
    const url = document.querySelector(`.hot-url-${faction}-${rank}`).value.trim();
    if (text) items.push({ faction, rank, text, url });
  }

  await db.from('hotsearch').delete().eq('faction', faction);
  if (items.length) {
    const { error } = await db.from('hotsearch').insert(items);
    if (error) return showToast('保存失败：' + error.message);
  }
  showToast(faction + ' 热搜已保存');
}

async function openCommentsPanel(postId) {
  let replyToId = null; // 当前展开回复框的评论 ID
  let filterMode = 'all';

  const modal = document.createElement('div');
  modal.id = 'comments-panel-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:9999;overflow-y:auto;padding:20px;box-sizing:border-box;';
  document.body.appendChild(modal);

  async function refresh() {
    modal.innerHTML = '<div style="background:#fff;padding:20px;border-radius:12px;max-width:700px;margin:0 auto;"><div class="empty">加载中…</div></div>';

    const { data: comments, error } = await db.from('comments')
      .select('id, content, created_at, user_id, as_character, status, parent_id, is_pinned')
      .eq('post_id', postId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: true });

    if (error) {
      modal.innerHTML = '<div style="background:#fff;padding:20px;border-radius:12px;max-width:700px;margin:0 auto;"><div class="empty">加载失败：' + esc(error.message) + '</div></div>';
      return;
    }

    const userIds = [...new Set((comments || []).filter(c => !c.as_character && c.user_id).map(c => c.user_id))];
    const profileMap = {};
    if (userIds.length) {
      const { data: profs } = await db.from('profiles').select('id, username').in('id', userIds);
      (profs || []).forEach(p => { profileMap[p.id] = p; });
    }

    let visible = (comments || []).filter(c => c.status !== 'hidden');
    if (filterMode === 'role') visible = visible.filter(c => c.as_character);
    if (filterMode === 'user') visible = visible.filter(c => !c.as_character);

    const allVisible = (comments || []).filter(c => c.status !== 'hidden');
    const hiddenCount = (comments || []).length - allVisible.length;

    // 平铺构建
    const childrenMap = {};
    visible.forEach(c => {
      if (c.parent_id) {
        if (!childrenMap[c.parent_id]) childrenMap[c.parent_id] = [];
        childrenMap[c.parent_id].push(c);
      }
    });

    function collectDescendants(commentId, result = []) {
      if (childrenMap[commentId]) {
        childrenMap[commentId].forEach(child => {
          result.push(child);
          collectDescendants(child.id, result);
        });
      }
      return result;
    }

    function renderOne(c, isReply) {
      let name, avatar, isRole = !!c.as_character;
      if (isRole) {
        const ch = CHARACTERS[c.as_character] || { name: c.as_character };
        name = ch.name + '（角色）';
        avatar = factionIcon(ch.faction) || '🎭';
      } else {
        const p = profileMap[c.user_id] || {};
        name = p.username || '匿名';
        avatar = '👤';
      }
      const hidden = c.status === 'hidden';
      const isReplying = replyToId === c.id;

      return `
        <div style="padding:10px;border-radius:8px;background:${hidden ? '#f5c2c7' : (isRole ? '#f3eaff' : 'var(--bg)')};margin-bottom:8px;${isReply ? 'margin-left:24px;border-left:2px solid var(--border);' : ''}">
          <div style="font-size:12px;color:var(--muted);margin-bottom:4px;display:flex;align-items:center;gap:6px;">
            ${avatar} ${esc(name)} · ${new Date(c.created_at).toLocaleString('zh-CN')}
            ${c.is_pinned ? '<span style="font-size:10px;background:#E76F51;color:#fff;padding:1px 6px;border-radius:4px;">置顶</span>' : ''}
            ${hidden ? ' · <span style="color:#b02a37;">已隐藏</span>' : ''}
          </div>
          <div style="font-size:13px;margin-bottom:8px;word-break:break-word;">${esc(c.content)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn" style="font-size:12px;padding:2px 10px;" onclick="adminStartReply('${c.id}')">回复</button>
            <button class="btn" style="font-size:12px;padding:2px 10px;" onclick="adminTogglePin('${c.id}', ${c.is_pinned})">${c.is_pinned ? '取消置顶' : '置顶'}</button>
            ${hidden
              ? `<button class="btn" style="font-size:12px;padding:2px 10px;" onclick="adminShowComment('${c.id}')">恢复显示</button>`
              : `<button class="btn" style="font-size:12px;padding:2px 10px;border-color:#dc3545;color:#dc3545;" onclick="adminHideCommentDirect('${c.id}')">隐藏</button>`}
            <button class="btn" style="font-size:12px;padding:2px 10px;border-color:#dc3545;color:#dc3545;" onclick="adminDeleteComment('${c.id}')">删除</button>
          </div>
          ${isReplying ? `
            <div style="margin-top:10px;padding:10px;background:#fff;border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">以角色身份回复：</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <select id="reply-char-${c.id}" style="padding:6px;border:1px solid var(--border);border-radius:6px;background:#fff;font-size:13px;">
                  ${Object.values(CHARACTERS).map(ch => `<option value="${ch.handle}">${esc(ch.name)}</option>`).join('')}
                </select>
                <input id="reply-content-${c.id}" type="text" placeholder="回复内容…" maxlength="500" style="flex:1;min-width:200px;padding:6px;border:1px solid var(--border);border-radius:6px;font-size:13px;">
                <button class="btn btn-primary" style="font-size:13px;" onclick="adminSubmitReply('${postId}', '${c.id}')">发送</button>
                <button class="btn" style="font-size:13px;" onclick="adminCancelReply()">取消</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    let listHTML = '';
    const roots = visible.filter(c => !c.parent_id);
    roots.forEach(root => {
      listHTML += renderOne(root, false);
      const descendants = collectDescendants(root.id);
      descendants.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      descendants.forEach(desc => {
        listHTML += renderOne(desc, true);
      });
    });

    modal.innerHTML = `
      <div style="background:#fff;padding:20px;border-radius:12px;max-width:700px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3 style="margin:0;">评论管理 · 帖子 ${esc(postId)}</h3>
          <button class="btn" onclick="document.getElementById('comments-panel-modal').remove()">关闭</button>
        </div>

        <div style="padding:12px;background:var(--primary-light);border-radius:8px;margin-bottom:16px;">
          <div style="font-size:13px;font-weight:600;margin-bottom:8px;">以角色身份发评论（顶层）</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="cm-char-select" style="padding:8px;border:1px solid var(--border);border-radius:8px;background:#fff;">
              ${Object.values(CHARACTERS).map(c => `<option value="${c.handle}">${esc(c.name)}${c.verified ? ' ✓' : ''}</option>`).join('')}
            </select>
            <input id="cm-char-content" type="text" placeholder="以角色身份写评论…" maxlength="500" style="flex:1;min-width:200px;padding:8px;border:1px solid var(--border);border-radius:8px;">
            <button class="btn btn-primary" onclick="adminPostAsCharacter('${postId}')">发布</button>
          </div>
        </div>

        <div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;">
          <button class="btn ${filterMode==='all'?'btn-primary':''}" style="font-size:12px;padding:4px 12px;" onclick="adminSetCommentFilter('all')">全部</button>
          <button class="btn ${filterMode==='role'?'btn-primary':''}" style="font-size:12px;padding:4px 12px;" onclick="adminSetCommentFilter('role')">只看角色</button>
          <button class="btn ${filterMode==='user'?'btn-primary':''}" style="font-size:12px;padding:4px 12px;" onclick="adminSetCommentFilter('user')">只看用户</button>
          <span style="font-size:12px;color:var(--muted);margin-left:auto;">${allVisible.length} 条可见 · ${hiddenCount} 条已隐藏</span>
        </div>

        <div id="comments-list-container">
          ${listHTML || '<div class="empty">没有评论</div>'}
        </div>
      </div>
    `;
  }

  window._refreshCommentsPanel = refresh;
  window._setCommentFilter = (mode) => { filterMode = mode; refresh(); };
  window._startReply = (id) => { replyToId = id; refresh(); };
  window._cancelReply = () => { replyToId = null; refresh(); };

  await refresh();
}

function adminSetCommentFilter(mode) {
  if (window._setCommentFilter) window._setCommentFilter(mode);
}
function adminStartReply(commentId) {
  if (window._startReply) window._startReply(commentId);
}
function adminCancelReply() {
  if (window._cancelReply) window._cancelReply();
}

async function adminTogglePin(commentId, currentStatus) {
  if (!requireAdmin()) return;
  const newStatus = !currentStatus;
  const { error } = await db.from('comments').update({ is_pinned: newStatus }).eq('id', commentId);
  if (error) return showToast('操作失败：' + error.message);
  showToast(newStatus ? '已置顶' : '已取消置顶');
  if (window._refreshCommentsPanel) await window._refreshCommentsPanel();
}

async function adminSubmitReply(postId, parentId) {
  if (!requireAdmin()) return;
  const handle = document.querySelector(`#reply-char-${parentId}`).value;
  const content = document.querySelector(`#reply-content-${parentId}`).value.trim();
  if (!content) return showToast('请输入回复内容');

  const { data: newComment, error } = await db.from('comments').insert({
    post_id: postId,
    user_id: null,
    content: content,
    as_character: handle,
    parent_id: parentId,
    status: 'visible'
  }).select('id').single();

  if (error) return showToast('回复失败：' + error.message);

  // 通知被回复的用户
  const { data: parentComment } = await db.from('comments').select('user_id').eq('id', parentId).single();
  if (parentComment && parentComment.user_id) {
    const charInfo = CHARACTERS[handle] || {};
    await db.from('notifications').insert({
      user_id: parentComment.user_id,
      sender_id: null,
      sender_name: charInfo.name || handle,
      sender_avatar: charInfo.avatar || '',
      type: 'reply_comment',
      target_id: newComment.id,
      extra_text: content.slice(0, 30),
      is_read: false
    });
  }
  
  showToast('已回复');
  if (window._cancelReply) window._cancelReply(); // 关闭回复框并刷新列表
}

async function adminPostAsCharacter(postId) {
  if (!requireAdmin()) return;
  const handle = document.querySelector('#cm-char-select').value;
  const content = document.querySelector('#cm-char-content').value.trim();
  if (!content) return showToast('请输入内容');

  const { error } = await db.from('comments').insert({
    post_id: postId,
    user_id: null,
    content: content,
    as_character: handle,
    status: 'visible'
  });

  if (error) return showToast('发布失败：' + error.message);
  showToast('已发布');
  document.querySelector('#cm-char-content').value = '';
  if (window._refreshCommentsPanel) await window._refreshCommentsPanel();
}

async function adminHideCommentDirect(commentId) {
  if (!requireAdmin()) return;
  await db.from('comments').update({ status: 'hidden' }).eq('id', commentId);
  showToast('已隐藏');
  if (window._refreshCommentsPanel) await window._refreshCommentsPanel();
}

async function adminShowComment(commentId) {
  if (!requireAdmin()) return;
  await db.from('comments').update({ status: 'visible' }).eq('id', commentId);
  showToast('已恢复');
  if (window._refreshCommentsPanel) await window._refreshCommentsPanel();
}

async function adminDeleteComment(commentId) {
  if (!requireAdmin()) return;
  if (!confirm('确定永久删除这条评论吗？')) return;
  await db.from('comments').delete().eq('id', commentId);
  showToast('已删除');
  if (window._refreshCommentsPanel) await window._refreshCommentsPanel();
}

// ===== 图片上传到 Supabase Storage =====
async function uploadPostImage(file) {
  // 压缩到 800px 宽，质量 0.8
  const blob = await compressImage(file, 800, 1200, 0.8);
  const path = `posts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
  const { error } = await db.storage.from('post-images').upload(path, blob, {
    contentType: 'image/webp',
    upsert: false
  });
  if (error) throw error;
  const { data: { publicUrl } } = db.storage.from('post-images').getPublicUrl(path);
  return publicUrl;
}

// 前端压缩（Canvas → WebP）
function compressImage(file, maxW, maxH, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      const ratio = Math.min(maxW / width, maxH / height, 1);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('压缩失败')), 'image/webp', quality);
    };
    img.onerror = () => reject(new Error('图片读取失败'));
    img.src = URL.createObjectURL(file);
  });
}

// 触发文件选择
function pickImages(callback) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';
  input.multiple = true;
  input.onchange = async () => {
    const files = Array.from(input.files || []);
    if (!files.length) return;
    for (const f of files) {
      try {
        const url = await uploadPostImage(f);
        callback(url);
      } catch (e) {
        showToast('上传失败：' + (e.message || '未知错误'));
      }
    }
  };
  input.click();
}

// 图片列表渲染
function renderImageList(images) {
  if (!images.length) return '<div style="font-size:12px;color:var(--muted);">还没有图片</div>';
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;">${images.map((url, i) => `
    <div style="position:relative;width:100px;height:100px;border-radius:8px;overflow:hidden;background:var(--bg);">
      <img src="${esc(url)}" style="width:100%;height:100%;object-fit:cover;">
      <button onclick="removeImage(${i})" style="position:absolute;top:2px;right:2px;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,0.6);color:#fff;border:none;cursor:pointer;font-size:14px;line-height:1;">×</button>
    </div>
  `).join('')}</div>`;
}

let _editorImages = [];

function removeImage(index) {
  _editorImages.splice(index, 1);
  const el = document.getElementById('pe-image-list');
  if (el) el.innerHTML = renderImageList(_editorImages);
}

function addImageToEditor(url) {
  _editorImages.push(url);
  const el = document.getElementById('pe-image-list');
  if (el) el.innerHTML = renderImageList(_editorImages);
}



// ===== 帖子编辑器 =====
async function openPostEditor(postId, characterHandle, postType, defaultFaction) {
  let post = null;
  if (postId) {
    const { data } = await db.from('posts').select('*').eq('id', postId).single();
    post = data;
  }

  const isNew = !post;
  const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomStr = Math.floor(Math.random() * 90000 + 10000);
  const autoId = `${todayStr}-${randomStr}`;
  
  const p = post || {
    id: autoId,
    character: characterHandle || '',
    date: new Date().toISOString().slice(0, 10),
    tags: [],
    location: '',
    images: [],
    content: '',
    post_type: postType || 'main',
    faction: defaultFaction || '',
    poll_data: post ? post.poll_data : null 
  };

  const modal = document.createElement('div');
  modal.id = 'post-editor-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:9999;overflow-y:auto;padding:20px;box-sizing:border-box;';
  modal.innerHTML = `
    <div style="background:#fff;padding:20px;border-radius:12px;max-width:700px;margin:0 auto;box-sizing:border-box;">
      <h3 style="margin-bottom:16px;">${isNew ? '新建' : '编辑'} ${p.post_type === 'forum' ? '论坛' : '主页'}帖子</h3>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;color:var(--muted);">帖子 ID（系统自动生成）</label>
          <input id="pe-id" type="text" value="${esc(p.id)}" disabled style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;background:#f5f5f5;">
        </div>
        <div>
          <label style="font-size:12px;color:var(--muted);">发布日期</label>
          <input id="pe-date" type="text" value="${esc(p.date)}" placeholder="YYYY-MM-DD" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;color:var(--muted);">发布角色</label>
          <div style="display:flex; gap:6px; margin-top:4px;">
            <!-- 第一级：选大类 -->
            <select id="pe-char-type" onchange="syncPostCharDetail()" style="flex:1;padding:8px;border:1px solid var(--border);border-radius:8px;background:#fff;">
              <option value="">-- 选分类 --</option>
              <option value="main">主要角色</option>
              <option value="npc">NPC角色</option>
            </select>
            <!-- 第二级：选具体人 -->
            <select id="pe-character" onchange="syncPostFaction()" style="flex:1;padding:8px;border:1px solid var(--border);border-radius:8px;background:#fff;">
              <option value="">-- 先选分类 --</option>
            </select>
          </div>
        </div>
        <div>
          <label style="font-size:12px;color:var(--muted);">阵营（选定角色后自动填入，可手动改）</label>
          <input id="pe-faction" type="text" value="${esc(p.faction)}" placeholder="如 人类 / 精灵 / 中立" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div>
          <label style="font-size:12px;color:var(--muted);">地点</label>
          <div style="display:flex; gap:6px; margin-top:4px;">
            <select id="pe-loc-region" onchange="syncPostLocDetail()" style="flex:1;padding:8px;border:1px solid var(--border);border-radius:8px;background:#fff;">
              <option value="">-- 选大区 --</option>
              ${Object.keys(getAdminLocationMap()).map(r => `<option value="${escAttr(r)}" ${p.location && p.location.startsWith(r) ? 'selected' : ''}>${esc(r)}</option>`).join('')}
            </select>
            <select id="pe-loc-detail" style="flex:1;padding:8px;border:1px solid var(--border);border-radius:8px;background:#fff;">
              <!-- 这里由下面的 JS 动态填充 -->
            </select>
          </div>
        </div>
        <div>
          <label style="font-size:12px;color:var(--muted);">标签（英文逗号分隔）</label>
          <input id="pe-tags" type="text" value="${esc((p.tags || []).join(','))}" placeholder="日常,公告" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
      </div>

      <div style="margin-bottom:10px;">
        <label style="font-size:12px;color:var(--muted);">图片（点按钮上传）</label>
        <div id="pe-image-list" style="margin-top:6px;">${renderImageList(p.images || [])}</div>
        <button class="btn" type="button" style="margin-top:8px;font-size:13px;padding:4px 12px;" onclick="pickImages(addImageToEditor)">+ 上传图片</button>
      </div>

      ${p.post_type === 'forum' ? `
        <div style="margin-bottom:10px;">
          <label style="font-size:12px;color:var(--muted);">节日（可空）</label>
          <input id="pe-event" type="text" value="${esc(p.event)}" placeholder="如 月亮节" style="width:100%;padding:8px;border:1px solid var(--border);border-radius:8px;margin-top:4px;">
        </div>
      ` : ''}

      <!-- 👈 新增：附加功能区域 -->
      <div style="margin-bottom:16px; padding:12px; background:#f9f9f9; border-radius:8px; border:1px solid var(--border);">
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
          <label style="font-size:13px; font-weight:600;">帖子附加功能：</label>
          <select id="pe-post-feature" onchange="togglePostFeatures()" style="padding:6px 12px; border:1px solid var(--border); border-radius:6px; background:#fff;">
            <option value="normal" ${!p.poll_data && !p.riddle_data && !p.whisper_faction ? 'selected' : ''}>普通帖子</option>
            <option value="poll" ${p.poll_data ? 'selected' : ''}>发起投票</option>
            <option value="riddle_click" ${p.riddle_data && p.riddle_data.type === 'click' ? 'selected' : ''}>盲盒解密（点击型）</option>
            <option value="riddle_quiz" ${p.riddle_data && p.riddle_data.type === 'quiz' ? 'selected' : ''}>盲盒解密（答题型）</option>
            <option value="whisper" ${p.whisper_faction ? 'selected' : ''}>悄悄话（限阵营）</option>
          </select>
        </div>

        <!-- 投票选项容器（默认隐藏） -->
        <div id="pe-poll-container" style="display:${p.poll_data ? 'block' : 'none'};">
          <div style="font-size:12px; color:var(--muted); margin-bottom:8px;">填写投票选项（至少2个，最多4个，留空则不显示该选项）：</div>
          <div style="display:grid; gap:8px;">
            <input id="pe-poll-opt0" type="text" value="${p.poll_data && p.poll_data.options[0] ? esc(p.poll_data.options[0]) : ''}" placeholder="选项 A" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
            <input id="pe-poll-opt1" type="text" value="${p.poll_data && p.poll_data.options[1] ? esc(p.poll_data.options[1]) : ''}" placeholder="选项 B" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
            <input id="pe-poll-opt2" type="text" value="${p.poll_data && p.poll_data.options[2] ? esc(p.poll_data.options[2]) : ''}" placeholder="选项 C（可选）" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
            <input id="pe-poll-opt3" type="text" value="${p.poll_data && p.poll_data.options[3] ? esc(p.poll_data.options[3]) : ''}" placeholder="选项 D（可选）" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
          </div>
        </div>

        <!-- 答题选项容器（默认隐藏） -->
        <div id="pe-quiz-container" style="display:${p.riddle_data && p.riddle_data.type === 'quiz' ? 'block' : 'none'}; margin-top:12px; padding:12px; border:1px solid var(--border); border-radius:8px; background:#fff;">
          <div style="font-size:13px; font-weight:600; margin-bottom:8px;">设置解密题目</div>
          <input id="pe-quiz-q" type="text" value="${p.riddle_data && p.riddle_data.question ? esc(p.riddle_data.question) : ''}" placeholder="输入题目，如：红叶镇唯一的旅店叫什么？" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px; margin-bottom:8px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
            <input id="pe-quiz-opt0" type="text" value="${p.riddle_data && p.riddle_data.options[0] ? esc(p.riddle_data.options[0]) : ''}" placeholder="选项 A" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
            <input id="pe-quiz-opt1" type="text" value="${p.riddle_data && p.riddle_data.options[1] ? esc(p.riddle_data.options[1]) : ''}" placeholder="选项 B" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
            <input id="pe-quiz-opt2" type="text" value="${p.riddle_data && p.riddle_data.options[2] ? esc(p.riddle_data.options[2]) : ''}" placeholder="选项 C（可选）" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
            <input id="pe-quiz-opt3" type="text" value="${p.riddle_data && p.riddle_data.options[3] ? esc(p.riddle_data.options[3]) : ''}" placeholder="选项 D（可选）" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px;">
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:13px;">正确答案：</span>
            <select id="pe-quiz-answer" style="padding:6px; border:1px solid var(--border); border-radius:6px; background:#fff;">
              <option value="0" ${p.riddle_data && p.riddle_data.answer === 0 ? 'selected' : ''}>选项 A</option>
              <option value="1" ${p.riddle_data && p.riddle_data.answer === 1 ? 'selected' : ''}>选项 B</option>
              <option value="2" ${p.riddle_data && p.riddle_data.answer === 2 ? 'selected' : ''}>选项 C</option>
              <option value="3" ${p.riddle_data && p.riddle_data.answer === 3 ? 'selected' : ''}>选项 D</option>
            </select>
          </div>
        </div>

        <!-- 悄悄话阵营选择容器 -->
        <div id="pe-whisper-container" style="display:${p.whisper_faction ? 'block' : 'none'}; margin-top:12px;">
          <label style="font-size:12px; color:var(--muted);">选择可见阵营：</label>
          <select id="pe-whisper-faction" style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px; margin-top:4px; background:#fff;">
            <option value="精灵" ${p.whisper_faction === '精灵' ? 'selected' : ''}>精灵</option>
            <option value="矮人" ${p.whisper_faction === '矮人' ? 'selected' : ''}>矮人</option>
            <option value="人类" ${p.whisper_faction === '人类' ? 'selected' : ''}>人类</option>
            <option value="异人" ${p.whisper_faction === '异人' ? 'selected' : ''}>异人</option>
            <option value="240" ${p.whisper_faction === '240' ? 'selected' : ''}>240</option>
            <option value="246" ${p.whisper_faction === '246' ? 'selected' : ''}>246</option>
            <option value="240-1" ${p.whisper_faction === '240-1' ? 'selected' : ''}>240-1</option>
          </select>
        </div>
        
      <div style="margin-bottom:16px;">
        <label style="font-size:12px;color:var(--muted);">正文（Markdown）</label>
        <textarea id="pe-content" rows="10" style="width:100%;padding:10px;border:1px solid var(--border);border-radius:8px;margin-top:4px;font-family:monospace;font-size:13px;resize:vertical;">${esc(p.content)}</textarea>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary" onclick="savePost('${isNew ? 'new' : 'edit'}', '${esc(p.post_type)}')">保存</button>
        ${!isNew ? `<button class="btn" style="border-color:#dc3545;color:#dc3545;" onclick="deletePost('${esc(p.id)}')">删除帖子</button>` : ''}
        <button class="btn" onclick="document.getElementById('post-editor-modal').remove()">取消</button>
        ${!isNew ? `<button class="btn" onclick="openCommentsPanel('${esc(p.id)}')">评论管理</button>` : ''}
      </div>
    </div>
  `;
  
  // 初始化图片数组
  _editorImages = [...(p.images || [])];
  document.body.appendChild(modal);

  // 初始化角色和地点
  if (p.character) {
    // 查一下这个角色是 NPC 还是 主要角色
    const charData = CHARACTERS[p.character];
    const isNPC = charData ? charData.isNPC : false;
    document.getElementById('pe-char-type').value = isNPC ? 'npc' : 'main';
    syncPostCharDetail(p.character); // 传入当前角色 handle，用于回显
  }

  const locRegion = document.getElementById('pe-loc-region');
  if (locRegion && p.location) {
    syncPostLocDetail(p.location);
  }

  // 如果是新建，且已经有了默认角色，自动触发一次阵营匹配
  if (p.character) {
    syncPostFaction();
  }
}

// 切换投票选项的显示
function togglePostFeatures() {
  const feature = document.getElementById('pe-post-feature').value;
  document.getElementById('pe-poll-container').style.display = feature === 'poll' ? 'block' : 'none';
  document.getElementById('pe-quiz-container').style.display = feature === 'riddle_quiz' ? 'block' : 'none';
  document.getElementById('pe-whisper-container').style.display = feature === 'whisper' ? 'block' : 'none';
}

// 角色二级联动
function syncPostCharDetail(oldChar = '') {
  const typeSel = document.getElementById('pe-char-type');
  const charSel = document.getElementById('pe-character');
  if (!typeSel || !charSel) return;

  const type = typeSel.value;
  if (!type) {
    charSel.innerHTML = '<option value="">-- 先选分类 --</option>';
    charSel.disabled = true;
    return;
  }

  // 根据大类过滤角色
  const isNPC = type === 'npc';
  const filtered = Object.values(CHARACTERS).filter(c => !!c.isNPC === isNPC);

  charSel.innerHTML = '<option value="">-- 选择角色 --</option>' + filtered.map(c => 
    `<option value="${c.handle}" data-faction="${c.faction || ''}" ${oldChar === c.handle ? 'selected' : ''}>${c.faction ? factionIcon(c.faction) + ' ' : ''}${esc(c.name)}</option>`
  ).join('');
  
  charSel.disabled = false;
  
  // 如果触发了回显，并且选中了角色，顺便把阵营填上
  if (oldChar) syncPostFaction();
}

// 地点二级联动
function syncPostLocDetail(oldLocation = '') {
  const regionSel = document.getElementById('pe-loc-region');
  const detailSel = document.getElementById('pe-loc-detail');
  if (!regionSel || !detailSel) return;
  
  const region = regionSel.value;
  if (!region) {
    detailSel.innerHTML = '<option value="">-- 先选大区 --</option>';
    detailSel.disabled = true;
    return;
  }
  
  const places = getAdminLocationMap()[region] || [];
  detailSel.innerHTML = places.map(place => {
    // 如果旧数据里包含这个地点，就默认选中它
    const isSelected = oldLocation.includes(place) ? 'selected' : '';
    return `<option value="${place}" ${isSelected}>${place}</option>`;
  }).join('');
  detailSel.disabled = false;
}

// ===== 角色改变时自动匹配阵营 =====
function syncPostFaction() {
  const charSelect = document.getElementById('pe-character');
  const factionInput = document.getElementById('pe-faction');
  
  if (charSelect && factionInput) {
    // 获取选中的 option
    const selectedOption = charSelect.options[charSelect.selectedIndex];
    
    // 如果选中的有角色（不是默认的空选项）
    if (selectedOption && selectedOption.value) {
      // 读取我们绑在 option 上的 data-faction 属性
      const autoFaction = selectedOption.getAttribute('data-faction');
      // 自动填入阵营（如果它是空的，就填中立）
      factionInput.value = autoFaction || ''; 
    } else {
      // 如果选回了“请选择角色”，就清空阵营
      factionInput.value = '';
    }
  }
}

async function savePost(mode, postType) {
  if (!requireAdmin()) return;
  const $id = document.querySelector('#pe-id');
  const $char = document.querySelector('#pe-character');
  const $date = document.querySelector('#pe-date');
  const $loc = document.querySelector('#pe-location');
  const $tags = document.querySelector('#pe-tags');
  const $content = document.querySelector('#pe-content');
  const $faction = document.querySelector('#pe-faction');
  const $event = document.querySelector('#pe-event');

  if (!$id || !$char || !$content) return showToast('表单异常，请关闭重开');

  const id = $id.value.trim();
  const character = $char.value.trim();
  const date = $date ? $date.value.trim() : '';
  const $locRegion = document.querySelector('#pe-loc-region');
  const $locDetail = document.querySelector('#pe-loc-detail');
  let location = '';
  if ($locRegion && $locRegion.value) {
    location = $locRegion.value;
    if ($locDetail && $locDetail.value) {
      location += '·' + $locDetail.value;
    }
  }
  const tagsRaw = $tags ? $tags.value.trim() : '';
  const content = $content.value;
  const faction = $faction ? $faction.value.trim() : '';
  const event = $event ? $event.value.trim() : '';

  if (!id) return showToast('请填写帖子 ID');
  if (!character) return showToast('请填写角色 handle');
  if (!content.trim()) return showToast('正文不能为空');

  const tags = tagsRaw ? tagsRaw.split(/[,，]/).map(s => s.trim()).filter(Boolean) : [];
  const images = [..._editorImages];

  // 收集附加功能数据
  const feature = document.getElementById('pe-post-feature').value;
  let pollData = null;
  let riddleData = null;
  let whisperFaction = '';

  if (feature === 'poll') {
    const opts = [];
    for (let i = 0; i < 4; i++) {
      const val = document.getElementById(`pe-poll-opt${i}`).value.trim();
      if (val) opts.push(val);
    }
    if (opts.length < 2) return showToast('投票必须至少填写 2 个选项');
    pollData = { options: opts };
  } else if (feature === 'riddle_click') {
    riddleData = { type: 'click' };
  } else if (feature === 'riddle_quiz') {
    const q = document.getElementById('pe-quiz-q').value.trim();
    const opts = [];
    for (let i = 0; i < 4; i++) {
      const val = document.getElementById(`pe-quiz-opt${i}`).value.trim();
      if (val) opts.push(val);
    }
    const ans = parseInt(document.getElementById('pe-quiz-answer').value);
    if (!q) return showToast('请填写题目');
    if (opts.length < 2) return showToast('请至少填写 2 个选项');
    if (ans >= opts.length) return showToast('正确答案不在填写的选项内');
    riddleData = { type: 'quiz', question: q, options: opts, answer: ans };
  } else if (feature === 'whisper') {
    whisperFaction = document.getElementById('pe-whisper-faction').value;
  }

  const payload = {
    id,
    character,
    date,
    location,
    tags,
    images,
    content,
    post_type: postType || 'main',
    faction,
    event,
    poll_data: pollData,
    riddle_data: riddleData,
    whisper_faction: whisperFaction
  };

  let err;
  if (mode === 'new') {
    const { error } = await db.from('posts').insert(payload);
    err = error;
  } else {
    const { error } = await db.from('posts').update(payload).eq('id', id);
    err = error;
  }

  if (err) return showToast('保存失败：' + err.message);
  showToast('已保存');
  document.getElementById('post-editor-modal').remove();
  sessionStorage.removeItem('talk_data_cache_v2');
  localStorage.setItem('talk_data_version', Date.now().toString());
  renderContent();
}

async function deletePost(postId) {
  if (!requireAdmin()) return;
  if (!confirm('确定删除帖子 ' + postId + ' 吗？此操作不可恢复。')) return;
  const { error } = await db.from('posts').delete().eq('id', postId);
  if (error) return showToast('删除失败：' + error.message);
  showToast('已删除');
  document.getElementById('post-editor-modal').remove();
  sessionStorage.removeItem('talk_data_cache_v2');
  localStorage.setItem('talk_data_version', Date.now().toString());
  renderContent();
}

// ===== 举报处理 =====
async function renderReports() {
  const root = $('#admin-app');
  root.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const { data: reports, error } = await db.from('reports')
    .select('*').eq('status', 'pending').order('created_at', { ascending: false });

  if (error) { root.innerHTML = '<div class="empty">加载失败：' + esc(error.message) + '</div>'; return; }

  if (!reports || !reports.length) {
    root.innerHTML = `
      <div class="card"><h3>举报处理</h3><div class="empty" style="margin-top:12px;">目前没有待处理举报。</div></div>
    `;
    return;
  }

  const commentIds = reports.filter(r => r.target_type === 'comment').map(r => r.target_id);
  const { data: comments } = await db.from('comments')
    .select('id, content, post_id, user_id, status').in('id', commentIds);
  const commentMap = {};
  (comments || []).forEach(c => { commentMap[c.id] = c; });

  root.innerHTML = `
    <div class="card"><h3>举报处理（${reports.length} 条待处理）</h3></div>
    ${reports.map(r => {
      const c = commentMap[r.target_id];
      const text = c ? c.content : '（评论不存在或已被删除）';
      const status = c ? c.status : 'unknown';
      const time = new Date(r.created_at).toLocaleString('zh-CN');
      return `
        <div class="card" style="border-color:#f5c2c7;">
          <div style="font-size:13px;color:var(--muted);margin-bottom:6px;">
            举报原因：<b>${esc(r.reason)}</b> · ${time}
          </div>
          <div style="background:var(--bg);padding:10px;border-radius:6px;font-size:14px;word-break:break-word;margin-bottom:10px;">
            ${esc(text)}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${c && status === 'visible' ? `<button class="btn" style="border-color:#dc3545;color:#dc3545;" onclick="hideComment('${r.id}', '${c.id}', '${c.user_id}')">删除评论 + 封禁</button>` : ''}
            <button class="btn" onclick="hideCommentOnly('${r.id}', '${c ? c.id : ''}')">仅隐藏评论</button>
            <button class="btn" onclick="ignoreReport('${r.id}')">驳回举报</button>
          </div>
        </div>
      `;
    }).join('')}
  `;
}

async function hideComment(reportId, commentId, userId) {
  if (!requireAdmin()) return;
  if (!confirm('确定删除这条评论并封禁该用户吗？')) return;
  await db.from('comments').update({ status: 'hidden' }).eq('id', commentId);
  await db.from('profiles').update({ is_banned: true }).eq('id', userId);
  await db.from('reports').update({ status: 'handled' }).eq('id', reportId);
  showToast('已删除 + 封禁');
  renderReports();
}

async function hideCommentOnly(reportId, commentId) {
  if (!requireAdmin()) return;
  if (!commentId) return showToast('评论不存在');
  if (!confirm('仅隐藏这条评论？')) return;
  await db.from('comments').update({ status: 'hidden' }).eq('id', commentId);
  await db.from('reports').update({ status: 'handled' }).eq('id', reportId);
  showToast('已隐藏');
  renderReports();
}

async function ignoreReport(reportId) {
  if (!confirm('驳回这条举报？')) return;
  await db.from('reports').update({ status: 'rejected' }).eq('id', reportId);
  showToast('已驳回');
  renderReports();
}

// ===== 用户管理 =====
async function renderUsers() {
  const root = $('#admin-app');
  root.innerHTML = `
    <div class="card">
      <h3>用户管理</h3>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <input id="user-search" type="text" placeholder="搜索昵称…" style="flex:1;min-width:180px;padding:10px;border:1px solid var(--border);border-radius:8px;">
        <button class="btn btn-primary" onclick="searchUsers()">搜索</button>
        <button class="btn" onclick="loadRecentUsers()">显示最近</button>
      </div>
    </div>
    <div id="user-list"></div>
  `;
  await loadRecentUsers();
}

async function loadRecentUsers() {
  const list = $('#user-list');
  list.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';
  const { data, error } = await db.from('profiles')
    .select('id, username, faction, route, is_banned, created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) { list.innerHTML = '<div class="empty">加载失败：' + esc(error.message) + '</div>'; return; }
  renderUserList(data || [], '最近 50 个用户');
}

async function searchUsers() {
  const q = $('#user-search').value.trim();
  if (!q) return loadRecentUsers();
  const list = $('#user-list');
  list.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">搜索中…</div>';
  const { data, error } = await db.from('profiles')
    .select('id, username, faction, route, is_banned, created_at')
    .ilike('username', '%' + q + '%')
    .limit(50);
  if (error) { list.innerHTML = '<div class="empty">搜索失败：' + esc(error.message) + '</div>'; return; }
  renderUserList(data || [], '搜索「' + q + '」找到 ' + (data || []).length + ' 个');
}

function renderUserList(users, title) {
  const list = $('#user-list');
  if (!users.length) {
    list.innerHTML = `<div class="card"><div style="font-size:13px;color:var(--muted);">${esc(title)}</div><div class="empty" style="margin-top:8px;">没有用户</div></div>`;
    return;
  }
  list.innerHTML = `
    <div class="card" style="padding:10px 16px;"><div style="font-size:13px;color:var(--muted);">${esc(title)}</div></div>
    ${users.map(u => {
      const initial = (u.username || '?').slice(0, 1);
      const fac = u.faction ? factionIcon(u.faction) + ' ' : '';
      return `
        <div class="card" style="display:flex;align-items:center;gap:12px;">
          <div style="width:40px;height:40px;border-radius:50%;background:var(--primary-light);color:var(--primary-dark);display:flex;align-items:center;justify-content:center;font-weight:700;flex-shrink:0;">${esc(initial)}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:600;font-size:14px;">
              ${esc(u.username || '未命名')}
              ${u.is_banned ? '<span style="font-size:11px;background:#f5c2c7;color:#b02a37;padding:1px 6px;border-radius:10px;margin-left:6px;">已封禁</span>' : ''}
            </div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">
              ${fac}${esc(u.route || '')} · 注册于 ${new Date(u.created_at).toLocaleDateString('zh-CN')}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0;">
            <button class="btn" style="font-size:12px;padding:4px 10px;" onclick="showUserDetail('${u.id}')">详情</button>
            ${u.is_banned
              ? `<button class="btn" style="font-size:12px;padding:4px 10px;" onclick="toggleUserBan('${u.id}', false)">解封</button>`
              : `<button class="btn" style="font-size:12px;padding:4px 10px;border-color:#dc3545;color:#dc3545;" onclick="toggleUserBan('${u.id}', true)">封禁</button>`}
          </div>
        </div>
      `;
    }).join('')}
  `;
}

async function toggleUserBan(userId, banned) {
  if (!requireAdmin()) return;
  const action = banned ? '封禁' : '解封';
  if (!confirm('确定要' + action + '该用户吗？')) return;
  const { error } = await db.from('profiles').update({ is_banned: banned }).eq('id', userId);
  if (error) return showToast(action + '失败：' + error.message);
  showToast('已' + action);
  const q = $('#user-search') ? $('#user-search').value.trim() : '';
  if (q) searchUsers(); else loadRecentUsers();
}

async function showUserDetail(userId) {
  const { data: p } = await db.from('profiles').select('id, username, faction, route, bio, location, is_banned, created_at').eq('id', userId).single();
  if (!p) return showToast('用户不存在');

  const [comments, messages, follows, bookmarks] = await Promise.all([
    db.from('comments').select('*', { count: 'exact', head: true }).eq('user_id', userId),
    db.from('messages').select('*', { count: 'exact', head: true }).eq('user_id', userId),
    db.from('follows').select('*', { count: 'exact', head: true }).eq('user_id', userId),
    db.from('bookmarks').select('*', { count: 'exact', head: true }).eq('user_id', userId),
  ]);

  const detail = document.createElement('div');
  detail.id = 'user-detail-modal';
  detail.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
  detail.innerHTML = `
    <div style="background:#fff;padding:24px;border-radius:12px;width:100%;max-width:520px;max-height:85vh;overflow-y:auto;">
      <h3 style="margin-bottom:16px;">用户详情</h3>
      <div style="font-size:14px;line-height:2;">
        <div><b>昵称：</b>${esc(p.username || '未命名')}</div>
        <div><b>阵营：</b>${p.faction ? factionIcon(p.faction) + ' ' + esc(p.faction) : '中立'}</div>
        <div><b>航线：</b>${esc(p.route || '未选')}</div>
        <div><b>驻地：</b>${esc(p.location || '未填')}</div>
        <div><b>简介：</b>${esc(p.bio || '未填')}</div>
        <div><b>注册：</b>${new Date(p.created_at).toLocaleString('zh-CN')}</div>
        <div><b>状态：</b>${p.is_banned ? '<span style="color:#dc3545;">已封禁</span>' : '正常'}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:16px;">
        <div class="card" style="margin:0;text-align:center;padding:10px;"><div style="font-size:20px;font-weight:800;color:var(--primary-dark);">${comments.count || 0}</div><div style="font-size:12px;color:var(--muted);">评论</div></div>
        <div class="card" style="margin:0;text-align:center;padding:10px;"><div style="font-size:20px;font-weight:800;color:var(--primary-dark);">${messages.count || 0}</div><div style="font-size:12px;color:var(--muted);">私信</div></div>
        <div class="card" style="margin:0;text-align:center;padding:10px;"><div style="font-size:20px;font-weight:800;color:var(--primary-dark);">${follows.count || 0}</div><div style="font-size:12px;color:var(--muted);">关注角色</div></div>
        <div class="card" style="margin:0;text-align:center;padding:10px;"><div style="font-size:20px;font-weight:800;color:var(--primary-dark);">${bookmarks.count || 0}</div><div style="font-size:12px;color:var(--muted);">赞同</div></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:20px;">
        ${p.is_banned
          ? `<button class="btn" style="flex:1;" onclick="toggleUserBan('${p.id}', false);document.getElementById('user-detail-modal').remove();">解封</button>`
          : `<button class="btn" style="flex:1;border-color:#dc3545;color:#dc3545;" onclick="toggleUserBan('${p.id}', true);document.getElementById('user-detail-modal').remove();">封禁</button>`}
        <button class="btn" style="flex:1;" onclick="document.getElementById('user-detail-modal').remove()">关闭</button>
      </div>
    </div>
  `;
  document.body.appendChild(detail);
}

// ===== 数据看板 =====
async function renderStats() {
  const root = $('#admin-app');
  root.innerHTML = '<div class="empty" style="padding:40px;text-align:center;">加载中…</div>';

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayISO = today.toISOString();

  const [
    totalUsers, totalComments, totalMessages, totalFollows, totalReports,
    todayUsers, todayComments, todayMessages, todayFollows, todayLikes, todayBookmarks
  ] = await Promise.all([
    db.from('profiles').select('*', { count: 'exact', head: true }),
    db.from('comments').select('*', { count: 'exact', head: true }),
    db.from('messages').select('*', { count: 'exact', head: true }),
    db.from('follows').select('*', { count: 'exact', head: true }),
    db.from('reports').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    db.from('profiles').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
    db.from('comments').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
    db.from('messages').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
    db.from('follows').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
    db.from('likes').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
    db.from('bookmarks').select('*', { count: 'exact', head: true }).gte('created_at', todayISO),
  ]);

  // 👈 修改了辅助函数，支持传入 href，如果传了，就变成可点击的
  const big = (label, n, icon, href = null) => `
    <div class="card" style="margin:0;padding:16px;${href ? 'cursor:pointer; transition:transform 0.1s;' : ''}" ${href ? `onclick="location.hash='${href}'"` : ''} onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='none'">
      <div style="font-size:22px;margin-bottom:6px;">${icon}</div>
      <div style="font-size:28px;font-weight:800;color:var(--primary-dark);">${n}</div>
      <div style="font-size:12px;color:var(--muted);margin-top:4px;">${label}</div>
    </div>
  `;

  root.innerHTML = `
    <div class="card"><h3>数据看板</h3><p style="font-size:13px;color:var(--muted);margin-top:6px;">点击卡片可直接跳转到对应管理页</p></div>
    
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;">
      ${big('总用户', totalUsers.count || 0, '👥', '#users')}
      ${big('总评论', totalComments.count || 0, '💬', '#content')}
      ${big('总私信', totalMessages.count || 0, '✉️', '#inbox')}
      ${big('待处理举报', totalReports.count || 0, '🚨', '#reports')}
      ${big('总关注', totalFollows.count || 0, '⭐', null)}
    </div>
    
    <div class="card" style="margin-top:16px;"><h3>今日数据</h3></div>
    
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;">
      ${big('新用户', todayUsers.count || 0, '🆕', '#users')}
      ${big('新评论', todayComments.count || 0, '💬', '#content')}
      ${big('新私信', todayMessages.count || 0, '✉️', '#inbox')}
      ${big('新关注', todayFollows.count || 0, '⭐', null)}
      ${big('新点赞', todayLikes.count || 0, '♥', null)}
      ${big('新赞同', todayBookmarks.count || 0, '🔖', null)}
    </div>
  `;
}

// ===== 启动 =====
window.addEventListener('DOMContentLoaded', async () => {
  console.log('[TALK 后台] 版本 ' + ADMIN_BUILD);
  document.body.setAttribute('data-build', ADMIN_BUILD);
  const ok = await checkAdmin();
  if (!ok) return;
  // 手机端：给 body 打标记，让顶栏（返回首页 / 账号）不被全局 CSS 隐藏
  document.body.classList.add('is-admin');
  const emailEl = document.getElementById('admin-email');
  if (emailEl && currentUser && currentUser.email) emailEl.textContent = currentUser.email;
  await router();
});
window.addEventListener('hashchange', async () => {
  if (!document.body.classList.contains('is-admin')) return;
  await router();
});

async function adminTogglePin(commentId, currentStatus) {
  const newStatus = !currentStatus;
  const { error } = await db.from('comments').update({ is_pinned: newStatus }).eq('id', commentId);
  if (error) return showToast('操作失败：' + error.message);
  showToast(newStatus ? '已置顶' : '已取消置顶');
  if (window._refreshCommentsPanel) await window._refreshCommentsPanel();
}

async function adminTogglePinPost(postId, currentStatus) {
  if (!requireAdmin()) return;
  const newStatus = !currentStatus;
  const { error } = await db.from('posts').update({ is_pinned: newStatus }).eq('id', postId);
  if (error) return showToast('操作失败：' + error.message);
  showToast(newStatus ? '已置顶' : '已取消置顶');
  sessionStorage.removeItem('talk_data_cache_v2');
  localStorage.setItem('talk_data_version', Date.now().toString());
  renderMainPosts(); // 重新渲染当前页面
}

// ===== 航线管理（航线 → 阵营 → 题目）=====
// 数据存在 Supabase 的 routes 表；保存后前台刷新即可看到新航线。
let EDIT_ROUTES = null;
let EDIT_ROUTE_ID = null;

async function fetchRoutesAdmin() {
  const { data, error } = await db.from('routes').select('*').order('sort', { ascending: true });
  if (error) throw error;
  return (data || []).map(r => ({
    id: r.id,
    name: r.name || r.id,
    description: r.description || '',
    enabled: r.enabled !== false,
    sort: Number(r.sort) || 0,
    factions: Array.isArray(r.factions) ? r.factions : [],
    questions: Array.isArray(r.questions) ? r.questions : []
  }));
}

async function renderRoutes() {
  const root = document.getElementById('admin-app');
  root.innerHTML = '<div class="empty">加载中…</div>';
  if (!EDIT_ROUTES) {
    try {
      EDIT_ROUTES = await fetchRoutesAdmin();
    } catch (e) {
      root.innerHTML = `
        <div class="card">
          <h3>航线</h3>
          <p style="font-size:13px;color:var(--text-muted);line-height:1.9;margin-top:8px;">
            读取 routes 表失败：${esc(e.message)}<br>
            请先在 Supabase 的 SQL Editor 里执行 <b>sql/routes.sql</b>，再回到这里。
          </p>
        </div>`;
      return;
    }
  }
  renderRoutesUI();
}

function renderRoutesUI() {
  const root = document.getElementById('admin-app');
  const list = EDIT_ROUTES || [];
  root.innerHTML = `
    <div class="card">
      <h3>航线</h3>
      <p style="font-size:13px;color:var(--text-muted);line-height:1.8;margin-top:6px;">
        一条航线 = 若干阵营 + 一套测试题。改完点「保存」，前台刷新后生效。
      </p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
        ${list.map(r => `
          <button class="btn ${EDIT_ROUTE_ID === r.id ? 'btn-primary' : ''}" data-open-route="${escAttr(r.id)}" style="font-size:13px;">
            ${esc(r.name)} · ${r.factions.length}阵营 / ${r.questions.length}题${r.enabled === false ? '（停用）' : ''}
          </button>`).join('')}
        <button class="btn" onclick="addRoute()" style="font-size:13px;">+ 新增航线</button>
        <button class="btn" onclick="importDefaultRoutes()" style="font-size:13px;">导入内置航线（417 / 240）</button>
      </div>
      ${list.length ? '' : `
        <div style="margin-top:14px;padding:14px 16px;border:1px dashed var(--border);border-radius:10px;font-size:13px;color:var(--text-muted);line-height:1.8;">
          数据库里还没有航线。<br>
          点上面的 <b>导入内置航线</b> 把 417 / 240 写进去，之后就能在这里编辑；<br>
          或者点 <b>新增航线</b> 从零建一条。
        </div>`}
    </div>
    <div id="route-editor"></div>
  `;
  root.querySelectorAll('[data-open-route]').forEach((b) => {
    b.onclick = () => openRouteEditor(b.getAttribute('data-open-route'));
  });
  if (EDIT_ROUTE_ID) renderRouteEditor();
}

function addRoute() {
  const id = 'route-' + Date.now();
  EDIT_ROUTES = EDIT_ROUTES || [];
  EDIT_ROUTES.push({
    id,
    name: '新航线',
    description: '',
    enabled: true,
    sort: (EDIT_ROUTES.reduce((m, r) => Math.max(m, r.sort || 0), 0) || 0) + 10,
    factions: [
      { key: '阵营A', name: '阵营A', title: '', icon: '✦', desc: '', intro: '', color: '#4C5BD4', weak: '#EEF0FF' },
      { key: '阵营B', name: '阵营B', title: '', icon: '✦', desc: '', intro: '', color: '#A9763F', weak: '#F7EFE4' }
    ],
    questions: [
      { q: '示例题目：你更向往哪种环境？', options: [
        { text: '选项一', faction: '阵营A' },
        { text: '选项二', faction: '阵营B' }
      ] }
    ],
    locations: []
  });
  EDIT_ROUTE_ID = id;
  renderRoutesUI();
  showToast('已新增一条航线，填好内容后点保存');
}

function openRouteEditor(id) {
  EDIT_ROUTE_ID = id;
  renderRoutesUI();
}

function currentRoute() {
  return (EDIT_ROUTES || []).find(r => r.id === EDIT_ROUTE_ID) || null;
}

const RT_INPUT = 'width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--border);border-radius:8px;font-size:13px;font-family:inherit;';
const RT_LABEL = 'font-size:12px;color:var(--text-muted);margin-bottom:4px;display:block;';

function renderRouteEditor() {
  const box = document.getElementById('route-editor');
  const r = currentRoute();
  if (!box || !r) return;

  const chars = Object.values(CHARACTERS || {});
  const locs = r.locations || [];
  const factionOptions = r.factions.map(f => f.key);
  const selectFaction = (val) => `
    <select style="width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid var(--border);border-radius:8px;font-size:12.5px;">
      ${factionOptions.map(k => `<option value="${escAttr(k)}" ${k === val ? 'selected' : ''}>${esc(k)}</option>`).join('')}
    </select>`;

  box.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <h3 style="margin:0;">编辑：${esc(r.name)}</h3>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-primary" onclick="saveRoute()" style="font-size:13px;">保存</button>
          <button class="btn" onclick="deleteRoute()" style="font-size:13px;color:#E5484D;">删除航线</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-top:16px;">
        <div><label style="${RT_LABEL}">航线名称</label><input id="rt-name" style="${RT_INPUT}" value="${escAttr(r.name)}"></div>
        <div><label style="${RT_LABEL}">排序（数字越小越靠前）</label><input id="rt-sort" type="number" style="${RT_INPUT}" value="${r.sort || 0}"></div>
        <div><label style="${RT_LABEL}">是否开放</label>
          <select id="rt-enabled" style="${RT_INPUT}">
            <option value="1" ${r.enabled !== false ? 'selected' : ''}>开放</option>
            <option value="0" ${r.enabled === false ? 'selected' : ''}>停用</option>
          </select>
        </div>
      </div>
      <div style="margin-top:12px;">
        <label style="${RT_LABEL}">一句话说明（显示在选航线页）</label>
        <input id="rt-desc" style="${RT_INPUT}" value="${escAttr(r.description)}" placeholder="例如：奇幻大陆 · 精灵 / 矮人 / 人类 / 异人">
      </div>

      <!-- 阵营与角色 -->
      <div class="rt-section">
        <div class="rt-h">阵营与角色 <span class="rt-hint">点阵营展开，可以直接在里面建角色</span></div>
        ${r.factions.length ? r.factions.map((f, fi) => {
          const list = chars.filter(c => c.faction === f.key);
          const main = list.filter(c => !c.isNPC);
          const npcs = list.filter(c => c.isNPC);
          return `
          <details class="rf" ${r.factions.length <= 3 ? 'open' : ''}>
            <summary class="rf-sum">
              <span class="rf-title">${f.icon || '✦'} ${esc(f.name || f.key)}${f.title ? ` <em>${esc(f.title)}</em>` : ''}</span>
              <span class="rf-meta">${main.length} 主要 · ${npcs.length} NPC</span>
            </summary>
            <div class="rf-body" data-frow="${fi}">
              <div class="rf-btns">
                <button class="btn" data-new-char="${escAttr(f.key)}" data-npc="0" style="font-size:12.5px;">+ 新建主要角色</button>
                <button class="btn" data-new-char="${escAttr(f.key)}" data-npc="1" style="font-size:12.5px;">+ 新建 NPC</button>
                <button class="btn" onclick="removeFaction(${fi})" style="font-size:12.5px;color:#E5484D;">删除阵营</button>
              </div>

              <div class="rf-group">
                <div class="rf-glabel">主要角色（${main.length}）</div>
                <div class="rf-chars">
                  ${main.length ? main.map(c => `<button class="rf-chip" data-char="${escAttr(c.handle)}">${c.avatar ? `<img src="${escAttr(safeUrl(c.avatar))}" alt="">` : `<b>${esc((c.name || '?').slice(0, 1))}</b>`}<span>${esc(c.name)}</span><em>@${esc(c.handle)}</em></button>`).join('') : '<span class="rf-empty">还没有主要角色</span>'}
                </div>
              </div>

              <div class="rf-group">
                <div class="rf-glabel">NPC（${npcs.length}）</div>
                <div class="rf-chars">
                  ${npcs.length ? npcs.map(c => `<button class="rf-chip" data-char="${escAttr(c.handle)}">${c.avatar ? `<img src="${escAttr(safeUrl(c.avatar))}" alt="">` : `<b>${esc((c.name || '?').slice(0, 1))}</b>`}<span>${esc(c.name)}</span><em>@${esc(c.handle)}</em></button>`).join('') : '<span class="rf-empty">还没有 NPC</span>'}
                </div>
              </div>

              <details class="rf-edit">
                <summary>编辑阵营信息</summary>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-top:10px;">
                  <div><label style="${RT_LABEL}">图标</label><input data-fld="icon" style="${RT_INPUT}" value="${escAttr(f.icon || '')}"></div>
                  <div><label style="${RT_LABEL}">阵营名</label><input data-fld="key" style="${RT_INPUT}" value="${escAttr(f.key || '')}"></div>
                  <div><label style="${RT_LABEL}">称号</label><input data-fld="title" style="${RT_INPUT}" value="${escAttr(f.title || '')}"></div>
                  <div><label style="${RT_LABEL}">主题色</label><input data-fld="color" type="color" style="width:100%;height:34px;border:1px solid var(--border);border-radius:8px;background:#fff;" value="${escAttr(f.color || '#4C5BD4')}"></div>
                  <div style="grid-column:1/-1;"><label style="${RT_LABEL}">简介</label><input data-fld="desc" style="${RT_INPUT}" value="${escAttr(f.desc || '')}"></div>
                </div>
                <div style="margin-top:10px;">
                  <label style="${RT_LABEL}">阵营介绍长文案（显示在阵营介绍弹窗）</label>
                  <textarea data-intro="${fi}" rows="3" style="${RT_INPUT}resize:vertical;" placeholder="可用 &lt;b&gt; 加粗">${esc(f.intro || '')}</textarea>
                </div>
              </details>
            </div>
          </details>`;
        }).join('') : '<div class="rf-empty" style="padding:12px 0;">还没有阵营，点下面「+ 添加阵营」</div>'}
        <button class="btn" style="margin-top:10px;font-size:13px;" onclick="addFactionRow()">+ 添加阵营</button>
      </div>

      <!-- 地区 -->
      <div class="rt-section">
        <div class="rt-h">地区 <span class="rt-hint">发帖、角色资料里的「地点」都来自这里</span></div>
        <div class="rt-locs">
          ${locs.length ? locs.map((l, i) => `<span class="rt-loc">${esc(l)}<i data-del-loc="${i}" title="删除">×</i></span>`).join('') : '<span class="rf-empty">还没有地区</span>'}
        </div>
        <div class="rt-loc-add">
          <input id="rt-new-loc" placeholder="输入地区名，例如 绿林" style="${RT_INPUT}">
          <button class="btn" onclick="addLocation()" style="font-size:13px;white-space:nowrap;">添加地区</button>
        </div>
      </div>

      <!-- 题目 -->
      <div class="rt-section">
        <div class="rt-h">题目 <span class="rt-hint">每题 2–4 个选项，每个选项绑定一个阵营</span></div>
        ${r.questions.map((q, qi) => `
          <div class="rt-q" data-qrow="${qi}">
            <div style="display:flex;gap:8px;align-items:center;">
              <span class="rt-qno">第 ${qi + 1} 题</span>
              <input data-qtext style="${RT_INPUT}" value="${escAttr(q.q || '')}" placeholder="题干">
              <button class="btn" style="font-size:12px;padding:4px 8px;color:#E5484D;flex:none;" onclick="removeQuestion(${qi})">×</button>
            </div>
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
              ${(q.options || []).map((o, oi) => `
                <div style="display:flex;gap:6px;align-items:center;">
                  <input data-opt="${oi}" data-opt-text style="${RT_INPUT}" value="${escAttr(o.text || '')}" placeholder="选项文字">
                  <div style="width:130px;flex:none;" data-opt="${oi}" data-opt-faction>${selectFaction(o.faction)}</div>
                </div>`).join('')}
            </div>
          </div>`).join('')}
        <button class="btn" style="font-size:13px;" onclick="addQuestionRow()">+ 添加题目</button>
      </div>

      <div style="margin-top:20px;padding-top:14px;border-top:1px solid var(--border);font-size:12px;color:var(--text-muted);line-height:1.8;">
        提示：阵营名（key）会写进玩家的 profile，改名前请确认没有玩家已经在用。<br>
        角色、地区都可以在这页直接维护，不用再跑去「角色」页选阵营。
      </div>
    </div>
  `;

  // 绑定（用 data 属性，避免名字里带引号时截断）
  box.querySelectorAll('[data-new-char]').forEach((b) => {
    b.onclick = () => newCharacterInFaction(b.getAttribute('data-new-char'), b.getAttribute('data-npc') === '1');
  });
  box.querySelectorAll('[data-char]').forEach((b) => {
    b.onclick = () => {
      const c = (CHARACTERS || {})[b.getAttribute('data-char')];
      if (c) openCharacterEditor(JSON.stringify(c));
    };
  });
  box.querySelectorAll('[data-del-loc]').forEach((b) => {
    b.onclick = () => removeLocation(Number(b.getAttribute('data-del-loc')));
  });
  const locInput = document.getElementById('rt-new-loc');
  if (locInput) locInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addLocation(); }
  });
}

function newCharacterInFaction(factionKey, isNPC) {
  if (!factionKey) return;
  openCharacterEditor(null, { faction: factionKey, isNPC: !!isNPC });
}

function addLocation() {
  const r = collectRouteFromDOM();
  if (!r) return;
  const input = document.getElementById('rt-new-loc');
  const v = input ? String(input.value || '').trim() : '';
  if (!v) return showToast('先输入地区名');
  r.locations = r.locations || [];
  if (r.locations.indexOf(v) !== -1) return showToast('这个地区已经存在');
  r.locations.push(v);
  renderRouteEditor();
}

function removeLocation(i) {
  const r = collectRouteFromDOM();
  if (!r) return;
  r.locations = (r.locations || []).filter((_, idx) => idx !== i);
  renderRouteEditor();
}

function collectRouteFromDOM() {
  const r = currentRoute();
  if (!r) return null;
  r.name = (document.getElementById('rt-name').value || '').trim() || r.id;
  r.description = (document.getElementById('rt-desc').value || '').trim();
  r.sort = Number(document.getElementById('rt-sort').value) || 0;
  r.enabled = document.getElementById('rt-enabled').value === '1';
  r.locations = Array.isArray(r.locations) ? r.locations : [];

  r.factions = [...document.querySelectorAll('[data-frow]')].map((row, i) => {
    const val = (k) => (row.querySelector('[data-fld="' + k + '"]') || {}).value || '';
    const introEl = document.querySelector('[data-intro="' + i + '"]');
    return {
      key: val('key').trim(),
      name: val('key').trim(),
      title: val('title').trim(),
      icon: val('icon').trim() || '✦',
      color: val('color').trim(),
      weak: shiftHexColor(val('color').trim() || '#4C5BD4', 0.88),
      desc: val('desc').trim(),
      intro: introEl ? introEl.value : ((r.factions[i] && r.factions[i].intro) || '')
    };
  }).filter(f => f.key);

  r.questions = [...document.querySelectorAll('[data-qrow]')].map(row => {
    const qtext = (row.querySelector('[data-qtext]') || {}).value || '';
    const opts = [...row.querySelectorAll('[data-opt-text]')].map(inp => {
      const idx = inp.getAttribute('data-opt');
      const sel = row.querySelector('[data-opt-faction][data-opt="' + idx + '"] select');
      return { text: (inp.value || '').trim(), faction: sel ? sel.value : '' };
    }).filter(o => o.text && o.faction);
    return { q: qtext.trim(), options: opts };
  }).filter(q => q.q && q.options.length >= 2);

  return r;
}

function shiftHexColor(hex, pct) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return hex;
  const num = parseInt(h, 16);
  let r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + (255 - v) * pct)));
  r = f(r); g = f(g); b = f(b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

function addFactionRow() {
  const r = collectRouteFromDOM();
  if (!r) return;
  const n = r.factions.length + 1;
  r.factions.push({ key: '阵营' + n, name: '阵营' + n, title: '', icon: '✦', desc: '', color: '#8E8E9C', weak: '#EEEEF2', intro: '' });
  renderRouteEditor();
}
function removeFaction(i) {
  const r = collectRouteFromDOM();
  if (!r) return;
  r.factions.splice(i, 1);
  renderRouteEditor();
}
function addQuestionRow() {
  const r = collectRouteFromDOM();
  if (!r) return;
  r.questions.push({ q: '', options: r.factions.slice(0, 2).map(f => ({ text: '', faction: f.key })) });
  renderRouteEditor();
}
function removeQuestion(i) {
  const r = collectRouteFromDOM();
  if (!r) return;
  r.questions.splice(i, 1);
  renderRouteEditor();
}

async function saveRoute() {
  if (!requireAdmin()) return;
  const r = collectRouteFromDOM();
  if (!r) return;
  if (!r.factions.length) return showToast('至少要有一个阵营');
  if (!r.questions.length) return showToast('至少要有一道题');

  const { error } = await db.from('routes').upsert({
    id: r.id,
    name: r.name,
    description: r.description,
    enabled: r.enabled,
    sort: r.sort,
    factions: r.factions,
    questions: r.questions,
    locations: r.locations || [],
    updated_at: new Date().toISOString()
  });
  if (error) return showToast('保存失败：' + error.message);
  showToast('已保存，前台刷新后生效');
  EDIT_ROUTES = await fetchRoutesAdmin();
  renderRoutesUI();
}

async function deleteRoute() {
  if (!requireAdmin()) return;
  const r = currentRoute();
  if (!r) return;
  if (!confirm('删除航线「' + r.name + '」？已经选了这条航线的玩家不会自动迁移，请谨慎。')) return;
  const { error } = await db.from('routes').delete().eq('id', r.id);
  if (error) return showToast('删除失败：' + error.message);
  EDIT_ROUTES = (EDIT_ROUTES || []).filter(x => x.id !== r.id);
  EDIT_ROUTE_ID = null;
  showToast('已删除');
  renderRoutesUI();
}

// 把内置的 417 / 240 写入数据库（已存在的跳过）
async function importDefaultRoutes() {
  if (!requireAdmin()) return;
  if (!confirm('把内置的 417 / 240 两条航线写入数据库？已存在的同名航线会被跳过。')) return;
  try {
    const res = await fetch('data/routes-default.json');
    const data = await res.json();
    const rows = (data.routes || []).map(r => ({
      id: r.id,
      name: r.name,
      description: r.description || '',
      enabled: r.enabled !== false,
      sort: r.sort || 0,
      factions: r.factions || [],
      questions: r.questions || [],
      locations: r.locations || [],
      updated_at: new Date().toISOString()
    }));
    if (!rows.length) return showToast('默认数据为空');

    // 先查已存在的，只插入缺的（比 upsert 更稳，不会碰到 PostgREST 的 columns 限制）
    const { data: exist, error: e1 } = await db.from('routes').select('id');
    if (e1) return showToast('读取失败：' + e1.message);
    const have = new Set((exist || []).map(x => x.id));
    const todo = rows.filter(x => !have.has(x.id));
    if (!todo.length) {
      showToast('内置航线已经在数据库里了');
      EDIT_ROUTES = await fetchRoutesAdmin();
      EDIT_ROUTE_ID = EDIT_ROUTES.length ? EDIT_ROUTES[0].id : null;
      renderRoutesUI();
      return;
    }

    const { error } = await db.from('routes').insert(todo);
    if (error) return showToast('导入失败：' + error.message);
    showToast('已导入 ' + todo.length + ' 条航线');
    EDIT_ROUTES = await fetchRoutesAdmin();
    EDIT_ROUTE_ID = EDIT_ROUTES.length ? EDIT_ROUTES[0].id : null;
    renderRoutesUI();
  } catch (e) {
    showToast('导入失败：' + (e.message || e));
  }
}
