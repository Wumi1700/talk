// ===== 1. 初始化 Supabase =====
const SUPABASE_URL =  'https://nsoyywbuqpfhhrezdcly.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zb3l5d2J1cXBmaGhyZXpkY2x5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4MzMyODIsImV4cCI6MjEwNjQwOTI4Mn0.L17d0locmWHjQFykzv9bTjTyLZAk8LDyfSmpxbEnTgg';
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===== 阵营/航线介绍文案 =====
const FACTION_INTROS = {
  '精灵': `<b>精灵主用鹿角种下绿草，风将草种散播到各地。</b><br><br>
    落到森林里的种子，生长成为了善用弓箭狩猎的<b>绿林精灵</b>，他们将树苗养育成参天大树，将森林筑成城墙，他们生性热情，心怀泥土，树木，就是他们的家。<br><br>
    落到雪地里的种子，生长成为了善用法术伪装的<b>白地精灵</b>，他们将白雪铺就于身，在的冰原中躲避敌人，雪原的苍茫铸就了他们纯真的性格，白雪，就是他们的衣。<br><br>
    落到山地里的种子，生长成为了精于奔走追捕的<b>山间精灵</b>，他们行走于峭石间，奔走于陡壁中，石林的多变使他们善于算计，难以亲近，石头，就是他们的路。`,
    
  '矮人': `<b>高筑之山的崩塌让紧密相连的石头滚落于地。</b><br><br>
    低处的石头最早停住脚步，落在了高筑之山的遗骸旁，成为了<b>高地矮人</b>，他们遵循先祖的志愿，遗传先祖的技能，精通与武器铸造，勤勤恳恳造塔，如果你不敬于高塔，你会被驱逐。<br><br>
    中间的石头四处停留，形成了<b>平地矮人</b>，在运送石头回到高筑之塔的旅途上学会了商贾之术，他们处事圆滑，机灵狡诈，唯一遵循的准则是：不欺骗高塔，如果你违背准则，你的会被审判。<br><br>
    高处的石头种种落下，打穿地层，停在矿洞里，成为了<b>低地矮人</b>，他们善于迷宫制造却不会制作轨道，为了让石头重见于世，他们锻炼出了超强的记忆力，为了方便运输，他们求助精灵建造铁轨，别和他们吵架，他们嗓门大。`,
    
  '人类': `<b>在夹缝中生存与繁荣的种族。</b><br><br>
    人类没有精灵与生俱来的自然亲和，也没有矮人坚如磐石的体魄。但人类拥有极强的适应力和求知欲，他们在城镇中建立学院，钻研魔法，用智慧与应变在这个世界立足。见习法师们，正在探索这个世界的更多可能。`,
    
  '异人': `<b>荒野与部落的守望者。</b><br><br>
    他们游离于文明边缘，生性狂野，信奉本能。在荒野深处，他们与自然、与未知的古老力量共生，被其他种族敬畏地称为“泥娃娃”。他们相信生存就是最高的法则。`,
    
  '240': `<b>混乱的都市。</b><br><br>
    这里分为上城和下城，上城的人尽情欢乐，下城的人无限作恶，这里没有法律可言，警察只是一个美观机构，你可以在这里做任何你想做的事，当然，也要注意保护好你自己的生命。`,
    
  '246': `<b>规则之城。</b><br><br>
    这里没有圆，只有方，任何一件事情，都是由规则构成，任何一步，都走向的是一条怪谈，请遵循规则，或者用尽生命力去打破规则。`,
    
  '240-1': `<b>正常又不正常的人类社会。</b>`
};

// ===== 2. 全局变量 =====
let forumReadOnly = false;
let currentUser = null;
let currentProfile = null;
let POST_STATS = {};
let _unreadCache = { count: 0, t: 0 };
let currentHomeTab = 'recommend';

// ===== 3. 工具函数 =====
function $(sel, root = document) { return root.querySelector(sel); }
function $$(sel, root = document) { return [...root.querySelectorAll(sel)]; }

// 统一的线性心形图标（避免 ♥/♡ 文本在各平台字体里大小不一）
function HEART_SVG(filled) {
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"></path></svg>`;
}

// ===== 阵营测试题库 =====
const QUIZ_DATA = {
  '417号航线': [
    { q: '你更向往哪种环境？', options: [
      { text: '森林与远方', faction: '精灵' },
      { text: '熔炉与家园', faction: '矮人' },
      { text: '城镇与学院', faction: '人类' },
      { text: '荒野与部落', faction: '异人' },
    ]},
    { q: '面对冲突，你倾向于？', options: [
      { text: '回避观察', faction: '精灵' },
      { text: '正面硬刚', faction: '矮人' },
      { text: '谈判周旋', faction: '人类' },
      { text: '直接扑上去', faction: '异人' },
    ]},
    { q: '你认为自己最大的优势是？', options: [
      { text: '感知与敏捷', faction: '精灵' },
      { text: '力量与耐力', faction: '矮人' },
      { text: '智慧与应变', faction: '人类' },
      { text: '野性与本能', faction: '异人' },
    ]},
    { q: '周末你更可能做什么？', options: [
      { text: '独自远行', faction: '精灵' },
      { text: '打磨手艺', faction: '矮人' },
      { text: '泡图书馆', faction: '人类' },
      { text: '在野外奔跑', faction: '异人' },
    ]},
    { q: '你最看重什么？', options: [
      { text: '自由', faction: '精灵' },
      { text: '忠诚', faction: '矮人' },
      { text: '求知', faction: '人类' },
      { text: '生存', faction: '异人' },
    ]},
    { q: '对待陌生人的态度？', options: [
      { text: '观察后再接近', faction: '精灵' },
      { text: '保持警惕但可合作', faction: '矮人' },
      { text: '先交流了解', faction: '人类' },
      { text: '凭本能决定', faction: '异人' },
    ]},
  ],
  '240号航线': [
    { q: '当你看见钱，你会做什么？', options: [
      { text: '交给警察', faction: '240-1' },
      { text: '自己捡了', faction: '240' },
      { text: '无视', faction: '246' },
    ]},
    { q: '你经常违规吗？', options: [
      { text: '经常', faction: '240' },
      { text: '偶尔', faction: '240-1' },
      { text: '很少', faction: '246' },
    ]},
    { q: '你乐于尝试新事物吗？', options: [
      { text: '我喜欢创新', faction: '240' },
      { text: '一般', faction: '240-1' },
      { text: '我恐惧新事物', faction: '246' },
    ]},
    { q: '如果下一秒你会死，你会怎么做？', options: [
      { text: '我不想死', faction: '240-1' },
      { text: '哦', faction: '240' },
      { text: '再活一次', faction: '246' },
    ]},
    { q: '你更相信什么？', options: [
      { text: '自己', faction: '240' },
      { text: '规则', faction: '246' },
      { text: '同伴', faction: '240-1' },
    ]},
  ]
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let quizState = null;
let factionChangeMode = false;

// ===== 位置数据 =====
const LOCATIONS = {
  '417号航线': ['绿林', '荒芜地', '红叶镇', '石地', '白地', '洞穴', '山地'],
  '240号航线': ['72号老城', '圣彼得庄园', '白社区', '阿姆斯门特', '幸福泉', '下城警局', '混乱世界管理局', '中央法院', '黑皇后社区'],
  '无定所': ['流浪旅者'],
  '未知之地': ['未标记区域']
};

// 地区表：航线配置优先（后台「航线」页可改），缺失时退回内置常量
function locationMap() {
  const map = {};
  (typeof ROUTE_LIST !== 'undefined' ? ROUTE_LIST : []).forEach(r => {
    if (r.locations && r.locations.length) map[r.name || r.id] = r.locations;
  });
  Object.keys(LOCATIONS).forEach(k => {
    if (!map[k] || !map[k].length) map[k] = LOCATIONS[k];
  });
  return map;
}

function parseLocation(str) {
  if (!str) return { region: '', detail: '' };
  const parts = str.split('·');
  return { region: parts[0] || '', detail: parts[1] || '' };
}

// ===== 阵营称号 =====
function factionTitle(faction) {
  const cfg = factionInfo(faction);
  if (cfg && cfg.title) return cfg.title;
  if (faction === '精灵') return '旅人';
  if (faction === '矮人') return '锻造学徒';
  if (faction === '人类') return '见习法师';
  if (faction === '异人') return '泥娃娃';
  if (faction === '240' || faction === '246' || faction === '240-1') return '人类';
  return '';
}

// ===== 阵营图标 =====
function factionIcon(faction) {
  const cfg = factionInfo(faction);
  if (cfg && cfg.icon) return cfg.icon;
  if (faction === '精灵') return '🦌';
  if (faction === '矮人') return '⚒️';
  if (faction === '人类') return '⭐';
  if (faction === '异人') return '🌲';
  if (faction === '240') return '⚖️';
  if (faction === '246') return '🔳';
  if (faction === '240-1') return '💥';
  return '';
}

// ===== 应用阵营主题 =====
function applyFactionTheme() {
  document.body.classList.remove(
    'faction-elf', 'faction-dwarf', 'faction-human', 'faction-alien',
    'faction-240'
  );
  if (!currentProfile || !currentProfile.faction) return;
  const f = currentProfile.faction;
  if (f === '精灵') document.body.classList.add('faction-elf');
  else if (f === '矮人') document.body.classList.add('faction-dwarf');
  else if (f === '人类') document.body.classList.add('faction-human');
  else if (f === '异人') document.body.classList.add('faction-alien');
  else if (f === '240' || f === '246' || f === '240-1') document.body.classList.add('faction-240');

  // 后台新增的阵营没有对应的 CSS 类 → 直接用配置里的颜色写进 CSS 变量
  const cfg = factionInfo(f);
  if (cfg && cfg.color && !BUILTIN_THEME_KEYS[f]) {
    const body = document.body.style;
    body.setProperty('--accent', cfg.color);
    body.setProperty('--accent-deep', shiftHex(cfg.color, -0.22));
    body.setProperty('--accent-weak', cfg.weak || shiftHex(cfg.color, 0.88));
    body.setProperty('--comment-bg', shiftHex(cfg.color, 0.84));
    body.setProperty('--primary', cfg.color);
    body.setProperty('--primary-dark', shiftHex(cfg.color, -0.22));
    body.setProperty('--primary-light', cfg.weak || shiftHex(cfg.color, 0.88));
  }
}

function relativeTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr; // 如果解析失败，直接返回原字符串

  const now = new Date();
  const diff = Math.floor((now - date) / 1000); // 相差秒数

  // 如果时间是未来的（或者系统时间不对导致负数），直接显示原日期
  if (diff < 0) return dateStr;

  // 1. 1分钟内：刚刚
  if (diff < 60) return '刚刚';
  
  // 2. 1小时内：X分钟前
  if (diff < 3600) return Math.floor(diff / 60) + '分钟前';

  // 获取“今天 00:00:00”的时间戳
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetTime = date.getTime();

  // 3. 今天之内（但超过1小时）：今天 HH:mm
  if (targetTime >= todayStart) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `今天 ${hh}:${mm}`;
  }

  // 4. 昨天：昨天 HH:mm
  const yesterdayStart = todayStart - 86400000;
  if (targetTime >= yesterdayStart) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `昨天 ${hh}:${mm}`;
  }

  // 5. 今年内（不显示年份）：MM-DD
  if (date.getFullYear() === now.getFullYear()) {
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${mm}-${dd}`;
  }

  // 6. 往年（显示完整）：YYYY-MM-DD
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// ===== 用户头像 HTML =====
function userAvatarHTML(profile, size = 28) {
  const ch = (profile && profile.username) ? profile.username.slice(0, 1) : '?';
  const url = profile && profile.avatar_url;
  const style = `width:${size}px;height:${size}px;border-radius:50%;background:var(--primary-light);color:var(--primary-dark);display:flex;align-items:center;justify-content:center;font-weight:700;overflow:hidden;flex-shrink:0;font-size:${Math.round(size*0.45)}px;`;
  if (url) {
    return `<div style="${style};cursor:zoom-in;" onclick="openImageViewer('${url}')"><img src="${url}" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none';this.parentNode.textContent='${ch}'"></div>`;
  }
  return `<div style="${style}">${ch}</div>`;
}

// ===== 图片压缩 =====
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

// ===== 上传图片到 Storage =====
async function uploadToStorage(blob, bucket, field) {
  const path = `${currentUser.id}/${Date.now()}.webp`;
  const { error } = await db.storage.from(bucket).upload(path, blob, { upsert: true, contentType: 'image/webp' });
  if (error) throw error;
  const { data: { publicUrl } } = db.storage.from(bucket).getPublicUrl(path);

  const { error: e2 } = await db.from('profiles').update({ [field]: publicUrl }).eq('id', currentUser.id);
  if (e2) throw e2;

  currentProfile[field] = publicUrl;
  return publicUrl;
}

// ===== 选择并上传头像/背景 =====
async function pickAndUpload(bucket, maxW, maxH, maxKB, field, aspectRatio = 1) {
  if (!currentUser) return showToast('请先登录');
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return showToast('原图太大（超过 10MB），请换一张');
    openCropperDialog(file, bucket, maxW, maxH, maxKB, field, aspectRatio);
  };
  input.click();
}

function openCropperDialog(file, bucket, maxW, maxH, maxKB, field, aspectRatio) {
  if (typeof Cropper === 'undefined') {
    showToast('裁剪库未加载，请刷新重试');
    return;
  }
  const url = URL.createObjectURL(file);
  const dialog = document.createElement('div');
  dialog.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
  dialog.innerHTML = `
    <div style="width:100%;max-width:600px;background:#fff;border-radius:12px;padding:16px;box-sizing:border-box;">
      <h3 style="margin-bottom:12px;font-size:16px;">调整图片（拖动和缩放）</h3>
      <div style="max-height:60vh;overflow:hidden;background:#f0f0f0;border-radius:8px;">
        <img id="cropper-img" src="${url}" style="max-width:100%;display:block;">
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;">
        <button class="btn" id="crop-cancel">取消</button>
        <button class="btn btn-primary" id="crop-confirm">确认上传</button>
      </div>
    </div>
  `;
  document.body.appendChild(dialog);

  const imgEl = dialog.querySelector('#cropper-img');
  let cropper = null;

  const cleanup = () => {
    if (cropper) { try { cropper.destroy(); } catch(e){} cropper = null; }
    URL.revokeObjectURL(url);
    dialog.remove();
  };

  imgEl.onload = () => {
    cropper = new Cropper(imgEl, {
      aspectRatio: aspectRatio,
      viewMode: 1,
      dragMode: 'move',
      autoCropArea: 0.85,
      background: false,
      responsive: true,
      guides: true,
      center: true,
      highlight: false,
      cropBoxMovable: true,
      cropBoxResizable: true,
      toggleDragModeOnDblclick: false,
    });
  };

  dialog.querySelector('#crop-cancel').onclick = cleanup;

  dialog.querySelector('#crop-confirm').onclick = () => {
    if (!cropper) return showToast('图片加载中，请稍候');
    const canvas = cropper.getCroppedCanvas({
      width: maxW,
      height: maxH,
      imageSmoothingQuality: 'high'
    });
    if (!canvas) return showToast('裁剪失败');

    let quality = 0.9;
    const tryBlob = (q) => new Promise(r => canvas.toBlob(r, 'image/webp', q));

    (async () => {
      let blob = await tryBlob(quality);
      while (blob && blob.size > maxKB * 1024 && quality > 0.4) {
        quality -= 0.1;
        blob = await tryBlob(quality);
      }
      if (!blob) return showToast('图片处理失败');
      if (blob.size > maxKB * 1024) return showToast('图片仍超过 ' + maxKB + 'KB，请重试');

      try {
        await uploadToStorage(blob, bucket, field);
        showToast('已更新');
        updateUIForLoggedIn();
        if (document.getElementById('settings-app')) initSettings();
        if (document.getElementById('user-profile')) initProfile();
      } catch (e) {
        showToast('上传失败：' + (e.message || '未知错误'));
      }
      cleanup();
    })();
  };
}

// ===== 随机加载提示 =====
const LOADING_TIPS = [
  '找钥匙中🔑…',
  '正在翻页…',
  '连接航线中…',
  '太五日报正在印刷📰…',
  '旅者，稍等…',
  '轨道正在对齐…',
  '世界意志正在回应…',
  '正在整理档案…',
  '航线正在接通…',
  '正在唤醒角色…',
];

function renderLoadingHTML() {
  const tip = LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)];
  return `<div class="empty" style="padding:80px 20px;text-align:center;color:var(--muted);font-size:14px;letter-spacing:1px;">
    <div style="font-size:24px;margin-bottom:12px;">📡</div>
    ${tip}
  </div>`;
}

function showToast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._timer); t._timer = setTimeout(()=>t.classList.remove('show'), 2000);
}

function parseFrontMatter(text) {
  const cleanText = text.replace(/\\/g, '');
  const m = cleanText.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!m) return { data: {}, content: cleanText };
  const data = {};
  m[1].split('\n').forEach(line => {
    const idx = line.indexOf(':');
    if (idx < 0) return;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      val = val.slice(1, -1).split(/[,，]/).map(s => s.trim()).filter(Boolean);
    }
    data[key] = val;
  });
  return { data, content: m[2] };
}

function renderMarkdown(md) {
  let html = md.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  // 图片：URL 必须安全，点击行为交给事件委托（不再把 URL 拼进 onclick）
  html = html.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, src) {
    const u = safeUrl(src);
    if (!u) return escAttr(alt);
    return '<img src="' + escAttr(u) + '" alt="' + escAttr(alt) + '" data-img="' + escAttr(u) + '" loading="lazy" class="md-img">';
  });
  // 链接：只允许 http(s)，其余降级为纯文本
  html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, text, href) {
    if (!/^https?:\/\//i.test(href)) return text;
    return '<a href="' + escAttr(href) + '" target="_blank" rel="noopener noreferrer">' + text + '</a>';
  });
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return html.split(/\n\n+/).map(p => '<p>'+p.replace(/\n/g,'<br>')+'</p>').join('');
}

function avatarHTML(char, size = '') {
  const cls = 'avatar' + (size ? ' ' + size : '');
  const ch = (char && char.name) ? char.name.slice(0, 1) : '?';
  if (char && char.avatar) {
    return `<div class="${cls}" style="cursor:zoom-in;" onclick="openImageViewer('${char.avatar}')"><img src="${char.avatar}" alt="" onerror="this.style.display='none';this.parentNode.textContent='${ch}'"></div>`;
  }
  return `<div class="${cls}">${ch}</div>`;
}

// ===== 4. 认证相关 =====
let _checkUserPromise = null;
async function checkUser() {
  if (_checkUserPromise) return _checkUserPromise;
  _checkUserPromise = (async () => {
    try { await loadRoutes(); } catch (e) {}
    const { data: { user } } = await db.auth.getUser();
    currentUser = user;
    if (user) {
      const { data: profile } = await db.from('profiles').select('*').eq('id', user.id).single();
      currentProfile = profile;
      if (!profile) {
        openFactionModal();
      } else if (profile.is_banned) {
        showBannedScreen();
        applyFactionTheme();
        return;
      } else {
        updateUIForLoggedIn();
      }
    } else {
      updateUIForLoggedOut();
    }
    injectMobileNav();
    applyFactionTheme();
    if (typeof renderSidebar === 'function') await renderSidebar();
    if (typeof checkNewReplies === 'function') checkNewReplies();
  })();
  const r = await _checkUserPromise;
  _checkUserPromise = null;
  return r;
}

function updateUIForLoggedIn() {
  const actions = document.querySelector('.topbar-actions');
  if (actions && currentProfile) {
    actions.style.display = 'flex';
    actions.style.alignItems = 'center';
    actions.style.gap = '10px';
    actions.innerHTML = `
      ${userAvatarHTML(currentProfile, 28)}
      <span style="font-size:14px;font-weight:600;">${currentProfile.faction ? factionIcon(currentProfile.faction) + ' [' + currentProfile.faction + '] ' : ''}${currentProfile.username || '用户'}</span>
      <button class="btn" onclick="handleLogout()">退出</button>
    `;
  }
}

function updateUIForLoggedOut() {
  const actions = document.querySelector('.topbar-actions');
  if (actions) {
    actions.innerHTML = `<button class="btn" onclick="openAuthModal()">登录</button><button class="btn btn-primary" onclick="openAuthModal()">注册</button>`;
  }
}

function openAuthModal() {
  const m = document.getElementById('auth-modal');
  if (m) m.style.display = 'flex';
}

function closeAuthModal() {
  const m = document.getElementById('auth-modal');
  if (m) m.style.display = 'none';
}

// ===== 4.1 航线 / 阵营 / 题目（配置驱动） =====
// 数据来源：Supabase 表 routes（后台「航线」页可编辑）。
// 表不存在或为空时，自动退回内置的 417 / 240 两条航线，保证不白屏。

let ROUTE_LIST = [];
let ROUTE_MAP = {};

const BUILTIN_THEME_KEYS = { '精灵': 1, '矮人': 1, '人类': 1, '异人': 1, '240': 1 };

function builtinRouteConfig() {
  const f417 = ['精灵', '矮人', '人类', '异人'];
  const f240 = ['240', '246', '240-1'];
  const meta = {
    '精灵': { title: '旅人', icon: '🦌', desc: '森林、弓与风', color: '#3F8F63', weak: '#E8F4ED' },
    '矮人': { title: '锻造学徒', icon: '⚒️', desc: '熔炉、塔与铁', color: '#A9763F', weak: '#F7EFE4' },
    '人类': { title: '见习法师', icon: '⭐', desc: '学院、书与火', color: '#3E6BA0', weak: '#E9F0F9' },
    '异人': { title: '泥娃娃', icon: '🌲', desc: '荒野、部落与本能', color: '#7B5BA8', weak: '#F1EBF9' },
    '240': { title: '人类', icon: '⚖️', desc: '上城与下城，法与乱', color: '#B8912A', weak: '#FAF3DC' },
    '246': { title: '规训者', icon: '🔳', desc: '只有方，没有圆', color: '#B8912A', weak: '#FAF3DC' },
    '240-1': { title: '人类', icon: '💥', desc: '正常又不正常的社会', color: '#B8912A', weak: '#FAF3DC' }
  };
  const build = (keys) => keys.map(k => ({
    key: k,
    name: k,
    title: (meta[k] || {}).title || '',
    icon: (meta[k] || {}).icon || '✦',
    desc: (meta[k] || {}).desc || '',
    intro: FACTION_INTROS[k] || '',
    color: (meta[k] || {}).color || '',
    weak: (meta[k] || {}).weak || ''
  }));
  return [
    { id: '417号航线', name: '417号航线', description: '奇幻大陆 · 精灵 / 矮人 / 人类 / 异人', enabled: true, sort: 10, factions: build(f417), questions: QUIZ_DATA['417号航线'] || [] },
    { id: '240号航线', name: '240号航线', description: '现实社会 · 240 / 246 / 240-1', enabled: true, sort: 20, factions: build(f240), questions: QUIZ_DATA['240号航线'] || [] }
  ];
}

function normalizeRoute(r) {
  return {
    id: r.id || r.name,
    name: r.name || r.id,
    description: r.description || '',
    enabled: r.enabled !== false,
    sort: Number(r.sort) || 0,
    questions: Array.isArray(r.questions) ? r.questions : [],
    factions: (Array.isArray(r.factions) ? r.factions : []).map(f => ({
      key: f.key || f.name,
      name: f.name || f.key,
      title: f.title || '',
      icon: f.icon || '✦',
      desc: f.desc || '',
      intro: f.intro || '',
      color: f.color || '',
      weak: f.weak || ''
    }))
  };
}

async function loadRoutes(force) {
  if (ROUTE_LIST.length && !force) return ROUTE_LIST;
  let list = null;
  try {
    const { data, error } = await db.from('routes').select('*').order('sort', { ascending: true });
    if (!error && data && data.length) list = data.map(normalizeRoute);
  } catch (e) {}
  if (!list || !list.length) list = builtinRouteConfig();
  ROUTE_LIST = list.slice().sort((a, b) => a.sort - b.sort);
  ROUTE_MAP = {};
  ROUTE_LIST.forEach(r => { ROUTE_MAP[r.id] = r; });
  return ROUTE_LIST;
}

function factionInfo(key) {
  if (!key) return null;
  for (const r of ROUTE_LIST) {
    const f = r.factions.find(x => x.key === key || x.name === key);
    if (f) return f;
  }
  return null;
}

function routeHasFaction(route, key) {
  return !!route && route.factions.some(f => f.key === key || f.name === key);
}

// 颜色微调：pct 为负变深、为正变浅
function shiftHex(hex, pct) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return hex;
  const num = parseInt(h, 16);
  let r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + (pct > 0 ? (255 - v) : v) * pct)));
  r = f(r); g = f(g); b = f(b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

let factionFlow = null;

const FX_TXT = 'var(--text, #14171F)';
const FX_MUTED = 'var(--text-muted, #6B7C8C)';
const FX_LINE = 'var(--border, #E6E8EC)';
const FX_MAIN = 'var(--primary-dark, #3B3B47)';
const FX_TINT = 'var(--primary-light, #EEF0F4)';

function fxEl(id) { return document.getElementById(id); }

function fxShell(inner) {
  const m = fxEl('faction-modal');
  if (!m) return;
  let c = fxEl('faction-modal-content');
  if (!c) {
    c = document.createElement('div');
    c.id = 'faction-modal-content';
    m.appendChild(c);
  }
  c.setAttribute('style', 'background:#fff;border-radius:16px;width:min(92vw,520px);max-height:86vh;overflow-y:auto;box-sizing:border-box;padding:24px;box-shadow:0 24px 60px rgba(16,24,40,.22);');
  c.innerHTML = inner;
  m.style.display = 'flex';
  m.style.alignItems = 'center';
  m.style.justifyContent = 'center';
  m.style.padding = '16px';
  m.style.boxSizing = 'border-box';
  m.style.zIndex = '1000';
  m.style.pointerEvents = 'auto';
}

function fxSteps(active) {
  const bar = [1, 2, 3, 4].map(i =>
    `<span style="flex:1;height:4px;border-radius:2px;background:${i <= active ? 'var(--primary, #5E5E6B)' : FX_LINE};"></span>`
  ).join('');
  return `<div style="display:flex;gap:6px;margin-bottom:20px;">${bar}</div>`;
}

function fxTitle(text, sub) {
  return `<div style="font-size:19px;font-weight:800;color:${FX_TXT};letter-spacing:.3px;">${text}</div>
          ${sub ? `<div style="font-size:13px;color:${FX_MUTED};line-height:1.7;margin:8px 0 18px;">${sub}</div>` : ''}`;
}

function fxBtn(label, onclick) {
  return `<button type="button" onclick="${onclick}" style="
    width:100%;box-sizing:border-box;padding:14px 16px;border-radius:12px;
    border:1px solid var(--primary, #5E5E6B);background:var(--primary, #5E5E6B);
    color:#fff;font-size:15px;font-weight:600;text-align:left;cursor:pointer;
    display:flex;align-items:center;gap:10px;margin-bottom:10px;font-family:inherit;">${label}</button>`;
}

function fxLink(label, onclick) {
  return `<button type="button" onclick="${onclick}" style="
    background:none;border:0;padding:10px 0;color:${FX_MUTED};
    font-size:13.5px;cursor:pointer;font-family:inherit;">${label}</button>`;
}

/* ---------- 步骤 1：选航线 ---------- */
function fxWire() {
  const c = fxEl('faction-modal-content');
  if (!c) return;
  c.querySelectorAll('[data-route]').forEach((b) => { b.onclick = () => startQuiz(b.getAttribute('data-route')); });
  c.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => pickFaction(b.getAttribute('data-pick')); });
}

function openFactionModal(isChange = false) {
  const m = fxEl('faction-modal');
  if (!m) { showToast('页面未加载弹窗，请刷新'); return; }
  factionChangeMode = !!isChange;
  factionFlow = {
    isChange: !!isChange,
    routeId: null,
    questions: [],
    qIndex: 0,
    answers: [],
    scores: {},
    recommended: [],
    faction: null,
    saving: false
  };
  m.innerHTML = '';   // 清掉 HTML 里写死的旧版弹窗，避免两个弹窗叠在一起
  renderRouteSelection();
}

function renderRouteSelection() {
  if (!factionFlow) factionFlow = { isChange: factionChangeMode, scores: {} };
  factionFlow.step = 'route';

  const routes = ROUTE_LIST.length ? ROUTE_LIST : builtinRouteConfig();
  if (!ROUTE_LIST.length) { ROUTE_LIST = routes; routes.forEach(r => { ROUTE_MAP[r.id] = r; }); }

  fxShell(`
    ${fxSteps(1)}
    ${fxTitle(factionChangeMode ? '重新选择航线' : '选择你的航线',
              '航线决定你所在的世界，也决定你能遇到谁。<br>选定后 3 个月内不可更改。')}
    <div>
      ${routes.map(r => {
        if (r.enabled === false) {
          return `<div style="width:100%;box-sizing:border-box;padding:16px;margin-bottom:10px;border:1px dashed ${FX_LINE};border-radius:12px;opacity:.45;">
            <div style="font-size:15px;font-weight:700;color:${FX_TXT};">${esc(r.name)}</div>
            <div style="font-size:12.5px;color:${FX_MUTED};margin-top:4px;">未开放</div>
          </div>`;
        }
        return `<button type="button" data-route="${escAttr(r.id)}" style="
          width:100%;box-sizing:border-box;padding:16px;margin-bottom:10px;
          border:1px solid ${FX_LINE};border-radius:12px;background:#fff;
          text-align:left;cursor:pointer;font-family:inherit;">
          <div style="font-size:15px;font-weight:700;color:${FX_TXT};">${esc(r.name)}</div>
          <div style="font-size:12.5px;color:${FX_MUTED};margin-top:4px;">${esc(r.description || r.factions.map(f => f.name).join(' / '))}</div>
        </button>`;
      }).join('')}
    </div>
    <div style="margin-top:8px;text-align:center;">${fxLink('先不选，关闭', 'closeFactionModal()')}</div>
  `);
  fxWire();
}

/* ---------- 步骤 2：答题 ---------- */
function startQuiz(routeId) {
  const route = ROUTE_MAP[routeId] || (builtinRouteConfig().find(r => r.id === routeId));
  if (!route) return showToast('该航线暂未开放');
  if (!route.questions || !route.questions.length) return showToast('这条航线还没有配置题目');

  factionFlow = factionFlow || { isChange: factionChangeMode };
  factionFlow.routeId = routeId;
  factionFlow.routeName = route.name;
  factionFlow.questions = route.questions.map(q => ({ q: q.q, options: shuffle([...(q.options || [])]) }));
  factionFlow.qIndex = 0;
  factionFlow.scores = {};
  factionFlow.answers = [];
  factionFlow.recommended = [];
  factionFlow.faction = null;
  renderQuizQuestion();
}

function renderQuizQuestion() {
  const f = factionFlow;
  if (!f) return;
  f.step = 'quiz';
  if (f.qIndex >= f.questions.length) return renderQuizResult();

  const q = f.questions[f.qIndex];
  const total = f.questions.length;
  const percent = Math.round((f.qIndex / total) * 100);

  fxShell(`
    ${fxSteps(2)}
    <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:${FX_MUTED};margin-bottom:8px;">
      <span>${esc(f.routeName || '')}</span><span>第 ${f.qIndex + 1} / ${total} 题</span>
    </div>
    <div style="height:6px;border-radius:3px;background:${FX_LINE};overflow:hidden;margin-bottom:20px;">
      <div style="height:100%;width:${percent}%;background:var(--primary, #5E5E6B);transition:width .25s;"></div>
    </div>
    <div style="font-size:17px;font-weight:700;line-height:1.55;color:${FX_TXT};margin-bottom:18px;">${esc(q.q)}</div>
    <div>
      ${q.options.map((o, i) => `
        <button type="button" onclick="answerQuestion(${i})" style="
          width:100%;box-sizing:border-box;padding:14px 16px;margin-bottom:10px;
          border:1px solid ${FX_LINE};border-radius:12px;background:#fff;
          color:${FX_TXT};font-size:14.5px;text-align:left;cursor:pointer;font-family:inherit;">
          ${esc(o.text)}
        </button>`).join('')}
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:6px;">
      ${f.qIndex > 0 ? fxLink('← 上一题', 'prevQuestion()') : fxLink('← 换条航线', 'renderRouteSelection()')}
      ${fxLink('重新开始', 'restartQuiz()')}
    </div>
  `);
}

function answerQuestion(optionIndex) {
  const f = factionFlow;
  if (!f || !f.questions[f.qIndex]) return;
  const opt = f.questions[f.qIndex].options[optionIndex];
  if (!opt) return;
  f.scores[opt.faction] = (f.scores[opt.faction] || 0) + 3;
  f.answers = f.answers || [];
  f.answers.push({ faction: opt.faction });
  f.qIndex++;
  renderQuizQuestion();
}

function prevQuestion() {
  const f = factionFlow;
  if (!f || f.qIndex <= 0) return;
  const last = (f.answers || []).pop();
  if (last) f.scores[last.faction] = Math.max(0, (f.scores[last.faction] || 0) - 3);
  f.qIndex--;
  renderQuizQuestion();
}

function restartQuiz() {
  if (!factionFlow || !factionFlow.routeId) return renderRouteSelection();
  startQuiz(factionFlow.routeId);
}

/* ---------- 步骤 3：推荐 + 选阵营 ---------- */
function renderQuizResult() {
  const f = factionFlow;
  if (!f) return;
  f.step = 'result';

  const route = ROUTE_MAP[f.routeId];
  const factions = route ? route.factions : [];
  if (!factions.length) return showToast('这条航线还没有配置阵营');

  const scores = f.scores;
  const maxScore = Math.max.apply(null, Object.values(scores).concat([0]));
  const recommended = factions.map(x => x.key).filter(k => scores[k] === maxScore && scores[k] > 0);
  f.recommended = recommended.length ? recommended : [factions[0].key];

  const others = factions.filter(x => f.recommended.indexOf(x.key) === -1);
  const primary = factionInfo(f.recommended[0]) || factions[0];

  fxShell(`
    ${fxSteps(3)}
    ${fxTitle('你的归属', '基于你的回答，系统推荐：')}

    <div style="padding:18px;border-radius:14px;background:${FX_TINT};border:1px solid var(--primary, #5E5E6B);margin-bottom:18px;">
      <div style="font-size:30px;line-height:1;">${primary.icon}</div>
      <div style="font-size:20px;font-weight:800;color:${FX_MAIN};margin-top:10px;">${esc(primary.name)} · ${esc(primary.title)}</div>
      <div style="font-size:13px;color:${FX_MUTED};margin-top:6px;">${esc(primary.desc)}</div>
      ${f.recommended.length > 1 ? `<div style="font-size:12.5px;color:${FX_MUTED};margin-top:10px;">同时符合：${f.recommended.slice(1).map(k => esc(k)).join(' / ')}</div>` : ''}
    </div>

    ${fxBtn(`就选 ${esc(primary.name)}，继续 →`, 'void 0').replace('<button', '<button data-pick="' + escAttr(primary.key) + '"')}

    ${others.length ? `
      <div style="font-size:12.5px;color:${FX_MUTED};margin:16px 0 8px;">不满意推荐？也可以选：</div>
      ${others.map(x => `<button type="button" data-pick="${escAttr(x.key)}" style="
          width:100%;box-sizing:border-box;padding:12px 14px;margin-bottom:8px;
          border:1px solid ${FX_LINE};border-radius:10px;background:#fff;
          text-align:left;cursor:pointer;font-family:inherit;font-size:14px;color:${FX_TXT};">
          ${x.icon || ''} ${esc(x.name)} · ${esc(x.title)}</button>`).join('')}` : ''}

    <div style="display:flex;justify-content:space-between;margin-top:14px;border-top:1px solid ${FX_LINE};padding-top:8px;">
      ${fxLink('↻ 重新做题', 'restartQuiz()')}
      ${fxLink('换条航线', 'renderRouteSelection()')}
    </div>
  `);
  fxWire();
}

/* ---------- 步骤 4：起名字 ---------- */
function pickFaction(factionKey) {
  const f = factionFlow;
  if (!f) return;
  f.faction = factionKey;

  if (f.isChange && currentProfile) {
    const ok = confirm('重新选择身份会清空当前阵营的任务进度与特殊声望，确定吗？');
    if (ok) finalizeFaction();
    return;
  }
  renderNameStep();
}

function renderNameStep() {
  const f = factionFlow;
  if (!f || !f.faction) return;
  f.step = 'name';
  const info = factionInfo(f.faction) || { name: f.faction, title: '', icon: '' };
  const preset = (currentProfile && currentProfile.username) || '';

  fxShell(`
    ${fxSteps(4)}
    ${fxTitle('给自己起个名字', `你将以 <b style="color:${FX_MAIN};">${esc(info.name)} · ${esc(info.title)}</b> 的身份进入 TALK。`)}
    <input id="faction-name-input" type="text" maxlength="20" value="${escAttr(preset)}"
      placeholder="2-20 个字，之后 30 天可改一次"
      style="width:100%;box-sizing:border-box;padding:13px 14px;border:1px solid ${FX_LINE};
             border-radius:12px;font-size:15px;outline:none;font-family:inherit;color:${FX_TXT};background:#fff;">
    <div id="faction-name-tip" style="font-size:12px;color:${FX_MUTED};margin-top:8px;min-height:18px;">
      只能用中英文、数字、下划线、间隔号
    </div>
    <div style="margin-top:6px;">
      <button type="button" id="faction-submit-btn" onclick="finalizeFaction()" style="
        width:100%;box-sizing:border-box;padding:14px 16px;border-radius:12px;
        border:1px solid var(--primary, #5E5E6B);background:var(--primary, #5E5E6B);
        color:#fff;font-size:15px;font-weight:600;cursor:pointer;font-family:inherit;">
        完成，进入 TALK →
      </button>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:4px;border-top:1px solid ${FX_LINE};padding-top:8px;">
      ${fxLink('← 换个阵营', 'renderQuizResult()')}
      ${fxLink('↻ 重新做题', 'restartQuiz()')}
    </div>
  `);

  const input = fxEl('faction-name-input');
  if (input) {
    setTimeout(() => { try { input.focus(); } catch (e) {} }, 80);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finalizeFaction(); }
    });
    input.addEventListener('input', () => {
      const tip = fxEl('faction-name-tip');
      if (!tip) return;
      const v = input.value.trim();
      const ok = /^[\u4e00-\u9fa5A-Za-z0-9_·\-\s]*$/.test(v);
      tip.textContent = ok ? '只能用中英文、数字、下划线、间隔号' : '⚠ 含有不允许的字符';
      tip.style.color = ok ? FX_MUTED : '#E5484D';
    });
  }
}

/* ---------- 提交 ---------- */
async function finalizeFaction() {
  const f = factionFlow;
  if (!f || !f.faction) return;
  if (f.saving) return;

  let username = '';
  if (f.isChange && currentProfile) {
    username = currentProfile.username || '旅者';
  } else {
    const input = fxEl('faction-name-input');
    username = input ? input.value.trim() : '';
    if (!username) return showToast('昵称不能为空');
    if (username.length < 2) return showToast('昵称至少 2 个字');
    if (username.length > 20) return showToast('昵称最多 20 个字');
    if (!/^[\u4e00-\u9fa5A-Za-z0-9_·\-\s]+$/.test(username)) return showToast('昵称只能用中英文、数字、下划线、间隔号');
    if (await containsSensitiveWord(username)) return showToast('昵称包含敏感词，换一个吧');
    if (containsLink(username)) return showToast('昵称不允许包含外链');
  }

  f.saving = true;
  const btn = fxEl('faction-submit-btn');
  if (btn) { btn.disabled = true; btn.style.opacity = '.6'; btn.textContent = '正在创建…'; }

  try {
    if (f.isChange && currentProfile) {
      const { error } = await db.from('profiles').update({
        faction: f.faction,
        route: f.routeId,
        faction_chosen_at: new Date().toISOString()
      }).eq('id', currentUser.id);
      if (error) { f.saving = false; return showToast('保存失败：' + error.message); }
      showToast('你已是 ' + f.faction);
      closeFactionModal();
      _checkUserPromise = null;
      await checkUser();
      location.reload();
      return;
    }

    const { error } = await db.from('profiles').insert({
      id: currentUser.id,
      username: username,
      faction: f.faction,
      route: f.routeId,
      faction_chosen_at: new Date().toISOString()
    });
    if (error) { f.saving = false; return showToast('保存失败：' + error.message); }

    const chosen = f.faction;
    factionFlow = null;
    factionChangeMode = false;
    showToast('欢迎来到 ' + chosen);
    _checkUserPromise = null;
    await checkUser();
    await showRecommendedCharacters(chosen);
  } catch (e) {
    f.saving = false;
    showToast('出错了：' + (e.message || e));
  }
}

function closeFactionModal() {
  const m = fxEl('faction-modal');
  if (m) m.style.display = 'none';
  factionFlow = null;
  factionChangeMode = false;
}

// 兼容：老页面里静态弹窗的按钮调用的是 chooseFaction('精灵')
function chooseFaction() {
  openFactionModal(false);
}

async function showRecommendedCharacters(myFaction) {
  const m = document.getElementById('faction-modal');
  const c = document.getElementById('faction-modal-content');
  if (!m || !c) return;

  const all = Object.values(CHARACTERS).filter(ch => ch.faction);
  const sameFaction = all.filter(ch => ch.faction === myFaction);
  const others = all.filter(ch => ch.faction !== myFaction);
  const recommended = [...sameFaction, ...others].slice(0, 3);

  if (!recommended.length) {
    m.style.display = 'none';
    return;
  }

  c.innerHTML = `
    <h2 style="margin-bottom:10px;color:var(--primary-dark);">为你推荐</h2>
    <p style="font-size:13px;color:var(--muted);margin-bottom:16px;line-height:1.7;">
      这些角色和你在同一个世界。<br>
      关注他们，以后会在首页优先看到他们的动态。
    </p>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${recommended.map(ch => `
        <div style="display:flex;align-items:center;gap:12px;padding:12px;border:1px solid var(--border);border-radius:10px;">
          ${avatarHTML(ch)}
          <div style="flex:1;min-width:0;">
            <div style="font-weight:600;">
              ${ch.faction ? factionIcon(ch.faction) + ' ' : ''}${ch.name}
              ${ch.verified ? `<span class="verified">✓ ${ch.verified}</span>` : ''}
            </div>
            <div style="font-size:13px;color:var(--muted);">@${ch.handle} · ${ch.bio || ''}</div>
          </div>
          <button class="btn btn-primary follow-rec-btn" data-handle="${ch.handle}" onclick="followRecommended('${ch.handle}', this)">关注</button>
        </div>
      `).join('')}
    </div>
    <button class="btn" onclick="closeRecommended()" style="width:100%;margin-top:16px;">进入 TALK</button>
  `;
  m.style.display = 'flex';
}

async function followRecommended(handle, btn) {
  if (!currentUser) return;
  await db.from('follows').insert({ character_id: handle, user_id: currentUser.id });
  btn.textContent = '已关注';
  btn.classList.remove('btn-primary');
  btn.classList.add('btn');
  btn.disabled = true;
  btn.style.opacity = '0.6';
}

function closeRecommended() {
  const m = document.getElementById('faction-modal');
  if (m) m.style.display = 'none';
}

function showBannedScreen() {
  const main = document.querySelector('main');
  if (main) {
    main.innerHTML = `
      <div class="card" style="text-align:center;padding:48px 24px;border-color:#f5c2c7;">
        <div style="font-size:56px;margin-bottom:16px;">🚪</div>
        <h3 style="font-size:22px;font-weight:800;margin-bottom:12px;color:#b02a37;">你已被放逐</h3>
        <p style="font-size:14px;color:var(--muted);line-height:1.9;">
          你的账号因违反社区规则，已被移出这个世界。<br>
          你仍可以浏览内容，但无法进行任何互动。
        </p>
        <p style="font-size:13px;color:var(--muted);margin-top:20px;">
          如有异议，请联系管理员。
        </p>
        <button class="btn" onclick="handleLogout()" style="margin-top:24px;">退出登录</button>
      </div>
    `;
  }
  updateUIForLoggedIn();
  if (typeof renderSidebar === 'function') renderSidebar();
}

async function handleLogin() {
  const email = document.getElementById('auth-email').value;
  const password = document.getElementById('auth-password').value;
  if (!email || !password) return showToast('请填写邮箱和密码');
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return showToast('登录失败：' + error.message);
  showToast('欢迎回来');
  closeAuthModal();
  await checkUser();
  location.reload();
}

async function handleRegister() {
  const email = document.getElementById('auth-email').value;
  const password = document.getElementById('auth-password').value;
  if (!email || !password || password.length < 6) return showToast('密码至少6位');

  const { data, error } = await db.auth.signUp({ email, password });
  if (error) return showToast('注册失败：' + error.message);

  // 关闭邮箱确认时，signUp 会直接返回 session；否则让用户先去邮箱确认
  if (!data || !data.session) {
    showToast('注册成功，请到邮箱点击确认链接后再登录');
    return;
  }

  closeAuthModal();
  currentUser = data.user || (data.session && data.session.user) || null;
  _checkUserPromise = null;
  showToast('注册成功，先选一条航线');
  // 没有 profile 时 checkUser 会自动打开：航线 → 答题 → 选阵营 → 起名字
  await checkUser();
}

async function handleLogout() {
  await db.auth.signOut(); currentUser = null; currentProfile = null;
  showToast('你离开了 TALK'); updateUIForLoggedOut(); location.reload();
}

// ===== 5. 数据加载 =====
let CHARACTERS = {}, POSTS = [];
// ===== 数据库字段 → 前端格式 =====
function normalizeCharacter(c) {
  return {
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
    privacy: c.privacy || { follows: true, likes: true, bookmarks: true },
    follows: c.follows_list || [],
    likes: c.likes_list || [],
    bookmarks: c.bookmarks_list || [],
    isNPC: c.is_npc || false
  };
}

async function loadData() {
  const CACHE_KEY = 'talk_data_cache_v2';
  const VERSION_KEY = 'talk_data_version';
  const CACHE_TTL = 30 * 60 * 1000;

  const serverVersion = localStorage.getItem(VERSION_KEY) || '0';

  try {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) {
      const obj = JSON.parse(cached);
      const fresh = (Date.now() - obj.t < CACHE_TTL) && (obj.v === serverVersion);
      if (fresh) {
        CHARACTERS = obj.chars;
        POSTS = obj.posts;
        return;
      }
    }
  } catch (e) {}

  const [cRes, pRes] = await Promise.all([
    db.from('characters').select('*'),
    db.from('posts').select('*').eq('post_type', 'main').eq('archived', false).order('date', { ascending: false })
  ]);

  const charObj = {};
  (cRes.data || []).forEach(c => { charObj[c.handle] = normalizeCharacter(c); });
  CHARACTERS = charObj;

  POSTS = (pRes.data || []).map(normalizePost);

  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({
      t: Date.now(),
      v: serverVersion,
      chars: CHARACTERS,
      posts: POSTS
    }));
  } catch (e) {}
}
async function loadPostStats() {
  POST_STATS = {};
  POSTS.forEach(p => {
    POST_STATS[p.id] = { like_count: 0, comment_count: 0, is_liked: false, is_bookmarked: false };
  });
  if (typeof FORUM_POSTS !== 'undefined' && Array.isArray(FORUM_POSTS)) {
    FORUM_POSTS.forEach(p => {
      if (!POST_STATS[p.id]) {
        POST_STATS[p.id] = { like_count: 0, comment_count: 0, is_liked: false, is_bookmarked: false };
      }
    });
  }
  if (!currentUser) return;
  const { data, error } = await db.rpc('get_posts_stats', { p_user_id: currentUser.id });
  if (error) { console.warn('批量查询失败', error); return; }
  (data || []).forEach(row => {
    POST_STATS[row.post_id] = {
      like_count: Number(row.like_count) || 0,
      comment_count: Number(row.comment_count) || 0,
      is_liked: row.is_liked,
      is_bookmarked: row.is_bookmarked,
    };
  });
}

// ===== 复制帖子链接 =====
function copyPostLink(postId, event) {
  if (event) event.stopPropagation(); // 阻止跳转帖子

  // 获取当前网站的根路径（兼容 github.io 和本地测试）
  let basePath = location.href.split('?')[0];
  basePath = basePath.replace(/index\.html$/, '').replace(/[^/]*$/, '');
  const url = basePath + 'post.html?id=' + postId;

  // 复制到剪贴板
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(url).then(() => {
      showToast('你摘抄了一篇帖子，可以拿给别人看看');
    }).catch(() => {
      fallbackCopyTextToClipboard(url);
    });
  } else {
    // 针对非 HTTPS 环境的兜底方案
    fallbackCopyTextToClipboard(url);
  }
}

function fallbackCopyTextToClipboard(text) {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.top = "-999999px";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    document.execCommand('copy');
    showToast('你摘抄了一篇帖子，可以拿给别人看看');
  } catch (err) {
    showToast('摘抄失败，请手动复制');
  }
  textArea.remove();
}

// ===== 切换长帖展开/折叠 =====
function togglePostExpand(postId, event) {
  if (event) event.stopPropagation(); // 阻止点击按钮时触发帖子卡片的跳转
  
  const wrapper = document.getElementById(`post-body-${postId}`);
  const btn = document.getElementById(`expand-btn-${postId}`);
  
  if (!wrapper || !btn) return;
  
  if (wrapper.classList.contains('collapsed')) {
    wrapper.classList.remove('collapsed');
    btn.textContent = '收起';
  } else {
    wrapper.classList.add('collapsed');
    btn.textContent = '展开全文';
  }
}

function renderPostImages(images) {
  if (!images || !images.length) return '';
  const count = Math.min(images.length, 4);
  const cls = 'post-images post-images-' + count;
  
  const imgListStr = JSON.stringify(images).replace(/"/g, '&quot;');

  return `<div class="${cls}">${images.slice(0, 4).map((img, i) =>
    `<img src="${img}" alt="" loading="lazy" onclick="event.stopPropagation(); openImageViewer(${imgListStr}, ${i})">`
  ).join('')}</div>`;
}

function openImageViewer(images, startIndex = 0) {
  if (!images || !images.length) return;
  
  if (document.getElementById('image-viewer')) {
    document.getElementById('image-viewer').remove();
  }

  const viewer = document.createElement('div');
  viewer.id = 'image-viewer';
  
  const imagesHTML = images.map((src) => `
    <div class="viewer-slide">
      <img src="${src}" alt="">
    </div>
  `).join('');

  // 只在有左右图片时，才显示箭头
  const showPrev = images.length > 1 && startIndex > 0;
  const showNext = images.length > 1 && startIndex < images.length - 1;

  viewer.innerHTML = `
    <button class="viewer-close" onclick="document.getElementById('image-viewer').remove()">&times;</button>
    
    ${images.length > 1 ? `<button class="viewer-btn prev" onclick="viewerGoTo(-1)">&#10094;</button>` : ''}
    
    <div class="viewer-scroll-container" id="viewer-scroll-container">
      ${imagesHTML}
    </div>
    
    ${images.length > 1 ? `<button class="viewer-btn next" onclick="viewerGoTo(1)">&#10095;</button>` : ''}
    
    <div class="viewer-indicator" id="viewer-indicator">
      ${startIndex + 1} / ${images.length}
    </div>
  `;

  document.body.appendChild(viewer);

  const container = document.getElementById('viewer-scroll-container');
  const width = viewer.clientWidth;
  
  // 初始滚动到当前点击的图片
  container.scrollLeft = startIndex * width;

  // 监听滚动更新页码
  container.addEventListener('scroll', () => {
    const currentIndex = Math.round(container.scrollLeft / width);
    document.getElementById('viewer-indicator').textContent = `${currentIndex + 1} / ${images.length}`;
    
    // 动态控制箭头的显示隐藏
    const prevBtn = viewer.querySelector('.prev');
    const nextBtn = viewer.querySelector('.next');
    if (prevBtn) prevBtn.style.display = currentIndex > 0 ? 'flex' : 'none';
    if (nextBtn) nextBtn.style.display = currentIndex < images.length - 1 ? 'flex' : 'none';
    
    // 更新当前索引，供按钮调用
    viewer.dataset.currentIndex = currentIndex;
  });

  // 初始化状态
  viewer.dataset.currentIndex = startIndex;
  const prevBtn = viewer.querySelector('.prev');
  const nextBtn = viewer.querySelector('.next');
  if (prevBtn && startIndex === 0) prevBtn.style.display = 'none';
  if (nextBtn && startIndex === images.length - 1) nextBtn.style.display = 'none';

  // 全局点击函数供按钮调用
  window.viewerGoTo = function(direction) {
    const current = parseInt(viewer.dataset.currentIndex);
    const target = current + direction;
    if (target >= 0 && target < images.length) {
      container.scrollTo({
        left: target * width,
        behavior: 'smooth'
      });
    }
  };
}

// ===== 6. 互动功能 =====
async function toggleLike(postId, btn) {
  if (!currentUser) return showToast('请先登录');
  if (currentProfile && currentProfile.is_banned) return showToast('你已被放逐，无法互动');
  const countSpan = btn.querySelector('.like-count');
  const heartSpan = btn.querySelector('.heart-icon');
  const isLiked = btn.classList.contains('liked');
  if (isLiked) {
    await db.from('likes').delete().eq('post_id', postId).eq('user_id', currentUser.id);
    if (POST_STATS[postId]) {
      POST_STATS[postId].is_liked = false;
      POST_STATS[postId].like_count = Math.max(0, POST_STATS[postId].like_count - 1);
    }
    btn.classList.remove('liked');
    countSpan.textContent = Math.max(0, parseInt(countSpan.textContent) - 1);
    if (heartSpan) heartSpan.innerHTML = HEART_SVG(false);
  } else {
    await db.from('likes').insert({ post_id: postId, user_id: currentUser.id });
    if (!POST_STATS[postId]) POST_STATS[postId] = { like_count: 0, comment_count: 0, is_liked: false, is_bookmarked: false };
    POST_STATS[postId].is_liked = true;
    POST_STATS[postId].like_count++;
    btn.classList.add('liked');
    btn.style.animation = 'none';
    void btn.offsetWidth;
    btn.style.animation = 'heart-pop 0.4s ease-in-out';
    countSpan.textContent = parseInt(countSpan.textContent) + 1;
    if (heartSpan) heartSpan.innerHTML = HEART_SVG(true);
  }
}

async function toggleBookmark(postId, btn) {
  if (currentProfile && currentProfile.is_banned) return showToast('你已被放逐，无法互动');
  if (!currentUser) return showToast('请先登录');
  const span = btn.querySelector('span');
  const isBookmarked = btn.classList.contains('bookmarked');
  if (isBookmarked) {
    await db.from('bookmarks').delete().eq('post_id', postId).eq('user_id', currentUser.id);
    if (POST_STATS[postId]) POST_STATS[postId].is_bookmarked = false;
    btn.classList.remove('bookmarked');
    span.textContent = '赞同';
  } else {
    await db.from('bookmarks').insert({ post_id: postId, user_id: currentUser.id });
    if (!POST_STATS[postId]) POST_STATS[postId] = { like_count: 0, comment_count: 0, is_liked: false, is_bookmarked: false };
    POST_STATS[postId].is_bookmarked = true;
    btn.classList.add('bookmarked');
    span.textContent = '已赞同';
  }
}

// 格式化 @ 提及，变成蓝色高亮
function formatMentions(text) {
  // 先转义防止 XSS
  let safeText = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // 匹配 @某人 并替换成蓝色高亮
  return safeText.replace(/@([^\s]+)/g, '<span style="color:var(--primary-dark); font-weight:600;">@$1</span>');
}

async function loadComments(postId) {
  const list = document.getElementById(`comments-list-${postId}`);
  list.innerHTML = '<div style="font-size:13px;color:var(--muted);">加载中...</div>';
  
  const { data, error } = await db.from('comments').select('id, content, created_at, user_id, parent_id, as_character, is_pinned').eq('post_id', postId).eq('status', 'visible').order('is_pinned', { ascending: false }).order('created_at', { ascending: true });
  
  if (error) { list.innerHTML = '<div style="font-size:13px;color:var(--danger);">加载失败</div>'; return; }
  if (!data || data.length === 0) { list.innerHTML = '<div style="font-size:13px;color:var(--muted);">还没有评论</div>'; return; }

  // 1. 建立索引和点赞查询
  const commentIds = data.map(c => c.id);
  const commentMap = {};
  data.forEach(c => { commentMap[c.id] = c; });

  const likeCounts = {};
  const likedByMe = {};
  if (commentIds.length) {
    const { data: allLikes } = await db.from('comment_likes').select('comment_id, user_id').in('comment_id', commentIds);
    (allLikes || []).forEach(l => {
      likeCounts[l.comment_id] = (likeCounts[l.comment_id] || 0) + 1;
      if (currentUser && l.user_id === currentUser.id) likedByMe[l.comment_id] = true;
    });
  }

  // 2. 批量查所有普通用户的信息
  const userIds = [...new Set(data.filter(c => !c.as_character && c.user_id).map(c => c.user_id))];
  const profileMap = {};
  if (userIds.length) {
    const { data: profiles } = await db.from('profiles').select('id, username, avatar_url, faction').in('id', userIds);
    (profiles || []).forEach(p => { profileMap[p.id] = p; });
  }

  // 3. 获取评论人名字的辅助函数
  function getCommenterName(c) {
    if (!c) return '未知';
    if (c.as_character) {
      const ch = CHARACTERS[c.as_character] || { name: c.as_character };
      return ch.name;
    } else {
      const p = profileMap[c.user_id] || {};
      return p.username || '匿名旅者';
    }
  }

  // 4. 渲染单条评论
  const renderOne = (c, isReply) => {
    let displayName, nameHTML, avatarHTMLSmall, factionIconHTML;

    if (c.as_character) {
      const ch = CHARACTERS[c.as_character] || { name: c.as_character, handle: c.as_character };
      displayName = ch.name;
      nameHTML = `<a href="character.html?handle=${ch.handle}" style="color:var(--primary-dark);font-weight:600;">${displayName.replace(/</g,'&lt;')}</a>${ch.verified ? ` <span class="verified">✓ ${ch.verified}</span>` : ''}`;
      avatarHTMLSmall = avatarHTML(ch);
      factionIconHTML = ch.faction ? factionIcon(ch.faction) + ' ' : '';
    } else {
      const p = profileMap[c.user_id] || {};
      const isMe = currentUser && c.user_id === currentUser.id;
      displayName = p.username || '匿名旅者';
      nameHTML = isMe
        ? `<b>${displayName.replace(/</g,'&lt;')}</b>`
        : `<a href="user.html?id=${c.user_id}" style="color:var(--primary-dark);font-weight:600;">${displayName.replace(/</g,'&lt;')}</a>`;
      avatarHTMLSmall = userAvatarHTML(p, 24);
      factionIconHTML = p.faction ? factionIcon(p.faction) + ' ' : '';
    }

    // 处理 @某人
    let replyPrefix = '';
    if (c.parent_id && commentMap[c.parent_id]) {
      const parentName = getCommenterName(commentMap[c.parent_id]);
      replyPrefix = `<span style="color:var(--primary); font-size:12px; margin-right:4px;">回复 @${parentName.replace(/</g,'&lt;')}：</span>`;
    }

    const count = likeCounts[c.id] || 0;
    const liked = !!likedByMe[c.id];
    const canDelete = !c.as_character && currentUser && c.user_id === currentUser.id;

    return `
      <div class="cmt-item${isReply ? ' cmt-reply' : ''}">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          ${avatarHTMLSmall}
          <span>${factionIconHTML}${nameHTML}</span>
          ${c.is_pinned ? `<span style="font-size:10px;background:#E76F51;color:#fff;padding:1px 6px;border-radius:4px;margin-left:4px;">置顶</span>` : ''}
        </div>
        <div style="word-break:break-word;line-height:1.6;">
          ${replyPrefix}${formatMentions(c.content)}
        </div>
        <div style="margin-top:6px;display:flex;gap:12px;flex-wrap:wrap;">
          <button class="comment-like-btn" data-liked="${liked}" onclick="toggleCommentLike('${c.id}', this)" style="background:none;border:none;color:${liked ? '#E76F51' : 'var(--muted)'};cursor:pointer;font-size:12px;font-family:inherit;padding:0;">
            <span class="heart-icon">${HEART_SVG(liked)}</span> <span class="like-count">${count}</span>
          </button>
          <button data-reply-open="1" onclick="showReplyBox('${c.id}')" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;font-family:inherit;padding:0;">回复</button>
          ${!c.as_character ? `<button onclick="openReportModal('comment', '${c.id}')" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;font-family:inherit;padding:0;">举报</button>` : ''}
          ${canDelete ? `<button onclick="deleteOwnComment('${c.id}', '${postId}')" style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:12px;font-family:inherit;padding:0;">删除</button>` : ''}
        </div>
        <div id="reply-box-${c.id}" style="display:none;margin-top:8px;">
          <div style="display:flex;gap:6px;align-items:flex-end;">
            <div data-mention-wrap="1" style="position:relative;flex:1;min-width:0;">
              <input id="reply-input-${c.id}" data-mention-input="1" type="text" maxlength="500" placeholder="回复 @${escAttr(displayName)}…（输入 @ 可提及他人）" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--border);border-radius:8px;font-size:13px;font-family:inherit;">
            </div>
            <button class="btn btn-primary" data-reply-send="1" onclick="submitReply('${postId}', '${c.id}')" style="padding:8px 12px;font-size:13px;flex:none;">发送</button>
          </div>
        </div>
      </div>
    `;
  };

  // 5. 构建树，平铺所有子孙评论并实现折叠
  const childrenMap = {};
  data.forEach(c => {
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

  let html = '';
  const roots = data.filter(c => !c.parent_id);
  
  roots.forEach(root => {
    // 渲染主评论
    html += renderOne(root, false);
    
    const descendants = collectDescendants(root.id);
    descendants.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    
    if (descendants.length > 2) {
      // 超过2条，渲染前2条
      html += renderOne(descendants[0], true);
      html += renderOne(descendants[1], true);
      
      // 剩下的放进隐藏容器
      const hiddenReplies = descendants.slice(2).map(desc => renderOne(desc, true)).join('');
      html += `
        <div id="hidden-replies-${root.id}" style="display:none;">
          ${hiddenReplies}
        </div>
        <div style="margin-left:24px; margin-top:-4px; margin-bottom:12px;">
          <button class="expand-replies-btn" data-expand-text="展开 ${descendants.length - 2} 条回复" onclick="toggleReplies('${root.id}', this)" style="background:none;border:none;color:var(--primary-dark);font-size:13px;font-weight:600;cursor:pointer;padding:4px 0;font-family:inherit;">
            展开 ${descendants.length - 2} 条回复
          </button>
        </div>
      `;
    } else {
      // 2条以内，直接全部渲染
      descendants.forEach(desc => {
        html += renderOne(desc, true);
      });
    }
  });
  
  list.innerHTML = html;

  // 回复入口：未登录 / 不满 24 小时 一并锁掉
  const blocked = interactBlockReason();
  if (blocked) {
    list.querySelectorAll('[data-reply-open]').forEach((b) => {
      b.style.opacity = '.45';
      b.title = blocked;
      b.setAttribute('data-blocked', '1');
    });
    list.querySelectorAll('[data-reply-send]').forEach((b) => {
      b.disabled = true; b.style.opacity = '.5'; b.title = blocked;
    });
    list.querySelectorAll('input[data-mention-input]').forEach((i) => {
      i.disabled = true;
      i.placeholder = blocked;
    });
  } else {
    bindMentionInputs(list);
  }
}

// ===== 展开/收起楼中楼回复 =====
function toggleReplies(rootId, btn) {
  const container = document.getElementById(`hidden-replies-${rootId}`);
  if (!container) return;

  if (container.style.display === 'none') {
    container.style.display = 'block';
    btn.textContent = '收起回复';
  } else {
    container.style.display = 'none';
    btn.textContent = btn.dataset.expandText; // 恢复成“展开 X 条回复”
  }
}

function showReplyBox(commentId) {
  const blocked = interactBlockReason();
  if (blocked) return showToast(blocked);
  const box = document.getElementById(`reply-box-${commentId}`);
  if (!box) return;
  if (box.style.display === 'none' || !box.style.display) {
    box.style.display = 'block';
    const input = document.getElementById(`reply-input-${commentId}`);
    if (input) input.focus();
  } else {
    box.style.display = 'none';
  }
}

async function submitReply(postId, parentId) {
  const blocked = interactBlockReason();
  if (blocked) return showToast(blocked);
  const input = document.getElementById(`reply-input-${parentId}`);
  const content = input.value.trim();
  if (!content) return showToast('请输入内容');
  if (await containsSensitiveWord(content)) return showToast('你的内容包含敏感词，请修改后重试');
  if (containsLink(content)) return showToast('不允许发布外链或联系方式');
  if (content.length > 500) return showToast('回复最多500字');

  const { count: postCount } = await db.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', postId).eq('user_id', currentUser.id);
  if (postCount >= 3) return showToast('每帖最多评论3条（含回复）');

  const today = new Date().toISOString().split('T')[0];
  const { count: dayCount } = await db.from('comments').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).gte('created_at', today);
  if (dayCount >= 10) return showToast('每天最多评论10条（含回复）');

  const { data: newComment, error } = await db.from('comments').insert({ post_id: postId, user_id: currentUser.id, content: content, parent_id: parentId }).select('id').single();
  if (error) return showToast('回复失败：' + error.message);
  
  // 发送回复通知（带上发送者和摘要）
  const { data: parentComment } = await db.from('comments').select('user_id, as_character').eq('id', parentId).single();
  if (parentComment && parentComment.user_id && parentComment.user_id !== currentUser.id) {
    await db.from('notifications').insert({
      user_id: parentComment.user_id,
      sender_id: currentUser.id,
      sender_name: currentProfile?.username || '匿名旅者', 
      sender_avatar: currentProfile?.avatar_url || '',     
      type: 'reply_comment',
      target_id: newComment.id,
      extra_text: content.slice(0, 30),
      is_read: false
    });
  }
  showToast('回复成功');
  input.value = '';
  await loadComments(postId);
  const btn = document.querySelector(`.post[data-id="${postId}"] .action:nth-child(2) span`);
  if (btn) btn.textContent = parseInt(btn.textContent) + 1;
}

async function toggleCommentLike(commentId, btn) {
  if (!currentUser) return showToast('请先登录');
  if (currentProfile && currentProfile.is_banned) return showToast('你已被放逐，无法互动');
  
  const countSpan = btn.querySelector('.like-count');
  const heartSpan = btn.querySelector('.heart-icon');
  const isLiked = btn.dataset.liked === 'true';

  if (isLiked) {
    await db.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', currentUser.id);
    btn.dataset.liked = 'false';
    btn.style.color = 'var(--muted)';
    countSpan.textContent = Math.max(0, parseInt(countSpan.textContent) - 1);
    if (heartSpan) heartSpan.textContent = '♡';
  } else {
    await db.from('comment_likes').insert({ comment_id: commentId, user_id: currentUser.id });
    btn.dataset.liked = 'true';
    btn.style.color = '#E76F51';
    
    // 动画效果
    btn.classList.remove('pop');
    void btn.offsetWidth;
    btn.classList.add('pop');
    countSpan.textContent = parseInt(countSpan.textContent) + 1;
    if (heartSpan) heartSpan.innerHTML = HEART_SVG(true);

    // 发送点赞通知（带上发送者）
    const { data: parentComment } = await db.from('comments').select('user_id').eq('id', commentId).single();
    if (parentComment && parentComment.user_id && parentComment.user_id !== currentUser.id) {
      await db.from('notifications').insert({
        user_id: parentComment.user_id,
        sender_id: currentUser.id,
        sender_name: currentProfile?.username || '匿名旅者', 
        sender_avatar: currentProfile?.avatar_url || '',     
        type: 'like_comment',
        target_id: commentId,
        is_read: false
      });
    }
  }
}

// 全局变量，存放当前帖子能 @ 的人
let currentPostMentions = [];

async function prepareMentionData(postId) {
  currentPostMentions = [];
  
  // 1. 查出这篇帖子的所有评论
  const { data: comments } = await db.from('comments').select('user_id, as_character').eq('post_id', postId).eq('status', 'visible');
  if (!comments) return;

  // 2. 提取去重后的用户 ID 和 角色 ID
  const userIds = [...new Set(comments.filter(c => !c.as_character && c.user_id).map(c => c.user_id))];
  const charHandles = [...new Set(comments.filter(c => c.as_character).map(c => c.as_character))];

  // 3. 把用户加进去
  if (userIds.length) {
    const { data: profiles } = await db.from('profiles').select('id, username, avatar_url, faction').in('id', userIds);
    (profiles || []).forEach(p => {
      if (currentUser && p.id === currentUser.id) return; // 排除自己
      currentPostMentions.push({
        name: p.username || '匿名旅者',
        avatar: p.avatar_url,
        faction: p.faction,
        isChar: false
      });
    });
  }

  // 4. 把角色加进去
  charHandles.forEach(handle => {
    const ch = CHARACTERS[handle];
    if (ch) {
      currentPostMentions.push({
        name: ch.name,
        avatar: ch.avatar,
        faction: ch.faction,
        isChar: true
      });
    }
  });
}

// ===== @ 提及：主评论框与回复框共用 =====
function mentionAnchor(inputEl) {
  return inputEl.closest('[data-mention-wrap]') || inputEl.parentElement;
}

function hideMentionDropdown(inputEl) {
  const anchor = inputEl && mentionAnchor(inputEl);
  if (!anchor) return;
  const dd = anchor.querySelector('.mention-dropdown');
  if (dd) dd.style.display = 'none';
}

function showMentionDropdown(inputEl, postId) {
  const anchor = mentionAnchor(inputEl);
  if (!anchor) return;

  let dropdown = anchor.querySelector('.mention-dropdown');
  if (!dropdown) {
    dropdown = document.createElement('div');
    dropdown.className = 'mention-dropdown';
    anchor.appendChild(dropdown);
  }
  dropdown._input = inputEl;

  dropdown.innerHTML = currentPostMentions.length
    ? currentPostMentions.map(m => `
        <div class="mention-item" role="button" tabindex="0" data-mention-name="${escAttr(m.name)}" onmousedown="event.preventDefault()">
          <div class="avatar">${m.avatar ? `<img src="${escAttr(safeUrl(m.avatar))}" alt="">` : esc(m.name.charAt(0))}</div>
          <div>${m.faction ? factionIcon(m.faction) + ' ' : ''}${esc(m.name)}</div>
        </div>`).join('')
    : `<div style="padding:12px;font-size:12px;color:#888;text-align:center;">暂无其他可 @ 的人</div>`;

  if (!dropdown._mentionBound) {
    dropdown._mentionBound = true;
    dropdown.addEventListener('mousedown', (e) => e.preventDefault());
    dropdown.addEventListener('click', (e) => {
      const item = e.target.closest('[data-mention-name]');
      if (!item) return;
      insertMention(dropdown._input, item.getAttribute('data-mention-name'));
    });
  }

  dropdown.style.position = 'absolute';
  dropdown.style.left = '0';
  dropdown.style.bottom = '100%';
  dropdown.style.marginBottom = '6px';
  dropdown.style.zIndex = '9999';
  dropdown.style.display = 'block';
}

// 在光标处把 @xxx 补全成 @名字 + 空格
function insertMention(inputEl, name) {
  if (!inputEl) return;
  const startPos = inputEl.selectionStart != null ? inputEl.selectionStart : inputEl.value.length;
  const before = inputEl.value.slice(0, startPos);
  const after = inputEl.value.slice(startPos);
  const at = before.lastIndexOf('@');
  const insert = '@' + name + ' ';
  const head = at >= 0 ? before.slice(0, at) : before;
  inputEl.value = head + insert + after;
  const pos = head.length + insert.length;
  inputEl.focus();
  try { inputEl.setSelectionRange(pos, pos); } catch (e) {}
  hideMentionDropdown(inputEl);
  if (inputEl.id && inputEl.id.indexOf('comment-input-') === 0) {
    updateCharCount(inputEl.id.replace('comment-input-', ''));
  }
}

// 给页面里所有 data-mention-input 的输入框绑定 @ 行为
function bindMentionInputs(root) {
  (root || document).querySelectorAll('[data-mention-input]').forEach((input) => {
    if (input._mentionBound) return;
    input._mentionBound = true;
    input.addEventListener('input', () => {
      const pos = input.selectionStart || 0;
      const before = input.value.slice(0, pos);
      const at = before.lastIndexOf('@');
      if (at !== -1 && !/\s/.test(before.slice(at + 1))) showMentionDropdown(input, '');
      else hideMentionDropdown(input);
    });
    input.addEventListener('blur', () => setTimeout(() => hideMentionDropdown(input), 180));
  });
}

async function submitComment(postId) {
  const blocked = interactBlockReason();
  if (blocked) return showToast(blocked);
  
  const input = document.getElementById(`comment-input-${postId}`);
  const btn = document.getElementById(`submit-btn-${postId}`);
  if (!input || !btn) return; 

  const content = input.value.trim();
  if (!content) return showToast('请输入评论内容');
  if (content.length > 500) return showToast('评论最多500字');

  // 💡 核心锁：立刻禁用按钮
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '发送中...';
  btn.style.opacity = '0.7';
  let isSaved = false; // 标记是否已经成功存进数据库

  try {
    if (await containsSensitiveWord(content)) throw new Error('你的内容包含敏感词，请修改后重试');
    if (containsLink(content)) throw new Error('不允许发布外链或联系方式');

    const { count: postCount } = await db.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', postId).eq('user_id', currentUser.id);
    if (postCount >= 3) throw new Error('每帖最多评论3条');

    const today = new Date().toISOString().split('T')[0];
    const { count: dayCount } = await db.from('comments').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).gte('created_at', today);
    if (dayCount >= 10) throw new Error('每天最多评论10条');

    // 1. 插入评论
    const { error } = await db.from('comments').insert({ post_id: postId, user_id: currentUser.id, content: content });
    if (error) throw new Error(error.message);
    
    // 👈 只要执行到这里，说明评论已经成功入库了！
    isSaved = true; 

    // 2. 解析 @ 并发送通知
    const mentionRegex = /@([^\s]+)/g;
    let match;
    const mentionedNames = new Set();
    while ((match = mentionRegex.exec(content)) !== null) {
      mentionedNames.add(match[1]);
    }

    if (mentionedNames.size > 0) {
      try {
        const { data: users } = await db.from('profiles').select('id, username').in('username', Array.from(mentionedNames));
        if (users && users.length > 0) {
          const notifications = users.map(u => {
            if (u.id === currentUser.id) return null;
            return {
              user_id: u.id,
              sender_id: currentUser.id,
              sender_name: currentProfile.username || '匿名旅者',
              sender_avatar: currentProfile.avatar_url || '',
              type: 'mention',
              target_id: postId,
              extra_text: content.slice(0, 30),
              is_read: false
            };
          }).filter(Boolean);

          if (notifications.length > 0) {
            await db.from('notifications').insert(notifications);
          }
        }
      } catch (mentionErr) {
        // 如果发通知失败，只打印日志，绝不打断用户（毕竟评论已经发出去了）
        console.error('发送 @ 通知失败:', mentionErr);
      }
    }

    // 3. 成功提示与 UI 刷新
    showToast('你说了一句话'); 
    input.value = '';
    const counter = document.getElementById(`char-count-${postId}`);
    if (counter) counter.textContent = '0 / 500';
    
    try {
      await loadComments(postId);
      await checkCommentQuota(postId);
      const actionBtn = document.querySelector(`.post[data-id="${postId}"] .action:nth-child(2) span`);
      if (actionBtn) actionBtn.textContent = parseInt(actionBtn.textContent) + 1;
    } catch (uiErr) {
      console.warn('评论已发出，但刷新界面失败', uiErr);
    }

  } catch (err) {
    if (!isSaved) showToast(err.message || '发送失败');
  } finally {
    setTimeout(() => {
       if (document.body.contains(btn)) {
           if (!input.disabled) {
               btn.disabled = false;
               btn.textContent = originalText;
               btn.style.opacity = '1';
           }
       }
    }, 500); 
  }
}

async function deleteOwnComment(commentId, postId) {
  if (!currentUser) return;
  const ok = confirm('确定删除这条评论吗？删除后无法恢复。');
  if (!ok) return;
  const { error } = await db.from('comments').delete().eq('id', commentId).eq('user_id', currentUser.id);
  if (error) return showToast('删除失败：' + error.message);
  showToast('评论已删除');
  await loadComments(postId);
  const btn = document.querySelector(`.post[data-id="${postId}"] .action:nth-child(2) span`);
  if (btn) btn.textContent = Math.max(0, parseInt(btn.textContent) - 1);
}

// ===== 7. 关注角色 =====
async function toggleFollow(charHandle, btn) {
  if (currentProfile && currentProfile.is_banned) return showToast('你已被放逐，无法互动');
  if (!currentUser) return showToast('请先登录');
  const isFollowing = btn.classList.contains('following');
  if (isFollowing) {
    await db.from('follows').delete().eq('character_id', charHandle).eq('user_id', currentUser.id);
    btn.classList.remove('following', 'btn-primary');
    btn.classList.add('btn');
    btn.textContent = '+ 关注';
    const countEl = document.getElementById('follower-count');
    if (countEl) countEl.textContent = Math.max(0, parseInt(countEl.textContent) - 1);
    showToast('你暂时放下了他');
  } else {
    await db.from('follows').insert({ character_id: charHandle, user_id: currentUser.id });
    btn.classList.add('following', 'btn-primary');
    btn.classList.remove('btn');
    btn.textContent = '已关注';
    const countEl = document.getElementById('follower-count');
    if (countEl) countEl.textContent = parseInt(countEl.textContent) + 1;
    showToast('你已经记住了 ' + charHandle);
  }
}

async function unfollowFromProfile(handle, btn) {
  if (!currentUser) return;
  await db.from('follows').delete().eq('character_id', handle).eq('user_id', currentUser.id);
  showToast('你暂时放下了他');
  btn.closest('.card').remove();
}

// ===== 8. 角色主页标签页 =====
async function renderCharacterTab(tab, char, posts) {
  const tabContent = $('#tab-content');
  const privacy = char.privacy || { follows: true, likes: true, bookmarks: true };

  if (tab === 'posts') {
    if (posts.length) {
      // 👈 确保这里用的就是传进来的合并好的 posts，绝对不要再在这里查 POSTS！
      const sortedPosts = [...posts].sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return (b.date || '').localeCompare(a.date || '');
      });
      
      const html = sortedPosts.map(p => renderPostCard(p, false, true)).join('');
      tabContent.innerHTML = html;
    } else {
      tabContent.innerHTML = '<div class="empty">还没有动态</div>';
    }
  } else if (tab === 'follows') {
    if (!privacy.follows) return tabContent.innerHTML = '<div class="empty">该角色未公开关注列表</div>';
    const list = char.follows || [];
    if (!list.length) return tabContent.innerHTML = '<div class="empty">还没有关注任何人</div>';
    tabContent.innerHTML = list.map(h => {
      const c = CHARACTERS[h];
      if (!c) return '';
      return `<div class="card" style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
        ${avatarHTML(c)}
        <div>
          <div style="font-weight:600;"><a href="character.html?handle=${c.handle}">${c.name}</a></div>
          <div style="font-size:13px;color:var(--muted);">@${c.handle}</div>
        </div>
      </div>`;
    }).join('');
  } else if (tab === 'likes') {
    if (!privacy.likes) return tabContent.innerHTML = '<div class="empty">该角色未公开点赞列表</div>';
    const likeIds = char.likes || [];
    const likedPosts = POSTS.filter(p => likeIds.includes(p.id));
    if (!likedPosts.length) return tabContent.innerHTML = '<div class="empty">还没有点赞过帖子</div>';
    tabContent.innerHTML = likedPosts.map(p => renderPostCard(p, false, false)).join('');
  } else if (tab === 'bookmarks') {
    if (!privacy.bookmarks) return tabContent.innerHTML = '<div class="empty">该角色未公开收藏列表</div>';
    const bkIds = char.bookmarks || [];
    const bkPosts = POSTS.filter(p => bkIds.includes(p.id));
    if (!bkPosts.length) return tabContent.innerHTML = '<div class="empty">还没有收藏过帖子</div>';
    tabContent.innerHTML = bkPosts.map(p => renderPostCard(p, false, false)).join('');
  }
}

// ===== 9. 私信功能 =====
async function getMonthlyMessageCount() {
  if (!currentUser) return 0;
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1).toISOString();
  const { count } = await db.from('messages').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).gte('created_at', firstDay);
  return count || 0;
}

async function initMessage() {
  await checkUser();
  if (currentProfile && currentProfile.is_banned) return;
  await loadData();
  const root = $('#message-app');
  if (!currentUser) {
    root.innerHTML = '<div class="empty">请先登录后再查看私信</div>';
    return;
  }

  const params = new URLSearchParams(location.search);
  const charHandle = params.get('character');

  const used = await getMonthlyMessageCount();
  const remaining = Math.max(0, 4 - used);
  const quotaEl = $('#quota-display');
  if (quotaEl) quotaEl.innerHTML = `本月剩余：<b>${remaining}</b> / 4 条`;

  if (!charHandle) {
    root.innerHTML = `
      <div class="card"><h3>选择一个角色私信</h3></div>
      ${Object.values(CHARACTERS).map(c => `
        <a href="message.html?character=${c.handle}" style="text-decoration:none;color:inherit;">
          <div class="card" style="display:flex;align-items:center;gap:12px;">
            ${avatarHTML(c)}
            <div>
              <div style="font-weight:600;">${c.name}</div>
              <div style="font-size:13px;color:var(--muted);">@${c.handle}</div>
            </div>
          </div>
        </a>
      `).join('')}
    `;
    return;
  }

  const char = CHARACTERS[charHandle];
  if (!char) { root.innerHTML = '<div class="empty">找不到这个角色</div>'; return; }

  const { data: { user } } = await db.auth.getUser();
  const createdAt = new Date(user.created_at);
  const hoursSince = (Date.now() - createdAt.getTime()) / 1000 / 3600;
  const isNewUser = hoursSince < 24;

  const { data: msgs } = await db.from('messages').select('*').eq('user_id', currentUser.id).eq('character_id', charHandle).order('created_at', { ascending: true });

  root.innerHTML = `
    <div class="card" style="display:flex;align-items:center;gap:12px;margin-bottom:16px;">
      ${avatarHTML(char)}
      <div style="flex:1;">
        <div style="font-weight:600;"><a href="character.html?handle=${char.handle}">${char.name}</a></div>
        <div style="font-size:13px;color:var(--muted);">@${char.handle}</div>
      </div>
      <a href="message.html" style="font-size:13px;">← 返回列表</a>
    </div>
    <div id="chat-box" style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:16px;max-height:500px;overflow-y:auto;margin-bottom:12px;">
      ${(!msgs || !msgs.length) ? '<div class="empty">还没有对话，发第一条私信吧</div>' : msgs.map(m => {
        const isMe = !m.is_from_character;
        const time = new Date(m.created_at).toLocaleString('zh-CN');
        return `<div style="margin-bottom:10px;text-align:${isMe?'right':'left'};">
          <div style="display:inline-block;padding:8px 12px;border-radius:12px;background:${isMe?'var(--primary-light)':'var(--bg)'};max-width:70%;text-align:left;">
            ${esc(m.content).replace(/\n/g, '<br>')}
          </div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px;">${time}</div>
        </div>`;
      }).join('')}
    </div>
    <div style="display:flex;gap:8px;">
      <input id="message-input" type="text" maxlength="1000" placeholder="写私信（最多1000字）" ${isNewUser ? 'disabled' : ''} style="flex:1;padding:10px;border:1px solid var(--border);border-radius:8px;">
      <button class="btn btn-primary" onclick="submitMessage('${charHandle}')" ${isNewUser ? 'disabled' : ''}>发送</button>
    </div>
    <div style="font-size:12px;color:var(--muted);margin-top:6px;">
      ${isNewUser ? '⚠️ 注册后 24 小时内不能私信' : `本月剩余额度：${remaining} / 4 条（所有角色合计）`}
    </div>
  `;
}

async function submitMessage(charHandle) {
  if (!currentUser) return showToast('请先登录');
  if (currentProfile && currentProfile.is_banned) return showToast('你已被放逐，无法互动');
  
  const input = $('#message-input');
  const btn = document.querySelector('button[onclick^="submitMessage"]');
  if (!input || !btn) return;

  const content = input.value.trim();
  if (!content) return showToast('请输入内容');
  if (content.length > 1000) return showToast('私信最多1000字');

  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '发送中...';
  btn.style.opacity = '0.7';
  let isSaved = false;

  try {
    if (await containsSensitiveWord(content)) throw new Error('你的内容包含敏感词，请修改后重试');
    if (containsLink(content)) throw new Error('不允许发布外链或联系方式');

    const { data: { user } } = await db.auth.getUser();
    const hoursSince = (Date.now() - new Date(user.created_at).getTime()) / 1000 / 3600;
    if (hoursSince < 24) throw new Error('注册后 24 小时内不能私信');

    const used = await getMonthlyMessageCount();
    if (used >= 4) throw new Error('本月私信额度已用完（共4条）');

    const { error } = await db.from('messages').insert({ user_id: currentUser.id, character_id: charHandle, content: content });
    if (error) throw new Error(error.message);

    await db.from('notifications').insert({
      user_id: currentUser.id,
      type: 'message',
      target_id: '你的私信已送达，等待角色回复',
      is_read: false
    });

    isSaved = true;
    showToast('信已经送出去了');
    input.value = '';
    await initMessage(); 

  } catch (err) {
    if (!isSaved) showToast(err.message || '发送失败');
  } finally {
    setTimeout(() => {
      if (document.body.contains(btn)) {
        btn.disabled = false;
        btn.textContent = originalText;
        btn.style.opacity = '1';
      }
    }, 500);
  }
}

// ===== 用户统计 =====
async function getUserStats() {
  if (!currentUser) return null;
  const [follow, like, bookmark, comment, message, replied] = await Promise.all([
    db.from('follows').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).then(r => r.count || 0),
    db.from('likes').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).then(r => r.count || 0),
    db.from('bookmarks').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).then(r => r.count || 0),
    db.from('comments').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).then(r => r.count || 0),
    db.from('messages').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).then(r => r.count || 0),
    db.from('messages').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).eq('is_from_character', true).then(r => r.count || 0),
  ]);
  const joinedDays = Math.floor((Date.now() - new Date(currentUser.created_at).getTime()) / 86400000);
  return { follow, like, bookmark, comment, message, replied, joinedDays };
}

// ===== 成就渲染 =====
function renderAchievements(s) {
  const list = [
    { icon: '🌱', name: '初次登场', desc: '完成注册并选择阵营', unlocked: true },
    { icon: '♡', name: '第一次点赞', desc: '为任意帖子点过赞', unlocked: s.like > 0 },
    { icon: '💬', name: '第一次发言', desc: '发表过评论', unlocked: s.comment > 0 },
    { icon: '🔖', name: '第一次收藏', desc: '收藏过帖子', unlocked: s.bookmark > 0 },
    { icon: '✉️', name: '第一封信', desc: '给角色发过私信', unlocked: s.message > 0 },
    { icon: '👥', name: '关注五人', desc: '关注 5 个角色', unlocked: s.follow >= 5 },
    { icon: '💫', name: '被回应', desc: '被角色回复过私信', unlocked: s.replied > 0 },
    { icon: '📅', name: '旅者', desc: '加入满 7 天', unlocked: s.joinedDays >= 7 },
    { icon: '🌟', name: '老旅者', desc: '加入满 30 天', unlocked: s.joinedDays >= 30 },
    { icon: '🏆', name: '资深旅者', desc: '加入满 100 天', unlocked: s.joinedDays >= 100 },
    { icon: '🔒', name: '无法注销', desc: '尝试逃离 TALK，但被系统无情驳回。', unlocked: !!s.cannot_leave },
  ];
  const unlockedCount = list.filter(a => a.unlocked).length;
  
  return `
    <div class="card achievements-card">
      <h3>成就 <span style="font-size:13px;color:var(--muted);font-weight:400;">已解锁 ${unlockedCount} / ${list.length}</span></h3>
      <div class="achievements-grid">
        ${list.map(a => `
          <div class="achievement-item" style="background:${a.unlocked ? 'var(--primary-light)' : 'var(--bg)'}; border:1px solid ${a.unlocked ? 'var(--primary)' : 'var(--border)'}; opacity:${a.unlocked ? 1 : 0.55};" title="${a.name}：${a.desc}">
            <div class="ach-icon" style="filter:${a.unlocked ? 'none' : 'grayscale(1)'};">${a.icon}</div>
            <div class="ach-name" style="color:${a.unlocked ? 'var(--primary-dark)' : 'var(--text-muted)'};">${a.name}</div>
            <div class="ach-desc">${a.desc}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ===== 10. 用户个人主页 =====
async function initProfile() {
  await checkUser();
  await loadData();
  await loadForumData();
  await loadPostStats();
  const root = $('#user-profile');
  if (!currentUser || !currentProfile) {
    root.innerHTML = `
      <div class="empty" style="padding: 60px 20px; text-align: center;">
        <div style="font-size: 40px; margin-bottom: 16px;">👤</div>
        <p style="margin-bottom: 20px; color: var(--muted);">你还没有登录，无法查看个人主页</p>
        <button class="btn btn-primary" onclick="openAuthModal()" style="padding: 10px 30px; border-radius: 20px;">立即登录 / 注册</button>
      </div>
    `;
    return;
  }

  const username = currentProfile.username || '新用户';
  const faction = currentProfile.faction || '人类';
  const title = factionTitle(faction);
  const createdAt = new Date(currentUser.created_at).toLocaleDateString('zh-CN');
  const bannerStyle = currentProfile.banner_url
    ? `background:url('${currentProfile.banner_url}') center/cover no-repeat;`
    : `background:linear-gradient(135deg, var(--primary) 0%, var(--primary-light) 100%);`;

  const stats = await getUserStats();
  const followCount = stats.follow;
  const likeCount = stats.like;
  const bookmarkCount = stats.bookmark;
  const commentCount = stats.comment;
  const repliedCount = stats.replied;
  const joinedDays = stats.joinedDays;

  // 专门为双端兼容设计的结构
  root.innerHTML = `
    <div class="card profile-card" style="padding:0; overflow:hidden;">
      <div class="profile-banner" style="${bannerStyle}"></div>
      
      <div class="profile-body" style="padding:0 20px 20px;">
        <div class="profile-avatar-row">
          <div class="profile-avatar-wrapper">
            ${userAvatarHTML(currentProfile, 96)}
          </div>

          <div class="profile-info-col">
            <div class="profile-name-row">
              <span class="profile-name-text">${esc(username)}</span>
              <span class="profile-faction-badge">
                ${factionIcon(faction)}${title ? ' ' + esc(title) : ''}
              </span>
            </div>
            <div class="profile-meta-line">${currentProfile.route ? esc(currentProfile.route) + ' · ' : ''}${esc(faction)}</div>

            <div class="profile-stats-row mobile-only-flex">
              <div><b>${followCount}</b><span>关注</span></div>
              <div><b>${likeCount}</b><span>点赞</span></div>
              <div><b>${bookmarkCount}</b><span>收藏</span></div>
              <div><b>${commentCount}</b><span>评论</span></div>
            </div>
          </div>

          <div class="profile-action-col">
            <a href="settings.html" class="btn">编辑资料</a>
          </div>
        </div>

        <div style="margin-top:16px; font-size:14px; line-height:1.7; white-space:pre-wrap; word-break:break-word;">
          ${currentProfile.bio ? esc(currentProfile.bio) : '<span style="color:var(--muted);">还没有填写简介</span>'}
        </div>

        <div style="margin-top:12px; font-size:13px; color:var(--muted); display:flex; gap:20px; flex-wrap:wrap;">
          <span>📅 ${createdAt} 加入 · 已活跃 <b style="color:var(--primary-dark);">${joinedDays}</b> 天</span>
          ${currentProfile.location ? `<span>📍 ${currentProfile.location.replace(/</g,'&lt;')}</span>` : ''}
          ${repliedCount > 0 ? `<span>💬 被角色回复过 <b style="color:var(--primary-dark);">${repliedCount}</b> 次</span>` : ''}
        </div>

        <!-- 移动端专属的超大编辑按钮 -->
        <div class="mobile-only-block" style="display:none; margin-top:16px;">
          <a href="settings.html" class="btn" style="display:block; width:100%; text-align:center; padding:10px; border-radius:999px; border-color:var(--border); font-weight:600;">编辑资料</a>
        </div>
      </div>
    </div>

    <!-- 电脑端专属的单独数据卡片 -->
    <div class="card desktop-only-flex" style="display:flex; justify-content:space-around; text-align:center; padding:16px 8px;">
      <div>
        <div style="font-size:20px; font-weight:800; color:var(--primary-dark);">${followCount}</div>
        <div style="font-size:12px; color:var(--muted); margin-top:4px;">关注角色</div>
      </div>
      <div>
        <div style="font-size:20px; font-weight:800; color:var(--primary-dark);">${likeCount}</div>
        <div style="font-size:12px; color:var(--muted); margin-top:4px;">点赞</div>
      </div>
      <div>
        <div style="font-size:20px; font-weight:800; color:var(--primary-dark);">${bookmarkCount}</div>
        <div style="font-size:12px; color:var(--muted); margin-top:4px;">收藏</div>
      </div>
      <div>
        <div style="font-size:20px; font-weight:800; color:var(--primary-dark);">${commentCount}</div>
        <div style="font-size:12px; color:var(--muted); margin-top:4px;">评论</div>
      </div>
    </div>

    ${renderAchievements({ follow: followCount, like: likeCount, bookmark: bookmarkCount, comment: commentCount, message: 0, replied: repliedCount, joinedDays, cannot_leave: !!currentProfile.cannot_leave })}
    
    <div class="profile-tabs" id="profile-tabs">
      <button class="active" data-tab="follows">我的关注</button>
      <button data-tab="likes">我的点赞</button>
      <button data-tab="bookmarks">我的收藏</button>
      <button data-tab="comments">我的评论</button>
    </div>
    <div id="user-tab-content"></div>
  `;

  const renderUserTab = async (tab) => {
    const container = $('#user-tab-content');
    container.innerHTML = '<div class="empty">加载中...</div>';

    if (tab === 'follows') {
      const { data: followData } = await db.from('follows').select('character_id').eq('user_id', currentUser.id);
      const ids = (followData || []).map(f => f.character_id);
      const followedChars = ids.map(id => CHARACTERS[id]).filter(Boolean);
      if (!followedChars.length) return container.innerHTML = '<div class="empty">你还没有关注任何角色</div>';
      container.innerHTML = followedChars.map(c => `
        <div class="card" style="display:flex;align-items:center;gap:12px;">
          ${avatarHTML(c)}
          <div style="flex:1;">
            <div style="font-weight:600;"><a href="character.html?handle=${c.handle}">${c.name}</a></div>
            <div style="font-size:13px;color:var(--muted);">@${c.handle} · ${c.bio || ''}</div>
          </div>
          <button class="btn btn-primary" onclick="unfollowFromProfile('${c.handle}', this)">已关注</button>
        </div>
      `).join('');
    } else if (tab === 'likes') {
      const { data: likesData } = await db.from('likes').select('post_id').eq('user_id', currentUser.id);
      const ids = (likesData || []).map(l => l.post_id);
      // 👈 新增 allPosts 合并
      const allPosts = [...POSTS, ...FORUM_POSTS];
      const likedPosts = allPosts.filter(p => ids.includes(p.id));
      if (!likedPosts.length) return container.innerHTML = '<div class="empty">你还没有点赞过帖子</div>';
      container.innerHTML = likedPosts.map(p => renderPostCard(p)).join('');
    } else if (tab === 'bookmarks') {
      const { data: bkData } = await db.from('bookmarks').select('post_id').eq('user_id', currentUser.id);
      const ids = (bkData || []).map(b => b.post_id);
      // 👈 新增 allPosts 合并
      const allPosts = [...POSTS, ...FORUM_POSTS];
      const bkPosts = allPosts.filter(p => ids.includes(p.id));
      if (!bkPosts.length) return container.innerHTML = '<div class="empty">你还没有收藏过帖子</div>';
      container.innerHTML = bkPosts.map(p => renderPostCard(p)).join('');
    } else if (tab === 'comments') {
      const { data: cmData } = await db.from('comments').select('content, post_id, created_at').eq('user_id', currentUser.id).order('created_at', { ascending: false });
      if (!cmData || !cmData.length) return container.innerHTML = '<div class="empty">你还没有发过评论</div>';
      // 👈 新增 allPosts 合并
      const allPosts = [...POSTS, ...FORUM_POSTS];
      container.innerHTML = cmData.map(c => {
        const post = allPosts.find(p => p.id === c.post_id);
        // 智能判断是主页帖还是论坛帖
        const postType = post && post.postType === 'forum' ? '【论坛帖】' : '【主页帖】';
        const postTitle = post ? postType + post.content.slice(0, 30) + '...' : '（帖子已删除）';
        return `<div class="card" style="margin-bottom:10px;">
          <div style="font-size:13px;color:var(--muted);margin-bottom:6px;">评论了帖子：${esc(postTitle)}</div>
          <div style="font-size:14px;background:var(--bg);padding:8px;border-radius:8px;">${esc(c.content)}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:6px;">${new Date(c.created_at).toLocaleString('zh-CN')}</div>
        </div>`;
      }).join('');
    }
  };

  renderUserTab('follows');

  $$('#profile-tabs button').forEach(b => {
    b.addEventListener('click', async () => {
      $$('#profile-tabs button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      await renderUserTab(b.dataset.tab);
    });
  });
}

// ===== 11. 页面入口 =====
let homeMobileHotsearchHTML = '';

// 切换推荐/关注
function switchHomeTab(tab) {
  if (currentHomeTab === tab) return;
  currentHomeTab = tab;
  
  // 1. 立刻改变顶栏标签的 UI（不依赖数据加载）
  const tabRec = document.getElementById('tab-recommend');
  const tabFol = document.getElementById('tab-following');
  if (tabRec && tabFol) {
    tabRec.classList.toggle('active', tab === 'recommend');
    tabFol.classList.toggle('active', tab === 'following');
  }

  // 2. 清空当前的 feed 并显示加载中
  const feed = document.getElementById('feed');
  if (feed) feed.innerHTML = '<div class="empty">加载中...</div>';

  // 3. 重新加载数据
  initHome(); 
}

async function initCharacter() {
  forumReadOnly = false;
  await checkUser();
  if (currentProfile && currentProfile.is_banned) return;
  await loadData();
  await loadForumData(); // 👈 关键：必须把论坛数据也拉出来
  await loadPostStats();
  
  const handle = new URLSearchParams(location.search).get('handle') || 'daniel';
  const char = CHARACTERS[handle];
  const root = $('#profile');
  if (!char) { root.innerHTML = '<div class="empty">找不到这个角色</div>'; return; }
  
  // 👈 关键：把主页帖和论坛帖合并，并过滤出这个角色的
  const allPosts = [...POSTS, ...FORUM_POSTS];
  const posts = allPosts.filter(p => p.character === handle);
  
  const bannerStyle = char.banner ? `style="background-image:url('${char.banner}');background-size:cover;background-position:center"` : '';

  const { count: realFollowers } = await db.from('follows').select('*', { count: 'exact', head: true }).eq('character_id', handle);
  const totalFollowers = (char.baseFollowers || 0) + (realFollowers || 0);

  let isFollowing = false;
  if (currentUser) {
    const { data: followDataArr } = await db.from('follows').select('id').eq('character_id', handle).eq('user_id', currentUser.id).limit(1);
    isFollowing = followDataArr && followDataArr.length > 0;
  }

  const followBtnClass = isFollowing ? 'btn btn-primary following' : 'btn';
  const followBtnText = isFollowing ? '已关注' : '+ 关注';

  root.innerHTML = `
    <div class="profile-banner" ${bannerStyle}></div>
    <div class="profile-header">
      <div class="profile-avatar-row">
        ${avatarHTML(char, 'large')}
        <div class="profile-actions">
          <button class="${followBtnClass}" onclick="toggleFollow('${char.handle}', this)">${followBtnText}</button>
          <button class="btn" onclick="location.href='message.html?character=${char.handle}'">私信</button>
        </div>
      </div>
      <div class="profile-name">${esc(char.name)} ${char.verified ? `<span class="verified">✓ ${esc(char.verified)}</span>` : ''}</div>
      <div class="profile-handle">@${esc(char.handle)}</div>
      <div class="profile-bio">${esc(char.bio || '')}</div>
      <div class="profile-info">
        <span>📍 ${char.location || ''}</span>
        ${char.faction ? `<span>阵营：${factionIcon(char.faction)} ${char.faction}</span>` : `<span>身份：中立</span>`}
        <span><b id="follower-count">${totalFollowers}</b> 粉丝</span>
        <span><b>${char.following || 0}</b> 关注</span>
      </div>
    </div>
    <div class="profile-tabs" id="profile-tabs">
      <button class="active" data-tab="posts">动态</button>
      ${(char.privacy || {}).follows !== false ? '<button data-tab="follows">关注</button>' : ''}
      ${(char.privacy || {}).likes !== false ? '<button data-tab="likes">点赞</button>' : ''}
      ${(char.privacy || {}).bookmarks !== false ? '<button data-tab="bookmarks">收藏</button>' : ''}
    </div>
    <div id="tab-content"></div>
  `;

  renderCharacterTab('posts', char, posts);

  $$('#profile-tabs button').forEach(b => {
    b.addEventListener('click', async () => {
      $$('#profile-tabs button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      await renderCharacterTab(b.dataset.tab, char, posts);
    });
  });
}

async function toggleArchivedPosts(handle) {
  const chk = document.getElementById('show-archived-chk');
  const showAll = chk.checked;
  const tabContent = $('#tab-content');
  tabContent.innerHTML = '<div class="empty">加载中...</div>';

  const { data } = await db.from('posts')
    .select('*')
    .eq('character', handle)
    .eq('post_type', 'main')
    .order('date', { ascending: false });
    
  // 如果没勾选，过滤掉已归档的
  let posts = (data || []).map(normalizePost);
  if (!showAll) {
    posts = posts.filter(p => !p.archived);
  }

  if (!posts.length) {
    tabContent.innerHTML = '<div class="empty">还没有动态</div>';
    return;
  }
  
  tabContent.innerHTML = posts.map(p => renderPostCard(p)).join('');
}

// 实时字数统计
// ===== 互动资格：未登录 / 不满 24 小时 / 被封禁 / 跨阵营 → 不能评论、不能回复、不能 @ =====
function interactBlockReason() {
  if (!currentUser) return '请先登录后再发言';
  if (currentProfile && currentProfile.is_banned) return '你已被放逐，无法互动';
  if (typeof forumReadOnly !== 'undefined' && forumReadOnly) return '你不是这个阵营的成员，无法互动';
  const created = currentUser.created_at ? new Date(currentUser.created_at).getTime() : 0;
  if (created) {
    const left = 24 * 3600 * 1000 - (Date.now() - created);
    if (left > 0) {
      const hours = Math.max(1, Math.ceil(left / 3600000));
      return '新旅者降临未满 24 小时，暂时无法发言（约 ' + hours + ' 小时后解锁）';
    }
  }
  return '';
}
function canInteract() { return !interactBlockReason(); }

function updateCharCount(postId) {
  const input = document.getElementById(`comment-input-${postId}`);
  const counter = document.getElementById(`char-count-${postId}`);
  if (input && counter) {
    counter.textContent = `${input.value.length} / 500`;
  }
}

// 检查并显示额度
async function checkCommentQuota(postId) {
  const quotaEl = document.getElementById(`quota-msg-${postId}`);
  if (!quotaEl) return;
  
  const blocked = interactBlockReason();
  if (blocked) {
    quotaEl.innerHTML = '⚠️ ' + blocked;
    const input = document.getElementById(`comment-input-${postId}`);
    const btn = document.getElementById(`submit-btn-${postId}`);
    if (input) { input.disabled = true; input.placeholder = blocked; }
    if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
    return;
  }

  // 查今天发了多少
  const today = new Date().toISOString().split('T')[0];
  const { count: dayCount } = await db.from('comments').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).gte('created_at', today);
  
  // 查本贴发了多少
  const { count: postCount } = await db.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', postId).eq('user_id', currentUser.id);

  const remainDay = Math.max(0, 10 - (dayCount || 0));
  const remainPost = Math.max(0, 3 - (postCount || 0));

  if (remainDay === 0 || remainPost === 0) {
    quotaEl.innerHTML = `<span style="color:#dc3545;">今日额度已用完，明天再来吧~</span>`;
    document.getElementById(`comment-input-${postId}`).disabled = true;
    document.getElementById(`submit-btn-${postId}`).disabled = true;
    document.getElementById(`submit-btn-${postId}`).style.opacity = '0.5';
  } else {
    quotaEl.innerHTML = `每日剩余 <b>${remainDay}</b> 条 · 本贴剩余 <b>${remainPost}</b> 条`;
  }
}

// ===== 12. 设置页 =====
async function initSettings() {
  await checkUser();
  const root = $('#settings-app');
  if (!currentUser || !currentProfile) {
    root.innerHTML = '<div class="empty">请先登录后再查看设置</div>';
    return;
  }

  const banner = currentProfile.banner_url
    ? `<div style="height:160px;border-radius:12px;background:url('${currentProfile.banner_url}') center/cover no-repeat;"></div>`
    : `<div style="height:160px;border-radius:12px;background:linear-gradient(135deg,var(--primary) 0%,var(--primary-light) 100%);"></div>`;

  root.innerHTML = `
    <div class="card">
      <h3>个人资料</h3>
      <div style="position:relative;margin-bottom:12px;">
        ${banner}
        <button class="btn" onclick="pickAndUpload('banners', 1200, 400, 300, 'banner_url', 3)" style="position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,0.6);color:#fff;border:none;z-index:3;">更换背景</button>
      </div>
      <div style="display:flex;align-items:center;gap:16px;margin-top:-48px;padding-left:20px;position:relative;z-index:2;">
        <div style="position:relative;">
          <div style="border:4px solid #fff;border-radius:50%;display:inline-block;">${userAvatarHTML(currentProfile, 84)}</div>
        </div>
        <button class="btn" onclick="pickAndUpload('avatars', 400, 400, 100, 'avatar_url', 1)">更换头像</button>
      </div>
      <p style="font-size:12px;color:var(--muted);margin-top:16px;">头像建议 400×400，背景建议 1200×400，会压缩成 WebP。</p>
    </div>

    <div class="card">
      <h3>昵称</h3>
      <div style="display:flex;gap:8px;">
        <input id="new-username" type="text" value="${currentProfile.username || ''}" placeholder="输入新昵称" maxlength="20" style="flex:1;padding:10px;border:1px solid var(--border);border-radius:8px;">
        <button class="btn btn-primary" onclick="updateUsername()">保存</button>
      </div>
      <div id="name-cooldown" style="font-size:12px;color:var(--muted);margin-top:8px;"></div>
    </div>

    <div class="card">
      <h3>灵魂驻地</h3>
      <p style="font-size:12px;color:var(--muted);margin-bottom:10px;">这里只认基塔世界的驻地，与现实位置无关。30 天内只能修改一次。</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <select id="loc-region" onchange="onRegionChange()" style="flex:1;min-width:140px;padding:10px;border:1px solid var(--border);border-radius:8px;background:#fff;"></select>
        <select id="loc-detail" style="flex:1;min-width:140px;padding:10px;border:1px solid var(--border);border-radius:8px;background:#fff;"></select>
        <button class="btn btn-primary" onclick="updateLocation()" id="loc-save-btn">保存驻地</button>
      </div>
      <div id="loc-cooldown" style="font-size:12px;color:var(--muted);margin-top:8px;"></div>
    </div>

    <div class="card">
      <h3>简介</h3>
      <textarea id="new-bio" maxlength="200" placeholder="一句话介绍自己（最多 200 字）" style="width:100%;min-height:80px;padding:10px;border:1px solid var(--border);border-radius:8px;font-family:inherit;resize:vertical;">${currentProfile.bio || ''}</textarea>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
        <span style="font-size:12px;color:var(--muted);"><span id="bio-count">${(currentProfile.bio || '').length}</span> / 200</span>
        <button class="btn btn-primary" onclick="updateBio()">保存简介</button>
      </div>
    </div>

    <div class="card">
      <h3>修改密码</h3>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <input id="old-password" type="password" placeholder="当前密码" style="padding:10px;border:1px solid var(--border);border-radius:8px;">
        <input id="new-password" type="password" placeholder="新密码（至少6位）" style="padding:10px;border:1px solid var(--border);border-radius:8px;">
        <input id="new-password2" type="password" placeholder="再次输入新密码" style="padding:10px;border:1px solid var(--border);border-radius:8px;">
        <button class="btn btn-primary" onclick="updatePassword()" style="align-self:flex-start;">修改密码</button>
      </div>
    </div>

    <div class="card">
      <h3>账号信息</h3>
      <div style="font-size:14px;color:var(--muted);line-height:2;">
        <div>邮箱：${currentUser.email}</div>
        <div>阵营：${currentProfile.faction}</div>
        <div>注册时间：${new Date(currentUser.created_at).toLocaleString('zh-CN')}</div>
      </div>
    </div>

    <div class="card">
      <h3>阵营</h3>
      <div style="font-size:14px;color:var(--muted);margin-bottom:10px;">
        当前阵营：${factionIcon(currentProfile.faction)} <b style="color:var(--primary-dark);">${currentProfile.faction}</b>
      </div>
      <button class="btn" id="change-faction-btn" onclick="changeFaction()">重新选择阵营</button>
      <div id="faction-cooldown" style="font-size:12px;color:var(--muted);margin-top:8px;"></div>
    </div>

    <div class="card">
      <h3>退出登录</h3>
      <button class="btn" onclick="handleLogout()">退出当前账号</button>
    </div>

    <div class="card" style="border-color:#f5c2c7;">
      <h3 style="color:#b02a37;">危险操作</h3>
      <p style="font-size:13px;color:var(--muted);margin-bottom:10px;">删除账号会清空你的点赞、收藏、评论、关注、私信记录，操作不可恢复。</p>
      <button class="btn" onclick="deleteAccount()" style="border-color:#dc3545;color:#dc3545;">删除我的账号</button>
    </div>
  `;

  const bioEl = document.getElementById('new-bio');
  if (bioEl) {
    bioEl.addEventListener('input', () => {
      document.getElementById('bio-count').textContent = bioEl.value.length;
    });
  }

  initLocationSelectors();
  showUsernameCooldown();
  showFactionCooldown();
}

function showFactionCooldown() {
  const btn = document.getElementById('change-faction-btn');
  const el = document.getElementById('faction-cooldown');
  if (!btn || !el) return;

  if (!currentProfile.faction_chosen_at) {
    db.from('profiles').update({ faction_chosen_at: new Date().toISOString() }).eq('id', currentUser.id);
    currentProfile.faction_chosen_at = new Date().toISOString();
    btn.disabled = true;
    btn.style.opacity = '0.5';
    el.textContent = '阵营已锁定，还需 90 天才能修改。';
    return;
  }

  const last = new Date(currentProfile.faction_chosen_at).getTime();
  const days = (Date.now() - last) / 86400000;
  if (days < 90) {
    const remain = Math.ceil(90 - days);
    btn.disabled = true;
    btn.style.opacity = '0.5';
    el.textContent = `经常变动会让你找不到家（还需 ${remain} 天）`;
  } else {
    el.textContent = '已满 3 个月，可以重新选择阵营。';
  }
}

function changeFaction() {
  const ok = confirm('重新选择阵营将清空你之前阵营的全部任务进度与特殊声望，确定要离开当前阵营吗？');
  if (!ok) return;
  openFactionModal(true);
}

function initLocationSelectors() {
  const regionSel = document.getElementById('loc-region');
  const detailSel = document.getElementById('loc-detail');
  const saveBtn = document.getElementById('loc-save-btn');
  const cooldownEl = document.getElementById('loc-cooldown');
  if (!regionSel || !detailSel) return;

  const current = parseLocation(currentProfile.location);

  const LOCS = locationMap();
  regionSel.innerHTML = '<option value="">选择航线 / 大区</option>' +
    Object.keys(LOCS).map(k =>
      `<option value="${k}" ${k === current.region ? 'selected' : ''}>${k}</option>`
    ).join('');

  const fillDetail = () => {
    const r = regionSel.value;
    if (!r) {
      detailSel.innerHTML = '<option value="">请先选择大区</option>';
      return;
    }
    detailSel.innerHTML = '<option value="">选择具体位置</option>' +
      (LOCS[r] || []).map(d =>
        `<option value="${d}" ${d === current.detail ? 'selected' : ''}>${d}</option>`
      ).join('');
  };
  fillDetail();

  if (currentProfile.location_updated_at) {
    const last = new Date(currentProfile.location_updated_at).getTime();
    const days = (Date.now() - last) / 86400000;
    if (days < 30) {
      const remain = Math.ceil(30 - days);
      regionSel.disabled = true;
      detailSel.disabled = true;
      if (saveBtn) saveBtn.disabled = true;
      if (saveBtn) saveBtn.style.opacity = '0.5';
      if (cooldownEl) cooldownEl.textContent = `驻地已锁定，还需 ${remain} 天才能修改。`;
    } else {
      if (cooldownEl) cooldownEl.textContent = '已满 30 天，可以修改驻地。';
    }
  }
}

function onRegionChange() {
  const regionSel = document.getElementById('loc-region');
  const detailSel = document.getElementById('loc-detail');
  const r = regionSel.value;
  if (!r) {
    detailSel.innerHTML = '<option value="">请先选择大区</option>';
    return;
  }
  detailSel.innerHTML = '<option value="">选择具体位置</option>' +
    (locationMap()[r] || []).map(d => `<option value="${d}">${d}</option>`).join('');
}

function showUsernameCooldown() {
  const el = document.getElementById('name-cooldown');
  if (!el) return;
  if (!currentProfile.username_updated_at) {
    el.textContent = '';
    return;
  }
  const last = new Date(currentProfile.username_updated_at).getTime();
  const days = (Date.now() - last) / 86400000;
  if (days < 30) {
    const remain = Math.ceil(30 - days);
    el.textContent = `改名冷却中，还需 ${remain} 天。`;
  } else {
    el.textContent = '已满 30 天，可以改名。';
  }
}

async function updateUsername() {
  const newName = document.getElementById('new-username').value.trim();
  if (!newName) return showToast('昵称不能为空');
  if (newName.length > 20) return showToast('昵称最多20个字');
  // 昵称会出现在多条渲染路径（文本、placeholder、value），限定字符集从源头收敛风险
  if (!/^[\u4e00-\u9fa5A-Za-z0-9_·\-\s]+$/.test(newName)) {
    return showToast('昵称只能包含中英文、数字、下划线、间隔号');
  }
  if (await containsSensitiveWord(newName)) return showToast('昵称包含敏感词，请修改后重试');
  if (containsLink(newName)) return showToast('昵称不允许包含外链');

  if (currentProfile.username_updated_at) {
    const last = new Date(currentProfile.username_updated_at).getTime();
    if ((Date.now() - last) / 86400000 < 30) {
      return showToast('昵称已锁定，30 天内只能修改一次');
    }
  }

  const { error } = await db.from('profiles').update({
    username: newName,
    username_updated_at: new Date().toISOString()
  }).eq('id', currentUser.id);
  if (error) return showToast('修改失败：' + error.message);

  currentProfile.username = newName;
  currentProfile.username_updated_at = new Date().toISOString();
  showToast('你换了个昵称');
  updateUIForLoggedIn();
  showUsernameCooldown();
}

async function updateBio() {
  const bio = document.getElementById('new-bio').value.trim();
  if (await containsSensitiveWord(bio)) return showToast('简介包含敏感词，请修改后重试');
  if (containsLink(bio)) return showToast('简介不允许包含外链或联系方式');
  if (bio.length > 200) return showToast('简介最多 200 字');
  const { error } = await db.from('profiles').update({ bio: bio }).eq('id', currentUser.id);
  if (error) return showToast('保存失败：' + error.message);
  currentProfile.bio = bio;
  showToast('简介已保存');
}

async function updateLocation() {
  const region = document.getElementById('loc-region').value;
  const detail = document.getElementById('loc-detail').value;
  if (!region || !detail) return showToast('请先选择大区和具体位置');

  if (currentProfile.location_updated_at) {
    const last = new Date(currentProfile.location_updated_at).getTime();
    if ((Date.now() - last) / 86400000 < 30) {
      return showToast('驻地已锁定，30 天内只能修改一次');
    }
  }

  const full = region + '·' + detail;
  const { error } = await db.from('profiles').update({
    location: full,
    location_updated_at: new Date().toISOString()
  }).eq('id', currentUser.id);
  if (error) return showToast('保存失败：' + error.message);

  currentProfile.location = full;
  currentProfile.location_updated_at = new Date().toISOString();
  showToast('驻地已保存');
  initSettings();
}

async function updatePassword() {
  const oldPwd = document.getElementById('old-password').value;
  const p1 = document.getElementById('new-password').value;
  const p2 = document.getElementById('new-password2').value;
  if (!oldPwd) return showToast('请输入当前密码');
  if (!p1 || p1.length < 6) return showToast('新密码至少6位');
  if (p1 !== p2) return showToast('两次输入的新密码不一致');
  if (p1 === oldPwd) return showToast('新密码不能与旧密码相同');

  const { error: verifyErr } = await db.auth.signInWithPassword({
    email: currentUser.email,
    password: oldPwd
  });
  if (verifyErr) return showToast('当前密码不正确');

  const { error } = await db.auth.updateUser({ password: p1 });
  if (error) return showToast('修改失败：' + error.message);
  showToast('密码已修改');
  document.getElementById('old-password').value = '';
  document.getElementById('new-password').value = '';
  document.getElementById('new-password2').value = '';
}

async function deleteAccount() {
  const ok = confirm('确定要注销账号吗？此操作不可恢复。');
  if (!ok) return;
  const ok2 = confirm('真的要离开吗？再确认一次。');
  if (!ok2) return;

  const loading = document.createElement('div');
  loading.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-size:15px;letter-spacing:1px;';
  loading.innerHTML = `
    <div style="width: 24px; height: 24px; border: 3px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 20px;"></div>
    <div id="loading-text">正在验证身份...</div>
  `;
  const style = document.createElement('style');
  style.textContent = `@keyframes spin { 100% { transform: rotate(360deg); } }`;
  document.head.appendChild(style);
  document.body.appendChild(loading);

  setTimeout(() => { const t = document.getElementById('loading-text'); if(t) t.textContent = '正在清理互动数据...'; }, 1000);
  setTimeout(() => { const t = document.getElementById('loading-text'); if(t) t.textContent = '正在断开与世界的连接...'; }, 2000);

  setTimeout(async () => {
    if (loading) loading.remove();

    if (currentUser) {
      await db.from('profiles').update({ cannot_leave: true }).eq('id', currentUser.id);
      if (currentProfile) currentProfile.cannot_leave = true;
    }

    alert('【注销失败】\n\n无法删除账号：您的数据已深度绑定在当前航线。\n\n原因：该账号存在未结算的因果关系。\n\n（既然来了，就老老实实刷动态吧。）');
    
    showToast('🔒 解锁隐藏成就：无法注销');
    
    if (document.getElementById('user-profile')) initProfile();
  }, 3500);
}

// ===== 13. 全站侧边栏 =====
async function renderSidebar() {
  const sidebar = document.querySelector('.sidebar-left');
  if (!sidebar) return;
  const path = location.pathname.split('/').pop() || 'index.html';

  let unread = 0;
  if (currentUser) {
    unread = await getUnreadCount();
  }

  // 极简线条 SVG 图标
  const iconHome = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`;
  const iconForum = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`;
  const iconDiscover = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>`;
  const iconNotice = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`;
  const iconMsg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>`;
  const iconMe = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
  const iconSettings = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`;

  const links = [
    { href: 'index.html', icon: iconHome, text: '首页' },
    { href: 'forum.html', icon: iconForum, text: '阵营论坛' },
    { href: 'discover.html', icon: iconDiscover, text: '发现' },
    { href: 'notifications.html', icon: iconNotice, text: '通知', badge: unread },
    { href: 'message.html', icon: iconMsg, text: '私信' },
    { href: 'profile.html', icon: iconMe, text: '我的主页' },
    { href: 'settings.html', icon: iconSettings, text: '设置' }
  ];

  sidebar.innerHTML = `
    <nav>
      ${links.map(l => `
        <a href="${l.href}" class="${path === l.href ? 'active' : ''}">
          <span class="icon">${l.icon}</span> ${l.text}
          ${l.badge ? `<span class="unread-badge" style="margin-left:auto;background:#E76F51;color:#fff;font-size:11px;padding:1px 7px;border-radius:10px;font-weight:600;">${l.badge}</span>` : ''}
        </a>
      `).join('')}
    </nav>
  `;
}

async function updateUnreadBadge() {
  if (!currentUser) return;
  _unreadCache.t = 0;
  const unread = await getUnreadCount();
  
  // 1. 更新电脑版左侧边栏红点
  const link = document.querySelector('.sidebar-left a[href="notifications.html"]');
  if (link) {
    const oldBadge = link.querySelector('.unread-badge');
    if (unread > 0) {
      if (oldBadge) {
        oldBadge.textContent = unread;
      } else {
        const span = document.createElement('span');
        span.className = 'unread-badge';
        span.style.cssText = 'margin-left:auto;background:#E76F51;color:#fff;font-size:11px;padding:1px 7px;border-radius:10px;font-weight:600;';
        span.textContent = unread;
        link.appendChild(span);
      }
    } else if (oldBadge) {
      oldBadge.remove();
    }
  }

  // 2. 更新手机版底部导航红点
  const mobileBadge = document.getElementById('mobile-unread-badge');
  if (mobileBadge) {
    if (unread > 0) {
      mobileBadge.textContent = unread;
      mobileBadge.style.display = 'block';
    } else {
      mobileBadge.style.display = 'none';
    }
  }
}

let CHECKING_REPLIES = false;
async function checkNewReplies() {
  if (!currentUser || CHECKING_REPLIES) return;
  if (window._lastRepliesCheck && Date.now() - window._lastRepliesCheck < 60000) return;
  CHECKING_REPLIES = true;
  window._lastRepliesCheck = Date.now();
  try {
    const { data: newMsgs } = await db.from('messages')
      .select('id, character_id, content')
      .eq('user_id', currentUser.id)
      .eq('is_from_character', true)
      .eq('notified', false);

    if (!newMsgs || !newMsgs.length) return;

    for (const m of newMsgs) {
      await db.from('notifications').insert({
        user_id: currentUser.id,
        type: 'message',
        target_id: '角色 ' + m.character_id + ' 回复了你：' + m.content.slice(0, 30),
        is_read: false
      });
      await db.from('messages').update({ notified: true }).eq('id', m.id);
    }
  } finally {
    CHECKING_REPLIES = false;
  }
}

// ===== 14. 通知中心 =====
function notifyText(type) {
  switch (type) {
    case 'like': return '有人赞同了你';
    case 'like_comment': return '有人赞同了你';
    case 'comment': return '有人和你说话了';
    case 'reply_comment': return '有人和你说话了';
    case 'message': return '角色给你写了封信';
    case 'follow': return '有人关注了你';
    case 'system': return '系统通知';
    default: return '新通知';
  }
}

async function getUnreadCount() {
  if (!currentUser) return 0;
  if (Date.now() - _unreadCache.t < 60000) return _unreadCache.count;
  const { count } = await db.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', currentUser.id).eq('is_read', false);
  _unreadCache = { count: count || 0, t: Date.now() };
  return count || 0;
}

async function initNotifications() {
  await checkUser();
  if (currentProfile && currentProfile.is_banned) return;
  await loadData();
  const root = $('#notifications-app');
  if (!currentUser) {
    root.innerHTML = '<div class="empty">请先登录后再查看通知</div>';
    return;
  }

  // 1. 先把所有通知查出来，暂存到内存里
  const { data: list, error } = await db.from('notifications').select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(100);

  if (error) { root.innerHTML = '<div class="empty">加载失败：' + error.message + '</div>'; return; }

  if (!list || !list.length) {
    root.innerHTML = `
      <div class="card">
        <h3>通知</h3>
        <div class="empty">还没有任何通知</div>
      </div>
    `;
    return;
  }

  // 2. 渲染页面骨架（顶部三个 Tab，下面是列表容器）
  root.innerHTML = `
    <div class="card" style="padding: 12px 16px; display: flex; gap: 10px; border-bottom: none; border-radius: 12px 12px 0 0;">
      <button class="btn btn-primary filter-tab" data-filter="all" onclick="switchNotifyTab('all', this)">全部</button>
      <button class="btn filter-tab" data-filter="reply" onclick="switchNotifyTab('reply', this)">提及与回复</button>
      <button class="btn filter-tab" data-filter="like" onclick="switchNotifyTab('like', this)">点赞与赞同</button>
    </div>
    <div id="notify-list-container" style="margin-top: 10px;"></div>
  `;

  // 3. 提取发送者信息（只查一次数据库）
  const senderIds = [...new Set(list.filter(n => n.sender_id).map(n => n.sender_id))];
  const senderMap = {};
  if (senderIds.length) {
    const { data: profs } = await db.from('profiles').select('id, username, avatar_url').in('id', senderIds);
    (profs || []).forEach(p => { senderMap[p.id] = p; });
  }

  // 4. 提取评论对应的帖子ID（只查一次数据库）
  const commentIds = list.filter(n => n.type === 'reply_comment' || n.type === 'like_comment' || n.type === 'mention').map(n => n.target_id);
  const commentPostMap = {};
  if (commentIds.length) {
    const { data: cms } = await db.from('comments').select('id, post_id').in('id', commentIds);
    (cms || []).forEach(c => { commentPostMap[c.id] = c.post_id; });
  }

  // 5. 把渲染列表的逻辑封装成一个内部函数，方便切换 Tab 时复用
  window.renderNotifyList = function(filterType) {
    const container = document.getElementById('notify-list-container');
    
    // 过滤数据
    const filteredList = list.filter(n => {
      if (filterType === 'all') return true;
      if (filterType === 'reply') return ['reply_comment', 'mention', 'message'].includes(n.type); // 提及、回复、私信
      if (filterType === 'like') return ['like_comment', 'like'].includes(n.type); // 点赞
      return true;
    });

    if (!filteredList.length) {
      container.innerHTML = '<div class="card" style="text-align:center; padding: 40px; color: var(--muted);">这里空空的～</div>';
      return;
    }

    container.innerHTML = filteredList.map(n => {
      const sender = senderMap[n.sender_id] || {};
      const senderName = esc(sender.username || n.sender_name || '某人');
      const snippet = esc(String(n.extra_text || '').slice(0, 40));
      const senderAvatar = userAvatarHTML(sender, 32);
      
      let textHTML = '';
      let link = '#';

      if (n.type === 'reply_comment') {
        textHTML = `<b>${senderName}</b> 回复了你的评论：<span style="color:var(--muted);">"${snippet}..."</span>`;
        if (commentPostMap[n.target_id]) link = `post.html?id=${commentPostMap[n.target_id]}`;
      } else if (n.type === 'mention') {
        textHTML = `<b>${senderName}</b> 在评论中 @ 了你：<span style="color:var(--muted);">"${snippet}..."</span>`;
        link = `post.html?id=${n.target_id}`;
      } else if (n.type === 'like_comment' || n.type === 'like') {
        textHTML = `<b>${senderName}</b> 点赞了你的评论`;
        if (commentPostMap[n.target_id]) link = `post.html?id=${commentPostMap[n.target_id]}`;
      } else if (n.type === 'message') {
        textHTML = `<b>角色</b> 给你发了一条私信：<span style="color:var(--muted);">${esc(n.extra_text || n.target_id)}</span>`;
        link = 'message.html';
      } else {
        textHTML = `系统通知：${esc(n.target_id)}`;
      }

      const time = new Date(n.created_at).toLocaleString('zh-CN');
      const unread = !n.is_read;

      return `
        <a href="${escAttr(safeUrl(link) || '#')}" style="display:block; text-decoration:none; color:inherit;">
          <div class="card" style="background:${unread ? 'var(--primary-light)' : 'var(--card)'};border-color:${unread ? 'var(--primary)' : 'var(--border)'}; margin-bottom:8px;">
            <div style="display:flex;align-items:flex-start;gap:12px;">
              ${senderAvatar}
              <div style="flex:1;">
                <div style="font-size:14px; line-height:1.5; color:var(--text);">${textHTML}</div>
                <div style="font-size:11px;color:var(--muted);margin-top:6px;">${time}</div>
              </div>
              ${unread ? '<span style="width:8px;height:8px;border-radius:50%;background:var(--primary);flex-shrink:0;margin-top:6px;"></span>' : ''}
            </div>
          </div>
        </a>
      `;
    }).join('');
  };

  // 6. 默认渲染“全部”
  window.renderNotifyList('all');

  // 7. 切换 Tab 的高亮和列表
  window.switchNotifyTab = function(filterType, btn) {
    // 切换按钮颜色
    document.querySelectorAll('.filter-tab').forEach(b => {
      b.classList.remove('btn-primary');
    });
    btn.classList.add('btn-primary');
    
    // 重新渲染列表
    window.renderNotifyList(filterType);
  };

  // 8. 顺便把未读标记为已读
  const unreadIds = list.filter(n => !n.is_read).map(n => n.id);
  if (unreadIds.length) {
    await db.from('notifications').update({ is_read: true }).in('id', unreadIds);
    if (typeof _unreadCache !== 'undefined') _unreadCache.t = 0;
    updateUnreadBadge();
  }
}

async function markRead(id) {
  await db.from('notifications').update({ is_read: true }).eq('id', id);
  _unreadCache.t = 0;
  await initNotifications();
  await renderSidebar();
}

// ===== 广告系统 =====
let ADS = [];

async function loadAds() {
  if (ADS.length) return ADS;
  try {
    const res = await fetch('data/ads.json');
    const data = await res.json();
    ADS = data.ads || [];
  } catch (e) {
    ADS = [];
  }
  return ADS;
}

function renderAdCard() {
  if (!ADS.length) return '';
  const ad = ADS[Math.floor(Math.random() * ADS.length)];
  // 优先跳到广告对应的帖子；没有就退回 url
  const href = ad.postId ? ('post.html?id=' + encodeURIComponent(ad.postId)) : safeUrl(ad.url);
  const inner = `
      <div class="ad-label">📢 广告</div>
      <div class="ad-title">${esc(ad.title)}</div>
      <div class="ad-text">${esc(ad.content)}</div>
      ${href ? '<div class="ad-more">查看详情 ›</div>' : ''}
  `;
  if (!href) return `<div class="ad-card">${inner}</div>`;
  return `<a class="ad-card" href="${escAttr(href)}">${inner}</a>`;
}

// ===== 热搜系统 =====
let HOTSEARCH = { byFaction: {} };

async function loadHotsearch() {
  try {
    const { data, error } = await db.from('hotsearch')
      .select('faction, rank, text, url')
      .order('faction', { ascending: true })
      .order('rank', { ascending: true });
    if (error) throw error;

    const byFaction = {};
    (data || []).forEach(row => {
      if (!byFaction[row.faction]) byFaction[row.faction] = [];
      byFaction[row.faction].push({ text: row.text, url: row.url });
    });
    HOTSEARCH = { byFaction };
  } catch (e) {
    console.warn('热搜加载失败', e);
    HOTSEARCH = { byFaction: {} };
  }
}

function getHotsearchFor(faction) {
  if (!faction || !HOTSEARCH.byFaction) return [];
  if (faction === '246' || faction === '240-1') {
    return HOTSEARCH.byFaction['240'] || [];
  }
  return HOTSEARCH.byFaction[faction] || [];
}

function renderHotsearchCard(compact) {
  // 未登录：也能看到全站热搜（只是不按阵营过滤），避免首页出现一块空白卡
  let list;
  if (!currentProfile || !currentProfile.faction) {
    const merged = {};
    Object.values((typeof HOTSEARCH !== 'undefined' && HOTSEARCH.byFaction) || {}).forEach(arr => {
      (arr || []).forEach(item => {
        if (item && item.text && !merged[item.text]) merged[item.text] = item;
      });
    });
    list = Object.values(merged);
  } else {
    list = getHotsearchFor(currentProfile.faction);
  }

  if (!list.length) {
    return `
      <div class="card">
        <h3>🔥 热搜</h3>
        <div class="hotsearch-empty">暂无热搜</div>
      </div>
    `;
  }

  const shown = list.slice(0, compact ? 3 : 4);
  return `
    <div class="card hotsearch-card">
      <h3>🔥 热搜</h3>
      <div class="hotsearch-list">
        ${shown.map((item, i) => `
          <a class="hotsearch-item" href="${item.url || 'search.html?q=' + encodeURIComponent(item.text)}">
            <span class="hotsearch-rank${i < 3 ? ' top' : ''}">${i + 1}</span>
            <span class="hotsearch-text">${escapeText(item.text)}</span>
          </a>
        `).join('')}
      </div>
      ${(!currentProfile || !currentProfile.faction) ? '<div class="hotsearch-hint">登录后按你的阵营推荐</div>' : ''}
      ${compact ? '<a class="hotsearch-more" href="search.html">查看全部热搜 ›</a>' : ''}
    </div>
  `;
}

// 手机端首页：只放一条「热搜条」，把首屏留给信息流
function renderHotsearchStrip() {
  let list;
  if (!currentProfile || !currentProfile.faction) {
    const merged = {};
    Object.values((typeof HOTSEARCH !== 'undefined' && HOTSEARCH.byFaction) || {}).forEach(arr => {
      (arr || []).forEach(item => { if (item && item.text && !merged[item.text]) merged[item.text] = item; });
    });
    list = Object.values(merged);
  } else {
    list = getHotsearchFor(currentProfile.faction);
  }
  if (!list || !list.length) return '';
  return `
    <a class="hotsearch-strip" href="search.html">
      <span class="hotsearch-strip-ico">🔥</span>
      <span class="hotsearch-strip-text">${escapeText(list[0].text)}</span>
      <span class="hotsearch-strip-more">更多热搜 ›</span>
    </a>
  `;
}

// ===== 节日系统 =====
let EVENTS = [];

async function loadEvents() {
  if (EVENTS.length) return EVENTS;
  try {
    const res = await fetch('data/events.json');
    const data = await res.json();
    EVENTS = data.events || [];
  } catch (e) {
    EVENTS = [];
  }
  return EVENTS;
}

function getActiveEvents() {
  if (!EVENTS.length) return [];
  const now = new Date();
  const year = now.getFullYear();
  const today = new Date(year, now.getMonth(), now.getDate());
  const active = [];

  for (const ev of EVENTS) {
    if (!ev || typeof ev.date !== 'string') continue;
    const m = ev.date.match(/^(\d{1,2})-(\d{1,2})$/);
    if (!m) continue;
    let evDate = new Date(year, Number(m[1]) - 1, Number(m[2]));
    if (isNaN(evDate.getTime())) continue;

    // 跨年：节日的“月-日”如果还没到，就看去年那次是否还在窗口里
    let diffDays = Math.floor((today - evDate) / 86400000);
    if (diffDays < 0) {
      evDate = new Date(year - 1, Number(m[1]) - 1, Number(m[2]));
      diffDays = Math.floor((today - evDate) / 86400000);
    }

    const span = Number(ev.days) || 3;
    if (diffDays >= 0 && diffDays < span) {
      active.push({ ...ev, daysSince: diffDays, dayIndex: diffDays + 1, span: span, isToday: diffDays === 0 });
    }
  }
  return active.sort((a, b) => a.daysSince - b.daysSince);
}

function filterEventsByFaction(events, faction) {
  if (!faction) return events;
  return events.filter(ev => (ev.factions || []).includes(faction));
}

function renderEventBanner(events) {
  if (!events.length) return '';
  return events.map(ev => {
    const slogan = ev.slogan || ev.desc || '';
    const rawGreeting = ev.greeting || ('「' + ev.name + '」到了，愿你的旅途被祝福。');
    const greeting = String(rawGreeting).replace('%d', ev.dayIndex || 1);
    return `
    <div class="event-banner">
      <div class="event-banner-top">
        <span class="event-tag">${ev.isToday ? '今日节日' : '节日进行中'}</span>
        <span class="event-day">第 ${ev.dayIndex || 1} / ${ev.span || 3} 天</span>
      </div>
      <div class="event-title">🎉 ${esc(ev.name)}</div>
      ${slogan ? `<div class="event-slogan">「${esc(slogan)}」</div>` : ''}
      <div class="event-greeting">${esc(greeting)}</div>
      <div class="event-route">${esc(ev.route || '')}${ev.route ? ' · ' : ''}${esc(ev.desc || '')}</div>
    </div>
    <div class="event-post-hint">🎊 节日期间，本阵营的节日帖子会置顶显示在下方</div>
  `;
  }).join('');
}

// ===== 15. 阵营论坛 =====
let FORUM_POSTS = [];

async function loadForumData() {
  try {
    await loadEvents();
    const { data, error } = await db.from('posts')
      .select('*')
      .eq('post_type', 'forum')
      .eq('archived', false);
    if (error) throw error;

    const allPosts = (data || []).map(normalizePost);

    const activeEvents = getActiveEvents();
    const activeNames = activeEvents.map(e => e.name);
    // 关键修复：节日帖以前只要不在节日窗口内就会被整条丢掉，现在一律保留，
    // 只是标记它「是否正处于节日期间」，渲染时决定是否置顶。
    FORUM_POSTS = allPosts.map(p => ({
      ...p,
      eventActive: p.event ? activeNames.indexOf(p.event) !== -1 : false
    }));
  } catch (e) {
    console.warn('论坛帖加载失败', e);
    FORUM_POSTS = [];
  }
}

async function initForum() {
  await checkUser();
  await loadData();
  await loadPostStats();
  await loadForumData();

  const root = $('#forum-app');
  const sidebarRight = document.querySelector('.sidebar-right');

  if (!currentUser) {
    root.innerHTML = '<div class="empty">请先登录后再进入阵营论坛</div>';
    return;
  }
  if (!currentProfile || !currentProfile.faction) {
    root.innerHTML = '<div class="empty">请先选择阵营</div>';
    return;
  }

  const myFaction = currentProfile.faction;
  const params = new URLSearchParams(location.search);
  const viewingFaction = params.get('faction') || myFaction;
  const isOwn = viewingFaction === myFaction;

  forumReadOnly = !isOwn;

  let posts = FORUM_POSTS.filter(p => p.faction === viewingFaction);

  // 节日横幅跟着「正在看的阵营」走，而不是只看自己的阵营
  const activeEvents = getActiveEvents();
  const myEvents = filterEventsByFaction(activeEvents, viewingFaction);
  const eventBanner = renderEventBanner(myEvents);

  // 节日期间的节日帖置顶；平时的节日帖照常按日期排在下面
  const activeEventNames = myEvents.map(e => e.name);
  posts = posts.slice().sort((a, b) => {
    const aHot = a.event && activeEventNames.indexOf(a.event) !== -1 ? 1 : 0;
    const bHot = b.event && activeEventNames.indexOf(b.event) !== -1 ? 1 : 0;
    if (aHot !== bHot) return bHot - aHot;
    if (a.isPinned !== b.isPinned) return b.isPinned ? -1 : 1;
    return String(b.date || '').localeCompare(String(a.date || ''));
  });

  // 手机端顶部横向阵营标签
  const isMobile = window.innerWidth <= 768;
  let mobileFactionTabs = '';
  if (isMobile) {
    const allFactions = ['精灵', '矮人', '人类', '异人', '240', '246', '240-1'];
    mobileFactionTabs = `
      <div class="forum-tabs-scroll">
        ${allFactions.map(f => `
          <a href="forum.html?faction=${f}" style="${viewingFaction === f ? 'background:var(--primary); color:#fff; font-weight:bold;' : 'background:var(--bg); color:var(--text);'}">
            ${factionIcon(f)} ${f}
          </a>
        `).join('')}
      </div>
    `;
  }

  const topBanner = eventBanner + `
    <div class="card" style="background:var(--primary-light);border-color:var(--primary);cursor:pointer;" onclick="showFactionIntro('${viewingFaction}')">
      <h3 style="display:flex;justify-content:space-between;align-items:center;margin:0;">
        <span>${factionIcon(viewingFaction)} ${viewingFaction} · 论坛 ${isOwn ? '' : '<span style="font-size:12px;color:var(--text-muted);font-weight:400;">（仅浏览）</span>'}</span>
        <span style="font-size:12px;color:var(--primary-dark);font-weight:normal;">查看阵营介绍 ➔</span>
      </h3>
      <p style="margin-top:8px;font-size:13px;color:var(--text-muted);">
        ${isOwn ? '这里是你的阵营论坛。' : '你正在浏览其他阵营的论坛，只能查看，不能互动。'}
      </p>
    </div>
  `;

  const postsHTML = posts.length
    ? posts.map(p => renderPostCard(p)).join('')
    : '<div class="empty">这个阵营还没有帖子</div>';

  root.innerHTML = mobileFactionTabs + topBanner + postsHTML;

  if (sidebarRight) {
    const allFactions = ['精灵', '矮人', '人类', '异人', '240', '246', '240-1'];
    const others = allFactions.filter(f => f !== myFaction);
    const linkStyle = (active) =>
      `display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;text-decoration:none;font-size:14px;${active ? 'background:var(--primary-light);color:var(--primary-dark);font-weight:600;' : 'color:var(--text);'}`;

    sidebarRight.innerHTML = `
      <div class="card">
        <h3>论坛列表</h3>
        <div style="display:flex;flex-direction:column;gap:4px;margin-top:10px;">
          <a href="forum.html?faction=${myFaction}" style="${linkStyle(viewingFaction === myFaction)}">
            ${factionIcon(myFaction)} ${myFaction}（我的）
          </a>
          ${others.map(f => `
            <a href="forum.html?faction=${f}" style="${linkStyle(viewingFaction === f)}">
              ${factionIcon(f)} ${f}
            </a>
          `).join('')}
        </div>
      </div>
      <div class="card">
        <h3>说明</h3>
        <p style="font-size:12px;color:var(--muted);line-height:1.7;margin-top:6px;">
          · 你的阵营论坛可以自由互动。<br>
          · 其他阵营论坛只能浏览，不能点赞、评论、收藏。
        </p>
      </div>
    `;
  }

  window.addEventListener('beforeunload', () => { forumReadOnly = false; });
}

// ===== 16. 顶部搜索框 =====
// ===== 17. 搜索：搜索历史 / 其他人在搜 / 搜索词联想 =====
// 统一入口：bindSearchBox() 绑定顶栏搜索框，initSearch() 渲染搜索页。
// 设计要点：
//   1. 面板用事件委托 + data-* 传值，不再把用户内容拼进 onclick（避免引号截断/XSS）
//   2. 所有可点击项都走 mousedown 阻止默认行为，保证「点击不丢焦」
//   3. 「其他人在搜」读 Supabase search_terms 表，表不存在时自动退化到热搜数据

const SEARCH_HISTORY_KEY = 'talk_search_history';
const SEARCH_HISTORY_MAX = 12;
const SEARCH_TERMS_TTL = 5 * 60 * 1000;
let SEARCH_TERMS_CACHE = { at: 0, list: [] };
let _searchUserToken = 0;

function searchGetHistory() {
  try {
    const arr = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '[]');
    return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()) : [];
  } catch (e) { return []; }
}

function searchSaveHistory(list) {
  try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(list.slice(0, SEARCH_HISTORY_MAX))); } catch (e) {}
}

function searchRemember(q) {
  const term = String(q == null ? '' : q).trim();
  if (!term) return;
  const list = searchGetHistory().filter(x => x !== term);
  list.unshift(term);
  searchSaveHistory(list);
  searchLogTerm(term);
}

function searchForget(q) {
  searchSaveHistory(searchGetHistory().filter(x => x !== q));
}

function searchClearHistory() {
  try { localStorage.removeItem(SEARCH_HISTORY_KEY); } catch (e) {}
}

// 把搜索词上报给后端做「其他人在搜」（失败静默：表没建也不影响搜索）
function searchLogTerm(term) {
  try {
    if (typeof db === 'undefined' || !db || !db.rpc) return;
    db.rpc('bump_search_term', { p_term: String(term).slice(0, 40) }).then(() => {}, () => {});
  } catch (e) {}
}

// 高亮命中片段（先整体转义，再插入 <mark>，避免把用户输入当 HTML）
function searchHighlight(text, q) {
  const safe = escapeText(String(text == null ? '' : text));
  const needle = String(q || '').trim();
  if (!needle) return safe;
  const pattern = escapeText(needle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    return safe.replace(new RegExp(pattern, 'gi'), m => `<mark class="sk-hit">${m}</mark>`);
  } catch (e) { return safe; }
}

function getTrending() {
  if (typeof HOTSEARCH !== 'undefined' && HOTSEARCH.byFaction) {
    const all = [];
    Object.values(HOTSEARCH.byFaction).forEach(arr => (arr || []).forEach(item => {
      const text = typeof item === 'string' ? item : item && item.text;
      if (text) all.push(text);
    }));
    if (all.length) return [...new Set(all)].slice(0, 8);
  }
  return ['立法日倒计时', '月影林春季采集', '王都图书馆', '太五热搜'];
}

// 其他人在搜：优先真实搜索统计，其次热搜，最后本地标签
async function loadOtherSearching() {
  const now = Date.now();
  if (now - SEARCH_TERMS_CACHE.at < SEARCH_TERMS_TTL && SEARCH_TERMS_CACHE.list.length) {
    return SEARCH_TERMS_CACHE.list;
  }
  let list = [];
  try {
    if (typeof db !== 'undefined' && db) {
      const { data, error } = await db.from('search_terms')
        .select('term, hits')
        .order('hits', { ascending: false })
        .limit(8);
      if (!error && data && data.length) {
        list = data.map(r => ({ text: r.term, hits: r.hits || 0, kind: 'people' }));
      }
    }
  } catch (e) {}
  if (!list.length) {
    list = getTrending().map(t => ({ text: t, hits: 0, kind: 'hot' }));
  }
  SEARCH_TERMS_CACHE = { at: now, list };
  return list;
}

// 本地联想：角色 / 标签 / 帖子
function searchLocalSuggestions(q, limit) {
  const key = q.toLowerCase();
  const out = [];
  const chars = (typeof CHARACTERS !== 'undefined' && CHARACTERS) ? Object.values(CHARACTERS) : [];
  chars
    .filter(c => (c.name && c.name.toLowerCase().includes(key)) || (c.handle && c.handle.toLowerCase().includes(key)))
    .slice(0, 3)
    .forEach(c => out.push({ type: 'char', label: c.name, sub: '@' + c.handle, value: c.name, avatar: c.avatar, handle: c.handle }));

  const posts = [].concat(typeof POSTS !== 'undefined' ? POSTS : [], typeof FORUM_POSTS !== 'undefined' ? FORUM_POSTS : []);
  const tags = [...new Set(posts.flatMap(p => p.tags || []))].filter(t => String(t).toLowerCase().includes(key)).slice(0, 3);
  tags.forEach(t => out.push({ type: 'tag', label: '#' + t, sub: '标签', value: t }));

  posts
    .filter(p => p.content && String(p.content).toLowerCase().includes(key))
    .slice(0, 2)
    .forEach(p => {
      const idx = String(p.content).toLowerCase().indexOf(key);
      const start = Math.max(0, idx - 8);
      out.push({ type: 'post', label: String(p.content).substr(start, 34).replace(/\n/g, ' '), sub: '帖子', value: q });
    });

  return out.slice(0, limit || 7);
}

async function searchUserSuggestions(q) {
  if (!q || q.length < 1) return [];
  const token = ++_searchUserToken;
  try {
    const safe = q.replace(/[\\%_]/g, ch => '\\' + ch);
    const { data, error } = await db.from('profiles')
      .select('id, username, faction, avatar')
      .ilike('username', '%' + safe + '%')
      .limit(3);
    if (token !== _searchUserToken || error || !data) return [];
    return data.map(u => ({ type: 'user', label: u.username, sub: '旅者', value: u.username, id: u.id, avatar: u.avatar }));
  } catch (e) { return []; }
}

// ---- 下拉面板 ----
const SearchDropdown = {
  panel: null,
  input: null,
  items: [],
  active: -1,
  timer: 0,
  opts: null,

  attach(input, opts) {
    this.input = input;
    this.opts = opts || {};
    input.setAttribute('autocomplete', 'off');
    input.addEventListener('focus', () => this.open());
    input.addEventListener('input', () => this.schedule());
    input.addEventListener('keydown', (e) => this.onKey(e));
    input.addEventListener('blur', () => setTimeout(() => this.close(), 120));
  },

  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.open(), 120);
  },

  close() {
    if (this.panel) { this.panel.remove(); this.panel = null; }
    this.active = -1;
  },

  async open() {
    const input = this.input;
    if (!input) return;
    const q = input.value.trim();
    this.close();

    const panel = document.createElement('div');
    panel.className = 'sk-panel';
    panel.setAttribute('role', 'listbox');
    document.body.appendChild(panel);
    this.panel = panel;
    this.items = [];
    this.active = -1;

    const rect = input.getBoundingClientRect();
    const width = Math.max(rect.width, 320);
    panel.style.width = width + 'px';
    panel.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) + 'px';
    panel.style.top = (rect.bottom + 6) + 'px';

    // 阻止点击面板时输入框失焦（这是老版本「点了没反应」的根因）
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('click', (e) => this.onClick(e));

    if (!q) {
      // 历史是本地数据，先同步渲染，保证面板零延迟出现
      const history = searchGetHistory();
      let html = '<div class="sk-head"><span>搜索历史</span>' + (history.length ? '<button class="sk-clear" data-act="clear-history">清空</button>' : '') + '</div>';
      if (history.length) {
        html += '<div class="sk-chips">' + history.slice(0, 8).map(h =>
          '<button class="sk-chip" data-pick="' + escapeText(h) + '">' + escapeText(h) + '<i data-del="' + escapeText(h) + '" title="删除">×</i></button>'
        ).join('') + '</div>';
      } else {
        html += '<div class="sk-empty">还没有搜索记录</div>';
      }
      html += '<div class="sk-head"><span>其他人在搜</span></div>';
      html += '<div id="sk-other-box"><div class="sk-skeleton"><span></span><span></span><span></span></div></div>';
      panel.innerHTML = html;
      this.items = [...panel.querySelectorAll('[data-pick]')];

      // 「其他人在搜」需要网络，异步补上，不阻塞面板
      const other = await loadOtherSearching();
      if (this.panel !== panel) return;
      const box = panel.querySelector('#sk-other-box');
      if (box) {
        box.innerHTML = other.slice(0, 6).map((t, i) =>
          '<button class="sk-item" data-pick="' + escapeText(t.text) + '">' +
            '<span class="sk-rank ' + (i < 3 ? 'hot' : '') + '">' + (i + 1) + '</span>' +
            '<span class="sk-label">' + escapeText(t.text) + '</span>' +
            (t.kind === 'people' && t.hits ? '<span class="sk-sub">' + t.hits + ' 次</span>' : '<span class="sk-sub">热搜</span>') +
          '</button>'
        ).join('');
        this.items = [...panel.querySelectorAll('[data-pick]')];
      }
      return;
    }

    // 有关键词：本地联想立即出，用户联想异步补
    const local = searchLocalSuggestions(q, 6);
    let html = '<div class="sk-list">';
    if (local.length) {
      html += local.map(it => {
        const icon = it.type === 'char' ? '👤' : it.type === 'tag' ? '#' : '📝';
        const right = it.type === 'char' ? '<span class="sk-sub">角色</span>' : it.type === 'tag' ? '<span class="sk-sub">标签</span>' : '<span class="sk-sub">帖子</span>';
        return '<button class="sk-item" data-pick="' + escapeText(it.value) + '">' +
          '<span class="sk-ico">' + icon + '</span>' +
          '<span class="sk-label">' + searchHighlight(it.label, q) + '</span>' + right +
        '</button>';
      }).join('');
    }
    html += '<button class="sk-item sk-action" data-pick="' + escapeText(q) + '">' +
      '<span class="sk-ico">🔍</span><span class="sk-label">在 TALK 中搜索 “' + escapeText(q) + '”</span>' +
    '</button>';
    html += '</div>';
    panel.innerHTML = html;
    this.items = [...panel.querySelectorAll('[data-pick]')];

    const users = await searchUserSuggestions(q);
    if (!users.length || this.panel !== panel) return;
    const box = document.createElement('div');
    box.className = 'sk-list sk-users';
    box.innerHTML = '<div class="sk-head"><span>旅者</span></div>' + users.map(u =>
      '<button class="sk-item" data-pick="' + escapeText(u.label) + '">' +
        '<span class="sk-ico">🧑</span>' +
        '<span class="sk-label">' + searchHighlight(u.label, q) + '</span>' +
        '<span class="sk-sub">' + escapeText(u.sub || '') + '</span>' +
      '</button>'
    ).join('');
    panel.appendChild(box);
    this.items = [...panel.querySelectorAll('[data-pick]')];
  },

  onClick(e) {
    const del = e.target.closest('[data-del]');
    if (del) {
      e.stopPropagation();
      searchForget(del.getAttribute('data-del'));
      this.open();
      return;
    }
    const act = e.target.closest('[data-act]');
    if (act && act.getAttribute('data-act') === 'clear-history') {
      searchClearHistory();
      this.open();
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (!pick) return;
    const value = pick.getAttribute('data-pick');
    this.close();
    this.opts && this.opts.onPick ? this.opts.onPick(value) : (location.href = 'search.html?q=' + encodeURIComponent(value));
  },

  onKey(e) {
    if (!this.panel) {
      if (e.key === 'ArrowDown') { e.preventDefault(); this.open(); }
      return;
    }
    if (e.key === 'Escape') { this.close(); this.input.blur(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.items.length) return;
      this.active = e.key === 'ArrowDown'
        ? (this.active + 1) % this.items.length
        : (this.active - 1 + this.items.length) % this.items.length;
      this.items.forEach((el, i) => el.classList.toggle('active', i === this.active));
      this.items[this.active].scrollIntoView({ block: 'nearest' });
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = this.input.value.trim();
      if (this.active >= 0 && this.items[this.active]) {
        const value = this.items[this.active].getAttribute('data-pick');
        this.close();
        this.opts && this.opts.onPick ? this.opts.onPick(value) : (location.href = 'search.html?q=' + encodeURIComponent(value));
      } else if (q) {
        this.close();
        this.opts && this.opts.onPick ? this.opts.onPick(q) : (location.href = 'search.html?q=' + encodeURIComponent(q));
      }
    }
  }
};

// 顶栏搜索框（全站）
function bindSearchBox() {
  document.querySelectorAll('.search-box input').forEach(input => {
    input.placeholder = '搜索角色、标签、帖子…';
    SearchDropdown.attach(input, {
      onPick: (value) => {
        searchRemember(value);
        location.href = 'search.html?q=' + encodeURIComponent(value);
      }
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = input.value.trim();
        if (!q) return;
        searchRemember(q);
      }
    });
  });
}

// ===== 搜索页 =====
async function initSearch() {
  await checkUser();
  if (currentProfile && currentProfile.is_banned) return;
  await loadData();
  await loadPostStats();
  await loadHotsearch();
  await loadForumData();

  const root = $('#search-app');
  if (!root) return;
  const q = (new URLSearchParams(location.search).get('q') || '').trim();

  window.executeSearch = (keyword) => {
    const term = String(keyword == null ? '' : keyword).trim();
    if (!term) return;
    searchRemember(term);
    location.href = 'search.html?q=' + encodeURIComponent(term);
  };

  root.innerHTML = `
    <div class="search-page-header">
      <button class="search-back" onclick="history.back()" aria-label="返回">←</button>
      <div class="search-field">
        <svg viewBox="0 0 24 24" class="search-field-icon" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input type="text" id="main-search-input" value="${escapeText(q)}" placeholder="搜索角色、标签、帖子…" autocomplete="off">
        <button class="search-field-clear" id="search-clear" style="display:${q ? 'flex' : 'none'};">×</button>
      </div>
      <button class="btn btn-primary search-submit" onclick="executeSearch(document.getElementById('main-search-input').value)">搜索</button>
    </div>
    <div id="search-default-view" class="search-default" style="display:${q ? 'none' : 'block'};">
      <section class="sk-section">
        <div class="search-section-title"><span>其他人在搜</span><span class="sk-hint">实时统计</span></div>
        <div id="other-searching" class="sk-people"></div>
      </section>
      <section class="sk-section">
        <div class="search-section-title"><span>搜索历史</span>
          <button class="sk-link" id="clear-history-btn">清空</button>
        </div>
        <div id="history-grid" class="sk-chips sk-chips-lg"></div>
      </section>
      <section class="sk-section">
        <div class="search-section-title"><span>搜索发现</span></div>
        <div id="discover-grid" class="sk-chips sk-chips-lg"></div>
      </section>
    </div>
    <div id="search-results-container" class="search-results" style="display:${q ? 'block' : 'none'};"></div>
  `;

  const input = document.getElementById('main-search-input');
  const clearBtn = document.getElementById('search-clear');

  if (input) {
    SearchDropdown.attach(input, { onPick: (v) => { searchRemember(v); location.href = 'search.html?q=' + encodeURIComponent(v); } });
    input.addEventListener('input', () => { if (clearBtn) clearBtn.style.display = input.value ? 'flex' : 'none'; });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      if (!input) return;
      input.value = '';
      clearBtn.style.display = 'none';
      input.focus();
    });
  }

  const renderHistory = () => {
    const box = document.getElementById('history-grid');
    if (!box) return;
    const history = searchGetHistory();
    box.innerHTML = history.length
      ? history.map(h => `<button class="sk-chip" data-h="${escapeText(h)}">${escapeText(h)}<i data-del="${escapeText(h)}">×</i></button>`).join('')
      : '<span class="sk-empty">暂无搜索历史</span>';
  };

  const historyBox = document.getElementById('history-grid');
  if (historyBox) {
    historyBox.addEventListener('mousedown', (e) => e.preventDefault());
    historyBox.addEventListener('click', (e) => {
      const del = e.target.closest('[data-del]');
      if (del) { e.stopPropagation(); searchForget(del.getAttribute('data-del')); renderHistory(); return; }
      const chip = e.target.closest('[data-h]');
      if (chip) window.executeSearch(chip.getAttribute('data-h'));
    });
  }

  const clearHistoryBtn = document.getElementById('clear-history-btn');
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', () => { searchClearHistory(); renderHistory(); });
  }

  const otherBox = document.getElementById('other-searching');
  if (otherBox) {
    otherBox.addEventListener('mousedown', (e) => e.preventDefault());
    otherBox.addEventListener('click', (e) => {
      const item = e.target.closest('[data-h]');
      if (item) window.executeSearch(item.getAttribute('data-h'));
    });
  }

  // 搜索发现：角色名 + 高频标签
  const discoverBox = document.getElementById('discover-grid');
  if (discoverBox) {
    const chars = Object.values(CHARACTERS).slice(0, 6).map(c => c.name);
    const tagCount = {};
    [...POSTS, ...FORUM_POSTS].forEach(p => (p.tags || []).forEach(t => tagCount[t] = (tagCount[t] || 0) + 1));
    const topTags = Object.keys(tagCount).sort((a, b) => tagCount[b] - tagCount[a]).slice(0, 6);
    const discover = [...new Set([...topTags, ...chars])].slice(0, 10);
    discoverBox.addEventListener('mousedown', (e) => e.preventDefault());
    discoverBox.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-h]');
      if (chip) window.executeSearch(chip.getAttribute('data-h'));
    });
    discoverBox.innerHTML = discover.map(d => `<button class="sk-chip" data-h="${escapeText(d)}">${escapeText(d)}</button>`).join('');
  }

  if (!q) {
    renderHistory();
    const other = await loadOtherSearching();
    if (otherBox) {
      otherBox.innerHTML = other.map((t, i) => `
        <button class="sk-people-item" data-h="${escapeText(t.text)}">
          <span class="sk-rank ${i < 3 ? 'hot' : ''}">${i + 1}</span>
          <span class="sk-people-text">${escapeText(t.text)}</span>
          ${t.kind === 'people' && t.hits ? `<span class="sk-sub">${t.hits} 次</span>` : (i < 3 ? '<span class="sk-badge">热</span>' : '')}
        </button>`).join('');
    }
    return;
  }

  // ---- 结果 ----
  const container = document.getElementById('search-results-container');
  const lower = q.toLowerCase();
  const allPosts = [...POSTS, ...FORUM_POSTS];
  const matchedChars = Object.values(CHARACTERS).filter(c =>
    (c.name && c.name.toLowerCase().includes(lower)) || (c.handle && c.handle.toLowerCase().includes(lower)));
  const matchedPosts = allPosts.filter(p => p.content && String(p.content).toLowerCase().includes(lower));
  const matchedTags = [...new Set(allPosts.flatMap(p => p.tags || []))].filter(t => String(t).toLowerCase().includes(lower));
  const matchedUsers = await searchUserSuggestions(q).then(list => list.filter(u => u.type === 'user'));

  const total = matchedChars.length + matchedPosts.length + matchedTags.length + matchedUsers.length;
  if (!total) {
    container.innerHTML = `
      <div class="empty">
        <div class="empty-emoji">🧹</div>
        没有找到「${escapeText(q)}」相关的内容<br>
        <span class="sk-hint">换个关键词，或试试上面的热搜</span>
      </div>`;
    return;
  }

  let html = `<div class="search-summary">找到 <b>${total}</b> 条与「${escapeText(q)}」相关的结果</div>`;

  if (matchedUsers.length) {
    html += `<section class="sk-section"><div class="search-section-title"><span>旅者</span><span class="sk-hint">${matchedUsers.length}</span></div>
      <div class="search-user-list">` + matchedUsers.map(u => `
        <a class="search-user-item" href="user.html?id=${encodeURIComponent(u.id)}">
          <span class="avatar sm">${escapeText((u.label || '?').slice(0, 1))}</span>
          <span class="search-user-name">${searchHighlight(u.label, q)}</span>
          <span class="sk-sub">查看主页</span>
        </a>`).join('') + `</div></section>`;
  }

  if (matchedChars.length) {
    html += `<section class="sk-section"><div class="search-section-title"><span>角色</span><span class="sk-hint">${matchedChars.length}</span></div>
      <div class="search-user-list">` + matchedChars.map(c => `
        <a class="search-user-item" href="character.html?handle=${encodeURIComponent(c.handle)}">
          ${avatarHTML(c, 36)}
          <span class="search-user-name">${searchHighlight(c.name, q)}</span>
          <span class="sk-sub">@${escapeText(c.handle)}</span>
        </a>`).join('') + `</div></section>`;
  }

  if (matchedTags.length) {
    html += `<section class="sk-section"><div class="search-section-title"><span>标签</span><span class="sk-hint">${matchedTags.length}</span></div>
      <div class="sk-chips sk-chips-lg">` + matchedTags.map(t =>
        `<button class="sk-chip" data-h="${escapeText(t)}">#${searchHighlight(t, q)}</button>`).join('') + `</div></section>`;
  }

  if (matchedPosts.length) {
    html += `<section class="sk-section"><div class="search-section-title"><span>帖子</span><span class="sk-hint">${matchedPosts.length}</span></div>
      <div id="search-post-list" class="search-post-list"></div></section>`;
  }

  container.innerHTML = html;

  const chipBox = container.querySelector('.sk-chips');
  if (chipBox) {
    chipBox.addEventListener('mousedown', (e) => e.preventDefault());
    chipBox.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-h]');
      if (chip) window.executeSearch(chip.getAttribute('data-h'));
    });
  }

  const postList = document.getElementById('search-post-list');
  if (postList) {
    postList.innerHTML = (await Promise.all(matchedPosts.map(p => renderPostCard(p)))).join('');
  }
}
function escapeText(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// ===== 18. 敏感词过滤 =====
let sensitiveWords = [];
let sensitiveLoaded = false;

async function loadSensitiveWords() {
  if (sensitiveLoaded) return;
  const files = ['广告.txt', '政治类.txt', '色情类.txt', '涉枪涉爆违法信息关键词.txt'];
  const words = [];
  for (const file of files) {
    try {
      const res = await fetch('words/' + encodeURIComponent(file));
      if (!res.ok) { console.warn('词库加载失败：' + file); continue; }
      const text = await res.text();
      text.split(/[,\n]/).forEach(w => {
        const t = w.trim();
        if (t && t.length >= 2) words.push(t);
      });
    } catch (e) {
      console.warn('词库文件读取失败：' + file, e);
    }
  }
  sensitiveWords = words;
  sensitiveLoaded = true;
  console.log('敏感词库加载完成，共 ' + words.length + ' 条');
}

async function containsSensitiveWord(text) {
  await loadSensitiveWords();
  if (!sensitiveWords.length) return false;
  const lower = text.toLowerCase();
  for (const w of sensitiveWords) {
    if (lower.includes(w.toLowerCase())) return true;
  }
  return false;
}

// ===== 外链检测 =====
function containsLink(text) {
  if (!text) return false;
  const lower = text.toLowerCase();
  if (/https?:\/\//.test(lower)) return true;
  if (/www\./.test(lower)) return true;
  if (/\.(com|cn|net|org|io|me|xyz|top|cc|tv|info|biz|app|dev|co|gov|edu)(\b|\/|:|$)/.test(lower)) return true;
  if (/h[\s\-_.]*x[\s\-_.]*x[\s\-_.]*p/i.test(text)) return true;
  if (/w[\s\-_.]*w[\s\-_.]*w[\s\-_.]*\./i.test(text)) return true;
  if (/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(text)) return true;
  return false;
}

// ===== 19. 举报功能 =====
function openReportModal(targetType, targetId) {
  if (!currentUser) return showToast('请先登录');
  if (currentProfile && currentProfile.is_banned) return showToast('你已被放逐，无法互动');
  if (document.getElementById('report-modal')) document.getElementById('report-modal').remove();

  const modal = document.createElement('div');
  modal.id = 'report-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);z-index:2000;display:flex;align-items:center;justify-content:center;';
  modal.innerHTML = `
    <div style="background:#fff;padding:24px;border-radius:12px;width:90%;max-width:400px;">
      <h3 style="margin-bottom:14px;color:var(--primary-dark);">举报内容</h3>
      <div style="font-size:13px;color:var(--muted);margin-bottom:12px;">请选择举报原因：</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <label style="font-size:14px;"><input type="radio" name="report-reason" value="广告、外链、诈骗"> 广告、外链、诈骗</label>
        <label style="font-size:14px;"><input type="radio" name="report-reason" value="辱骂、人身攻击"> 辱骂、人身攻击</label>
        <label style="font-size:14px;"><input type="radio" name="report-reason" value="歧视"> 歧视</label>
        <label style="font-size:14px;"><input type="radio" name="report-reason" value="恶意剧透"> 恶意剧透</label>
        <label style="font-size:14px;"><input type="radio" name="report-reason" value="刷屏、重复内容"> 刷屏、重复内容</label>
        <label style="font-size:14px;"><input type="radio" name="report-reason" value="其他"> 其他</label>
      </div>
      <div style="display:flex;gap:8px;margin-top:20px;">
        <button class="btn btn-primary" onclick="submitReport('${targetType}', '${targetId}')" style="flex:1;">提交举报</button>
        <button class="btn" onclick="closeReportModal()" style="flex:1;">取消</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function closeReportModal() {
  const m = document.getElementById('report-modal');
  if (m) m.remove();
}

async function submitReport(targetType, targetId) {
  if (!currentUser) return showToast('请先登录');
  const selected = document.querySelector('input[name="report-reason"]:checked');
  if (!selected) return showToast('请选择举报原因');

  const { data: existing } = await db.from('reports')
    .select('id').eq('reporter_id', currentUser.id)
    .eq('target_type', targetType).eq('target_id', targetId).limit(1);
  if (existing && existing.length) {
    closeReportModal();
    return showToast('你已经举报过这条内容');
  }

  const { error } = await db.from('reports').insert({
    reporter_id: currentUser.id,
    target_type: targetType,
    target_id: targetId,
    reason: selected.value
  });
  if (error) return showToast('举报失败：' + error.message);
  closeReportModal();
  showToast('举报已提交，管理员会尽快处理');
}

// ===== 20. 管理后台 =====
const ADMIN_EMAILS = ['wuumii@outlook.com'];

// 管理身份：优先用数据库里的 role（服务端判定），邮箱白名单只作为迁移期兜底
function isAdmin() {
  if (!currentUser) return false;
  const role = (currentProfile && currentProfile.role) || (currentUser.app_metadata && currentUser.app_metadata.role);
  if (role === 'admin') return true;
  return ADMIN_EMAILS.map(e => e.toLowerCase()).includes(String(currentUser.email || '').toLowerCase());
}

// 管理写操作统一入口：控制台里直接调用函数也会被拦住（真正的边界仍靠 RLS）
function requireAdmin() {
  if (!isAdmin()) {
    showToast('无权执行该操作');
    return false;
  }
  return true;
}

async function initAdmin() {
  await checkUser();
  const root = $('#admin-app');
  if (!currentUser) {
    root.innerHTML = '<div class="empty">请先登录</div>';
    return;
  }
  if (!isAdmin()) {
    root.innerHTML = '<div class="empty">无权访问</div>';
    return;
  }

  const { data: reports, error } = await db.from('reports').select('*').eq('status', 'pending').order('created_at', { ascending: false });
  if (error) { root.innerHTML = '<div class="empty">加载失败：' + error.message + '</div>'; return; }

  if (!reports || !reports.length) {
    root.innerHTML = `
      <div class="card" style="background:var(--primary-light);border-color:var(--primary);">
        <h3>管理后台</h3>
        <p style="margin-top:8px;font-size:13px;color:var(--text-muted);">当前没有待处理举报。</p>
      </div>
    `;
    return;
  }

  const commentIds = reports.filter(r => r.target_type === 'comment').map(r => r.target_id);
  const { data: comments } = await db.from('comments').select('id, content, post_id, user_id, status').in('id', commentIds);
  const commentMap = {};
  (comments || []).forEach(c => { commentMap[c.id] = c; });

  root.innerHTML = `
    <div class="card" style="background:var(--primary-light);border-color:var(--primary);">
      <h3>管理后台</h3>
      <p style="margin-top:8px;font-size:13px;color:var(--text-muted);">待处理举报：${reports.length} 条</p>
    </div>
    ${reports.map(r => {
      const c = commentMap[r.target_id];
      const commentText = c ? esc(c.content) : '（评论不存在或已被删除）';
      const commentStatus = c ? c.status : 'unknown';
      const time = new Date(r.created_at).toLocaleString('zh-CN');
      return `
        <div class="card" style="border-color:#f5c2c7;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;color:var(--muted);margin-bottom:6px;">
                举报原因：<b>${esc(r.reason)}</b> · ${esc(time)}
              </div>
              <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">被举报内容：</div>
              <div style="background:var(--bg);padding:10px;border-radius:6px;font-size:14px;word-break:break-word;">${commentText}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:6px;">
                帖子 ID：${esc(c ? c.post_id : '未知')} · 当前状态：${esc(commentStatus)}
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;flex-shrink:0;">
              ${c && commentStatus === 'visible'
                ? `<button class="btn" style="border-color:#dc3545;color:#dc3545;" onclick="adminHideComment('${r.id}', '${c.id}')">隐藏评论</button>`
                : '<span style="font-size:12px;color:var(--muted);">评论已隐藏</span>'}
              <button class="btn" onclick="adminIgnoreReport('${r.id}')">忽略举报</button>
            </div>
          </div>
        </div>
      `;
    }).join('')}
  `;
}

async function adminHideComment(reportId, commentId) {
  if (!requireAdmin()) return;
  const ok = confirm('确定隐藏这条评论吗？隐藏后用户将看不到它。');
  if (!ok) return;

  const { error: e1 } = await db.from('comments').update({ status: 'hidden' }).eq('id', commentId);
  if (e1) return showToast('隐藏评论失败：' + e1.message);

  const { error: e2 } = await db.from('reports').update({ status: 'handled' }).eq('id', reportId);
  if (e2) return showToast('更新举报状态失败：' + e2.message);

  showToast('评论已隐藏');
  await initAdmin();
}

async function adminIgnoreReport(reportId) {
  if (!requireAdmin()) return;
  const ok = confirm('确定忽略这条举报吗？');
  if (!ok) return;
  await db.from('reports').update({ status: 'rejected' }).eq('id', reportId);
  showToast('举报已忽略');
  await initAdmin();
}

// ===== 21. 密码重置 =====
async function handleForgotPassword() {
  const email = document.getElementById('auth-email').value;
  if (!email) return showToast('请先在邮箱栏填写你的注册邮箱');

  const last = localStorage.getItem('lastResetRequest');
  if (last) {
    const diff = Date.now() - parseInt(last);
    if (diff < 24 * 3600 * 1000) {
      const hours = Math.ceil((24 * 3600 * 1000 - diff) / 3600000);
      return showToast('同一邮箱 24 小时内只能申请一次，请 ' + hours + ' 小时后再试');
    }
  }

  const redirectTo = location.origin + location.pathname.replace(/[^/]*$/, '') + 'reset-password.html';
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) return showToast('发送失败：' + error.message);

  localStorage.setItem('lastResetRequest', Date.now().toString());
  closeAuthModal();
  showToast('重置邮件已发送，请查收邮箱');
  alert('已向 ' + email + ' 发送重置链接。\n\n请打开邮件里的链接，会跳转回本网站设置新密钥。\n如果 10 分钟没收到，请检查垃圾邮件。');
}

async function initResetPassword() {
  await checkUser();

  const root = $('#reset-app');

  root.innerHTML = `
    <div class="card" style="max-width:480px;margin:40px auto;">
      <h3>重置密钥</h3>
      <p style="font-size:13px;color:var(--muted);margin-top:8px;line-height:1.8;">
        输入你的新密钥（密码）。<br>
        重置成功后，你就可以用新密钥回到 TALK。
      </p>
      <input id="reset-pwd-1" type="password" placeholder="新密钥（至少6位）" style="width:100%;padding:10px;margin-top:16px;border:1px solid var(--border);border-radius:8px;">
      <input id="reset-pwd-2" type="password" placeholder="再次输入新密钥" style="width:100%;padding:10px;margin-top:10px;border:1px solid var(--border);border-radius:8px;">
      <button class="btn btn-primary" onclick="submitNewPassword()" style="width:100%;margin-top:16px;">确认重置</button>
      <p style="font-size:12px;color:var(--muted);margin-top:16px;line-height:1.7;">
        如果这个页面没有反应，说明重置链接已失效。<br>
        请回到登录页重新点击"钥匙丢失？"。
      </p>
    </div>
  `;
}

async function submitNewPassword() {
  const p1 = document.getElementById('reset-pwd-1').value;
  const p2 = document.getElementById('reset-pwd-2').value;
  if (!p1 || p1.length < 6) return showToast('新密钥至少 6 位');
  if (p1 !== p2) return showToast('两次输入不一致');

  const { error } = await db.auth.updateUser({ password: p1 });
  if (error) return showToast('重置失败：' + error.message);

  showToast('门已经打开了，欢迎回到基塔世界，旅者。');
  setTimeout(() => { location.href = 'index.html'; }, 1800);
}

// ===== 22. 旅者档案（看别人的主页） =====
async function initUserProfileView() {
  await checkUser();
  await loadData();
  await loadPostStats();
  const root = $('#user-profile-view');
  const userId = new URLSearchParams(location.search).get('id');

  if (!userId) {
    root.innerHTML = '<div class="empty">没有指定旅者</div>';
    return;
  }

  if (currentUser && currentUser.id === userId) {
    location.href = 'profile.html';
    return;
  }

  const { data: profile, error } = await db.from('profiles').select('*').eq('id', userId).single();
  if (error || !profile) {
    root.innerHTML = '<div class="empty">找不到这位旅者</div>';
    return;
  }

  const registeredAt = profile.created_at || new Date().toISOString();
  const joinedDays = Math.max(0, Math.floor((Date.now() - new Date(registeredAt).getTime()) / 86400000));
  const username = profile.username || '匿名旅者';
  const faction = profile.faction || '人类';
  const title = factionTitle(faction);

  const bannerUrl = safeUrl(profile.banner_url);
  const bannerStyle = bannerUrl
    ? 'background-image:url("' + escAttr(bannerUrl) + '");background-position:center;background-size:cover;background-repeat:no-repeat;'
    : 'background:linear-gradient(135deg, var(--primary) 0%, var(--primary-light) 100%);';

  root.innerHTML = `
    <div class="card" style="padding:0;overflow:hidden;">
      <div style="height:140px;${bannerStyle}"></div>
      <div style="padding:0 20px 20px;">
        <div style="margin-top:-40px;display:flex;align-items:flex-end;gap:16px;">
          <div style="border:4px solid #fff;border-radius:50%;background:#fff;">${userAvatarHTML(profile, 88)}</div>
          <div style="padding-bottom:8px;">
            <div style="font-size:20px;font-weight:800;">${esc(username)}</div>
            <div style="font-size:13px;color:var(--muted);margin-top:4px;">
              <span style="display:inline-flex;align-items:center;gap:4px;background:var(--primary-light);color:var(--primary-dark);padding:2px 10px;border-radius:999px;font-weight:600;font-size:12px;">
                ${factionIcon(faction)} ${profile.route ? profile.route + ' · ' : ''}${faction} · ${title}
              </span>
            </div>
          </div>
        </div>
        <div style="margin-top:14px;font-size:14px;line-height:1.7;white-space:pre-wrap;word-break:break-word;">
          ${profile.bio ? esc(profile.bio) : '<span style="color:var(--muted);">这位旅者没有留下介绍</span>'}
        </div>
        <div style="margin-top:12px;font-size:13px;color:var(--muted);display:flex;gap:20px;flex-wrap:wrap;">
          <span>📅 降临这个世界第 <b style="color:var(--primary-dark);">${joinedDays}</b> 天</span>
          ${profile.location ? `<span>📍 ${esc(profile.location)}</span>` : ''}
        </div>
      </div>
    </div>

    <div class="profile-tabs" id="user-profile-tabs">
      <button class="active" data-tab="comments">公开评论</button>
      <button data-tab="likes">公开点赞</button>
    </div>
    <div id="user-profile-tab-content"></div>
  `;

  const renderUserProfileTab = async (tab) => {
    const container = $('#user-profile-tab-content');
    container.innerHTML = '<div class="empty">加载中...</div>';

    if (tab === 'comments') {
      const { data: cmData } = await db.from('comments').select('content, post_id, created_at').eq('user_id', userId).eq('status', 'visible').order('created_at', { ascending: false }).limit(50);
      if (!cmData || !cmData.length) return container.innerHTML = '<div class="empty">这位旅者还没有发过评论</div>';
      container.innerHTML = cmData.map(c => {
        const post = POSTS.find(p => p.id === c.post_id);
        const postTitle = post ? post.content.slice(0, 30) + '...' : '（帖子已删除）';
        return `<div class="card" style="margin-bottom:10px;">
          <div style="font-size:13px;color:var(--muted);margin-bottom:6px;">评论了帖子：${postTitle}</div>
          <div style="font-size:14px;background:var(--bg);padding:8px;border-radius:8px;">${c.content.replace(/</g,'&lt;')}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:6px;">${new Date(c.created_at).toLocaleString('zh-CN')}</div>
        </div>`;
      }).join('');
    } else if (tab === 'likes') {
      const { data: likeData } = await db.from('likes').select('post_id').eq('user_id', userId);
      const ids = (likeData || []).map(l => l.post_id);
      const likedPosts = POSTS.filter(p => ids.includes(p.id));
      if (!likedPosts.length) return container.innerHTML = '<div class="empty">这位旅者还没有点赞过帖子</div>';
      container.innerHTML = likedPosts.map(p => renderPostCard(p)).join('');
    }
  };

  renderUserProfileTab('comments');

  $$('#user-profile-tabs button').forEach(b => {
    b.addEventListener('click', async () => {
      $$('#user-profile-tabs button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      await renderUserProfileTab(b.dataset.tab);
    });
  });
}

// ===== 自动注入加载提示 =====
// ===== 全站初始化 =====
document.addEventListener('DOMContentLoaded', () => {
  // 1. 搜索框：历史 / 其他人在搜 / 实时联想（见 search 区块）
  bindSearchBox();

  // 2. 手机端补上顶栏（LOGO、推荐/关注、搜索入口）
  //    之前 injectMobileTopbar() 只有定义没有调用，导致手机端没有任何头部
  injectMobileTopbar();

  // 2.1 正文图片点击放大（代替原来的内联 onclick，避免 URL 拼进 JS）
  document.addEventListener('click', (e) => {
    const img = e.target.closest('img[data-img]');
    if (!img) return;
    e.preventDefault();
    openImageViewer([img.getAttribute('data-img')], 0);
  });

  // 3. 历史遗留的 🔍 文本替换成线性图标
  const searchSVG = `<svg viewBox="0 0 24 24" class="search-icon-svg" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`;
  document.querySelectorAll('a, span, button').forEach(el => {
    if (el.innerText && el.innerText.trim() === '🔍') {
      el.innerHTML = searchSVG;
      el.style.display = 'inline-flex';
      el.style.alignItems = 'center';
    }
    if (el.classList.contains('search-icon')) {
      el.innerHTML = searchSVG;
    }
  });
});

// ===== 注入手机版底部导航 =====
function injectMobileNav() {
  if (window.innerWidth > 768) return; // 👈 绝对保护电脑端
  if (document.getElementById('mobile-nav')) return;
  
  const nav = document.createElement('nav');
  nav.id = 'mobile-nav';
  nav.className = 'mobile-bottom-nav';
  
  const unread = _unreadCache.count || 0;
  const path = location.pathname.split('/').pop() || 'index.html';
  
  // 极简线条 SVG 图标
  const iconHome = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`;
  const iconForum = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`;
  const iconDiscover = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>`;
  const iconNotice = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`;
  const iconMsg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>`;
  const iconMe = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;

  nav.innerHTML = `
    <a href="index.html" class="${path === 'index.html' ? 'active' : ''}"><span class="nav-icon">${iconHome}</span>首页</a>
    <a href="forum.html" class="${path === 'forum.html' ? 'active' : ''}"><span class="nav-icon">${iconForum}</span>论坛</a>
    <a href="discover.html" class="${path === 'discover.html' ? 'active' : ''}"><span class="nav-icon">${iconDiscover}</span>发现</a>
    <a href="notifications.html" class="${path === 'notifications.html' ? 'active' : ''}"><span class="nav-icon">${iconNotice}</span>通知
      ${unread > 0 ? `<span class="badge" id="mobile-unread-badge" style="display:block;">${unread}</span>` : `<span class="badge" id="mobile-unread-badge" style="display:none;">0</span>`}
    </a>
    <a href="message.html" class="${path === 'message.html' ? 'active' : ''}"><span class="nav-icon">${iconMsg}</span>私信</a>
    <a href="profile.html" class="${path === 'profile.html' ? 'active' : ''}"><span class="nav-icon">${iconMe}</span>我的</a>
  `;
  document.body.appendChild(nav);
}

// ===== 手机端极简顶栏替换 =====
function renderMobileTopbar() {
  if (window.innerWidth > 768) return;
  const topbarInner = document.querySelector('.topbar-inner');
  if (!topbarInner) return;
  
  const path = location.pathname.split('/').pop() || 'index.html';
  
  if (path === 'index.html') {
    topbarInner.innerHTML = `
      <a href="index.html" class="logo logo-mobile">TALK</a>
      <div style="display:flex; gap:20px; margin-left:20px; font-size:16px;">
        <span style="font-weight:bold; color:var(--text);">推荐</span>
        <span style="color:var(--muted);">关注</span>
      </div>
      <a href="search.html" style="margin-left:auto; font-size:20px; text-decoration:none;">🔍</a>
    `;
  } else if (path === 'forum.html') {
    topbarInner.innerHTML = `
      <a href="index.html" class="logo logo-mobile">TALK</a>
      <div style="margin-left:20px; font-size:16px; font-weight:bold;">论坛</div>
      <a href="search.html" style="margin-left:auto; font-size:20px; text-decoration:none;">🔍</a>
    `;
  } else {
    topbarInner.innerHTML = `
      <a href="index.html" class="logo logo-mobile">TALK</a>
      <a href="search.html" style="margin-left:auto; font-size:20px; text-decoration:none;">🔍</a>
    `;
  }
}

// ===== 生成手机端专属顶栏 =====
function injectMobileTopbar() {
  if (window.innerWidth > 768) return;
  if (document.getElementById('mobile-topbar')) return; // 防止重复生成
  
  const isIndex = location.pathname.split('/').pop() === 'index.html' || location.pathname === '/' || location.pathname.endsWith('/talk/');
  
  const topbar = document.createElement('div');
  topbar.id = 'mobile-topbar';
  
  if (isIndex) {
    topbar.innerHTML = `
      <a href="index.html" class="logo logo-mobile">TALK</a>
      <div class="mobile-tabs">
        <span id="tab-recommend" class="active" onclick="switchHomeTab('recommend')">推荐</span>
        <span id="tab-following" onclick="switchHomeTab('following')">关注</span>
      </div>
      <a href="search.html" style="font-size:20px; text-decoration:none; color:var(--text);">🔍</a>
    `;
  } else {
    topbar.innerHTML = `
      <a href="index.html" class="logo logo-mobile">TALK</a>
      <div style="font-size:16px; font-weight:600; color:var(--text);">${document.title.split(' · ')[0] || '页面'}</div>
      <a href="search.html" style="font-size:20px; text-decoration:none; color:var(--text);">🔍</a>
    `;
  }
  
  // 插入到 body 的最前面
  document.body.insertBefore(topbar, document.body.firstChild);
}

function doMobileSearch() {
  const input = document.getElementById('mobile-search-input');
  if (!input) return;
  const q = input.value.trim();
  if (!q) return;
  location.href = 'search.html?q=' + encodeURIComponent(q);
}

// ===== 阵营介绍弹窗 =====
function showFactionIntro(faction) {
  const cfgFaction = (typeof factionInfo === 'function' && factionInfo(faction)) || {};
  const text = cfgFaction.intro || cfgFaction.desc || FACTION_INTROS[faction] || '暂无介绍。';
  
  if (document.getElementById('faction-intro-modal')) {
    document.getElementById('faction-intro-modal').remove();
  }

  const modal = document.createElement('div');
  modal.id = 'faction-intro-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;backdrop-filter:blur(4px);';
  
  modal.innerHTML = `
    <div style="background:#fff;width:100%;max-width:500px;border-radius:16px;padding:24px;box-sizing:border-box;box-shadow:0 10px 30px rgba(0,0,0,0.2);max-height:85vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;border-bottom:1px solid var(--border);padding-bottom:12px;">
        <h2 style="margin:0;font-size:20px;color:var(--text);display:flex;align-items:center;gap:8px;">
          ${factionIcon(faction)} ${faction} 介绍
        </h2>
        <button onclick="document.getElementById('faction-intro-modal').remove()" style="background:none;border:none;font-size:24px;color:var(--muted);cursor:pointer;line-height:1;">&times;</button>
      </div>
      <div style="font-size:14px;line-height:1.8;color:var(--text);">
        ${text}
      </div>
      <button class="btn btn-primary" onclick="document.getElementById('faction-intro-modal').remove()" style="width:100%;margin-top:24px;border-radius:999px;">我知道了</button>
    </div>
  `;
  
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
  
  document.body.appendChild(modal);
}

// ===== 全局键盘快捷键系统 =====
document.addEventListener('keydown', (e) => {
  const activeEl = document.activeElement;
  const isTyping = activeEl && (
    activeEl.tagName === 'INPUT' || 
    activeEl.tagName === 'TEXTAREA' || 
    activeEl.isContentEditable
  );

  // 1. 如果你正在输入框里打字（评论、私信、搜索等）
  if (isTyping) {
    // 按 Enter 发送（不按 Shift 的情况）
    if (e.key === 'Enter' && !e.shiftKey) {
      // 阻止默认的换行行为
      e.preventDefault(); 
      
      // 寻找附近的发送按钮并点击
      // 如果是评论框（textarea）
      if (activeEl.tagName === 'TEXTAREA') {
        const id = activeEl.id; // 比如 comment-input-2026-xx-xx
        if (id && id.startsWith('comment-input-')) {
          const postId = id.replace('comment-input-', '');
          const btn = document.getElementById(`submit-btn-${postId}`);
          if (btn && !btn.disabled) btn.click();
        } else {
          // 回复框：按钮和输入框现在是兄弟节点，往上找整个回复框
          const box = activeEl.closest('[id^="reply-box-"]');
          const btn = box ? box.querySelector('[data-reply-send]') : null;
          if (btn && !btn.disabled) btn.click();
        }
      } 
      // 如果是私信输入框（input）
      else if (activeEl.tagName === 'INPUT' && activeEl.id === 'message-input') {
        const btn = document.querySelector('button[onclick^="submitMessage"]');
        if (btn && !btn.disabled) btn.click();
      }
      // 如果是顶部的搜索框
      else if (activeEl.closest('.search-box')) {
        const q = activeEl.value.trim();
        if (q) location.href = 'search.html?q=' + encodeURIComponent(q);
      }
    }

    // 按 Esc 退出输入状态
    if (e.key === 'Escape') {
      activeEl.blur();
    }
    return; // 在输入框里时，不触发下面的全局快捷键
  }

  // 2. 如果你没在打字，处于看网页的状态
  switch (e.key) {
    case '/':
      // 按 / 聚焦搜索框
      e.preventDefault();
      const searchInput = document.querySelector('.search-box input');
      if (searchInput) searchInput.focus();
      break;
    case 'h':
    case 'H':
      // 按 H 回首页
      window.location.href = 'index.html';
      break;
    case 'n':
    case 'N':
      // 按 N 去通知中心
      window.location.href = 'notifications.html';
      break;
    case ' ':
      // 按空格翻页
      e.preventDefault(); // 阻止默认的滚动，我们用平滑滚动
      if (e.shiftKey) {
        // Shift + 空格 向上滚
        window.scrollBy({ top: -window.innerHeight * 0.8, behavior: 'smooth' });
      } else {
        // 空格 向下滚
        window.scrollBy({ top: window.innerHeight * 0.8, behavior: 'smooth' });
      }
      break;
  }
});

function esc(str) {
  // 文本与属性上下文都安全：& < > " '
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
// 属性专用别名（语义更清晰，实现同 esc）
function escAttr(str) { return esc(str); }
// 富文本里使用的 URL：只放行 http(s) / 站内相对路径 / data:image
function safeUrl(url) {
  const u = String(url == null ? '' : url).trim();
  if (!u) return '';
  // 明确危险协议：直接丢弃（data: 仅放行图片）
  if (/^(javascript|vbscript|file|blob):/i.test(u)) return '';
  if (/^data:/i.test(u)) return /^data:image\//i.test(u) ? u : '';
  if (/^https?:\/\//i.test(u)) return u;
  if (/^\/\//.test(u)) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';   // 其它未知协议
  return u;                                        // 相对路径（post.html?id=... 等）
}
async function initDiscover() {
  await checkUser();
  await loadData();
  await loadPostStats();
  const root = $('#discover-app');
  if (!root) return;

  // 1. 统计最热标签
  const tagCounts = {};
  POSTS.forEach(p => {
    (p.tags || []).forEach(t => {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    });
  });
  const topTags = Object.entries(tagCounts).sort((a,b) => b[1] - a[1]).slice(0, 6);

  // 2. 取粉丝最多的角色（按基础粉丝+关注数）
  const topChars = Object.values(CHARACTERS).sort((a,b) => (b.baseFollowers || 0) - (a.baseFollowers || 0)).slice(0, 4);

  // 3. 取点赞和评论最高的帖子
  const topPosts = [...POSTS].sort((a,b) => {
    const aStats = POST_STATS[a.id] || { like_count: 0, comment_count: 0 };
    const bStats = POST_STATS[b.id] || { like_count: 0, comment_count: 0 };
    const aScore = aStats.like_count + aStats.comment_count * 2;
    const bScore = bStats.like_count + bStats.comment_count * 2;
    return bScore - aScore;
  }).slice(0, 5);

  root.innerHTML = `
    <div class="card" style="background:var(--primary-light);border-color:var(--primary);">
      <h3>发现 · 广场</h3>
      <p style="margin-top:6px;font-size:13px;color:var(--text-muted);">看看大家都在关注什么</p>
    </div>

    <div class="card">
      <h3>🏆 热门角色</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-top:12px;">
        ${topChars.map(c => `
          <a href="character.html?handle=${c.handle}" style="text-decoration:none;color:inherit;text-align:center;padding:10px;border-radius:8px;background:var(--bg);">
            ${avatarHTML(c, 'large')}
            <div style="font-weight:600;font-size:14px;margin-top:8px;">${esc(c.name)}</div>
            <div style="font-size:12px;color:var(--muted);">${c.baseFollowers} 粉丝</div>
          </a>
        `).join('')}
      </div>
    </div>

    <div class="card">
      <h3>🔥 热门标签</h3>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
        ${topTags.map(([tag, count]) => `
          <a href="search.html?q=${encodeURIComponent(tag)}" style="text-decoration:none;padding:6px 14px;background:var(--primary-light);color:var(--primary-dark);border-radius:999px;font-size:14px;font-weight:600;">
            #${esc(tag)} <span style="font-size:12px;font-weight:400;">(${count})</span>
          </a>
        `).join('')}
      </div>
    </div>

    <div class="card">
      <h3>📈 高赞帖子</h3>
    </div>
    ${(await Promise.all(topPosts.map(p => renderPostCard(p)))).join('')}
  `;
}

// ===== 标签聚合页 =====
async function initTags() {
  await checkUser();
  await loadData();
  await loadPostStats();
  await loadForumData(); // 以防包含论坛帖子

  const root = $('#tags-app');
  const rawTag = new URLSearchParams(location.search).get('tag') || '';

  if (!rawTag || rawTag.length > 30) {
    root.innerHTML = '<div class="empty">没有指定标签</div>';
    return;
  }
  // 标签只允许常规字符，避免把 URL 参数直接当 HTML 渲染
  const tag = rawTag.replace(/[<>"'&\\/]/g, '').trim();
  if (!tag) {
    root.innerHTML = '<div class="empty">标签无效</div>';
    return;
  }

  // 合并主页和论坛帖子，寻找包含该标签的
  const allPosts = [...POSTS, ...FORUM_POSTS];
  const matchedPosts = allPosts.filter(p => (p.tags || []).includes(tag));

  // 按日期排序
  matchedPosts.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  let html = `
    <div class="card">
      <h3>标签：#${esc(tag)}</h3>
      <div style="font-size:13px;color:var(--muted);margin-top:6px;">
        共找到 ${matchedPosts.length} 篇帖子
      </div>
    </div>
  `;

  if (matchedPosts.length) {
    html += matchedPosts.map(p => renderPostCard(p)).join('');
  } else {
    html += '<div class="empty">还没有关于这个标签的帖子</div>';
  }

  root.innerHTML = html;
}

// ===== 投票功能 =====

// 加载页面上的所有投票
async function initAllPolls() {
  const pollBoxes = document.querySelectorAll('.poll-box');
  for (const box of pollBoxes) {
    const postId = box.id.replace('poll-box-', '');
    const post = POSTS.find(p => p.id === postId) || FORUM_POSTS.find(p => p.id === postId);
    if (post && post.poll_data) {
      await renderPollUI(postId, post.poll_data.options);
    }
  }
}

// 渲染投票 UI
async function renderPollUI(postId, options) {
  const box = document.getElementById(`poll-box-${postId}`);
  if (!box) return;

  // 1. 查投票记录
  const { data: votes } = await db.from('post_votes').select('user_id, option_index').eq('post_id', postId);
  
  const totalVotes = (votes || []).length;
  let myVoteIndex = -1;
  if (currentUser && votes) {
    const myVote = votes.find(v => v.user_id === currentUser.id);
    if (myVote) myVoteIndex = myVote.option_index;
  }

  // 2. 统计每个选项的票数
  const counts = options.map((_, i) => (votes || []).filter(v => v.option_index === i).length);

  // 3. 渲染 HTML
  let html = `<div class="poll-title">📊 投票</div>`;

  options.forEach((opt, i) => {
    const count = counts[i];
    const percent = totalVotes === 0 ? 0 : Math.round((count / totalVotes) * 100);
    const isVoted = myVoteIndex !== -1; // 是否已投过票
    const isMyVote = myVoteIndex === i;

    html += `
      <div class="poll-option ${isVoted ? 'voted' : ''} ${isMyVote ? 'my-vote' : ''}" 
           ${!isVoted ? `onclick="submitVote('${postId}', ${i}, ${JSON.stringify(options).replace(/"/g, '&quot;')})"` : ''}>
        ${isVoted ? `<div class="poll-progress" style="width: ${percent}%;"></div>` : ''}
        <div class="poll-text">
          <span>${esc(opt)} ${isMyVote ? '<span class="check">✓</span>' : ''}</span>
          ${isVoted ? `<span style="font-size:13px; color:var(--text-muted);">${count}票 (${percent}%)</span>` : ''}
        </div>
      </div>
    `;
  });

  html += `<div class="poll-total">共 ${totalVotes} 人参与</div>`;
  box.innerHTML = html;
}

// ==========================================
// ===== 核心模块：无限滚动、投票、渲染 =====
// ==========================================

// 分页控制全局变量
let homeCurrentPage = 0;
let homeDisplayPosts = [];
const POSTS_PER_PAGE = 10;

// 1. 数据清洗（加上 poll_data）
function normalizePost(p) {
  return {
    id: p.id,
    character: p.character,
    date: p.date || '',
    tags: p.tags || [],
    location: p.location || '',
    images: p.images || [],
    content: p.content || '',
    postType: p.post_type || 'main',
    faction: p.faction || '',
    event: p.event || '',
    archived: p.archived || false,
    isPinned: p.is_pinned || false,
    poll_data: p.poll_data || null,
    riddle_data: p.riddle_data || null,
    is_riddle: p.is_riddle || false,
    whisper_faction: p.whisper_faction || ''
  };
}

// 2. 帖子卡片渲染（包含投票坑位）
function renderPostCard(post, isDetail = false, showPin = false) {
  const char = CHARACTERS[post.character] || { name: post.character || '未知角色', handle: post.character || 'unknown' };
  
  // 标签：支持点击跳转到标签聚合页
  const tags = (post.tags || []).map(t => `<a href="tags.html?tag=${encodeURIComponent(t)}" class="tag" onclick="event.stopPropagation()">#${esc(t)}</a>`).join('');
  const verified = char.verified ? `<span class="verified">✓ ${esc(char.verified)}</span>` : '';

  let stats = POST_STATS[post.id] || { like_count: 0, comment_count: 0, is_liked: false, is_bookmarked: false };
  const { like_count: likeCount, comment_count: commentCount, is_liked: isLiked, is_bookmarked: isBookmarked } = stats;

  // 👈 判断是否是别人的阵营帖子
  const isOtherFactionPost = post.postType === 'forum' && post.faction && currentProfile && post.faction !== currentProfile.faction;
  
  // 只要满足任何一个只读条件，就拦截操作
  const guard = (call) => (forumReadOnly || isOtherFactionPost) ? `showToast('你不是这个阵营的成员，无法互动')` : call;
  
  // 点击卡片跳转（如果点击的是按钮、链接、或者盲盒，则不跳转）
  const cardClick = isDetail ? '' : `style="cursor:pointer;" onclick="if(event.target.closest('button') || event.target.closest('a') || event.target.closest('.lock-box'))return;location.href='post.html?id=${post.id}'"`;
  
  const shouldCollapse = post.content.length > 150 && !isDetail;

  // ===== 附加功能判断 =====
  const myFaction = currentProfile ? currentProfile.faction : '';
  const isWhisperLocked = post.whisper_faction && post.whisper_faction !== myFaction;
  
  let isRiddleLocked = false;
  let riddleType = '';
  if (post.riddle_data) {
    const isUnlocked = localStorage.getItem(`riddle_${post.id}`) === 'true';
    if (!isUnlocked) {
      isRiddleLocked = true;
      riddleType = post.riddle_data.type;
    }
  }

  // ===== 渲染正文区域 =====
  let bodyHTML = '';
  if (isWhisperLocked) {
    bodyHTML = `
      <div class="lock-box">
        <div style="font-size:28px;margin-bottom:8px;">🚫</div>
        <div style="font-weight:bold;color:var(--muted);">阵营结界</div>
        <div style="font-size:13px;color:var(--muted);margin-top:4px;">这是属于「${post.whisper_faction}」的秘密，无法查看。</div>
      </div>`;
  } else if (isRiddleLocked) {
    bodyHTML = `
      <div class="lock-box riddle-box" id="riddle-lock-${post.id}" onclick="triggerRiddle('${post.id}', '${riddleType}', event)">
        <div style="font-size:28px;margin-bottom:8px;">🔒</div>
        <div style="font-weight:bold;">这段情报被人有意遮掩</div>
        <div style="font-size:13px;color:var(--primary-dark);margin-top:6px;">[点击可能看到些不该看的东西]</div>
      </div>
      <div id="riddle-body-${post.id}" style="display:none;">
        <div class="post-body-wrapper ${shouldCollapse ? 'collapsed' : ''}" id="post-body-${post.id}">
          <div class="post-body">${renderMarkdown(post.content)}</div>
        </div>
        ${shouldCollapse ? `<button class="expand-btn" onclick="togglePostExpand('${post.id}', event)">展开全文</button>` : ''}
      </div>
    `;
  } else {
    bodyHTML = `
      <div class="post-body-wrapper ${shouldCollapse ? 'collapsed' : ''}" id="post-body-${post.id}">
        <div class="post-body">${renderMarkdown(post.content)}</div>
      </div>
      ${shouldCollapse ? `<button class="expand-btn" id="expand-btn-${post.id}" onclick="togglePostExpand('${post.id}', event)">展开全文</button>` : ''}
    `;
  }

  return `
    <article class="post" data-id="${post.id}" ${cardClick}>
      <div class="post-header">
        ${avatarHTML(char)}
        <div class="post-meta">
          <div class="post-name">${char.faction ? factionIcon(char.faction) + ' ' : ''}<a href="character.html?handle=${encodeURIComponent(char.handle)}" onclick="event.stopPropagation()">${esc(char.name)}</a>${verified}${post.event ? `<span class="event-badge">🎉 ${esc(post.event)}</span>` : ''}${(showPin && post.isPinned) ? '<span style="font-size:10px;background:#E76F51;color:#fff;padding:1px 6px;border-radius:4px;margin-left:6px;">📌 置顶</span>' : ''}</div>
          <div class="post-sub">@${esc(char.handle)} · <span title="${escAttr(post.date || '')}">${relativeTime(post.date)}</span>${post.location ? ' · 📍' + esc(post.location) : ''}</div>
        </div>
      </div>
      
      ${bodyHTML}
      
      <!-- 投票坑位 -->
      ${post.poll_data ? `<div class="poll-box" id="poll-box-${post.id}"><div class="empty">加载投票中...</div></div>` : ''}
      
      ${renderPostImages(post.images)}
      <div class="post-tags">${tags}</div>
      
      <div class="post-actions">
        <button class="action ${isLiked ? 'liked' : ''}" ${isOtherFactionPost ? 'style="opacity:0.4; cursor:not-allowed;"' : ''} onclick="${guard(`toggleLike('${post.id}', this)`)}">
          <span class="heart-icon">${HEART_SVG(isLiked)}</span> <span class="like-count">${likeCount}</span>
        </button>
        
        <button class="action" ${isOtherFactionPost ? 'style="opacity:0.4; cursor:not-allowed;"' : ''} onclick="${isOtherFactionPost ? `showToast('你不是这个阵营的成员，无法互动')` : `location.href='post.html?id=${post.id}'`}">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
          <span>${commentCount}</span>
        </button>
        
        <button class="action ${isBookmarked ? 'bookmarked' : ''}" ${isOtherFactionPost ? 'style="opacity:0.4; cursor:not-allowed;"' : ''} onclick="${guard(`toggleBookmark('${post.id}', this)`)}">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
          <span>${isBookmarked ? '已赞同' : '赞同'}</span>
        </button>
        
        <button class="action" onclick="copyPostLink('${post.id}', event)" style="margin-left:auto; padding-right:0;" title="摘抄帖子">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>
        </button>
      </div>
    </article>
  `;
}
// 3. 首页分页渲染（无限滚动）
// 全局变量
let homeObserver = null;

function renderHomePosts() {
  const feed = $('#feed');
  if (!feed) return;

  const start = homeCurrentPage * POSTS_PER_PAGE;
  const end = start + POSTS_PER_PAGE;
  const pagePosts = homeDisplayPosts.slice(start, end);

  if (pagePosts.length === 0) {
    const oldLoader = document.getElementById('home-loader');
    if (oldLoader) oldLoader.remove();
    return;
  }

  const parts = [];
  for (let i = 0; i < pagePosts.length; i++) {
    const globalIndex = start + i;
    parts.push(renderPostCard(pagePosts[i]));
    if ((globalIndex + 1) % 3 === 0) {
      parts.push(renderAdCard());
    }
  }

  const oldLoader = document.getElementById('home-loader');
  if (oldLoader) oldLoader.remove();

  feed.insertAdjacentHTML('beforeend', parts.join(''));
  homeCurrentPage++;

  if (end < homeDisplayPosts.length) {
    feed.insertAdjacentHTML('beforeend', `
      <div id="home-loader" style="text-align: center; padding: 30px; color: var(--muted); font-size: 13px;">
        <div style="display:inline-block; width:24px; height:24px; border:3px solid var(--border); border-top-color:var(--primary); border-radius:50%; animation: spin 1s linear infinite;"></div>
        <div style="margin-top:10px;">上滑加载更多...</div>
      </div>
      <style>@keyframes spin { 100% { transform: rotate(360deg); } }</style>
    `);

    if (homeObserver) homeObserver.disconnect();
    
    homeObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        homeObserver.disconnect(); 
        renderHomePosts(); 
      }
    }, { rootMargin: '200px' }); 

    homeObserver.observe(document.getElementById('home-loader'));
  }

  // 唤醒投票
  initAllPolls();
}

// 4. 投票加载、渲染与提交
async function initAllPolls() {
  const pollBoxes = document.querySelectorAll('.poll-box');
  for (const box of pollBoxes) {
    if (box.querySelector('.poll-option')) continue;
    const postId = box.id.replace('poll-box-', '');
    const post = POSTS.find(p => p.id === postId) || FORUM_POSTS.find(p => p.id === postId);
    if (post && post.poll_data) {
      await renderPollUI(postId, post.poll_data.options);
    }
  }
}

async function renderPollUI(postId, options) {
  const box = document.getElementById(`poll-box-${postId}`);
  if (!box) return;

  const { data: votes } = await db.from('post_votes').select('user_id, option_index').eq('post_id', postId);
  const totalVotes = (votes || []).length;
  let myVoteIndex = -1;
  if (currentUser && votes) {
    const myVote = votes.find(v => v.user_id === currentUser.id);
    if (myVote) myVoteIndex = myVote.option_index;
  }

  const counts = options.map((_, i) => (votes || []).filter(v => v.option_index === i).length);
  let html = `<div class="poll-title">📊 投票</div>`;

  options.forEach((opt, i) => {
    const count = counts[i];
    const percent = totalVotes === 0 ? 0 : Math.round((count / totalVotes) * 100);
    const isVoted = myVoteIndex !== -1;
    const isMyVote = myVoteIndex === i;

    html += `
      <div class="poll-option ${isVoted ? 'voted' : ''} ${isMyVote ? 'my-vote' : ''}" 
           ${!isVoted ? `onclick="submitVote('${postId}', ${i}, ${JSON.stringify(options).replace(/"/g, '&quot;')})"` : ''}>
        ${isVoted ? `<div class="poll-progress" style="width: ${percent}%;"></div>` : ''}
        <div class="poll-text">
          <span>${esc(opt)} ${isMyVote ? '<span class="check">✓</span>' : ''}</span>
          ${isVoted ? `<span style="font-size:13px; color:var(--text-muted);">${count}票 (${percent}%)</span>` : ''}
        </div>
      </div>
    `;
  });

  html += `<div class="poll-total">共 ${totalVotes} 人参与</div>`;
  box.innerHTML = html;
}

async function submitVote(postId, optionIndex, options) {
  if (!currentUser) return showToast('请先登录后再投票');
  const post = POSTS.find(p => p.id === postId) || FORUM_POSTS.find(p => p.id === postId);
  if (post && post.postType === 'forum' && post.faction && currentProfile && post.faction !== currentProfile.faction) {
    return showToast('你不是这个阵营的成员，无法参与投票');
  }
  
  const { data: existing } = await db.from('post_votes').select('id').eq('post_id', postId).eq('user_id', currentUser.id);
  if (existing && existing.length > 0) return showToast('你已经投过票了');

  const { error } = await db.from('post_votes').insert({
    post_id: postId, user_id: currentUser.id, option_index: optionIndex
  });

  if (error) return showToast('投票失败：' + error.message);
  showToast('投票成功');
  await renderPollUI(postId, options);
}

// 5. 重写首页入口 (包含分页初始化)
async function initHome() {
  forumReadOnly = false;
  const feed = $('#feed');
  
  // 骨架屏
  if (feed && (feed.innerHTML === '' || feed.innerHTML.includes('加载中'))) {
    let skeletonHTML = '';
    for (let i = 0; i < 3; i++) {
      skeletonHTML += `
        <div class="skeleton-post">
          <div class="skeleton-avatar"></div>
          <div class="skeleton-content">
            <div class="skeleton-line title"></div>
            <div class="skeleton-line text"></div>
            <div class="skeleton-line text short"></div>
            <div class="skeleton-line actions"></div>
          </div>
        </div>
      `;
    }
    feed.innerHTML = skeletonHTML;
  }

  await checkUser();
  if (currentProfile && currentProfile.is_banned) return;
  await loadData();
  await loadPostStats();
  await loadAds();
  await loadHotsearch();

  const isMobile = window.innerWidth <= 768;
  const mobileHotsearchHTML = isMobile ? renderHotsearchStrip() : '';

  let displayPosts = [...POSTS];

  if (currentHomeTab === 'following') {
    if (!currentUser) {
      feed.innerHTML = mobileHotsearchHTML + `<div class="empty" style="padding:40px 20px;">登录后查看你关注的动态<br><br><button class="btn btn-primary" onclick="openAuthModal()">去登录</button></div>`;
      return;
    }
    const { data: follows } = await db.from('follows').select('character_id').eq('user_id', currentUser.id);
    const followedChars = (follows || []).map(f => f.character_id);
    displayPosts = POSTS.filter(p => followedChars.includes(p.character));
    
    if (!displayPosts.length) {
      feed.innerHTML = mobileHotsearchHTML + '<div class="empty" style="padding:40px;">你关注的角色还没有发动态哦~</div>';
      return;
    }
  } else {
    let followedChars = [];
    if (currentUser) {
      const { data: follows } = await db.from('follows').select('character_id').eq('user_id', currentUser.id);
      followedChars = (follows || []).map(f => f.character_id);
    }
    displayPosts.sort((a, b) => {
      const aF = followedChars.includes(a.character) ? 1 : 0;
      const bF = followedChars.includes(b.character) ? 1 : 0;
      if (aF !== bF) return bF - aF;
      return (b.date || '').localeCompare(a.date || '');
    });
  }

  homeDisplayPosts = displayPosts;
  homeCurrentPage = 0;

  if (!homeDisplayPosts.length) {
    feed.innerHTML = mobileHotsearchHTML + '<div class="empty">还没有动态</div>';
  } else {
    feed.innerHTML = mobileHotsearchHTML;
    renderHomePosts();
  }

  if (isMobile) {
    const tabRec = document.getElementById('tab-recommend');
    const tabFol = document.getElementById('tab-following');
    if (tabRec && tabFol) {
      tabRec.classList.toggle('active', currentHomeTab === 'recommend');
      tabFol.classList.toggle('active', currentHomeTab === 'following');
    }
  }

  const sidebarRight = document.querySelector('.sidebar-right');
  if (sidebarRight) {
    sidebarRight.innerHTML = `
      ${renderHotsearchCard()}
      <div class="card">
        <h3>推荐角色</h3>
        <div id="recommend" class="recommend-scroll-box">
          ${Object.values(CHARACTERS).map(c => `
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
              ${avatarHTML(c)}
              <div style="flex:1;min-width:0">
                <div style="font-weight:600;font-size:14px"><a href="character.html?handle=${c.handle}">${c.name}</a></div>
                <div style="font-size:12px;color:var(--text-muted)">@${c.handle}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }
}

// 6. 帖子详情页入口 (末尾唤醒投票)
async function initPost() {
  await checkUser();
  await loadData();
  await loadForumData();
  await loadPostStats();
  const id = new URLSearchParams(location.search).get('id');
  const post = POSTS.find(p => p.id === id) || FORUM_POSTS.find(p => p.id === id);

  const isForumPost = FORUM_POSTS.some(p => p.id === id);
  if (isForumPost && currentProfile && post && post.faction && post.faction !== currentProfile.faction) {
    forumReadOnly = true;
  } else {
    forumReadOnly = false;
  }

  const root = $('#post-detail');
  if (!post) {
    root.innerHTML = '<div class="empty">找不到这篇帖子</div>';
    return;
  }

  root.innerHTML = `
    <a href="index.html" style="font-size:14px">← 返回首页</a>
    <div style="margin-top:16px">${renderPostCard(post, true)}</div>
    <div style="margin-top:16px;padding:44px 20px;text-align:center;background:var(--bg);border:2px dashed var(--border);border-radius:12px;color:var(--muted);font-size:14px;letter-spacing:2px;">
      📢 广告位招租
    </div>
    <div class="card" style="margin-top:16px">
      <h3>评论</h3>
      <div id="comments-list-${post.id}" style="margin-top:10px;"></div>
      
      <div style="position:relative; margin-top:12px;" id="comment-input-wrapper-${post.id}">
        <textarea id="comment-input-${post.id}" data-mention-input="1" maxlength="500" rows="3" placeholder="${forumReadOnly ? '你不是这个阵营的成员，无法评论。' : '友善是交流的起点，发一条友善的评论吧~（输入 @ 可提及他人）'}" ${forumReadOnly ? 'disabled' : ''} oninput="updateCharCount('${post.id}')" style="width:100%; padding:12px; padding-bottom:24px; border:1px solid var(--border); border-radius:8px; font-family:inherit; resize:vertical; font-size:14px; outline:none; ${forumReadOnly ? 'opacity:0.5; background:#f5f5f5;' : ''}"></textarea>
        <span id="char-count-${post.id}" style="position:absolute; right:12px; bottom:10px; font-size:12px; color:var(--muted);">0 / 500</span>
      </div>
      
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <button class="btn" style="padding:4px 10px; font-size:16px; font-weight:bold; border-radius:8px; color:var(--primary-dark);" onclick="showToast('正在努力绘制中ψ(｀∇´)ψ')">;)</button>
          <div id="quota-msg-${post.id}" style="font-size:12px; color:var(--muted);"></div>
        </div>
        <button class="btn btn-primary" id="submit-btn-${post.id}" onclick="submitComment('${post.id}')" ${forumReadOnly ? 'disabled style="opacity:0.5;"' : ''}>发送</button>
      </div>
    </div>
  `;

  await prepareMentionData(post.id);
  
  bindMentionInputs(document);

  await loadComments(post.id);
  await checkCommentQuota(post.id);
  
  // 👈 关键：唤醒这个页面的投票组件
  await initAllPolls();
}

// 7. 补全 esc 函数（如果之前你里面没有的话，加上这句防止报错）
// esc() 已在上方统一定义（此处不再重复声明）

function revealRiddle(postId, event) {
  if (event) event.stopPropagation();
  localStorage.setItem(`riddle_${postId}`, 'true');
  const lockEl = document.getElementById(`riddle-lock-${postId}`);
  const bodyEl = document.getElementById(`riddle-body-${postId}`);
  if (lockEl && bodyEl) {
    lockEl.style.display = 'none';
    bodyEl.style.display = 'block';
  }
}

// 提交投票
async function submitVote(postId, optionIndex, options) {
  if (!currentUser) return showToast('请先登录后再投票');
  
  // 👈 阵营拦截
  const post = POSTS.find(p => p.id === postId) || FORUM_POSTS.find(p => p.id === postId);
  if (post && post.postType === 'forum' && post.faction && currentProfile && post.faction !== currentProfile.faction) {
    return showToast('你不是这个阵营的成员，无法参与投票');
  }
  
  const { data: existing } = await db.from('post_votes').select('id').eq('post_id', postId).eq('user_id', currentUser.id);
  if (existing && existing.length > 0) return showToast('你已经投过票了');

  const { error } = await db.from('post_votes').insert({
    post_id: postId, user_id: currentUser.id, option_index: optionIndex
  });

  if (error) return showToast('投票失败：' + error.message);
  showToast('投票成功');
  await renderPollUI(postId, options);
}

// 盲盒触发
function triggerRiddle(postId, type, event) {
  if (event) event.stopPropagation();
  
  // 👈 阵营拦截
  const post = POSTS.find(p => p.id === postId) || FORUM_POSTS.find(p => p.id === postId);
  if (post && post.postType === 'forum' && post.faction && currentProfile && post.faction !== currentProfile.faction) {
    return showToast('你不是这个阵营的成员，无法解密');
  }

  // 1. 检查是否在冷却中
  const cooldown = localStorage.getItem(`riddle_cd_${postId}`);
  if (cooldown && Date.now() < parseInt(cooldown)) {
    const remainMin = Math.ceil((parseInt(cooldown) - Date.now()) / 60000);
    return showToast(`结界锁定中，请 ${remainMin} 分钟后再试`);
  }

  // 2. 直接解锁型
  if (type === 'click') {
    localStorage.setItem(`riddle_${postId}`, 'true');
    document.getElementById(`riddle-lock-${postId}`).style.display = 'none';
    document.getElementById(`riddle-body-${postId}`).style.display = 'block';
    return showToast('封印已解除');
  }

  // 3. 答题解锁型
  if (!post || !post.riddle_data) return;
  openRiddleModal(post, postId);
}

function openRiddleModal(post, postId) {
  const data = post.riddle_data;
  
  const modal = document.createElement('div');
  modal.id = 'riddle-modal';
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.6);z-index:9999;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px);';
  
  const optionsHTML = data.options.map((opt, i) => `
    <div class="riddle-opt" onclick="submitRiddleAnswer('${postId}', ${i}, ${data.answer})" style="padding:12px;margin-bottom:8px;border:1px solid var(--border);border-radius:8px;cursor:pointer;text-align:center;background:#fff;">
      ${String.fromCharCode(65+i)}. ${esc(opt)}
    </div>
  `).join('');

  modal.innerHTML = `
    <div style="background:#fff;padding:24px;border-radius:16px;width:90%;max-width:400px;box-shadow:0 10px 30px rgba(0,0,0,0.2);position:relative;">
      <button onclick="document.getElementById('riddle-modal').remove()" style="position:absolute;top:12px;right:12px;background:none;border:none;font-size:20px;color:var(--muted);cursor:pointer;">&times;</button>
      <div style="text-align:center;margin-bottom:16px;">
        <div style="font-size:28px;">🔮</div>
        <div style="font-weight:800;font-size:16px;margin-top:8px;">智慧检定</div>
      </div>
      <div style="font-size:14px;margin-bottom:16px;line-height:1.5;color:var(--text);text-align:center;">
        ${esc(data.question)}
      </div>
      ${optionsHTML}
    </div>
  `;

  // 点击外部关闭
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });

  document.body.appendChild(modal);
}

function submitRiddleAnswer(postId, selectedIdx, correctIdx) {
  const modal = document.getElementById('riddle-modal');
  
  if (selectedIdx === correctIdx) {
    // 答对
    localStorage.setItem(`riddle_${postId}`, 'true');
    if (modal) modal.remove();
    showToast('情报已解锁');
    const lockEl = document.getElementById(`riddle-lock-${postId}`);
    const bodyEl = document.getElementById(`riddle-body-${postId}`);
    if (lockEl && bodyEl) {
      lockEl.style.display = 'none';
      bodyEl.style.display = 'block';
    }
  } else {
    // 答错，锁定 1 小时
    const cooldownTime = Date.now() + 60 * 60 * 1000;
    localStorage.setItem(`riddle_cd_${postId}`, cooldownTime.toString());
    if (modal) modal.remove();
    showToast('答案错误！结界已锁定 1 小时，请回顾剧情后再来。');
  }
}
