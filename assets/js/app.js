/* Archive — a minimal link inbox: capture, mark where it was saved, clear it out. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * constants
   * ------------------------------------------------------------------ */

  var DB_NAME = 'yejiArchive';
  var DB_VER = 2;
  var STORE = 'items';
  var MEMO_STORE = 'memos';
  var LS_KEY = 'yejiArchive:v2:items';
  var MEMO_LS = 'yejiArchive:v5:memos';
  var TAG_LS = 'yejiArchive:v4:tags';
  var GEM_LS = 'yejiArchive:v5:gemini';
  var SUM_TRIED_LS = 'yejiArchive:v6:summaryTried';
  var ML_DOWN_LS = 'yejiArchive:v6:mlDown';
  var ML_FAILS_LS = 'yejiArchive:v6:mlFails';
  var CAL_LS = 'yejiArchive:v6:calendar';
  var LEV_LS = 'yejiArchive:v6:localEvents';
  var EV_DEL_LS = 'yejiArchive:v6:deletedEvents';

  var SAVE_TARGETS = [
    { key: 'naver-map', label: '네이버 지도', mark: 'N' },
    { key: 'youtube', label: '유튜브', mark: 'Y' },
    { key: 'instagram', label: '인스타그램', mark: 'I' },
    { key: 'cart', label: '구매/장바구니', mark: '장' },
    { key: 'memo', label: '메모/노션', mark: 'M' },
    { key: 'custom', label: '직접 입력', mark: '+' }
  ];

  var HOST_RULES = [
    { re: /(^|\.)youtube\.com$/, label: 'YouTube', mark: 'Y' },
    { re: /^youtu\.be$/, label: 'YouTube', mark: 'Y' },
    { re: /(^|\.)instagram\.com$/, label: 'Instagram', mark: 'I' },
    { re: /(^|\.)threads\.(net|com)$/, label: 'Threads', mark: 'T' },
    { re: /^(map|m\.map)\.naver\.com$/, label: '네이버 지도', mark: 'N' },
    { re: /^naver\.me$/, label: '네이버 지도', mark: 'N' },
    { re: /^(smartstore|brand|shopping)\.naver\.com$/, label: '네이버 쇼핑', mark: 'N' },
    { re: /^blog\.naver\.com$/, label: '네이버 블로그', mark: 'N' },
    { re: /(^|\.)naver\.com$/, label: '네이버', mark: 'N' },
    { re: /^map\.kakao\.com$/, label: '카카오맵', mark: 'K' },
    { re: /(^|\.)tiktok\.com$/, label: 'TikTok', mark: 'T' },
    { re: /(^|\.)(x|twitter)\.com$/, label: 'X', mark: 'X' },
    { re: /(^|\.)facebook\.com$/, label: 'Facebook', mark: 'F' },
    { re: /(^|\.)pinterest\.[a-z.]+$/, label: 'Pinterest', mark: 'P' },
    { re: /(^|\.)musinsa\.com$/, label: '무신사', mark: 'M' },
    { re: /(^|\.)29cm\.co\.kr$/, label: '29CM', mark: '2' },
    { re: /(^|\.)kurly\.com$/, label: '컬리', mark: 'K' },
    { re: /(^|\.)coupang\.com$/, label: '쿠팡', mark: 'C' },
    { re: /(^|\.)zigzag\.kr$/, label: '지그재그', mark: 'Z' },
    { re: /(^|\.)oliveyoung\.co\.kr$/, label: '올리브영', mark: 'O' },
    { re: /(^|\.)notion\.(so|site)$/, label: 'Notion', mark: 'N' },
    { re: /^(maps\.google\.com|goo\.gl)$/, label: '구글 지도', mark: 'G' },
    { re: /^maps\.apple\.com$/, label: '애플 지도', mark: 'A' },
    { re: /(^|\.)brunch\.co\.kr$/, label: '브런치', mark: 'B' },
    { re: /(^|\.)yogiyo\.co\.kr$/, label: '요기요', mark: 'Y' },
    { re: /(^|\.)baemin\.com$/, label: '배달의민족', mark: 'B' }
  ];

  var TITLE_HINTS = {
    'YouTube': 'YouTube 영상',
    'Instagram': 'Instagram 게시물',
    'Threads': 'Threads 글',
    'TikTok': 'TikTok 영상',
    'X': 'X 게시물',
    'Facebook': 'Facebook 게시물',
    'Pinterest': 'Pinterest 핀',
    '네이버 지도': '네이버 지도 장소',
    '네이버 쇼핑': '네이버 쇼핑 상품',
    '네이버 블로그': '네이버 블로그 글',
    '네이버': '네이버 링크',
    '카카오맵': '카카오맵 장소',
    '구글 지도': '구글 지도 장소',
    '애플 지도': '애플 지도 장소',
    'Notion': 'Notion 페이지',
    '무신사': '무신사 상품',
    '29CM': '29CM 상품',
    '컬리': '컬리 상품',
    '쿠팡': '쿠팡 상품',
    '지그재그': '지그재그 상품',
    '올리브영': '올리브영 상품',
    '브런치': '브런치 글',
    '요기요': '요기요 가게',
    '배달의민족': '배달의민족 가게'
  };

  var ICONS = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    open: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M14 4h6v6M20 4l-8.5 8.5M18 14.5V20H4V6h5.5"/></svg>',
    folder: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.6h5.8l1.6 2.1h9.6v8.7a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6z"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13.5V19h16v-5.5M4 13.5l2-8h12l2 8M4 13.5h5l1 2h4l1-2h5"/></svg>',
    memo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.6" y="4.4" width="5" height="5" rx="1.5"/><path d="M11.8 6.9h8.6M3.6 14.6h5M11.8 15h8.6M3.6 19.1h5M11.8 19.1h8.6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.1" width="17" height="15.4" rx="3.2"/><path d="M8 3.1v3.7M16 3.1v3.7M3.7 10.3h16.6"/></svg>'
  };

  /* the sheet starts with these ten; the list itself is the user's to add
     to and delete from, and it travels with the sync file */
  var TAG_DEFAULTS = ['카페', '맛집', '쇼핑', '여행', '인테리어·소품', '뷰티·패션', '릴스·영상', '정보·참고', '집·살림', '운동·건강'];
  var TAG_MAX_LEN = 20;
  var TAG_MAX = 40;

  var KIND = {
    'YouTube': '영상', 'Instagram': '릴스', 'Threads': '스레드', 'TikTok': '영상', 'X': '글',
    'Facebook': '글', 'Pinterest': '핀', '네이버 지도': '장소', '카카오맵': '장소',
    '구글 지도': '장소', '애플 지도': '장소', '네이버 쇼핑': '상품', '무신사': '상품',
    '29CM': '상품', '컬리': '상품', '쿠팡': '상품', '지그재그': '상품', '올리브영': '상품',
    '네이버 블로그': '글', '브런치': '글', 'Notion': '페이지', '요기요': '가게', '배달의민족': '가게'
  };

  /* ------------------------------------------------------------------ *
   * state
   * ------------------------------------------------------------------ */

  var items = [];
  var memos = [];
  var view = 'home'; /* home | inbox | memo | profile | folder */
  var feed = 'all'; /* home feed filter: all | inbox | done */
  var folderKey = null; /* {type:'tag', tag} | {type:'untagged'} */
  var q = '';
  var searchOpen = false;
  var tagFilter = '';
  var editingMemo = null;
  var recog = null;
  var recOn = false;
  var voiceFinal = '';
  var voiceInterim = '';
  var geminiKey = '';
  var voiceBusy = false;
  var voiceMode = 'memo';
  var voiceAuto = true;
  var voiceQuery = '';
  var voiceSearchSeq = 0;
  var voiceSearchTimer = null;
  var voiceKwCache = {};
  var tags = TAG_DEFAULTS.slice();
  var tagsAt = null;
  var tagEdit = false;
  var db = null;
  var idbOk = false;
  var detailId = null;
  var detailTimer = null;
  var saveId = null;
  var currentSheet = null;
  var confirmRun = null;
  var toastTimer = null;
  var installEvent = null;
  var shareFlow = false;

  /* schedule tab: google events arrive from the private sync file, local
     events are written here, and both are shown on one month grid */
  var calendarEvents = [];
  var calSyncedAt = null;
  var localEvents = [];
  var eventDeleted = {};
  var calMonth = null; /* first day of the month on screen */
  var calSel = null; /* 'YYYY-MM-DD' picked on the grid, or null */
  var editingEvent = null;
  var backfillRunning = false;

  /* ------------------------------------------------------------------ *
   * github sync — the private repo holds the same list for Safari and the
   * home-screen app. Local IndexedDB stays the source of truth on device;
   * the remote file is merged in, newest updatedAt wins, deletes travel as
   * tombstones so a removed item does not come back from the other device.
   * ------------------------------------------------------------------ */

  var GH_API = 'https://api.github.com';
  var GH_DEFAULT_REPO = 'jozy0501-coder/Test-';
  var GH_PATH = 'archive-data.json';
  var GH_BRANCH = 'main';
  var GH_LS_TOKEN = 'gh_token';
  var GH_LS_REPO = 'gh_repo';
  var GH_LS_DEL = 'yejiArchive:v3:deleted';
  var GH_LS_MDEL = 'yejiArchive:v5:deletedMemos';
  var GH_MAX_BYTES = 20 * 1024 * 1024;

  var ghToken = '';
  var ghRepo = GH_DEFAULT_REPO;
  var ghSha = null;
  var ghState = 'off'; /* off | syncing | ok | error */
  var ghError = '';
  var ghAuthFail = false;
  var ghLastSync = null;
  var ghSyncing = null;
  var ghPending = false;
  var ghLastResume = 0;
  var deleted = {};
  var memoDeleted = {};

  function $(id) { return document.getElementById(id); }

  /* ------------------------------------------------------------------ *
   * small helpers
   * ------------------------------------------------------------------ */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function uid() {
    return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function byId(id) {
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function stamp() {
    var d = new Date();
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
  }

  /* ------------------------------------------------------------------ *
   * urls
   * ------------------------------------------------------------------ */

  function safeUrl(url) {
    if (!url) return null;
    try {
      var u = new URL(url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
      if (u.hostname.indexOf('.') < 0) return null;
      return u;
    } catch (e) { return null; }
  }

  function normalizeUrl(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    s = s.replace(/^[<("'\s]+/, '').replace(/[>"')\s]+$/, '');
    if (/^https?:\/\//i.test(s)) return safeUrl(s) ? s : '';
    if (/^\/\//.test(s)) { s = 'https:' + s; return safeUrl(s) ? s : ''; }
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([\/?#].*)?$/i.test(s)) {
      s = 'https://' + s;
      return safeUrl(s) ? s : '';
    }
    return '';
  }

  function extractUrl(text) {
    if (!text) return '';
    var t = String(text);
    var m = t.match(/https?:\/\/[^\s<>"'`]+/i);
    if (m) return trimTail(m[0]);
    m = t.match(/(?:^|[\s(\[])((?:[a-z0-9-]+\.)+(?:com|net|org|co\.kr|kr|io|me|so|app|link|ly|be|to|gl|site|shop|store)(?:\/[^\s<>"'`]*)?)/i);
    if (m) return trimTail(normalizeUrl(m[1]));
    return '';
  }

  function trimTail(u) {
    return String(u).replace(/[.,;:!?)\]}>'"]+$/, '');
  }

  function detect(url) {
    var u = safeUrl(url);
    if (!u) return { label: '메모', mark: '·' };
    var host = u.hostname.toLowerCase();
    for (var i = 0; i < HOST_RULES.length; i++) {
      if (HOST_RULES[i].re.test(host)) return { label: HOST_RULES[i].label, mark: HOST_RULES[i].mark };
    }
    var bare = host.replace(/^www\./, '');
    return { label: bare, mark: bare.charAt(0).toUpperCase() };
  }

  function shortHost(url) {
    var u = safeUrl(url);
    return u ? u.hostname.replace(/^www\./, '') : '';
  }

  function autoTitle(url) {
    var u = safeUrl(url);
    if (!u) return '';
    var d = detect(url);
    var query = u.searchParams.get('query') || u.searchParams.get('q') || '';
    if (/naver\.com$|naver\.me$/.test(u.hostname) && /map/.test(u.hostname) && query) {
      return decodeURIComponent(query.replace(/\+/g, ' '));
    }
    if (TITLE_HINTS[d.label]) return TITLE_HINTS[d.label];
    var seg = u.pathname.split('/').filter(Boolean).pop() || '';
    if (seg && seg.length <= 40 && !/^\d+$/.test(seg)) {
      var clean = decodeURIComponent(seg).replace(/[-_+]+/g, ' ').trim();
      if (clean && clean.length <= 40) return clean;
    }
    return d.label;
  }

  function parseTags(raw) {
    return String(raw || '')
      .split(/[,#]/)
      .map(function (t) { return t.trim(); })
      .filter(function (t) { return t && t.length <= 24; })
      .slice(0, 8);
  }

  /* ------------------------------------------------------------------ *
   * the tag list — ten to start with. The sheet can add a tag of the
   * user's own or delete any chip, and the same list rides along in the
   * sync file so Safari and the home-screen app show one set of chips.
   * ------------------------------------------------------------------ */

  function cleanTag(raw) {
    var s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    s = s.replace(/^#+/, '').trim();
    return s;
  }

  function indexOfTag(list, name) {
    var low = cleanTag(name).toLowerCase();
    for (var i = 0; i < list.length; i++) {
      if (cleanTag(list[i]).toLowerCase() === low) return i;
    }
    return -1;
  }

  function hasTag(name) { return indexOfTag(tags, name) >= 0; }

  /* a list from the sync file or a backup: trimmed, deduped, capped */
  function sanitizeTagList(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (raw) {
      var t = cleanTag(raw);
      if (!t || t.length > TAG_MAX_LEN) return;
      if (indexOfTag(out, t) < 0 && out.length < TAG_MAX) out.push(t);
    });
    return out;
  }

  function loadTags() {
    try {
      var raw = localStorage.getItem(TAG_LS);
      var data = raw ? JSON.parse(raw) : null;
      if (data && Array.isArray(data.list)) {
        tags = sanitizeTagList(data.list);
        tagsAt = data.updatedAt ? String(data.updatedAt) : null;
      }
    } catch (e) {}
  }

  function saveTags() {
    try { localStorage.setItem(TAG_LS, JSON.stringify({ list: tags, updatedAt: tagsAt })); } catch (e) {}
  }

  function tagHint(msg, bad) {
    var el = $('dtTagHint');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; el.classList.remove('bad'); return; }
    el.hidden = false;
    el.textContent = msg;
    el.classList.toggle('bad', !!bad);
  }

  function openTagAdd() {
    var f = $('dtTagForm');
    if (!f) return;
    f.hidden = false;
    tagHint('');
    setTimeout(function () {
      try { $('dtTagInput').focus({ preventScroll: true }); } catch (e) { $('dtTagInput').focus(); }
    }, 80);
  }

  function closeTagAdd() {
    var f = $('dtTagForm');
    if (f) f.hidden = true;
    var i = $('dtTagInput');
    if (i) i.value = '';
  }

  function addTag(raw) {
    var name = cleanTag(raw);
    if (!name) { tagHint('태그 이름을 한 글자 이상 적어 주세요.', true); return false; }
    if (name.length > TAG_MAX_LEN) {
      tagHint('태그는 ' + TAG_MAX_LEN + '자까지 쓸 수 있어요. (' + name.length + '자)', true);
      return false;
    }
    if (hasTag(name)) { tagHint('‘' + name + '’ 태그는 이미 있어요.', true); return false; }
    if (tags.length >= TAG_MAX) { tagHint('태그는 ' + TAG_MAX + '개까지 만들 수 있어요.', true); return false; }

    tags.push(name);
    tagsAt = new Date().toISOString();
    saveTags();

    /* the new tag goes on the card in front of you straight away */
    var it = detailId ? byId(detailId) : null;
    var attached = false;
    if (it) {
      var list = (it.tags || []).slice();
      if (list.length >= 8) {
        toast('‘' + name + '’ 태그를 만들었어요 · 이 카드에는 8개가 이미 붙어 있어요');
      } else {
        list.push(name);
        it.tags = list;
        it.updatedAt = new Date().toISOString();
        persist(it);
        attached = true;
        toast('‘' + name + '’ 태그를 만들고 붙였어요');
      }
    } else {
      toast('‘' + name + '’ 태그를 만들었어요');
    }

    closeTagAdd();
    paintDetail();
    render();
    ghTouch();
    return attached ? name : true;
  }

  function removeTag(name) {
    var at = indexOfTag(tags, name);
    if (at < 0) return;
    var label = tags[at];
    var now = new Date().toISOString();

    tags.splice(at, 1);
    tagsAt = now;
    saveTags();

    /* no card keeps a tag that is no longer in the list */
    var touched = [];
    items.forEach(function (it) {
      var list = it.tags || [];
      var j = indexOfTag(list, label);
      if (j < 0) return;
      list.splice(j, 1);
      it.tags = list;
      it.updatedAt = now;
      persist(it);
      touched.push(it.id);
    });

    if (tagFilter && cleanTag(tagFilter).toLowerCase() === label.toLowerCase()) tagFilter = '';
    tagHint('');
    paintDetail();
    render();
    ghTouch();

    toast('‘' + label + '’ 태그를 지웠어요', '실행 취소', function () {
      tags.splice(Math.min(at, tags.length), 0, label);
      tagsAt = new Date().toISOString();
      saveTags();
      var back = new Date().toISOString();
      touched.forEach(function (id) {
        var it = byId(id);
        if (!it) return;
        var list = it.tags || [];
        if (indexOfTag(list, label) >= 0) return;
        list.push(label);
        it.tags = list;
        it.updatedAt = back;
        persist(it);
      });
      paintDetail();
      render();
      ghTouch();
    });
  }

  function restoreDefaultTags() {
    var added = 0;
    TAG_DEFAULTS.forEach(function (t) {
      if (!hasTag(t) && tags.length < TAG_MAX) { tags.push(t); added++; }
    });
    if (!added) { tagHint('기본 태그는 모두 있어요'); return; }
    tagsAt = new Date().toISOString();
    saveTags();
    tagHint('');
    paintDetail();
    render();
    ghTouch();
    toast('기본 태그 ' + added + '개를 다시 넣었어요');
  }

  /* ------------------------------------------------------------------ *
   * previews — a thumbnail the moment a link lands, without a server of
   * our own. YouTube and Instagram answer directly; other pages are read
   * through CORS proxies, and anything that refuses gets a clean
   * platform card instead of a broken image.
   * ------------------------------------------------------------------ */

  function ytId(url) {
    var u = safeUrl(url);
    if (!u) return '';
    var h = u.hostname.toLowerCase().replace(/^www\./, '');
    if (h === 'youtu.be') return (u.pathname.split('/')[1] || '').slice(0, 20);
    if (h === 'youtube.com' || h === 'm.youtube.com' || h === 'music.youtube.com') {
      var v = u.searchParams.get('v');
      if (v) return v.slice(0, 20);
      var m = u.pathname.match(/\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{6,20})/);
      if (m) return m[1];
    }
    return '';
  }

  function igCode(url) {
    var u = safeUrl(url);
    if (!u) return '';
    if (!/(^|\.)instagram\.com$/.test(u.hostname.toLowerCase())) return '';
    var m = u.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,})/);
    return m ? m[1] : '';
  }

  /* a plain <img> cannot read Instagram's media route from this origin, so
     the post image is fetched server-side by a free image proxy */
  function proxied(src) {
    var bare = String(src || '').replace(/^https?:\/\//i, '');
    if (!bare) return '';
    return 'https://images.weserv.nl/?url=' + encodeURIComponent(bare) + '&w=800&output=jpg';
  }

  function thumbFor(url) {
    var y = ytId(url);
    if (y) return 'https://i.ytimg.com/vi/' + y + '/maxresdefault.jpg';
    var c = igCode(url);
    /* the legacy media route redirects to the post image and needs no token */
    if (c) return proxied('www.instagram.com/p/' + c + '/media/?size=l');
    return '';
  }

  function absoluteUrl(src, base) {
    var s = String(src || '').trim();
    if (!s) return '';
    try {
      var u = new URL(s, base);
      if (u.protocol === 'http:') u.protocol = 'https:';
      if (u.protocol !== 'https:') return '';
      return u.href;
    } catch (e) { return ''; }
  }

  function cleanTitle(t) {
    var s = String(t || '').replace(/\s+/g, ' ').trim();
    s = s.replace(/\s*[:|\-·]\s*네이버\s*(블로그|포스트|카페|프리미엄콘텐츠)\s*$/i, '');
    s = s.replace(/\s*[-–]\s*YouTube\s*$/i, '');
    s = s.replace(/\s*[·|]\s*Instagram\s*$/i, '');
    return s.slice(0, 120);
  }

  /* ------------------------------------------------------------------ *
   * storage
   * ------------------------------------------------------------------ */

  function openDB() {
    return new Promise(function (resolve) {
      if (!window.indexedDB) return resolve(null);
      var req;
      try { req = indexedDB.open(DB_NAME, DB_VER); } catch (e) { return resolve(null); }
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
        if (!d.objectStoreNames.contains(MEMO_STORE)) d.createObjectStore(MEMO_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
    });
  }

  function idbAll(store) {
    store = store || STORE;
    return new Promise(function (resolve) {
      if (!db) return resolve(null);
      try {
        var t = db.transaction(store, 'readonly');
        var r = t.objectStore(store).getAll();
        r.onsuccess = function () { resolve(r.result || []); };
        r.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }

  function idbPut(item, store) {
    store = store || STORE;
    return new Promise(function (resolve) {
      if (!db) return resolve(false);
      try {
        var t = db.transaction(store, 'readwrite');
        t.objectStore(store).put(item);
        t.oncomplete = function () { resolve(true); };
        t.onerror = function () { resolve(false); };
        t.onabort = function () { resolve(false); };
      } catch (e) { resolve(false); }
    });
  }

  function idbDel(id, store) {
    store = store || STORE;
    return new Promise(function (resolve) {
      if (!db) return resolve(false);
      try {
        var t = db.transaction(store, 'readwrite');
        t.objectStore(store).delete(id);
        t.oncomplete = function () { resolve(true); };
        t.onerror = function () { resolve(false); };
        t.onabort = function () { resolve(false); };
      } catch (e) { resolve(false); }
    });
  }

  function lsAll() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function lsSet(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function persist(item) {
    if (!idbOk) { lsSet(items); return; }
    idbPut(item).then(function (ok) { if (!ok) { idbOk = false; lsSet(items); } });
  }

  function persistRemove(id) {
    if (!idbOk) { lsSet(items); return; }
    idbDel(id).then(function (ok) { if (!ok) { idbOk = false; lsSet(items); } });
  }

  function normalizeItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var url = normalizeUrl(raw.url || '');
    var title = String(raw.title || '').trim();
    if (!url && !title) return null;
    var state = raw.metaState === 'loading' || raw.metaState === 'fail' || raw.metaState === 'done' ? raw.metaState : 'done';
    /* a title written by hand (or carried over from before v4) stays put;
       a platform placeholder like “Instagram 릴스” does not count as one */
    var auto = autoTitle(url);
    var placeholder = /^(Instagram(\s*(릴스|게시물))?|YouTube 영상|Threads 글|TikTok 영상)$/i.test(title);
    var locked = !placeholder && (raw.titleLocked === true ||
      (raw.titleLocked === undefined && !!title && !!url && title !== auto));
    return {
      id: String(raw.id || uid()),
      url: url,
      title: title || auto,
      titleLocked: locked,
      note: String(raw.note || ''),
      summary: String(raw.summary || '').slice(0, 400),
      summaryLocked: raw.summaryLocked === true,
      tags: Array.isArray(raw.tags) ? raw.tags.map(String).slice(0, 8) : parseTags(raw.tags),
      photo: typeof raw.photo === 'string' ? raw.photo : '',
      thumb: typeof raw.thumb === 'string' ? raw.thumb : '',
      site: typeof raw.site === 'string' ? raw.site : '',
      metaState: state,
      status: raw.status === 'done' ? 'done' : 'inbox',
      savedTo: raw.savedTo && raw.savedTo.label ? { key: String(raw.savedTo.key || 'custom'), label: String(raw.savedTo.label) } : null,
      createdAt: raw.createdAt || new Date().toISOString(),
      completedAt: raw.completedAt || null,
      updatedAt: raw.updatedAt || null
    };
  }

  /* ------------------------------------------------------------------ *
   * memos — typed by hand or carried in by the voice sheet. Small text,
   * kept in its own store and in the same private sync file (memos /
   * deletedMemoIds), so an old file without them still opens.
   * ------------------------------------------------------------------ */

  function memoUid() {
    return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function memoTitle(text) {
    var line = String(text || '').split(/\n/)[0].replace(/\s+/g, ' ').trim();
    line = line.replace(/^[-*·\s]+/, '');
    if (line.length <= 26) return line || '제목 없는 메모';
    return line.slice(0, 26).replace(/[\s,.;:]+$/, '') + '…';
  }

  function stampOfMemo(m) {
    return (m && (m.updatedAt || m.createdAt)) || '';
  }

  function normalizeMemo(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var text = String(raw.text != null ? raw.text : (raw.memo || '')).trim();
    var title = String(raw.title || '').trim();
    if (!text && !title) return null;
    var src = raw.source === 'manual' || raw.source === 'voice' || raw.source === 'voice-ai' ? raw.source : 'manual';
    return {
      id: String(raw.id || memoUid()),
      title: (title || memoTitle(text)).slice(0, 80),
      text: text.slice(0, 8000),
      source: src,
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: raw.updatedAt || null
    };
  }

  function memoById(id) {
    for (var i = 0; i < memos.length; i++) if (memos[i].id === id) return memos[i];
    return null;
  }

  function lsMemos() {
    try {
      var raw = localStorage.getItem(MEMO_LS);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function lsSetMemos() {
    try { localStorage.setItem(MEMO_LS, JSON.stringify(memos)); } catch (e) {}
  }

  function persistMemo(m) {
    if (!idbOk) { lsSetMemos(); return; }
    idbPut(m, MEMO_STORE).then(function (ok) { if (!ok) { idbOk = false; lsSetMemos(); } });
  }

  function persistMemoRemove(id) {
    if (!idbOk) { lsSetMemos(); return; }
    idbDel(id, MEMO_STORE).then(function (ok) { if (!ok) { idbOk = false; lsSetMemos(); } });
  }

  /* ------------------------------------------------------------------ *
   * schedule — google calendar events ride in with the private sync file,
   * events added here stay on the device and travel in the same file, and
   * a local one can be handed to the google calendar app in one tap.
   * ------------------------------------------------------------------ */

  function evUid() {
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function keyOfDate(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function parseDayKey(k) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(k || ''));
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) ? null : d;
  }
  function todayKey() { return keyOfDate(new Date()); }
  function monthOf(k) {
    var d = parseDayKey(k) || new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }
  function nextDayKey(k) {
    var d = parseDayKey(k);
    if (!d) return k;
    return keyOfDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
  }

  var DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

  function fmtDayHead(k) {
    var d = parseDayKey(k);
    if (!d) return '';
    var tk = todayKey();
    if (k === tk) return '오늘 · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAY_NAMES[d.getDay()];
    if (k === nextDayKey(tk)) return '내일 · ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAY_NAMES[d.getDay()];
    var head = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAY_NAMES[d.getDay()];
    if (d.getFullYear() !== new Date().getFullYear()) head = d.getFullYear() + '년 ' + head;
    return head;
  }

  function fmtWhenStamp(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var tk = keyOfDate(d);
    if (tk === todayKey()) return pad(d.getHours()) + ':' + pad(d.getMinutes());
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  /* a google event comes as {start:{dateTime}} or {start:{date}}, and the
     sync file keeps either shape, so both are read the same way */
  function isoOf(v) {
    if (!v) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'object') return String(v.dateTime || v.date || '');
    return '';
  }

  function normGoogleEvent(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var start = isoOf(raw.start);
    if (!start) return null;
    var end = isoOf(raw.end);
    var allDay = raw.allDay === true || !/T\d{2}:/.test(start);
    var title = String(raw.title || raw.summary || '').replace(/\s+/g, ' ').trim();
    return {
      id: String(raw.id || ('g' + start + ':' + title)),
      title: (title || '제목 없는 일정').slice(0, 120),
      start: start.slice(0, 40),
      end: end.slice(0, 40),
      allDay: allDay,
      calendarName: String(raw.calendarName || raw.calendar || '').slice(0, 40),
      location: String(raw.location || '').slice(0, 200),
      description: String(raw.description || '').slice(0, 600),
      htmlLink: String(raw.htmlLink || ''),
      source: 'google',
      updatedAt: String(raw.updatedAt || raw.updated || raw.etag || start)
    };
  }

  function normLocalEvent(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var date = String(raw.date || '').slice(0, 10);
    if (!parseDayKey(date)) return null;
    var time = String(raw.time || '').slice(0, 5);
    if (!/^\d{2}:\d{2}$/.test(time)) time = '';
    var title = String(raw.title || '').replace(/\s+/g, ' ').trim();
    if (!title) return null;
    return {
      id: String(raw.id || evUid()),
      title: title.slice(0, 120),
      date: date,
      time: time,
      note: String(raw.note || '').slice(0, 600),
      updatedAt: String(raw.updatedAt || new Date().toISOString())
    };
  }

  function stampOfEvent(e) { return (e && e.updatedAt) || ''; }

  function lsLocalEvents() {
    try {
      var raw = localStorage.getItem(LEV_LS);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function saveLocalEvents() {
    try { localStorage.setItem(LEV_LS, JSON.stringify(localEvents)); } catch (e) {}
  }

  function loadCalendar() {
    try {
      var raw = localStorage.getItem(CAL_LS);
      var data = raw ? JSON.parse(raw) : null;
      if (data && !Array.isArray(data)) {
        calendarEvents = (Array.isArray(data.events) ? data.events : []).map(normGoogleEvent).filter(Boolean);
        calSyncedAt = data.syncedAt ? String(data.syncedAt) : null;
      }
    } catch (e) {}
    localEvents = lsLocalEvents().map(normLocalEvent).filter(Boolean);
    eventDeleted = readEventDeleted();
  }

  function saveCalendar() {
    try {
      localStorage.setItem(CAL_LS, JSON.stringify({ events: calendarEvents, syncedAt: calSyncedAt }));
    } catch (e) {}
  }

  function readEventDeleted() {
    try {
      var raw = localStorage.getItem(EV_DEL_LS);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    } catch (e) { return {}; }
  }

  function writeEventDeleted() {
    try { localStorage.setItem(EV_DEL_LS, JSON.stringify(eventDeleted)); } catch (e) {}
  }

  function markEventDeleted(id, ts) {
    var t = ts || new Date().toISOString();
    if (!eventDeleted[id] || eventDeleted[id] < t) eventDeleted[id] = t;
    writeEventDeleted();
  }

  function unmarkEventDeleted(id) {
    if (!eventDeleted[id]) return;
    delete eventDeleted[id];
    writeEventDeleted();
  }

  /* every day an event touches: a multi-day google event dots each day,
     and an all-day end date is exclusive */
  function eventDays(ev) {
    var sd = parseDayKey(ev.start);
    if (!sd) return [];
    var out = [keyOfDate(sd)];
    var ed = parseDayKey(ev.end);
    if (!ed) return out;
    var last = ed;
    if (ev.allDay) last = new Date(ed.getFullYear(), ed.getMonth(), ed.getDate() - 1);
    var cur = sd;
    var guard = 0;
    while (cur < last && guard < 90) {
      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
      out.push(keyOfDate(cur));
      guard++;
    }
    return out;
  }

  function eventStartMs(ev) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(ev.start);
    if (!m) return 0;
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)).getTime();
  }

  /* google events and the ones added here, in one list for the grid and
     the day list below it */
  function allEvents() {
    var out = [];
    calendarEvents.forEach(function (g) {
      out.push({
        id: g.id, title: g.title, start: g.start, end: g.end, allDay: g.allDay,
        calendarName: g.calendarName, location: g.location, description: g.description,
        htmlLink: g.htmlLink, source: 'google'
      });
    });
    localEvents.forEach(function (l) {
      out.push({
        id: l.id, title: l.title, start: l.date + (l.time ? 'T' + l.time : ''), end: '',
        allDay: !l.time, calendarName: '', location: '', description: l.note || '',
        htmlLink: '', source: 'local', date: l.date, time: l.time, note: l.note || ''
      });
    });
    out.sort(function (a, b) {
      var d = eventStartMs(a) - eventStartMs(b);
      if (d) return d;
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return String(a.title).localeCompare(String(b.title), 'ko');
    });
    return out;
  }

  function eventById(id) {
    for (var i = 0; i < localEvents.length; i++) if (localEvents[i].id === id) return localEvents[i];
    return null;
  }

  function dotsByDay() {
    var map = {};
    allEvents().forEach(function (ev) {
      eventDays(ev).forEach(function (k) { map[k] = (map[k] || 0) + 1; });
    });
    return map;
  }

  function upcomingEvents() {
    var tk = todayKey();
    return allEvents().filter(function (ev) {
      var days = eventDays(ev);
      return days.length ? days[days.length - 1] >= tk : false;
    });
  }

  function upcomingCount() { return upcomingEvents().length; }

  function eventBadge(ev) {
    if (ev.source === 'local') return '직접 추가';
    var n = String(ev.calendarName || '').trim();
    if (!n || n.indexOf('@') > -1 || /^primary$/i.test(n)) return '구글 캘린더';
    return n;
  }

  function eventTime(ev) {
    if (ev.allDay) return '종일';
    var m = /T(\d{2}):(\d{2})/.exec(ev.start);
    if (!m) return '종일';
    var s = m[1] + ':' + m[2];
    var e = /T(\d{2}):(\d{2})/.exec(ev.end || '');
    if (!e) return s;
    var end = e[1] + ':' + e[2];
    if (end === s) return s;
    return s + '–' + end;
  }

  /* the google calendar template link fills in the whole event, so a tap
     puts it on the calendar the user already keeps */
  function gcalTemplate(ev) {
    var day = String(ev.date || '').replace(/-/g, '');
    if (!day) return '';
    var dates;
    if (ev.time) {
      var h = parseInt(ev.time.slice(0, 2), 10);
      var mm = ev.time.slice(3, 5);
      var endH = h + 1;
      var endDay = day;
      if (endH > 23) { endH = 23; mm = '59'; }
      dates = day + 'T' + pad(h) + ev.time.slice(3, 5) + '00/' + endDay + 'T' + pad(endH) + mm + '00';
    } else {
      dates = day + '/' + String(nextDayKey(ev.date)).replace(/-/g, '');
    }
    var url = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(ev.title || '일정') + '&dates=' + dates;
    if (ev.note) url += '&details=' + encodeURIComponent(ev.note);
    return url;
  }

  /* --- the tab itself ------------------------------------------------- */

  function paintCalStatus() {
    var box = $('calStatus');
    var txt = $('calStatusText');
    var btn = $('calRefresh');
    if (!box || !txt) return;
    box.classList.remove('on', 'busy', 'err');
    var label;
    if (ghSyncing || ghState === 'syncing') {
      box.classList.add('busy');
      label = '구글 캘린더 동기화 중…';
    } else if (ghState === 'error' && ghToken) {
      box.classList.add('err');
      label = '동기화 오류 · ' + (ghError || '잠시 뒤 다시');
    } else if (calendarEvents.length) {
      box.classList.add('on');
      label = '구글 캘린더 연동됨 · 마지막 동기화 ' + (fmtWhenStamp(calSyncedAt) || '알 수 없음');
    } else if (ghToken) {
      label = '구글 캘린더에서 받은 일정이 아직 없어요';
    } else {
      label = '구글 캘린더 연결 전 · 앱에 적은 일정만 보여요';
    }
    txt.textContent = label;
    if (btn) {
      btn.textContent = ghToken ? '동기화' : '동기화 연결';
      btn.disabled = false;
    }
  }

  function paintCalendar() {
    paintCalStatus();
    if (!calMonth) calMonth = monthOf(todayKey());
    var y = calMonth.getFullYear();
    var m = calMonth.getMonth();
    $('calMonth').textContent = y + '년 ' + (m + 1) + '월';

    var first = new Date(y, m, 1);
    var startCol = first.getDay();
    var lastDay = new Date(y, m + 1, 0).getDate();
    var rows = Math.ceil((startCol + lastDay) / 7);
    var dots = dotsByDay();
    var tk = todayKey();
    var html = '';

    for (var i = 0; i < rows * 7; i++) {
      var d = new Date(y, m, 1 - startCol + i);
      var k = keyOfDate(d);
      var out = d.getMonth() !== m;
      var n = dots[k] || 0;
      var cls = 'cal-day' + (out ? ' out' : '') + (k === tk ? ' today' : '') + (calSel === k ? ' sel' : '');
      var dotHtml = '';
      if (n) {
        var max = Math.min(n, 3);
        for (var j = 0; j < max; j++) dotHtml += '<i></i>';
      }
      html += '<button type="button" class="' + cls + '" data-day="' + k + '" aria-pressed="' + (calSel === k ? 'true' : 'false') + '">' +
        '<span class="n">' + d.getDate() + '</span>' +
        '<span class="dots" aria-hidden="true">' + dotHtml + '</span>' +
        (n ? '<span class="sr">일정 ' + n + '개</span>' : '') + '</button>';
    }
    $('calGrid').innerHTML = html;

    paintCalList();
  }

  function evRowHtml(ev) {
    var badge = eventBadge(ev);
    var meta = '<span class="ev-badge' + (ev.source === 'local' ? ' local' : '') + '">' + esc(badge) + '</span>';
    if (ev.location) meta += '<span class="ev-loc">' + esc(ev.location) + '</span>';
    else if (ev.source === 'local' && ev.note) meta += '<span class="ev-loc">' + esc(ev.note) + '</span>';
    return '<article class="ev" data-ev="' + esc(ev.id) + '" data-src="' + (ev.source === 'local' ? 'local' : 'google') + '" tabindex="0" role="button" aria-label="' + esc(ev.title) + ' 열기">' +
      '<div class="ev-time"><span>' + esc(eventTime(ev)) + '</span></div>' +
      '<div class="ev-main">' +
      '<h3 class="ev-title">' + esc(ev.title) + '</h3>' +
      '<div class="ev-meta">' + meta + '</div>' +
      '</div>' +
      '<span class="ev-chev" aria-hidden="true">' + ICONS.chev + '</span>' +
      '</article>';
  }

  function shorten(s, n) {
    var t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n).replace(/[\s,.;:]+$/, '') + '…' : t;
  }

  function paintCalList() {
    var sel = calSel;
    var tk = todayKey();
    var list = allEvents();
    var html = '';
    var count = 0;

    if (sel) {
      $('calSecLab').textContent = fmtDayHead(sel);
      $('calClear').hidden = false;
      list = list.filter(function (ev) { return eventDays(ev).indexOf(sel) >= 0; });
      html = list.map(evRowHtml).join('');
      count = list.length;
      $('calEmptyTitle').textContent = '이 날은 일정이 없어요';
      $('calEmptyText').innerHTML = '오른쪽 위 <b>일정 추가</b>로 이 날 일정을 넣을 수 있어요.';
    } else {
      $('calSecLab').textContent = '다가오는 일정';
      $('calClear').hidden = true;
      list = list.filter(function (ev) {
        var days = eventDays(ev);
        return days.length ? days[days.length - 1] >= tk : false;
      });
      var lastHead = '';
      list.forEach(function (ev) {
        var days = eventDays(ev);
        var head = days[0] < tk ? tk : days[0];
        if (head !== lastHead) {
          html += '<p class="ev-day">' + esc(fmtDayHead(head)) + '</p>';
          lastHead = head;
        }
        html += evRowHtml(ev);
      });
      count = list.length;
      $('calEmptyTitle').textContent = '아직 일정이 없어요';
      $('calEmptyText').innerHTML = '오른쪽 위 <b>일정 추가</b>로 직접 넣거나,<br>구글 캘린더 일정이 동기화되면 여기에 모입니다.';
    }

    $('calList').innerHTML = html;
    $('calEmpty').hidden = count > 0;
  }

  /* --- add / edit / delete -------------------------------------------- */

  function openEventEditor(id) {
    var ev = id ? eventById(id) : null;
    editingEvent = ev ? ev.id : null;
    $('evHead').textContent = ev ? '일정 고치기' : '일정 추가';
    $('evSub').textContent = ev ? '고치면 앱과 동기화되는 기록에 바로 반영돼요' : '앱에 저장하고, 원하면 구글 캘린더로도 보냅니다';
    $('evName').value = ev ? ev.title : '';
    $('evDate').value = ev ? ev.date : (calSel || todayKey());
    $('evTime').value = ev ? (ev.time || '') : '';
    $('evNote').value = ev ? (ev.note || '') : '';
    $('evErr').hidden = true;
    $('evDel').hidden = !ev;
    $('evDone').hidden = true;
    $('evSave').textContent = '저장';
    $('evFields').hidden = false;
    $('evActions').hidden = false;
    $('evGcal').setAttribute('href', '#');
    openSheet('eventSheet');
    if (!ev) setTimeout(function () { try { $('evName').focus(); } catch (e) {} }, 300);
  }

  function saveEvent() {
    var title = $('evName').value.trim();
    var date = $('evDate').value;
    var time = $('evTime').value || '';
    var note = $('evNote').value.trim();
    if (!title) {
      $('evErr').hidden = false;
      $('evErr').textContent = '일정 제목을 적어 주세요.';
      $('evName').focus();
      return;
    }
    if (!parseDayKey(date)) {
      $('evErr').hidden = false;
      $('evErr').textContent = '날짜를 골라 주세요.';
      $('evDate').focus();
      return;
    }
    var now = new Date().toISOString();
    var ev;
    if (editingEvent) {
      ev = eventById(editingEvent);
      if (!ev) { closeSheet('eventSheet'); return; }
      ev.title = title.slice(0, 120);
      ev.date = date;
      ev.time = /^\d{2}:\d{2}$/.test(time) ? time : '';
      ev.note = note.slice(0, 600);
      ev.updatedAt = now;
    } else {
      ev = normLocalEvent({ id: evUid(), title: title, date: date, time: time, note: note, updatedAt: now });
      if (!ev) return;
      localEvents.push(ev);
      unmarkEventDeleted(ev.id);
    }
    saveLocalEvents();
    $('evErr').hidden = true;
    $('evGcal').setAttribute('href', gcalTemplate(ev));
    $('evDone').hidden = false;
    $('evFields').hidden = true;
    calSel = null;
    calMonth = monthOf(ev.date);
    render();
    ghTouch();
  }

  function removeLocalEvent(id) {
    var idx = -1;
    for (var i = 0; i < localEvents.length; i++) if (localEvents[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var removed = localEvents[idx];
    localEvents.splice(idx, 1);
    saveLocalEvents();
    markEventDeleted(id, new Date().toISOString());
    render();
    toast('일정을 지웠어요', '실행 취소', function () {
      unmarkEventDeleted(id);
      removed.updatedAt = new Date().toISOString();
      localEvents.splice(Math.min(idx, localEvents.length), 0, removed);
      saveLocalEvents();
      render();
      ghTouch();
    });
    ghTouch();
  }

  function openEventDetail(id) {
    var ev = null;
    var list = allEvents();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { ev = list[i]; break; }
    if (!ev) return;
    if (ev.source === 'local') { openEventEditor(id); return; }
    $('evDSub').textContent = eventBadge(ev);
    $('evDWhen').textContent = fmtDayHead(keyOfDate(parseDayKey(ev.start) || new Date())) + ' · ' + eventTime(ev);
    $('evDTitle').textContent = ev.title;
    if (ev.location) {
      $('evDWhere').hidden = false;
      $('evDWhere').textContent = ev.location;
    } else {
      $('evDWhere').hidden = true;
    }
    if (ev.description) {
      $('evDDesc').hidden = false;
      $('evDDesc').textContent = ev.description;
    } else {
      $('evDDesc').hidden = true;
    }
    var link = $('evDLink');
    if (safeUrl(ev.htmlLink)) {
      link.hidden = false;
      link.setAttribute('href', ev.htmlLink);
    } else {
      link.hidden = true;
      link.setAttribute('href', '#');
    }
    openSheet('evDetailSheet');
  }

  /* ------------------------------------------------------------------ *
   * rendering
   * ------------------------------------------------------------------ */

  function counts() {
    var c = { all: items.length, inbox: 0, done: 0, untagged: 0, memos: memos.length };
    items.forEach(function (it) {
      if (it.status === 'done') c.done++;
      else c.inbox++;
      if (!(it.tags || []).length) c.untagged++;
    });
    return c;
  }

  function thumbOf(it) {
    if (it.metaState === 'fail') return '';
    if (it.thumb) return it.thumb;
    return thumbFor(it.url);
  }

  function isTall(label) {
    return label === 'Instagram' || label === 'Threads' || label === 'TikTok';
  }

  function previewHtml(it) {
    var d = detect(it.url);
    var thumb = thumbOf(it);
    var kind = KIND[d.label] || '링크';
    var loading = !thumb && it.metaState === 'loading';
    var html = '<div class="pv' + (loading ? ' sk' : '') + (isTall(d.label) ? ' tall' : '') + '">';
    if (thumb) {
      html += '<img src="' + esc(thumb) + '" alt="" loading="lazy">';
    } else if (!loading) {
      html += '<div class="pv-ph"><span class="mark" aria-hidden="true">' + esc(d.mark) + '</span>' +
        '<span class="lbl">' + esc(d.label) + '</span></div>';
    }
    if (thumb) html += '<span class="pv-kind">' + esc(kind) + '</span>';
    html += '</div>';
    return html;
  }

  function visibleSummary(it) {
    var s = String(it.summary || '').trim();
    if (s.length < 8) return '';
    var t = String(it.title || '').trim();
    if (t && (s === t || (s.indexOf(t) === 0 && s.length <= t.length + 4))) return '';
    return s;
  }

  function cardHtml(it, opts) {
    opts = opts || {};
    var d = detect(it.url);
    var done = it.status === 'done';
    var host = shortHost(it.url);
    var nTags = (it.tags || []).length;
    var summary = visibleSummary(it);
    var html = '';

    html += '<article class="card" data-id="' + esc(it.id) + '">';
    html += previewHtml(it);
    html += '<div class="card-body">';

    html += '<div class="src">';
    html += '<span class="mark" aria-hidden="true">' + esc(d.mark) + '</span>';
    html += '<span class="src-label">' + esc(d.label) + '</span>';
    if (host) html += '<span class="host">' + esc(host) + '</span>';
    html += '</div>';

    html += '<h2 class="card-title">' + esc(it.title) + '</h2>';
    if (summary) html += '<p class="card-sum">' + esc(summary) + '</p>';
    if (it.note) html += '<p class="card-note">' + esc(it.note) + '</p>';
    if (nTags) {
      html += '<div class="tags">' + it.tags.map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join('') + '</div>';
    }

    if (done && it.savedTo) {
      html += '<div class="saved">' + ICONS.check + '<span>' + esc(it.savedTo.label) + ' 저장됨</span>' +
        (it.completedAt ? '<span class="when">' + esc(fmtDate(it.completedAt)) + '</span>' : '') + '</div>';
    }

    html += '<div class="acts">';
    if (done) {
      html += '<button class="btn btn-line" data-act="back" type="button">대기로 되돌리기</button>';
      html += '<button class="btn btn-plain" data-act="open" type="button">' + (nTags ? '태그 ' + nTags : '분류') + '</button>';
    } else if (opts.classify) {
      html += '<button class="btn btn-primary" data-act="open" type="button">태그 고르기</button>';
      html += '<button class="btn btn-plain" data-act="done" type="button">저장 완료</button>';
    } else {
      html += '<button class="btn btn-primary" data-act="done" type="button">저장 완료</button>';
      html += '<button class="btn btn-plain" data-act="open" type="button">' + (nTags ? '태그 ' + nTags : '분류') + '</button>';
    }
    html += '</div>';

    html += '</div></article>';
    return html;
  }

  function matches(it) {
    if (!q) return true;
    var hay = [it.title, it.note, (it.tags || []).join(' '), it.url, detect(it.url).label].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }

  function usedTags() {
    var seen = {};
    var out = [];
    items.forEach(function (it) {
      (it.tags || []).forEach(function (t) {
        if (t && !seen[t]) { seen[t] = 1; out.push(t); }
      });
    });
    return out;
  }

  function paintFilters() {
    var row = $('filterRow');
    if (!row) return;
    var used = usedTags();
    if (!used.length) {
      row.hidden = true;
      if (tagFilter) tagFilter = '';
      return;
    }
    row.hidden = false;
    var html = '<button type="button" class="chip' + (tagFilter ? '' : ' on') + '" data-filter="" aria-pressed="' + (tagFilter ? 'false' : 'true') + '">전체</button>';
    used.forEach(function (t) {
      var on = tagFilter === t;
      html += '<button type="button" class="chip' + (on ? ' on' : '') + '" data-filter="' + esc(t) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(t) + '</button>';
    });
    $('filterChips').innerHTML = html;
  }

  function sortNewest(list) {
    return list.sort(function (a, b) {
      var ka = a.status === 'done' ? (a.completedAt || a.createdAt) : a.createdAt;
      var kb = b.status === 'done' ? (b.completedAt || b.createdAt) : b.createdAt;
      return String(kb).localeCompare(String(ka));
    });
  }

  function folderTitle() {
    if (!folderKey) return '폴더';
    if (folderKey.type === 'untagged') return '미분류';
    return folderKey.tag || '폴더';
  }

  function folderItems() {
    if (!folderKey) return [];
    if (folderKey.type === 'untagged') {
      return items.filter(function (it) { return !(it.tags || []).length; });
    }
    return items.filter(function (it) { return (it.tags || []).indexOf(folderKey.tag) >= 0; });
  }

  function paintTabBar() {
    var active = view === 'folder' ? 'profile' : view;
    ['home', 'inbox', 'memo', 'calendar', 'profile'].forEach(function (v) {
      var b = $('nav' + v.charAt(0).toUpperCase() + v.slice(1));
      if (!b) return;
      var on = active === v;
      b.classList.toggle('is-on', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }

  function paintFeedSeg() {
    var c = counts();
    $('nAll').textContent = c.all;
    $('nInbox').textContent = c.inbox;
    $('nDone').textContent = c.done;
    [['all', 'feedAll'], ['inbox', 'feedInbox'], ['done', 'feedDone']].forEach(function (p) {
      var b = $(p[1]);
      if (!b) return;
      b.classList.toggle('is-on', feed === p[0]);
      b.setAttribute('aria-selected', feed === p[0] ? 'true' : 'false');
    });
  }

  function paintHead() {
    var titles = { home: 'Archive', inbox: '동영상', memo: '메모', calendar: '일정', profile: '내 프로필', folder: folderTitle() };
    $('headTitle').textContent = titles[view] || 'Archive';

    var home = view === 'home';
    $('headHomeActions').hidden = !home;
    $('syncPill').hidden = !home;
    $('backBtn').hidden = view !== 'folder';
    $('headSubActions').hidden = view !== 'memo';
    $('headCalActions').hidden = view !== 'calendar';
    $('searchRow').hidden = !(home && searchOpen);
    $('searchBtn').setAttribute('aria-pressed', searchOpen ? 'true' : 'false');
    $('floaters').hidden = !home;

    var c = counts();
    var sub = '';
    if (view === 'inbox') sub = c.untagged ? ('아직 분류하지 않은 공유 페이지 ' + c.untagged + '개') : '모두 분류했어요';
    else if (view === 'memo') sub = c.memos ? (c.memos + '개 · 말하거나 적어 둔 메모') : '말하거나 적어 둔 메모';
    else if (view === 'folder') sub = folderItems().length + '개';
    $('subMeta').hidden = home || !sub;
    $('subMetaText').textContent = sub;
  }

  function paintHome() {
    /* a filter whose tag no longer exists is dropped before the list is built */
    if (tagFilter && usedTags().indexOf(tagFilter) < 0) tagFilter = '';

    var list = items.filter(function (it) { return feed === 'all' || it.status === feed; });
    if (tagFilter) list = list.filter(function (it) { return (it.tags || []).indexOf(tagFilter) >= 0; });
    list = list.filter(matches);
    sortNewest(list);

    $('listHome').innerHTML = list.map(function (it) { return cardHtml(it, {}); }).join('');
    paintFilters();
    paintFeedSeg();
    $('feedRow').hidden = items.length === 0;

    $('emptyHome').hidden = list.length > 0;
    $('foot').hidden = items.length === 0;
    $('foot').textContent = ghToken
      ? '이 기기와 GitHub 비공개 저장소에 함께 저장됩니다'
      : '모든 기록은 이 기기에만 저장됩니다';

    if (!list.length) {
      if (q) {
        $('emptyHomeTitle').textContent = '검색 결과가 없어요';
        $('emptyHomeText').innerHTML = '다른 말로 찾아보거나 검색을 지워 주세요.';
      } else if (tagFilter) {
        $('emptyHomeTitle').textContent = '‘' + tagFilter + '’에 담긴 게 없어요';
        $('emptyHomeText').innerHTML = '카드를 눌러 태그를 붙이면<br>여기서 태그별로 모아 볼 수 있어요.';
      } else if (feed === 'done') {
        $('emptyHomeTitle').textContent = '완료한 항목이 없어요';
        $('emptyHomeText').innerHTML = '저장을 마친 링크에 <b>저장 완료</b>를 누르면<br>어디에 저장했는지와 함께 여기로 옮겨집니다.';
      } else if (feed === 'inbox') {
        $('emptyHomeTitle').textContent = '대기 중인 항목이 없어요';
        $('emptyHomeText').innerHTML = '인스타·유튜브에서 링크를 복사한 뒤<br>위의 + 를 누르면 바로 담깁니다.';
      } else {
        $('emptyHomeTitle').textContent = '아직 담긴 게 없어요';
        $('emptyHomeText').innerHTML = '인스타·유튜브에서 링크를 복사한 뒤<br>위의 + 를 누르면 바로 담깁니다.';
      }
    }

    $('searchBtn').hidden = items.length === 0;
    if (items.length === 0 && searchOpen) toggleSearch(false);
  }

  function paintInbox() {
    var list = items.filter(function (it) { return !(it.tags || []).length; });
    sortNewest(list);
    $('listInbox').innerHTML = list.map(function (it) { return cardHtml(it, { classify: true }); }).join('');
    $('emptyInbox').hidden = list.length > 0;
  }

  function paintFolder() {
    if (!folderKey) { view = 'profile'; render(); return; }
    var list = folderItems().slice();
    sortNewest(list);
    $('listFolder').innerHTML = list.map(function (it) {
      return cardHtml(it, { classify: !(it.tags || []).length });
    }).join('');
    $('emptyFolder').hidden = list.length > 0;
  }

  function paintProfile() {
    var c = counts();
    var cal = upcomingEvents();
    $('pItems').textContent = c.all;
    $('pMemos').textContent = c.memos;
    $('pEvents').textContent = cal.length;
    var nextEv = cal.length ? fmtDayHead(eventDays(cal[0])[0] < todayKey() ? todayKey() : eventDays(cal[0])[0]) : '';
    $('pSub').textContent = cal.length
      ? ('다가오는 일정 ' + cal.length + '건 · 다음은 ' + nextEv)
      : (c.untagged ? ('미분류 ' + c.untagged + '개가 분류를 기다리고 있어요') : (c.all ? '모두 분류했어요' : '담은 링크가 아직 없어요'));

    var byTag = {};
    items.forEach(function (it) {
      (it.tags || []).forEach(function (t) { byTag[t] = (byTag[t] || 0) + 1; });
    });
    var rows = tags.map(function (t, i) { return { tag: t, at: i, n: byTag[t] || 0 }; });
    rows.sort(function (a, b) { return (b.n - a.n) || (a.at - b.at); });

    var html = '<button type="button" class="folder-row' + (c.untagged ? '' : ' muted') + '" role="listitem" data-fol="untagged">' +
      '<span class="folder-dot" aria-hidden="true">' + ICONS.inbox + '</span>' +
      '<span class="folder-name">미분류</span>' +
      '<span class="folder-n">' + c.untagged + '</span>' +
      '<span class="set-chev" aria-hidden="true">' + ICONS.chev + '</span></button>';

    html += '<button type="button" class="folder-row' + (c.memos ? '' : ' muted') + '" role="listitem" data-fol="memo">' +
      '<span class="folder-dot" aria-hidden="true">' + ICONS.memo + '</span>' +
      '<span class="folder-name">메모</span>' +
      '<span class="folder-n">' + c.memos + '</span>' +
      '<span class="set-chev" aria-hidden="true">' + ICONS.chev + '</span></button>';

    html += '<button type="button" class="folder-row' + (cal.length ? '' : ' muted') + '" role="listitem" data-fol="calendar">' +
      '<span class="folder-dot" aria-hidden="true">' + ICONS.cal + '</span>' +
      '<span class="folder-name">일정</span>' +
      '<span class="folder-n">' + cal.length + '</span>' +
      '<span class="set-chev" aria-hidden="true">' + ICONS.chev + '</span></button>';

    html += rows.map(function (r) {
      return '<button type="button" class="folder-row' + (r.n ? '' : ' muted') + '" role="listitem" data-fol="tag" data-tag="' + esc(r.tag) + '">' +
        '<span class="folder-dot" aria-hidden="true">' + ICONS.folder + '</span>' +
        '<span class="folder-name">' + esc(r.tag) + '</span>' +
        '<span class="folder-n">' + r.n + '</span>' +
        '<span class="set-chev" aria-hidden="true">' + ICONS.chev + '</span></button>';
    }).join('');

    $('pFolders').innerHTML = html;
  }

  function memoSourceLabel(m) {
    if (m.source === 'manual') return '직접';
    if (m.source === 'voice-ai') return 'AI 음성';
    return '음성';
  }

  function paintMemos() {
    var list = memos.slice().sort(function (a, b) {
      return String(stampOfMemo(b)).localeCompare(String(stampOfMemo(a)));
    });
    $('memoList').innerHTML = list.map(function (m) {
      var ai = m.source === 'voice-ai';
      return '<article class="memo-card" data-memo="' + esc(m.id) + '" tabindex="0" role="button" aria-label="' + esc(m.title) + ' 열기">' +
        '<h2 class="memo-title">' + esc(m.title) + '</h2>' +
        (m.text ? '<p class="memo-body">' + esc(m.text) + '</p>' : '') +
        '<div class="memo-foot">' +
        '<span class="memo-src' + (ai ? ' ai' : '') + '">' + esc(memoSourceLabel(m)) + '</span>' +
        '<span class="memo-when">' + esc(fmtDate(m.createdAt)) + '</span>' +
        '</div></article>';
    }).join('');
    $('emptyMemo').hidden = list.length > 0;
  }

  function setView(name) {
    view = name;
    if (name !== 'folder') folderKey = null;
    if (name !== 'home') {
      searchOpen = false;
      q = '';
      tagFilter = '';
      if ($('searchInput')) $('searchInput').value = '';
    }
    render();
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  function openFolder(key) {
    folderKey = key;
    view = 'folder';
    render();
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  function render() {
    paintHead();
    paintTabBar();
    $('filterRow').hidden = view !== 'home';
    $('feedRow').hidden = view !== 'home';
    if (view === 'home') paintHome();
    else if (view === 'inbox') paintInbox();
    else if (view === 'memo') paintMemos();
    else if (view === 'calendar') paintCalendar();
    else if (view === 'profile') paintProfile();
    else if (view === 'folder') paintFolder();
    $('viewHome').hidden = view !== 'home';
    $('viewInbox').hidden = view !== 'inbox';
    $('viewMemo').hidden = view !== 'memo';
    $('viewCalendar').hidden = view !== 'calendar';
    $('viewProfile').hidden = view !== 'profile';
    $('viewFolder').hidden = view !== 'folder';
    refreshSetRows();
  }

  /* ------------------------------------------------------------------ *
   * sheets
   * ------------------------------------------------------------------ */

  function openSheet(id) {
    if (currentSheet && currentSheet !== id) closeSheet(currentSheet);
    hideToast();
    currentSheet = id;
    var el = $(id);
    el.classList.add('on');
    el.setAttribute('aria-hidden', 'false');
    $('scrim').classList.add('on');
    document.body.classList.add('locked');
  }

  function closeSheet(id) {
    id = id || currentSheet;
    if (!id) return;
    var el = $(id);
    if (el) {
      el.classList.remove('on');
      el.setAttribute('aria-hidden', 'true');
    }
    if (currentSheet === id) currentSheet = null;
    if (!document.querySelector('.sheet.on')) {
      $('scrim').classList.remove('on');
      document.body.classList.remove('locked');
    }
    if (id === 'pasteSheet') {
      setPasteErr('');
    }
    if (id === 'detailSheet') {
      saveDetailText();
      detailId = null;
    }
  }

  function hideToast() {
    clearTimeout(toastTimer);
    $('toast').classList.remove('on');
  }

  function toast(msg, actionLabel, fn) {
    var t = $('toast');
    var b = $('toastAct');
    $('toastMsg').textContent = msg;
    if (actionLabel && fn) {
      b.hidden = false;
      b.textContent = actionLabel;
      b.onclick = function () {
        clearTimeout(toastTimer);
        t.classList.remove('on');
        fn();
      };
    } else {
      b.hidden = true;
      b.onclick = null;
    }
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, actionLabel ? 6500 : 2800);
  }

  /* ------------------------------------------------------------------ *
   * add — the + button files the copied link at once. No form, no tag
   * step: the title comes from the page, the preview fills in behind it.
   * ------------------------------------------------------------------ */

  function quickAdd() {
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      openPaste('', '붙여넣기 권한이 없어 직접 붙여넣어 주세요');
      return;
    }
    navigator.clipboard.readText().then(function (text) {
      var url = extractUrl(text);
      if (!url) {
        openPaste(text || '', '클립보드에 링크가 없어요');
        return;
      }
      addFromUrl(url);
    }).catch(function () {
      openPaste('', '클립보드를 읽지 못했어요');
    });
  }

  function addFromUrl(rawUrl, opts) {
    opts = opts || {};
    var url = normalizeUrl(rawUrl);
    if (!url) return null;

    var dup = null;
    for (var i = 0; i < items.length; i++) if (items[i].url === url) dup = items[i];
    if (dup) {
      feed = 'all';
      tagFilter = '';
      render();
      openDetail(dup.id);
      toast('이미 담겨 있어요');
      return dup;
    }

    var now = new Date().toISOString();
    var it = normalizeItem({
      id: uid(), url: url, title: opts.title || '', note: opts.note || '',
      metaState: 'loading', status: 'inbox', createdAt: now, completedAt: null
    });
    if (!it) return null;
    if (opts.title) it.titleLocked = true;

    items.push(it);
    persist(it);
    view = 'home';
    feed = 'all';
    if (q) { q = ''; $('searchInput').value = ''; }
    tagFilter = '';
    render();

    if (shareFlow && !ghToken) toast('담았어요', '동기화 켜기', openSyncSheet);
    else toast('담았어요 · 미리보기 불러오는 중');

    loadMeta(it.id);
    ghTouch();
    return it;
  }

  function addNote(text) {
    var t = cleanTitle(text);
    if (!t) return null;
    var it = normalizeItem({
      id: uid(), url: '', title: t, note: '', metaState: 'fail',
      status: 'inbox', createdAt: new Date().toISOString()
    });
    if (!it) return null;
    it.titleLocked = true;
    items.push(it);
    persist(it);
    view = 'home';
    feed = 'all';
    tagFilter = '';
    render();
    toast('메모로 담았어요');
    ghTouch();
    return it;
  }

  /* --- paste fallback ------------------------------------------------ */

  function openPaste(prefill, msg) {
    $('pUrl').value = prefill || '';
    $('pasteSub').textContent = msg || '클립보드를 읽지 못했어요';
    setPasteErr('');
    openSheet('pasteSheet');
    setTimeout(function () {
      try { $('pUrl').focus({ preventScroll: true }); } catch (e) { $('pUrl').focus(); }
    }, 280);
  }

  function setPasteErr(msg) {
    var e = $('pasteErr');
    if (!e) return;
    if (!msg) { e.hidden = true; e.textContent = ''; return; }
    e.hidden = false;
    e.textContent = msg;
  }

  function submitPaste(e) {
    if (e) e.preventDefault();
    var raw = $('pUrl').value.trim();
    var url = extractUrl(raw) || normalizeUrl(raw);
    if (!url) {
      setPasteErr('링크를 찾지 못했어요. https://로 시작하는 주소를 넣어 주세요.');
      $('pUrl').focus();
      return;
    }
    $('pUrl').value = '';
    closeSheet('pasteSheet');
    addFromUrl(url);
  }

  function pasteFromClipboard() {
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      $('pUrl').focus();
      toast('길게 눌러 링크를 붙여넣어 주세요');
      return;
    }
    navigator.clipboard.readText().then(function (text) {
      var url = extractUrl(text);
      if (!url) { toast('클립보드에 링크가 없어요'); return; }
      $('pUrl').value = url;
      setPasteErr('');
    }).catch(function () {
      $('pUrl').focus();
      toast('길게 눌러 링크를 붙여넣어 주세요');
    });
  }

  /* --- metadata ------------------------------------------------------ */

  function reqText(url, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        resolve(null);
      }, ms || 8000);
      fetch(url, { mode: 'cors', cache: 'no-store', credentials: 'omit' })
        .then(function (r) { return r.ok ? r.text() : null; })
        .then(function (t) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(t);
        })
        .catch(function () {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(null);
        });
    });
  }

  function metaProp(html, prop) {
    if (!html) return '';
    var tags = html.match(/<meta\b[^>]*>/gi) || [];
    var low = prop.toLowerCase();
    for (var i = 0; i < tags.length; i++) {
      var t = tags[i];
      if (t.toLowerCase().indexOf(low) < 0) continue;
      var c = t.match(/content\s*=\s*("([^"]*)"|'([^']*)')/i);
      if (c) return decEntities(c[2] !== undefined ? c[2] : c[3]);
    }
    return '';
  }

  function decEntities(s) {
    if (!s || s.indexOf('&') < 0) return s || '';
    var el = document.createElement('textarea');
    el.innerHTML = s;
    return el.value;
  }

  function cleanSummaryText(raw) {
    var s = String(raw || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    s = s.replace(/\s*(더\s*보기|더보기|자세히\s*보기|Read more|Show more)\s*$/i, '');
    return s.slice(0, 600);
  }

  /* one to three tidy sentences out of a description */
  function tidySummary(raw) {
    var s = cleanSummaryText(raw);
    if (!s) return '';
    var re = /[^.!?。？！\n]+[.!?。？！]?/g;
    var m;
    var parts = [];
    while ((m = re.exec(s))) {
      var p = m[0].trim();
      if (p) parts.push(p);
    }
    if (!parts.length) parts = [s];
    var out = '';
    for (var i = 0; i < parts.length && i < 3; i++) {
      if (out && out.length + parts[i].length > 150) break;
      out += (out ? ' ' : '') + parts[i];
    }
    if (!out) out = s.slice(0, 150);
    out = out.replace(/[\s,;:·-]+$/, '');
    if (out.length > 190) out = out.slice(0, 175).replace(/[\s,;:·-]+$/, '') + '…';
    return out;
  }

  function readPageMeta(html, url) {
    var out = {};
    var img = metaProp(html, 'og:image') || metaProp(html, 'twitter:image');
    var title = metaProp(html, 'og:title') || metaProp(html, 'twitter:title');
    if (!title) {
      var m = html.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
      if (m) title = m[1];
    }
    var site = metaProp(html, 'og:site_name');
    var desc = metaProp(html, 'og:description') || metaProp(html, 'twitter:description') || metaProp(html, 'description');
    if (img) out.thumb = absoluteUrl(img, url);
    if (title) out.title = cleanTitle(decEntities(title));
    if (site) out.site = decEntities(site).slice(0, 40);
    if (desc) out.desc = cleanSummaryText(decEntities(desc));
    return out;
  }

  /* microlink answers when a CORS proxy will not, and it carries the
     description that the card's summary is written from */
  function microlinkMeta(url) {
    return reqText('https://api.microlink.io/?url=' + encodeURIComponent(url) + '&meta=true', 8000)
      .then(function (txt) {
        var j = null;
        try { j = JSON.parse(txt); } catch (e) {}
        var out = {};
        if (j && j.status === 'success' && j.data) {
          if (j.data.image && j.data.image.url) out.thumb = absoluteUrl(j.data.image.url, url);
          if (j.data.title) out.title = cleanTitle(j.data.title);
          if (j.data.publisher) out.site = String(j.data.publisher).slice(0, 40);
          if (j.data.description) out.desc = cleanSummaryText(j.data.description);
        }
        return out;
      })
      .catch(function () { return {}; });
  }

  /* last resort for the summary: the reader service hands back the page as
     plain text, so a site without og:description still gets a line or two */
  function stripMarkdown(s) {
    return String(s || '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_`#>|\\]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function jinaText(url) {
    /* YouTube and Instagram return their app shell, not prose */
    if (ytId(url) || igCode(url) || /threads\.|tiktok\./.test(String(url))) return Promise.resolve({});
    return reqText('https://r.jina.ai/' + url, 9000)
      .then(function (txt) {
        if (!txt) return {};
        var out = {};
        var lines = String(txt).split('\n');
        var startAt = -1;
        for (var i = 0; i < lines.length; i++) {
          if (/^Title:\s*\S/i.test(lines[i]) && !out.title) {
            out.title = cleanTitle(lines[i].replace(/^Title:\s*/i, '').trim());
          }
          if (/^Markdown Content:/i.test(lines[i])) { startAt = i; break; }
        }
        if (startAt < 0) return out;

        var noisy = /(if playback|restarting your device|youtube home|sign in|log in|cookie|advertisement|skip to content|watch live|subscribe|share this|all rights reserved|javascript|여기로 연결됩니다|문서를 참고하십시오|동음이의)/i;
        var picked = [];
        var total = 0;
        for (var k = startAt + 1; k < lines.length && total < 400; k++) {
          var line = stripMarkdown(lines[k]);
          if (line.length < 60) continue;
          if (noisy.test(line)) continue;
          var letters = (line.match(/[A-Za-z가-힣]/g) || []).length;
          if (letters / line.length < 0.5) continue;
          if (!/[.!?。？！]$/.test(line)) continue;
          picked.push(line);
          total += line.length;
        }
        var prose = cleanSummaryText(picked.join(' '));
        if (prose) out.desc = prose.slice(0, 500);
        return out;
      })
      .catch(function () { return {}; });
  }

  /* --- instagram: the caption holds the author and the summary ------- */

  /* the post URL without tracking params, so the same reel answers the
     same way whoever shared it */
  function cleanIgUrl(url) {
    var code = igCode(url);
    if (!code) return '';
    var u = safeUrl(url);
    var kind = u && /\/reel/.test(u.pathname) ? 'reel' : ((u && /\/tv\//.test(u.pathname)) ? 'tv' : 'p');
    return 'https://www.instagram.com/' + kind + '/' + code + '/';
  }

  /* “87 likes, 34 comments - nado__salim on November 30, 2026: ”캐션…”
     becomes the caption itself, separator rules and quotes gone */
  function stripIgCaption(raw) {
    var s = String(raw || '').replace(/\r/g, '');
    s = s.replace(/^\s*[\d,.]+\s*likes?[^:]{0,140}:\s*/i, '');
    s = s.replace(/^\s*[\d,.]+\s*likes?[^:]{0,140}?on Instagram:\s*/i, '');
    s = s.trim().replace(/^["“”'‘’]+/, '').replace(/["“”'‘’]+\.?\s*$/, '');
    s = s.replace(/^[─━=*_\-—]{3,}\s*$/gm, '');
    s = s.replace(/\n{2,}/g, '\n').trim();
    return s.slice(0, 1200);
  }

  /* the first real line of the caption, used beside the author's name */
  function igHook(caption) {
    var lines = String(caption || '').split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/^[^0-9A-Za-z가-힣]+/, '').replace(/\s+/g, ' ').trim();
      if (line.length < 6) continue;
      if (/^[─━=*_\-—]{3,}$/.test(line)) continue;
      /* a bare handle is not a title */
      if (/^[A-Za-z0-9._]+$/.test(line)) continue;
      return line.length > 34 ? line.slice(0, 33).replace(/[\s,.;:·-]+$/, '') + '…' : line;
    }
    return '';
  }

  /* the name only: profile names often carry a shop line after | or • */
  function igAuthorName(author) {
    var s = String(author || '').trim();
    if (!s) return '';
    s = s.split(/\s*[|•·]\s*/)[0].trim();
    if (s.length > 18) s = s.slice(0, 17).replace(/[\s,.;:·-]+$/, '') + '…';
    return s;
  }

  function igTitle(author, caption) {
    var hook = igHook(caption);
    var name = igAuthorName(author);
    if (!hook) return name;
    var t = name ? name + ' — ' + hook : hook;
    return cleanTitle(t).slice(0, 80);
  }

  /* microlink has a small free quota. After a couple of misses it is put
     aside for half an hour and the reader service answers instead, so the
     app stops knocking on a door that is already closed. */
  function mlDown() {
    try {
      var t = parseInt(localStorage.getItem(ML_DOWN_LS) || '0', 10) || 0;
      return Date.now() - t < 30 * 60 * 1000;
    } catch (e) { return false; }
  }

  function mlMiss() {
    try {
      var n = (parseInt(localStorage.getItem(ML_FAILS_LS) || '0', 10) || 0) + 1;
      localStorage.setItem(ML_FAILS_LS, String(n));
      if (n >= 2) localStorage.setItem(ML_DOWN_LS, String(Date.now()));
    } catch (e) {}
  }

  function mlHit() {
    try {
      localStorage.removeItem(ML_FAILS_LS);
      localStorage.removeItem(ML_DOWN_LS);
    } catch (e) {}
  }

  function microlinkIg(clean) {
    if (mlDown()) return Promise.resolve({});
    return reqText('https://api.microlink.io/?url=' + encodeURIComponent(clean) + '&meta=true', 9000)
      .then(function (txt) {
        var j = null;
        try { j = JSON.parse(txt); } catch (e) {}
        var out = {};
        if (!j || j.status !== 'success' || !j.data) { mlMiss(); return out; }
        mlHit();
        var d = j.data;
        var author = String(d.author || '').trim();
        if (!author) {
          var mt = /^(.*?)\s*\(@[\w.]+\s*\)/.exec(String(d.title || ''));
          if (mt) author = mt[1].trim();
        }
        var cap = stripIgCaption(d.description || '');
        if (author) out.site = 'Instagram · ' + author.slice(0, 20);
        var t = igTitle(author, cap);
        if (t) out.title = t;
        if (cap) out.desc = cap;
        out.author = author;
        return out;
      })
      .catch(function () { return {}; });
  }

  /* microlink has a small daily free quota, so the reader service is the
     second voice: its Title line carries “작성자 on Instagram: ”캐션“” */
  function jinaIg(clean) {
    return reqText('https://r.jina.ai/' + clean, 12000)
      .then(function (txt) {
        if (!txt) return {};
        var t = String(txt);
        var out = {};
        var mt = /^Title:\s*([\s\S]*?)(?:\n\s*\n|Markdown Content:)/m.exec(t);
        var raw = mt ? mt[1].trim() : '';
        var am = /^([\s\S]+?)\s+on Instagram:\s*([\s\S]*)$/i.exec(raw);
        var author = am ? am[1].replace(/^["“”']+|["“”']+$/g, '').trim() : '';
        var cap = stripIgCaption(am ? am[2] : raw);
        if (!cap) {
          var idx = t.indexOf('Markdown Content:');
          if (idx > -1) {
            cap = stripIgCaption(t.slice(idx + 17).split('\n').filter(function (l) { return l.trim(); }).slice(0, 8).join('\n'));
          }
        }
        if (author) out.site = 'Instagram · ' + author.slice(0, 20);
        var tt = igTitle(author, cap);
        if (tt) out.title = tt;
        if (cap) out.desc = cap;
        out.author = author;
        return out;
      })
      .catch(function () { return {}; });
  }

  function instagramMeta(url) {
    var clean = cleanIgUrl(url) || url;
    return microlinkIg(clean).then(function (m) {
      if (m.title && m.desc) return m;
      return jinaIg(clean).then(function (j) {
        return {
          title: m.title || j.title || '',
          desc: m.desc || j.desc || '',
          site: m.site || j.site || 'Instagram',
          author: m.author || j.author || ''
        };
      });
    });
  }

  function fetchMeta(url) {
    var out = { thumb: thumbFor(url), title: '', site: '', desc: '' };
    var y = ytId(url);

    /* YouTube answers oEmbed directly; everything else goes through a proxy */
    var start = y
      ? reqText('https://noembed.com/embed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + y), 6000)
        .then(function (txt) {
          var j = null;
          try { j = JSON.parse(txt); } catch (e) {}
          if (j && j.title) {
            out.title = cleanTitle(j.title);
            out.site = j.author_name ? 'YouTube · ' + j.author_name : 'YouTube';
          }
        })
        .catch(function () {})
      : Promise.resolve();

    if (igCode(url)) {
      /* the reel's own caption carries the author and the summary; a
         thumbnail still comes from the media route */
      out.site = 'Instagram';
      return instagramMeta(url).then(function (m) {
        if (m.title) out.title = m.title;
        if (m.desc) out.desc = m.desc;
        if (m.site) out.site = m.site;
        return out;
      });
    }

    return start
      .then(function () {
        return reqText('https://api.allorigins.win/raw?url=' + encodeURIComponent(url), 5500)
          .then(function (html) {
            if (!html || html.length < 200) return;
            var page = readPageMeta(html, url);
            if (page.thumb && !out.thumb) out.thumb = page.thumb;
            if (page.title && !out.title) out.title = page.title;
            if (page.site && !out.site) out.site = page.site;
            if (page.desc) out.desc = page.desc;
          })
          .catch(function () {});
      })
      .then(function () {
        if (out.desc && (out.thumb || !y)) return out;
        return Promise.all([microlinkMeta(url), jinaText(url)]).then(function (both) {
          var m = both[0] || {};
          var j = both[1] || {};
          if (!out.thumb && (m.thumb || j.thumb)) out.thumb = m.thumb || j.thumb;
          if (!out.title && (m.title || j.title)) out.title = m.title || j.title;
          if (!out.site && m.site) out.site = m.site;
          if (!out.desc) out.desc = m.desc || j.desc || '';
          return out;
        });
      });
  }

  /* the summary kept on the card: description first, Gemini when a key is set */
  function summarizeInto(cur, m) {
    if (!m.desc || cur.summaryLocked) return;
    var quick = tidySummary(m.desc);
    if (quick && !cur.summary) {
      cur.summary = quick;
      cur.updatedAt = new Date().toISOString();
      persist(cur);
      render();
      if (currentSheet === 'detailSheet' && detailId === cur.id) paintDetail();
    }
    if (!geminiKey) { if (quick) ghTouch(); return; }
    geminiSummary(cur.title, m.desc).then(function (s) {
      if (!s) return;
      var live = byId(cur.id);
      if (!live || live.summaryLocked) return;
      live.summary = s;
      live.updatedAt = new Date().toISOString();
      persist(live);
      render();
      if (currentSheet === 'detailSheet' && detailId === live.id) paintDetail();
      ghTouch();
    }).catch(function () {});
  }

  function loadMeta(id) {
    var it = byId(id);
    if (!it || !it.url) return Promise.resolve(false);
    var asked = it.url;
    return fetchMeta(asked).then(function (m) {
      var cur = byId(id);
      if (!cur || cur.url !== asked) return;
      if (m.thumb) cur.thumb = m.thumb;
      if (m.title && !cur.titleLocked) {
        var lbl = detect(cur.url).label;
        var vague = m.title === lbl || m.title.length < 3 ||
          /^(네이버|네이버지도|네이버 지도|Instagram|YouTube|Threads|로그인|페이지를|Page not found)/i.test(m.title);
        if (!vague) cur.title = m.title;
      }
      if (m.site && !cur.site) cur.site = m.site;
      cur.metaState = (m.thumb || m.title) ? 'done' : 'fail';
      cur.updatedAt = new Date().toISOString();
      persist(cur);
      render();
      if (currentSheet === 'detailSheet' && detailId === id) paintDetail();
      ghTouch();
      summarizeInto(cur, m);
    }).catch(function () {
      var cur = byId(id);
      if (!cur) return;
      cur.metaState = 'fail';
      persist(cur);
      render();
    });
  }

  function retryMeta() {
    var it = detailId ? byId(detailId) : null;
    if (!it) return;
    it.metaState = 'loading';
    it.thumb = '';
    persist(it);
    paintDetail();
    render();
    loadMeta(it.id);
  }

  /* --- summaries that never arrived: reels saved before this version have
     a platform title and no summary. They are filled in a few at a time in
     the background, with a pause between so no service is hammered. --- */

  function readSumTried() {
    try {
      var raw = localStorage.getItem(SUM_TRIED_LS);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    } catch (e) { return {}; }
  }

  function writeSumTried(map) {
    try { localStorage.setItem(SUM_TRIED_LS, JSON.stringify(map)); } catch (e) {}
  }

  function markSumTried(id) {
    var map = readSumTried();
    var now = Date.now();
    map[id] = new Date(now).toISOString();
    var keys = Object.keys(map);
    if (keys.length > 200) {
      keys.sort(function (a, b) { return String(map[a]).localeCompare(String(map[b])); });
      keys.slice(0, keys.length - 200).forEach(function (k) { delete map[k]; });
    }
    writeSumTried(map);
  }

  function backfillOne(it) {
    if (!it || !it.url) return Promise.resolve(false);

    /* other sites go through the ordinary metadata path */
    if (!igCode(it.url)) {
      var had = String(it.summary || '').trim();
      return loadMeta(it.id).then(function () {
        var now = byId(it.id);
        return !!(now && String(now.summary || '').trim() && !had);
      }).catch(function () { return false; });
    }

    var hadSummary = String(it.summary || '').trim();
    return instagramMeta(it.url).then(function (m) {
      var live = byId(it.id);
      if (!live) return false;
      var changed = false;
      if (m.title && !live.titleLocked) { live.title = m.title; changed = true; }
      if (m.site && !live.site) live.site = m.site;
      if (m.desc) summarizeInto(live, { desc: m.desc });
      var gotSummary = !!String(live.summary || '').trim() && !hadSummary;
      if (changed) {
        live.updatedAt = new Date().toISOString();
        persist(live);
      }
      render();
      if (currentSheet === 'detailSheet' && detailId === live.id) paintDetail();
      if (changed) ghTouch();
      return changed || gotSummary;
    }).catch(function () { return false; });
  }

  function backfillSummaries() {
    if (backfillRunning) return;
    var tried = readSumTried();
    var now = Date.now();
    var cands = items.filter(function (it) {
      if (!it.url || it.summaryLocked) return false;
      if (String(it.summary || '').trim()) return false;
      if (it.metaState === 'loading') return false;
      var t = Date.parse(tried[it.id] || '');
      if (!isNaN(t) && now - t < 12 * 3600 * 1000) return false;
      return true;
    });
    cands.sort(function (a, b) {
      var ai = igCode(a.url) ? 0 : 1;
      var bi = igCode(b.url) ? 0 : 1;
      if (ai !== bi) return ai - bi;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    cands = cands.slice(0, 6);
    if (!cands.length) return;

    backfillRunning = true;
    var i = 0;
    function next() {
      if (i >= cands.length) { backfillRunning = false; return; }
      var target = cands[i++];
      var live = byId(target.id);
      if (!live) return next();
      backfillOne(live).then(function (ok) {
        /* only a real answer is remembered, so a failed try comes back later */
        if (ok) markSumTried(target.id);
        setTimeout(next, 3200);
      });
    }
    setTimeout(next, 2600);
  }

  /* ------------------------------------------------------------------ *
   * detail sheet — one tap on a card, then chips. Nothing typed for tags.
   * ------------------------------------------------------------------ */

  function openDetail(id) {
    var it = byId(id);
    if (!it) return;
    detailId = id;
    tagEdit = false;
    closeTagAdd();
    tagHint('');
    paintDetail();
    openSheet('detailSheet');
  }

  function paintDetail() {
    var it = detailId ? byId(detailId) : null;
    if (!it) return;
    var d = detect(it.url);
    var thumb = thumbOf(it);
    var kind = KIND[d.label] || '링크';

    $('dtSub').textContent = it.url ? (d.label + ' · ' + shortHost(it.url)) : '메모';
    $('dtName').value = it.title || '';
    $('dtNote').value = it.note || '';
    $('dtSummary').value = it.summary || '';
    $('dtSumState').textContent = it.summaryLocked
      ? (it.summary ? '직접 적음' : '')
      : (it.summary ? '자동 요약 · 고칠 수 있어요' : '');

    var pv = $('dtPv');
    pv.className = 'dt-pv' + (!thumb && it.metaState === 'loading' ? ' sk' : '');
    if (thumb) {
      pv.innerHTML = '<img src="' + esc(thumb) + '" alt="">';
    } else if (it.metaState === 'loading') {
      pv.innerHTML = '';
    } else {
      pv.innerHTML = '<div class="pv-ph"><span class="mark" aria-hidden="true">' + esc(d.mark) + '</span>' +
        '<span class="lbl">' + esc(kind) + '</span></div>';
    }

    var sel = it.tags || [];
    var list = tags.slice();
    sel.forEach(function (t) { if (indexOfTag(list, t) < 0) list.push(t); });

    var chips = list.map(function (t) {
      if (tagEdit) {
        return '<button type="button" class="chip chip-del" data-tag="' + esc(t) +
          '" aria-label="' + esc(t) + ' 태그 지우기"><span>' + esc(t) +
          '</span><span class="cx" aria-hidden="true">×</span></button>';
      }
      var on = indexOfTag(sel, t) >= 0;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-tag="' + esc(t) +
        '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(t) + '</button>';
    }).join('');
    chips += '<button type="button" class="chip chip-add" data-newtag="1">+ 새 태그</button>';
    $('dtTags').innerHTML = chips;

    var editBtn = $('dtTagEdit');
    if (editBtn) {
      editBtn.textContent = tagEdit ? '완료' : '편집';
      editBtn.setAttribute('aria-pressed', tagEdit ? 'true' : 'false');
    }

    var missing = false;
    for (var m = 0; m < TAG_DEFAULTS.length; m++) {
      if (!hasTag(TAG_DEFAULTS[m])) { missing = true; break; }
    }
    var restore = $('dtTagRestore');
    if (restore) restore.hidden = !(tagEdit && missing);
    if (!tagEdit) tagHint('');
    else if ($('dtTagHint') && $('dtTagHint').hidden) tagHint('지울 태그를 누르면 바로 지워져요 · 실행 취소할 수 있어요');

    var open = $('dtOpen');
    open.hidden = !it.url;
    if (it.url) open.href = it.url;
    $('dtDone').textContent = it.status === 'done' ? '대기로 되돌리기' : '완료로 이동';
    $('dtRetry').hidden = !!thumb || it.metaState === 'loading';
    $('dtPhotoBtn').textContent = it.photo ? '사진 바꾸기' : '사진 추가';
    $('dtPhotoDel').hidden = !it.photo;
    var img = $('dtPhotoImg');
    if (it.photo) { img.src = it.photo; img.hidden = false; }
    else { img.removeAttribute('src'); img.hidden = true; }
  }

  function toggleTag(tag) {
    var it = detailId ? byId(detailId) : null;
    if (!it) return;
    var tagsOfItem = (it.tags || []).slice();
    var i = indexOfTag(tagsOfItem, tag);
    var label = i >= 0 ? tagsOfItem[i] : tag;
    if (i >= 0) tagsOfItem.splice(i, 1);
    else {
      if (tagsOfItem.length >= 8) { toast('태그는 8개까지 붙일 수 있어요'); return; }
      tagsOfItem.push(label);
    }
    it.tags = tagsOfItem;
    it.updatedAt = new Date().toISOString();
    persist(it);
    paintDetail();
    render();
    ghTouch();
  }

  function queueDetailSave() {
    clearTimeout(detailTimer);
    detailTimer = setTimeout(function () { saveDetailText(); }, 500);
  }

  function saveDetailText(restoreEmpty) {
    clearTimeout(detailTimer);
    var it = detailId ? byId(detailId) : null;
    if (!it) return;
    var name = $('dtName').value.trim();
    var note = $('dtNote').value.trim();
    var summary = $('dtSummary').value.trim().slice(0, 400);
    if (!name) {
      if (restoreEmpty) { $('dtName').value = it.title || ''; return; }
      name = it.title || autoTitle(it.url);
    }
    if (name === it.title && note === (it.note || '') && summary === (it.summary || '')) return;
    it.title = name.slice(0, 120);
    it.titleLocked = true;
    it.note = note;
    if (summary !== (it.summary || '')) {
      it.summary = summary;
      it.summaryLocked = true;
      if ($('dtSumState')) $('dtSumState').textContent = summary ? '직접 적음' : '';
    }
    it.updatedAt = new Date().toISOString();
    persist(it);
    render();
    ghTouch();
  }

  function detailPhoto(file) {
    var it = detailId ? byId(detailId) : null;
    if (!it || !file) return;
    resizePhoto(file).then(function (data) {
      it.photo = data;
      it.updatedAt = new Date().toISOString();
      persist(it);
      paintDetail();
      ghTouch();
      if (data.length > 1024 * 1024) toast('사진이 커서 동기화가 느릴 수 있어요 (약 ' + mb(Math.round(data.length * 0.75)) + ')');
    }).catch(function () { toast('사진을 불러오지 못했어요'); });
  }

  /* ------------------------------------------------------------------ *
   * save targets
   * ------------------------------------------------------------------ */

  function openSaveSheet(id) {
    var it = byId(id);
    if (!it) return;
    saveId = id;
    $('saveSub').textContent = it.title;
    $('saveOpts').innerHTML = SAVE_TARGETS.map(function (t) {
      return '<button class="opt" data-key="' + esc(t.key) + '">' +
        '<span class="mark" aria-hidden="true">' + esc(t.mark) + '</span>' +
        '<span>' + esc(t.label) + '</span>' +
        '<span class="chev">' + ICONS.chev + '</span></button>';
    }).join('');
    $('saveCustom').hidden = true;
    $('customInput').value = '';
    openSheet('saveSheet');
  }

  function applyTarget(key, label) {
    var it = byId(saveId);
    if (!it) { closeSheet('saveSheet'); return; }
    it.status = 'done';
    it.savedTo = { key: key, label: label };
    it.completedAt = new Date().toISOString();
    it.updatedAt = it.completedAt;
    persist(it);
    closeSheet('saveSheet');
    feed = 'all';
    render();
    toast('‘' + label + '’에 저장 완료로 옮겼어요');
    ghTouch();
  }

  function returnToInbox(id) {
    var it = byId(id);
    if (!it) return;
    it.status = 'inbox';
    it.savedTo = null;
    it.completedAt = null;
    it.updatedAt = new Date().toISOString();
    persist(it);
    feed = 'all';
    render();
    toast('대기 중으로 되돌렸어요');    ghTouch();
  }

  /* ------------------------------------------------------------------ *
   * delete
   * ------------------------------------------------------------------ */

  function removeItem(id) {
    var idx = -1;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var removed = items[idx];
    items.splice(idx, 1);
    persistRemove(id);
    markDeleted(id, stampOf(removed) > new Date().toISOString() ? stampOf(removed) : new Date().toISOString());
    render();
    toast('삭제했어요', '실행 취소', function () {
      unmarkDeleted(id);
      removed.updatedAt = new Date().toISOString();
      items.splice(Math.min(idx, items.length), 0, removed);
      persist(removed);
      render();
      ghTouch();
    });
    ghTouch();
  }

  /* ------------------------------------------------------------------ *
   * confirm / info / menu
   * ------------------------------------------------------------------ */

  function confirmSheet(title, msg, okLabel, fn) {
    $('confirmTitle').textContent = title;
    $('confirmMsg').textContent = msg;
    $('confirmOk').textContent = okLabel || '확인';
    confirmRun = fn;
    openSheet('confirmSheet');
  }

  /* ------------------------------------------------------------------ *
   * settings — sync status, the optional Gemini key, backup, about
   * ------------------------------------------------------------------ */

  function loadGemini() {
    try { geminiKey = String(localStorage.getItem(GEM_LS) || '').trim(); } catch (e) { geminiKey = ''; }
  }

  function saveGemini(key) {
    geminiKey = String(key || '').replace(/\s+/g, '');
    try {
      if (geminiKey) localStorage.setItem(GEM_LS, geminiKey);
      else localStorage.removeItem(GEM_LS);
    } catch (e) {}
  }

  function geminiLabel() {
    return geminiKey ? '키 저장됨 · 제목과 문장을 AI가 다듬어요' : '키 없음 · 받아쓴 그대로 저장';
  }

  function refreshSetRows() {
    var s = $('setSyncState');
    if (s) {
      var label = '로컬 전용';
      if (ghToken) {
        if (ghSyncing || ghState === 'syncing') label = '동기화 중… ' + ghRepo;
        else if (ghState === 'error') label = '동기화 오류 · ' + (ghError || '');
        else if (ghLastSync) label = '마지막 동기화 ' + fmtClock(ghLastSync) + ' · ' + items.length + '개';
        else label = '연결됨 · ' + items.length + '개 · ' + ghRepo;
      }
      s.textContent = label;
    }
    var g = $('setGeminiState');
    if (g) g.textContent = geminiLabel();
    var cd = $('setClearDone');
    if (cd) {
      var done = counts().done;
      cd.textContent = done ? ('완료한 ' + done + '개 항목을 지웁니다') : '완료 폴더가 비어 있어요';
    }
  }

  function openSettings() {
    refreshSetRows();
    openSheet('settingsSheet');
  }

  function setGMsg(msg) {
    var el = $('gMsg');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = msg;
  }

  function openGeminiSheet() {
    $('gKey').value = '';
    $('gKey').placeholder = geminiKey ? '저장된 키 사용 중 · 바꾸려면 새로 입력' : 'AIza…';
    setGMsg('');
    openSheet('geminiSheet');
  }

  /* ------------------------------------------------------------------ *
   * memos — written here, or carried in by the voice sheet
   * ------------------------------------------------------------------ */

  function openMemo(id) {
    editingMemo = id || null;
    var m = id ? memoById(id) : null;
    $('memoTitle').textContent = m ? '메모 고치기' : '새 메모';
    $('memoSub').textContent = m ? (fmtDate(m.createdAt) + ' · ' + memoSourceLabel(m)) : '생각을 짧게 적어 두세요';
    $('mTitle').value = m ? m.title : '';
    $('mText').value = m ? m.text : '';
    $('mErr').hidden = true;
    $('mDel').hidden = !m;
    openSheet('memoSheet');
    if (!m) setTimeout(function () { try { $('mText').focus(); } catch (e) {} }, 300);
  }

  function saveMemo() {
    var title = $('mTitle').value.trim();
    var text = $('mText').value.trim();
    if (!text && !title) {
      $('mErr').hidden = false;
      $('mErr').textContent = '제목이나 내용을 한 줄이라도 적어 주세요.';
      return;
    }
    var now = new Date().toISOString();
    if (editingMemo) {
      var m = memoById(editingMemo);
      if (!m) { closeSheet('memoSheet'); return; }
      m.title = (title || memoTitle(text)).slice(0, 80);
      m.text = text.slice(0, 8000);
      m.updatedAt = now;
      persistMemo(m);
      toast('메모를 고쳤어요');
    } else {
      var fresh = normalizeMemo({ id: memoUid(), title: title, text: text, source: 'manual', createdAt: now });
      if (!fresh) return;
      memos.push(fresh);
      persistMemo(fresh);
      unmarkMemoDeleted(fresh.id);
      toast('메모를 저장했어요');
    }
    closeSheet('memoSheet');
    editingMemo = null;
    render();
    ghTouch();
  }

  function removeMemo(id) {
    var idx = -1;
    for (var i = 0; i < memos.length; i++) if (memos[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var removed = memos[idx];
    memos.splice(idx, 1);
    persistMemoRemove(id);
    markMemoDeleted(id, new Date().toISOString());
    render();
    toast('메모를 지웠어요', '실행 취소', function () {
      unmarkMemoDeleted(id);
      removed.updatedAt = new Date().toISOString();
      memos.splice(Math.min(idx, memos.length), 0, removed);
      persistMemo(removed);
      render();
      ghTouch();
    });
    ghTouch();
  }

  /* ------------------------------------------------------------------ *
   * voice memo — SpeechRecognition writes while you talk, and the
   * optional free Gemini key tidies it into a title and a memo.
   * ------------------------------------------------------------------ */

  var voiceTouched = false;
  var lastTranscript = '';

  function srSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function setMic(on) {
    var b = $('vMic');
    if (!b) return;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? '녹음 멈추기' : '녹음 시작');
  }

  function setVoiceState(msg) {
    var el = $('vState');
    if (el) el.textContent = msg;
  }

  function openVoice() {
    stopRec(true);
    voiceFinal = '';
    voiceInterim = '';
    voiceTouched = false;
    lastTranscript = '';
    voiceAuto = true;
    voiceQuery = '';
    clearTimeout(voiceSearchTimer);
    $('vText').value = '';
    $('vErr').hidden = true;
    $('vResults').hidden = true;
    $('vResults').innerHTML = '';
    $('vSave').disabled = false;
    applyVoiceMode('memo');
    setVoiceState(srSupported() ? '버튼을 누르고 말해 주세요' : '이 브라우저는 받아쓰기를 지원하지 않아요 · 아래에 직접 입력해 주세요');
    setMic(false);
    openSheet('voiceSheet');
  }

  /* ---- one sheet, two jobs: keep the memo, or look for something in it -- */

  function applyVoiceMode(mode) {
    voiceMode = mode === 'search' ? 'search' : 'memo';
    var memoBtn = $('vmMemo');
    var searchBtn = $('vmSearch');
    if (memoBtn) {
      memoBtn.classList.toggle('is-on', voiceMode === 'memo');
      memoBtn.setAttribute('aria-selected', voiceMode === 'memo' ? 'true' : 'false');
    }
    if (searchBtn) {
      searchBtn.classList.toggle('is-on', voiceMode === 'search');
      searchBtn.setAttribute('aria-selected', voiceMode === 'search' ? 'true' : 'false');
    }
    $('vSave').textContent = voiceMode === 'memo' ? '메모에 저장' : '검색';
    $('voiceTitle').textContent = voiceMode === 'memo' ? 'AI 음성 메모' : '아카이브 검색';
    document.querySelector('#voiceSheet .sub').textContent = voiceMode === 'memo'
      ? '말하면 받아 적고, 메모로 정리해요'
      : '말하거나 적어서 저장한 것을 찾아요';
    $('vText').placeholder = voiceMode === 'memo'
      ? '여기에 받아쓰고, 직접 고쳐도 돼요'
      : '무엇을 찾을지 말하거나 적어 보세요 (예: 안산 카페 찾아줘)';

    if (voiceMode === 'memo') {
      $('vResults').hidden = true;
      $('vResults').innerHTML = '';
      $('vHint').innerHTML = geminiKey
        ? 'Gemini 키로 제목과 문장을 다듬어 저장해요.'
        : 'AI 정리용 Gemini 키는 <button type="button" class="linkish" data-key-link="1">설정</button>에서 넣을 수 있어요. 키가 없으면 받아쓴 내용을 정리해 그대로 저장해요.';
      if (!recOn) setVoiceState(srSupported() ? '버튼을 누르고 말해 주세요' : '이 브라우저는 받아쓰기를 지원하지 않아요 · 아래에 직접 입력해 주세요');
    } else {
      $('vHint').innerHTML = '제목·태그·요약·메모 전체에서 찾아요.' +
        (geminiKey ? ' 비슷한 말까지 AI가 함께 찾아요.' : ' Gemini 키를 넣으면 비슷한 말까지 찾아요.');
      runSearchSoon(0);
    }
  }

  /* "안산 카페 찾아줘" is a search; anything else is a memo */
  function splitIntent(raw) {
    var text = String(raw || '').trim();
    if (!text) return { search: false, query: '' };
    var tail = /(찾아\s*줘|찾아\s*봐|찾아봐|찾아서\s*보여\s*줘|검색\s*해\s*줘|검색해\s*줘|검색해줘|검색|보여\s*줘|보여줘|알려\s*줘|알려줘|뭐였지|뭐였더라|뭐더라|있었는데|어디\s*있지|어디\s*있어)/;
    if (!tail.test(text)) return { search: false, query: '' };
    var q = text
      .replace(/(내|제)\s*(아카이브|앨범|목록|저장한\s*것들?)\s*(에서|에|중에서|안에서)?/g, ' ')
      .replace(/아카이브\s*(에서|에|중에서|안에서)?/g, ' ')
      .replace(new RegExp(tail.source, 'g'), ' ')
      .replace(/^\s*(좀|혹시|저기|그|내가|전에|저번에|지난번에)\s+/g, '')
      .replace(/[?!.。？！]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return { search: true, query: q };
  }

  function searchTerms(q) {
    var stop = {
      '좀': 1, '그': 1, '혹시': 1, '관련': 1, '관련된': 1, '내': 1, '저': 1, '내가': 1,
      '저장한': 1, '것': 1, '것들': 1, '거': 1, '거야': 1, '있어': 1, '있나': 1, '뭐': 1, '뭘': 1
    };
    return String(q || '').toLowerCase().split(/\s+/).map(function (t) {
      return t.replace(/(에서|에게|으로|로|을|를|이|가|은|는|의|에)$/, '').trim();
    }).filter(function (t) { return t && !stop[t]; }).slice(0, 8);
  }

  function scoreFields(fields, terms, phrase) {
    var score = 0;
    var matchedAll = terms.length > 0;
    terms.forEach(function (t) {
      var s = 0;
      for (var i = 0; i < fields.length; i++) {
        if (!fields[i].text) continue;
        if (fields[i].text.indexOf(t) >= 0) s += fields[i].weight;
      }
      if (!s) matchedAll = false;
      score += s;
    });
    if (phrase && phrase.length > 1) {
      for (var i = 0; i < fields.length; i++) {
        if (fields[i].text && fields[i].text.indexOf(phrase) >= 0) score += Math.round(fields[i].weight * 0.8);
      }
    }
    if (!score) return 0;
    return matchedAll ? score : score * 0.55;
  }

  function collectHits(terms, phrase) {
    var out = [];
    items.forEach(function (it) {
      var d = detect(it.url);
      var fields = [
        { text: String(it.title || '').toLowerCase(), weight: 6 },
        { text: (it.tags || []).join(' ').toLowerCase(), weight: 5 },
        { text: String(it.summary || '').toLowerCase(), weight: 4 },
        { text: String(it.note || '').toLowerCase(), weight: 3 },
        { text: (shortHost(it.url) + ' ' + d.label).toLowerCase(), weight: 3 },
        { text: String(it.url || '').toLowerCase(), weight: 2 }
      ];
      var s = scoreFields(fields, terms, phrase);
      if (!s) return;
      out.push({
        kind: 'item', id: it.id, score: s + (it.status === 'done' ? 0.4 : 0),
        title: it.title || autoTitle(it.url),
        sub: visibleSummary(it) || it.note || shortHost(it.url),
        mark: d.mark
      });
    });
    memos.forEach(function (m) {
      var fields = [
        { text: String(m.title || '').toLowerCase(), weight: 6 },
        { text: String(m.text || '').toLowerCase(), weight: 3 }
      ];
      var s = scoreFields(fields, terms, phrase);
      if (!s) return;
      out.push({ kind: 'memo', id: m.id, score: s, title: m.title, sub: String(m.text || '').slice(0, 120), mark: 'M' });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, 12);
  }

  function paintHits(query, hits, note) {
    var box = $('vResults');
    box.hidden = false;
    if (!hits.length) {
      box.innerHTML = '<p class="v-empty">‘' + esc(query) + '’에 해당하는 항목을 찾지 못했어요.<br>' +
        esc(note || '다른 말로 다시 찾아보세요.') + '</p>';
      return;
    }
    var html = hits.map(function (h) {
      return '<button type="button" class="v-hit" data-hit-kind="' + h.kind + '" data-hit-id="' + esc(h.id) + '">' +
        '<span class="v-hit-mark' + (h.kind === 'memo' ? ' memo' : '') + '" aria-hidden="true">' + esc(h.mark) + '</span>' +
        '<span class="v-hit-main"><span class="v-hit-t">' + esc(h.title) + '</span>' +
        (h.sub ? '<span class="v-hit-s">' + esc(h.sub) + '</span>' : '') + '</span>' +
        '<span class="v-hit-kind">' + (h.kind === 'memo' ? '메모' : '페이지') + '</span></button>';
    }).join('');
    if (note) html += '<p class="v-empty">' + esc(note) + '</p>';
    box.innerHTML = html;
  }

  function runSearchSoon(delay) {
    clearTimeout(voiceSearchTimer);
    voiceSearchTimer = setTimeout(function () { runSearch(voiceQuery, true); }, delay || 0);
  }

  function runSearch(query, withAI) {
    query = String(query || '').trim();
    var box = $('vResults');
    if (!query) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    var seq = ++voiceSearchSeq;
    var terms = searchTerms(query);
    var phrase = query.toLowerCase();
    paintHits(query, collectHits(terms, phrase));
    if (!withAI || !geminiKey) return;

    var known = voiceKwCache[query];
    if (known) {
      paintHits(query, collectHits(terms.concat(known), phrase));
      return;
    }
    paintHits(query, collectHits(terms, phrase), 'AI가 비슷한 말을 더 찾는 중…');
    geminiKeywords(query).then(function (kw) {
      voiceKwCache[query] = kw || [];
      if (seq !== voiceSearchSeq) return;
      if (!kw || !kw.length) { paintHits(query, collectHits(terms, phrase)); return; }
      paintHits(query, collectHits(terms.concat(kw), phrase), 'AI가 찾은 비슷한 말: ' + kw.join(', '));
    }).catch(function () {
      if (seq === voiceSearchSeq) paintHits(query, collectHits(terms, phrase));
    });
  }

  function onVoiceText() {
    var text = $('vText').value.trim();
    var intent = splitIntent(text);
    if (voiceAuto && intent.search && voiceMode !== 'search') applyVoiceMode('search');
    if (voiceMode !== 'search') return;
    voiceQuery = intent.search ? intent.query : text;
    if (!voiceQuery) voiceQuery = text;
    runSearchSoon(320);
  }

  function openHit(btn) {
    var kind = btn.getAttribute('data-hit-kind');
    var id = btn.getAttribute('data-hit-id');
    if (!id) return;
    stopRec(true);
    closeSheet('voiceSheet');
    if (kind === 'memo') {
      setView('memo');
      openMemo(id);
    } else {
      setView('home');
      openDetail(id);
    }
  }

  function paintTranscript() {
    var t = (voiceFinal + (voiceInterim ? ' ' + voiceInterim : '')).replace(/\s+/g, ' ').trim();
    lastTranscript = t;
    if (!voiceTouched) {
      $('vText').value = t;
      if (t) onVoiceText();
    }
  }

  function stopRec(quiet) {
    if (recog) {
      try { recog.onend = null; } catch (e) {}
      try { recog.onresult = null; } catch (e) {}
      try { recog.onerror = null; } catch (e) {}
      try { recog.stop(); } catch (e) {}
      try { recog.abort(); } catch (e) {}
    }
    recog = null;
    recOn = false;
    setMic(false);
    paintTranscript();
    if (!quiet) setVoiceState('멈췄어요 · 다시 눌러 이어서 말할 수 있어요');
  }

  function startRec() {
    if (voiceBusy) return;
    if (!srSupported()) {
      setVoiceState('마이크를 쓸 수 없어요 · 아래에 직접 입력해 주세요');
      try { $('vText').focus(); } catch (e) {}
      return;
    }
    var Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    try { recog = new Ctor(); } catch (e) { recog = null; }
    if (!recog) {
      setVoiceState('마이크를 쓸 수 없어요 · 아래에 직접 입력해 주세요');
      return;
    }
    recog.lang = 'ko-KR';
    recog.continuous = true;
    recog.interimResults = true;
    var self = recog;
    var startedNow = false;
    var watchdog = null;
    recog.onstart = function () {
      startedNow = true;
      clearTimeout(watchdog);
      recOn = true;
      setMic(true);
      setVoiceState('듣고 있어요 · 다 말하면 버튼을 다시 눌러 주세요');
    };
    recog.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i];
        var txt = r[0] && r[0].transcript ? r[0].transcript : '';
        if (r.isFinal) voiceFinal = (voiceFinal ? voiceFinal + ' ' : '') + txt.trim();
        else interim += txt;
      }
      voiceInterim = interim;
      paintTranscript();
    };
    recog.onerror = function (e) {
      var code = e && e.error ? String(e.error) : '';
      stopRec(true);
      if (code === 'not-allowed' || code === 'service-not-allowed') setVoiceState('마이크 권한이 꺼져 있어요 · 아래에 직접 입력해 주세요');
      else if (code === 'no-speech') setVoiceState('소리가 들리지 않았어요 · 다시 눌러 말해 주세요');
      else setVoiceState('받아쓰기를 멈췄어요 · 아래에 직접 입력해도 돼요');
    };
    recog.onend = function () {
      clearTimeout(watchdog);
      if (recog !== self) return;
      recog = null;
      recOn = false;
      setMic(false);
      paintTranscript();
      if (voiceFinal) setVoiceState('다 말했으면 아래 메모에 저장을 눌러 주세요');
      else if (!startedNow) setVoiceState('마이크가 바로 꺼졌어요 · 아래에 직접 입력해 주세요');
    };
    try { recog.start(); } catch (e) {
      recog = null;
      setVoiceState('마이크를 열지 못했어요 · 아래에 직접 입력해 주세요');
      return;
    }
    setVoiceState('마이크를 여는 중…');
    /* a recognizer that never starts (no speech service, blocked mic) is
       told apart from one that is simply listening */
    watchdog = setTimeout(function () {
      if (recog !== self || startedNow) return;
      try { self.abort(); } catch (e) {}
      if (recog === self) { recog = null; recOn = false; }
      setMic(false);
      setVoiceState('마이크가 응답하지 않아요 · 아래에 직접 입력해 주세요');
    }, 2600);
  }

  function tidyText(t) {
    return String(t || '')
      .split(/\n+/)
      .map(function (s) { return s.replace(/\s+/g, ' ').trim(); })
      .filter(Boolean)
      .join('\n')
      .slice(0, 8000);
  }

  function parseGeminiJson(txt) {
    var s = String(txt || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var obj = null;
    try { obj = JSON.parse(s); } catch (e) {
      var m = s.match(/\{[\s\S]*\}/);
      if (m) { try { obj = JSON.parse(m[0]); } catch (e2) { obj = null; } }
    }
    return obj && typeof obj === 'object' ? obj : null;
  }

  /* one model chain for every Gemini call: the first name that answers wins */
  function geminiCall(prompt, maxTokens) {
    var models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest'];
    function attempt(i) {
      if (i >= models.length) return Promise.reject(new Error('모델 응답 없음'));
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] +
        ':generateContent?key=' + encodeURIComponent(geminiKey);
      var body = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: maxTokens || 512,
          responseMimeType: 'application/json'
        }
      };
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (res) {
        if (res.status === 404 || res.status === 400) return attempt(i + 1);
        if (!res.ok) {
          return res.text().then(function (t) {
            var msg = '';
            try { msg = (JSON.parse(t).error || {}).message || ''; } catch (e) {}
            if (res.status === 429) throw new Error('무료 사용량이 잠시 넘었어요');
            if (res.status === 401 || res.status === 403) throw new Error('키가 올바르지 않거나 권한이 없어요');
            throw new Error(msg || ('Gemini 응답 오류 (' + res.status + ')'));
          });
        }
        return res.json().then(function (j) {
          var cand = (j.candidates || [])[0] || {};
          var parts = (cand.content || {}).parts || [];
          return (parts[0] || {}).text || '';
        });
      });
    }
    return attempt(0);
  }

  function geminiRefine(text) {
    var prompt = '다음은 사용자가 마이크로 말한 메모를 받아쓴 글이다. 내용을 한국어로 다듬어 JSON 하나만 출력해라. ' +
      '형식: {"title": "20자 이내 제목", "memo": "3~6줄로 정리한 메모"}. ' +
      '원문에 없는 내용은 더하지 말고, 맞춤법과 중복만 고쳐라.\n\n원문:\n' + text;
    return geminiCall(prompt, 512).then(function (txt) {
      var obj = parseGeminiJson(txt);
      if (!obj || (!obj.title && !obj.memo)) throw new Error('정리 결과를 읽지 못했어요');
      return { title: String(obj.title || '').trim(), memo: String(obj.memo || '').trim() };
    });
  }

  function geminiSummary(title, desc) {
    if (!geminiKey || !desc) return Promise.resolve('');
    var prompt = '다음 웹페이지 정보를 한국어 1~3줄 요약으로 만들어라. ' +
      '페이지에 담긴 내용만 쓰고 추측은 하지 마라. 60~160자, 줄바꿈 없이 한 문단. ' +
      'JSON만 출력: {"summary": "..."}\n\n제목: ' + String(title || '').slice(0, 200) +
      '\n설명: ' + String(desc).slice(0, 1200);
    return geminiCall(prompt, 256).then(function (txt) {
      var obj = parseGeminiJson(txt);
      var s = obj && obj.summary ? cleanSummaryText(obj.summary) : '';
      return s.slice(0, 300);
    });
  }

  /* query words for the archive search: Gemini names them when a key is set */
  function geminiKeywords(query) {
    if (!geminiKey) return Promise.resolve([]);
    var prompt = '사용자가 자기 아카이브에서 찾으려는 말이다. 검색에 쓸 핵심 키워드와 비슷한 말을 2~5개 뽑아라. ' +
      'JSON만 출력: {"keywords": ["..."]}\n\n말: ' + query;
    return geminiCall(prompt, 200).then(function (txt) {
      var obj = parseGeminiJson(txt);
      var list = obj && Array.isArray(obj.keywords) ? obj.keywords : [];
      return list.map(function (k) { return String(k).trim(); }).filter(function (k) { return k && k.length <= 20; }).slice(0, 6);
    }).catch(function () { return []; });
  }

  function finishVoice(text, ai) {
    var title = ai && ai.title ? String(ai.title) : memoTitle(text);
    var body = ai && ai.memo ? String(ai.memo) : tidyText(text);
    var m = normalizeMemo({
      id: memoUid(), title: title, text: body, source: ai ? 'voice-ai' : 'voice',
      createdAt: new Date().toISOString()
    });
    if (!m) return;
    memos.push(m);
    persistMemo(m);
    unmarkMemoDeleted(m.id);
    closeSheet('voiceSheet');
    render();
    ghTouch();
    toast(ai ? 'AI가 정리한 음성 메모를 저장했어요' : '음성 메모를 저장했어요', '메모 보기', function () { setView('memo'); });
  }

  function saveVoice() {
    if (voiceBusy) return;
    var text = $('vText').value.trim();
    if (!text) {
      $('vErr').hidden = false;
      $('vErr').textContent = '말한 내용이나 직접 적은 내용이 있어야 저장할 수 있어요.';
      return;
    }
    $('vErr').hidden = true;
    stopRec(true);
    if (!geminiKey) {
      finishVoice(text, null);
      return;
    }
    voiceBusy = true;
    $('vSave').disabled = true;
    $('vSave').textContent = 'AI가 정리하는 중…';
    geminiRefine(text).then(function (out) {
      finishVoice(text, out);
    }).catch(function (err) {
      $('vErr').hidden = false;
      $('vErr').textContent = 'AI 정리를 건너뛰고 받아쓴 내용을 그대로 저장했어요. (' + ((err && err.message) ? err.message : '응답 오류') + ')';
      finishVoice(text, null);
    }).then(function () {
      voiceBusy = false;
      $('vSave').disabled = false;
      $('vSave').textContent = '메모에 저장';
    });
  }

  /* ------------------------------------------------------------------ *
   * backup
   * ------------------------------------------------------------------ */

  function exportJson() {
    var payload = {
      app: 'yeji-archive', version: 6, exportedAt: new Date().toISOString(),
      items: items, tags: tags, tagsAt: tagsAt,
      memos: memos, deletedMemoIds: memoDeleted,
      localEvents: localEvents, deletedEventIds: eventDeleted
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'yeji-archive-' + stamp() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    toast('백업 파일을 내려받았어요');
  }

  function importJson(file) {
    if (!file) return;
    file.text().then(function (txt) {
      var data;
      try { data = JSON.parse(txt); } catch (e) { toast('JSON 파일을 읽을 수 없어요'); return; }
      var arr = Array.isArray(data) ? data : (data && data.items);
      if (!Array.isArray(arr)) { toast('백업 파일 형식이 아니에요'); return; }
      if (!Array.isArray(data) && Array.isArray(data.tags)) {
        tags = sanitizeTagList(data.tags);
        tagsAt = data.tagsAt ? String(data.tagsAt) : new Date().toISOString();
        saveTags();
        closeTagAdd();
        tagHint('');
      }
      var added = 0, updated = 0;
      var now = new Date().toISOString();
      arr.forEach(function (raw) {
        var it = normalizeItem(raw);
        if (!it) return;
        var ex = byId(it.id);
        if (ex) {
          ex.url = it.url; ex.title = it.title; ex.note = it.note; ex.tags = it.tags;
          ex.photo = it.photo || ex.photo; ex.status = it.status; ex.savedTo = it.savedTo;
          ex.completedAt = it.completedAt; ex.createdAt = it.createdAt;
          ex.thumb = it.thumb || ex.thumb; ex.site = it.site || ex.site;
          ex.titleLocked = it.titleLocked || ex.titleLocked;
          ex.metaState = it.metaState;
          ex.updatedAt = now;
          unmarkDeleted(ex.id);
          persist(ex);
          updated++;
        } else {
          it.updatedAt = now;
          unmarkDeleted(it.id);
          items.push(it);
          persist(it);
          added++;
        }
      });
      render();
      toast(added + '개 추가 · ' + updated + '개 갱신했어요');
      ghTouch();
      if (!Array.isArray(data) && Array.isArray(data.memos)) importMemos(data.memos);
    }).catch(function () { toast('백업 파일을 읽을 수 없어요'); });
  }

  function importMemos(arr) {
    var added = 0, updated = 0;
    var now = new Date().toISOString();
    arr.forEach(function (raw) {
      var m = normalizeMemo(raw);
      if (!m) return;
      var ex = memoById(m.id);
      if (ex) {
        ex.title = m.title;
        ex.text = m.text || ex.text;
        ex.source = m.source;
        ex.updatedAt = now;
        unmarkMemoDeleted(ex.id);
        persistMemo(ex);
        updated++;
      } else {
        m.updatedAt = now;
        unmarkMemoDeleted(m.id);
        memos.push(m);
        persistMemo(m);
        added++;
      }
    });
    if (added || updated) toast('메모 ' + added + '개 추가 · ' + updated + '개 갱신');
    render();
    ghTouch();
  }

  /* ------------------------------------------------------------------ *
   * github sync
   * ------------------------------------------------------------------ */

  function mkErr(msg, status) {
    var e = new Error(msg);
    if (status) e.status = status;
    return e;
  }

  function stampOf(it) {
    return (it && (it.updatedAt || it.completedAt || it.createdAt)) || '';
  }

  function fmtClock(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function readDeleted() {
    try {
      var raw = localStorage.getItem(GH_LS_DEL);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    } catch (e) { return {}; }
  }

  function writeDeleted() {
    try { localStorage.setItem(GH_LS_DEL, JSON.stringify(deleted)); } catch (e) {}
  }

  function markDeleted(id, ts) {
    var t = ts || new Date().toISOString();
    if (!deleted[id] || deleted[id] < t) deleted[id] = t;
    writeDeleted();
  }

  function unmarkDeleted(id) {
    if (!deleted[id]) return;
    delete deleted[id];
    writeDeleted();
  }

  function readMemoDeleted() {
    try {
      var raw = localStorage.getItem(GH_LS_MDEL);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    } catch (e) { return {}; }
  }

  function writeMemoDeleted() {
    try { localStorage.setItem(GH_LS_MDEL, JSON.stringify(memoDeleted)); } catch (e) {}
  }

  function markMemoDeleted(id, ts) {
    var t = ts || new Date().toISOString();
    if (!memoDeleted[id] || memoDeleted[id] < t) memoDeleted[id] = t;
    writeMemoDeleted();
  }

  function unmarkMemoDeleted(id) {
    if (!memoDeleted[id]) return;
    delete memoDeleted[id];
    writeMemoDeleted();
  }

  function loadSyncSettings() {
    try { ghToken = String(localStorage.getItem(GH_LS_TOKEN) || '').trim(); } catch (e) { ghToken = ''; }
    try {
      var r = String(localStorage.getItem(GH_LS_REPO) || '').trim();
      ghRepo = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(r) ? r : ghRepo;
    } catch (e) {}
    deleted = readDeleted();
    memoDeleted = readMemoDeleted();
    if (ghToken) ghState = 'ok';
  }

  function saveSyncSettings() {
    try {
      localStorage.setItem(GH_LS_TOKEN, ghToken);
      localStorage.setItem(GH_LS_REPO, ghRepo);
    } catch (e) {}
  }

  function ghHeaders(token, accept) {
    return {
      'Authorization': 'Bearer ' + (token || ghToken),
      'Accept': accept || 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
  }

  function b64utf8(text) {
    var bytes = new TextEncoder().encode(text);
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  function unb64utf8(b64) {
    var bin = atob(String(b64).replace(/\s+/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function mb(bytes) {
    return (Math.round(bytes / 1024 / 102.4) / 10) + 'MB';
  }

  function apiErr(status, text) {
    var msg = '';
    try { msg = (JSON.parse(text) || {}).message || ''; } catch (e) {}
    if (status === 401) return mkErr('토큰이 올바르지 않아요 (401)', 401);
    if (status === 403) return mkErr('권한이 부족해요 (403) — 토큰에 이 저장소의 Contents 쓰기 권한이 필요해요', 403);
    if (status === 404) return mkErr('저장소를 찾을 수 없어요 (404) — 이름과 권한을 확인해 주세요', 404);
    if (status === 409 || status === 422) return mkErr('동기화가 겹쳤어요 (' + status + ')', status);
    return mkErr('GitHub 응답 오류 (' + status + ')' + (msg ? ' · ' + msg : ''), status);
  }

  /* --- merge --- */

  function stateSig(state) {
    var itemsSig = [];
    var delSig = [];
    var list = (state && state.items) || [];
    for (var i = 0; i < list.length; i++) itemsSig.push(list[i].id + '@' + stampOf(list[i]));
    itemsSig.sort();
    var del = (state && state.deleted) || {};
    for (var k in del) {
      if (Object.prototype.hasOwnProperty.call(del, k)) delSig.push(k + '@' + del[k]);
    }
    delSig.sort();
    var memoSig = [];
    var mlist = (state && state.memos) || [];
    for (var j = 0; j < mlist.length; j++) memoSig.push(mlist[j].id + '@' + stampOfMemo(mlist[j]));
    memoSig.sort();
    var mDel = (state && state.memoDeleted) || {};
    var mDelSig = [];
    for (var mk in mDel) {
      if (Object.prototype.hasOwnProperty.call(mDel, mk)) mDelSig.push(mk + '@' + mDel[mk]);
    }
    mDelSig.sort();
    var tSig = ((state && Array.isArray(state.tags)) ? state.tags : []).join('~') + '@' + ((state && state.tagsAt) || '');

    var evSig = [];
    var evList = (state && state.localEvents) || [];
    for (var e = 0; e < evList.length; e++) evSig.push(evList[e].id + '@' + stampOfEvent(evList[e]));
    evSig.sort();
    var evDelSig = [];
    var evDel = (state && state.eventDeleted) || {};
    for (var ek in evDel) {
      if (Object.prototype.hasOwnProperty.call(evDel, ek)) evDelSig.push(ek + '@' + evDel[ek]);
    }
    evDelSig.sort();

    var calSig = [];
    var calList = (state && state.calendarEvents) || [];
    for (var g = 0; g < calList.length; g++) calSig.push(calList[g].id + '@' + (calList[g].updatedAt || calList[g].start));
    calSig.sort();

    return itemsSig.join(',') + '|' + delSig.join(',') + '|t:' + tSig +
      '|m:' + memoSig.join(',') + '|md:' + mDelSig.join(',') +
      '|e:' + evSig.join(',') + '|ed:' + evDelSig.join(',') +
      '|c:' + ((state && state.calSyncedAt) || '') + '*' + calSig.join(',');
  }

  /* the same rules for both stores: newest record wins, tombstones stop a
     delete from coming back on the other device */
  function mergeRecords(localList, remoteList, del, stamp) {
    stamp = stamp || stampOf;
    var localMap = {};
    var remoteMap = {};
    var i, id;
    for (i = 0; i < localList.length; i++) localMap[localList[i].id] = localList[i];
    for (i = 0; i < remoteList.length; i++) remoteMap[remoteList[i].id] = remoteList[i];

    var ids = {};
    for (id in localMap) ids[id] = 1;
    for (id in remoteMap) ids[id] = 1;

    var out = [];
    for (id in ids) {
      var L = localMap[id];
      var R = remoteMap[id];
      var pick = null;
      if (L && R) pick = stamp(R) > stamp(L) ? R : L;
      else pick = L || R || null;
      var t = del[id];
      if (pick && t) {
        if (stamp(pick) > t) delete del[id];
        else pick = null;
      }
      if (pick) out.push(pick);
    }
    return out;
  }

  function collectTombstones(dest, src) {
    if (!src || typeof src !== 'object') return;
    for (var k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      var v = String(src[k] || '');
      if (!dest[k] || v > dest[k]) dest[k] = v;
    }
  }

  function mergeState(localItems, localDel, remote) {
    var del = {};
    collectTombstones(del, localDel);
    collectTombstones(del, remote && remote.deleted);

    var out = mergeRecords(localItems, (remote && remote.items) || [], del, stampOf);

    var mDel = {};
    collectTombstones(mDel, memoDeleted);
    collectTombstones(mDel, remote && (remote.memoDeleted || remote.deletedMemoIds));
    var outMemos = mergeRecords(memos, (remote && remote.memos) || [], mDel, stampOfMemo);

    /* the tag list is one value, not a set of records: the later edit wins.
       A file from before this field existed simply keeps the local list. */
    var outTags = tags.slice();
    var outTagsAt = tagsAt;
    if (remote && Array.isArray(remote.tags)) {
      var rTagsAt = String(remote.tagsAt || '');
      if (rTagsAt > String(tagsAt || '')) {
        outTags = sanitizeTagList(remote.tags);
        outTagsAt = remote.tagsAt ? String(remote.tagsAt) : null;
      }
    }
    var sched = mergeSchedule(eventDeleted, remote);
    return {
      items: out, deleted: del, tags: outTags, tagsAt: outTagsAt, memos: outMemos, memoDeleted: mDel,
      localEvents: sched.localEvents, eventDeleted: sched.eventDeleted,
      calendarEvents: sched.calendarEvents, calSyncedAt: sched.calSyncedAt
    };
  }

  /* --- the schedule merges too: google events are one snapshot from the
     private file, the events written here are records with tombstones --- */

  function mergeSchedule(localDel, remote) {
    var evDel = {};
    collectTombstones(evDel, localDel);
    collectTombstones(evDel, remote && remote.eventDeleted);
    var outLocal = mergeRecords(localEvents, (remote && remote.localEvents) || [], evDel, stampOfEvent);

    var outCal = calendarEvents.slice();
    var outCalAt = calSyncedAt;
    if (remote && Array.isArray(remote.calendarEvents)) {
      var rAt = String(remote.calendarSyncedAt || '');
      if (!outCal.length || rAt >= String(calSyncedAt || '')) {
        outCal = remote.calendarEvents;
        outCalAt = remote.calendarSyncedAt || outCalAt;
      }
    }
    return { localEvents: outLocal, eventDeleted: evDel, calendarEvents: outCal, calSyncedAt: outCalAt };
  }

  function cleanItem(it) {
    return {
      id: it.id,
      url: it.url || '',
      title: it.title || '',
      titleLocked: !!it.titleLocked,
      note: it.note || '',
      summary: it.summary || '',
      summaryLocked: !!it.summaryLocked,
      tags: it.tags || [],
      photo: it.photo || '',
      thumb: it.thumb || '',
      site: it.site || '',
      metaState: it.metaState || 'done',
      status: it.status === 'done' ? 'done' : 'inbox',
      savedTo: it.savedTo || null,
      createdAt: it.createdAt || null,
      completedAt: it.completedAt || null,
      updatedAt: stampOf(it) || null
    };
  }

  function pruneTombstones(map) {
    var cut = Date.now() - 365 * 24 * 3600 * 1000;
    var out = {};
    for (var k in map) {
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      var t = Date.parse(map[k]);
      if (isNaN(t) || t >= cut) out[k] = map[k];
    }
    return out;
  }

  function cleanMemo(m) {
    return {
      id: m.id,
      title: m.title || '',
      text: m.text || '',
      source: m.source || 'manual',
      createdAt: m.createdAt || null,
      updatedAt: stampOfMemo(m) || null
    };
  }

  function cleanEvent(g) {
    return {
      id: g.id,
      title: g.title || '',
      start: g.start || '',
      end: g.end || '',
      allDay: !!g.allDay,
      calendarName: g.calendarName || '',
      location: g.location || '',
      description: g.description || '',
      htmlLink: g.htmlLink || '',
      source: 'google',
      updatedAt: g.updatedAt || g.start || null
    };
  }

  function cleanLocalEvent(e) {
    return {
      id: e.id,
      title: e.title || '',
      date: e.date || '',
      time: e.time || '',
      note: e.note || '',
      updatedAt: stampOfEvent(e) || null
    };
  }

  function buildPayload(state) {
    return {
      app: 'yeji-archive',
      schema: 6,
      updatedAt: new Date().toISOString(),
      items: ((state && state.items) || []).map(cleanItem),
      deleted: pruneTombstones((state && state.deleted) || {}),
      tags: ((state && Array.isArray(state.tags)) ? state.tags : tags).slice(0, TAG_MAX),
      tagsAt: (state && state.tagsAt) || tagsAt || null,
      memos: ((state && state.memos) || []).map(cleanMemo),
      deletedMemoIds: pruneTombstones((state && state.memoDeleted) || {}),
      calendarEvents: ((state && state.calendarEvents) || calendarEvents).map(cleanEvent),
      calendarSyncedAt: (state && state.calSyncedAt) || calSyncedAt || null,
      localEvents: ((state && state.localEvents) || localEvents).map(cleanLocalEvent),
      deletedEventIds: pruneTombstones((state && state.eventDeleted) || eventDeleted)
    };
  }

  function applyMerged(merged) {
    var before = stateSig({
      items: items, deleted: deleted, tags: tags, tagsAt: tagsAt, memos: memos, memoDeleted: memoDeleted,
      localEvents: localEvents, eventDeleted: eventDeleted, calendarEvents: calendarEvents, calSyncedAt: calSyncedAt
    });
    var after = stateSig(merged);
    if (before === after) return false;

    var prev = {};
    items.forEach(function (it) { prev[it.id] = it; });
    var next = merged.items.slice();
    var keep = {};
    next.forEach(function (it) { keep[it.id] = 1; });

    var prevMemos = {};
    memos.forEach(function (m) { prevMemos[m.id] = m; });
    var nextMemos = merged.memos || memos.slice();
    var keepMemos = {};
    nextMemos.forEach(function (m) { keepMemos[m.id] = 1; });

    items = next;
    deleted = merged.deleted || {};
    writeDeleted();
    memos = nextMemos;
    memoDeleted = merged.memoDeleted || {};
    writeMemoDeleted();
    if (Array.isArray(merged.tags)) {
      tags = sanitizeTagList(merged.tags);
      tagsAt = merged.tagsAt || tagsAt;
      saveTags();
    }

    /* the schedule: local events and their tombstones, and the google
       snapshot the private file carries */
    if (Array.isArray(merged.localEvents)) {
      localEvents = merged.localEvents.map(normLocalEvent).filter(Boolean);
      saveLocalEvents();
    }
    if (merged.eventDeleted && typeof merged.eventDeleted === 'object') {
      eventDeleted = merged.eventDeleted;
      writeEventDeleted();
    }
    if (Array.isArray(merged.calendarEvents)) {
      calendarEvents = merged.calendarEvents.map(normGoogleEvent).filter(Boolean);
    }
    if (merged.calSyncedAt) calSyncedAt = merged.calSyncedAt;
    saveCalendar();

    if (idbOk) {
      next.forEach(function (it) {
        var old = prev[it.id];
        if (!old || stampOf(old) !== stampOf(it)) idbPut(it);
      });
      Object.keys(prev).forEach(function (id) { if (!keep[id]) idbDel(id); });
      nextMemos.forEach(function (m) {
        var old = prevMemos[m.id];
        if (!old || stampOfMemo(old) !== stampOfMemo(m)) idbPut(m, MEMO_STORE);
      });
      Object.keys(prevMemos).forEach(function (id) { if (!keepMemos[id]) idbDel(id, MEMO_STORE); });
    } else {
      lsSet(items);
      lsSetMemos();
    }
    if (currentSheet === 'detailSheet') paintDetail();
    if (view === 'calendar') paintCalendar();
    setTimeout(backfillSummaries, 4000);
    return true;
  }

  /* --- remote --- */

  function parseRemote(text) {
    var data = null;
    try { data = JSON.parse(text); } catch (e) { throw mkErr('원격 파일 형식이 올바르지 않아요'); }
    if (!data || typeof data !== 'object') throw mkErr('원격 파일 형식이 올바르지 않아요');

    var arr = Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : []);
    var del = (!Array.isArray(data) && data.deleted && typeof data.deleted === 'object') ? data.deleted : {};
    var out = [];

    arr.forEach(function (raw) {
      if (!raw || typeof raw !== 'object') return;
      if (raw.deleted === true) {
        var ts = String(raw.updatedAt || raw.deletedAt || raw.createdAt || '');
        if (raw.id && ts && (!del[String(raw.id)] || del[String(raw.id)] < ts)) del[String(raw.id)] = ts;
        return;
      }
      var it = normalizeItem(raw);
      if (it) out.push(it);
    });

    return {
      exists: true,
      items: out,
      deleted: del,
      updatedAt: data.updatedAt || null,
      tags: (!Array.isArray(data) && Array.isArray(data.tags)) ? sanitizeTagList(data.tags) : null,
      tagsAt: (!Array.isArray(data) && data.tagsAt) ? String(data.tagsAt) : null,
      memos: (!Array.isArray(data) && Array.isArray(data.memos)) ? data.memos.map(normalizeMemo).filter(Boolean) : null,
      memoDeleted: (!Array.isArray(data) && (data.deletedMemoIds || data.deletedMemos) && typeof (data.deletedMemoIds || data.deletedMemos) === 'object')
        ? (data.deletedMemoIds || data.deletedMemos) : null,
      calendarEvents: (!Array.isArray(data) && Array.isArray(data.calendarEvents))
        ? data.calendarEvents.map(normGoogleEvent).filter(Boolean) : null,
      calendarSyncedAt: (!Array.isArray(data) && data.calendarSyncedAt) ? String(data.calendarSyncedAt) : null,
      localEvents: (!Array.isArray(data) && Array.isArray(data.localEvents))
        ? data.localEvents.map(normLocalEvent).filter(Boolean) : null,
      eventDeleted: (!Array.isArray(data) && data.deletedEventIds && typeof data.deletedEventIds === 'object')
        ? data.deletedEventIds : null
    };
  }

  function ghGetRemote() {
    var url = GH_API + '/repos/' + ghRepo + '/contents/' + GH_PATH + '?ref=' + GH_BRANCH;
    return fetch(url, { headers: ghHeaders(), cache: 'no-store' }).then(function (res) {
      if (res.status === 404) { ghSha = null; return { exists: false, items: [], deleted: {} }; }
      if (!res.ok) return res.text().then(function (t) { throw apiErr(res.status, t); });
      return res.json().then(function (file) {
        ghSha = (file && file.sha) ? file.sha : null;
        if (file && file.content && file.encoding === 'base64') return parseRemote(unb64utf8(file.content));
        // files over 1MB come back without inline content
        return fetch(url, { headers: ghHeaders(null, 'application/vnd.github.raw'), cache: 'no-store' })
          .then(function (r) {
            if (!r.ok) throw mkErr('원격 파일을 읽지 못했어요 (' + r.status + ')', r.status);
            return r.text();
          })
          .then(parseRemote);
      });
    });
  }

  function ghPutRemote(merged, attempt) {
    var text = JSON.stringify(buildPayload(merged));
    var bytes = new TextEncoder().encode(text).length;
    if (bytes > GH_MAX_BYTES) {
      return Promise.reject(mkErr('데이터가 너무 커서 동기화하지 못했어요 (' + mb(bytes) + ') · 사진을 줄여 주세요'));
    }
    var body = {
      message: 'Archive sync ' + new Date().toISOString().slice(0, 16).replace('T', ' '),
      content: b64utf8(text),
      branch: GH_BRANCH
    };
    if (ghSha) body.sha = ghSha;

    return fetch(GH_API + '/repos/' + ghRepo + '/contents/' + GH_PATH, {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders()),
      cache: 'no-store',
      body: JSON.stringify(body)
    }).then(function (res) {
      if (res.ok) {
        return res.json().then(function (j) {
          if (j && j.content && j.content.sha) ghSha = j.content.sha;
        });
      }
      if (res.status === 409 || res.status === 422) {
        if (attempt >= 3) return res.text().then(function (t) { throw apiErr(res.status, t); });
        return ghGetRemote().then(function (remote) {
          var again = mergeState(items, deleted, remote);
          if (applyMerged(again)) render();
          return ghPutRemote(again, attempt + 1);
        });
      }
      return res.text().then(function (t) { throw apiErr(res.status, t); });
    });
  }

  /* --- sync run --- */

  function ghSync() {
    if (!ghToken) return Promise.resolve();
    if (ghSyncing) { ghPending = true; return ghSyncing; }
    ghState = 'syncing';
    flushSyncUI();

    ghSyncing = ghGetRemote()
      .then(function (remote) {
        var merged = mergeState(items, deleted, remote);
        if (applyMerged(merged)) render();
        var remoteSig = stateSig({
          items: remote.items || [],
          deleted: remote.deleted || {},
          tags: remote.tags || [],
          tagsAt: remote.tagsAt || null,
          memos: remote.memos || [],
          memoDeleted: remote.memoDeleted || {},
          localEvents: remote.localEvents || [],
          eventDeleted: remote.eventDeleted || {},
          calendarEvents: remote.calendarEvents || [],
          calSyncedAt: remote.calendarSyncedAt || null
        });
        var mergedSig = stateSig(merged);
        if (!remote.exists || mergedSig !== remoteSig) return ghPutRemote(merged, 0);
      })
      .then(function () {
        ghState = 'ok';
        ghError = '';
        ghAuthFail = false;
        ghLastSync = new Date().toISOString();
      })
      .catch(function (err) {
        ghState = 'error';
        ghError = (err && err.message) ? err.message : '동기화하지 못했어요';
        if (err && (err.status === 401 || err.status === 403)) ghAuthFail = true;
      })
      .then(function () {
        ghSyncing = null;
        flushSyncUI();
      });

    return ghSyncing;
  }

  function ghRequestSync() {
    if (!ghToken || ghAuthFail) return;
    if (ghSyncing) { ghPending = true; return; }
    ghSync().then(function () {
      if (ghPending) { ghPending = false; ghRequestSync(); }
    });
  }

  function ghResume() {
    if (!ghToken || document.hidden) return;
    var now = Date.now();
    if (now - ghLastResume < 4000) return;
    ghLastResume = now;
    ghRequestSync();
  }

  function ghTouch() {
    if (!ghToken) return;
    ghRequestSync();
  }

  /* --- settings sheet --- */

  function setGhMsg(msg, kind) {
    var el = $('ghMsg');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; el.classList.remove('ok'); return; }
    el.hidden = false;
    el.textContent = msg;
    el.classList.toggle('ok', kind === 'ok');
  }

  function flushSyncUI() {
    var pill = $('syncPill');
    var txt = $('syncText');
    if (!pill || !txt) return;
    pill.classList.remove('on', 'busy', 'err');
    var label = '로컬 전용';
    if (ghToken) {
      if (ghSyncing || ghState === 'syncing') { pill.classList.add('busy'); label = '동기화 중'; }
      else if (ghState === 'error') { pill.classList.add('err'); label = '동기화 오류'; }
      else { pill.classList.add('on'); label = '동기화됨'; }
    }
    txt.textContent = label;
    pill.setAttribute('aria-label', 'GitHub 동기화 · ' + label);

    var foot = $('foot');
    if (foot) foot.textContent = ghToken ? '이 기기와 GitHub 비공개 저장소에 함께 저장됩니다' : '모든 기록은 이 기기에만 저장됩니다';

    refreshSyncSheet();
    refreshSetRows();
    if (view === 'calendar') paintCalStatus();
  }

  function refreshSyncSheet() {
    var off = $('ghOff');
    if (!off) return;
    off.hidden = !ghToken;
    var st = $('ghStat');
    var tx = $('ghStatText');
    st.classList.remove('on', 'busy', 'err');
    if (!ghToken) {
      tx.textContent = '아직 연결하지 않았어요';
    } else if (ghSyncing || ghState === 'syncing') {
      st.classList.add('busy');
      tx.textContent = '동기화하는 중… ' + ghRepo;
    } else if (ghState === 'error') {
      st.classList.add('err');
      tx.textContent = ghError || '동기화하지 못했어요';
    } else {
      st.classList.add('on');
      var when = ghLastSync ? '마지막 동기화 ' + fmtClock(ghLastSync) : '연결됨';
      tx.textContent = when + ' · ' + items.length + '개 · ' + ghRepo;
    }
  }

  function openSyncSheet() {
    $('ghToken').value = '';
    $('ghRepo').value = ghRepo;
    $('ghToken').placeholder = ghToken ? '저장된 토큰 사용 중 · 바꾸려면 새로 입력' : 'ghp_… 또는 github_pat_…';
    setGhMsg('');
    refreshSyncSheet();
    openSheet('syncSheet');
  }

  function readTokenField() {
    return String($('ghToken').value || '').replace(/\s+/g, '');
  }

  function readRepoField() {
    var v = String($('ghRepo').value || '').trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/\/+$/, '');
    return v || ghRepo;
  }

  function ghConnect(btn) {
    var token = readTokenField() || ghToken;
    var repo = readRepoField();
    if (!token) {
      setGhMsg('토큰을 먼저 붙여넣어 주세요.');
      $('ghToken').focus();
      return;
    }
    if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo)) {
      setGhMsg('저장소는 owner/repo 형식으로 적어 주세요.');
      return;
    }
    var label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    setGhMsg('');

    fetch(GH_API + '/repos/' + repo, { headers: ghHeaders(token), cache: 'no-store' })
      .then(function (res) {
        if (res.status === 401) throw mkErr('토큰이 올바르지 않아요 (401)', 401);
        if (res.status === 404) throw mkErr('저장소를 찾을 수 없어요. 이름과 토큰 권한을 확인해 주세요 (404)', 404);
        if (!res.ok) return res.text().then(function (t) { throw apiErr(res.status, t); });
        return res.json();
      })
      .then(function (info) {
        if (info.permissions && info.permissions.push === false) {
          throw mkErr('이 토큰에는 쓰기 권한이 없어요. Contents: Read and write가 필요해요.', 403);
        }
        ghToken = token;
        ghRepo = info.full_name || repo;
        ghSha = null;
        ghAuthFail = false;
        ghState = 'ok';
        saveSyncSettings();
        $('ghToken').value = '';
        $('ghRepo').value = ghRepo;
        $('ghToken').placeholder = '저장된 토큰 사용 중 · 바꾸려면 새로 입력';
        setGhMsg('연결됐어요 · ' + ghRepo + (info.private ? ' (비공개)' : ''), 'ok');
        flushSyncUI();
        return ghSync();
      })
      .then(function () {
        if (!ghToken) return;
        if (ghState === 'error') setGhMsg(ghError);
        else setGhMsg('동기화됐어요 · ' + items.length + '개 항목', 'ok');
      })
      .catch(function (err) {
        setGhMsg((err && err.message) ? err.message : '연결하지 못했어요');
        flushSyncUI();
      })
      .then(function () {
        if (btn) { btn.disabled = false; btn.textContent = label; }
      });
  }

  function ghSyncNow(btn) {
    var typed = readTokenField();
    var repo = readRepoField();
    if (typed || !ghToken || repo !== ghRepo) { ghConnect(btn); return; }

    var label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '동기화 중…'; }
    setGhMsg('');
    ghAuthFail = false;
    ghSync().then(function () {
      if (ghState === 'error') setGhMsg(ghError);
      else setGhMsg('동기화됐어요 · ' + items.length + '개 항목', 'ok');
      if (btn) { btn.disabled = false; btn.textContent = label; }
    });
  }

  function ghDisconnect() {
    confirmSheet('GitHub 동기화를 끊을까요?', '이 브라우저에 저장된 토큰을 지웁니다. 기기의 기록과 저장소의 기록은 그대로 남아요.', '해제', function () {
      ghToken = '';
      ghSha = null;
      ghAuthFail = false;
      ghLastSync = null;
      ghState = 'off';
      ghError = '';
      try { localStorage.removeItem(GH_LS_TOKEN); } catch (e) {}
      $('ghToken').value = '';
      $('ghToken').placeholder = 'ghp_… 또는 github_pat_…';
      setGhMsg('동기화를 껐어요. 이 기기 기록은 그대로예요.', 'ok');
      flushSyncUI();
      toast('동기화를 껐어요');
    });
  }

  /* ------------------------------------------------------------------ *
   * photo
   * ------------------------------------------------------------------ */

  function resizePhoto(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1000;
          var w = img.naturalWidth, h = img.naturalHeight;
          var scale = Math.min(1, max / Math.max(w, h));
          var canvas = document.createElement('canvas');
          canvas.width = Math.round(w * scale);
          canvas.height = Math.round(h * scale);
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          try { resolve(canvas.toDataURL('image/jpeg', 0.82)); } catch (e) { reject(e); }
        };
        img.onerror = reject;
        img.src = fr.result;
      };
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
  }

  /* ------------------------------------------------------------------ *
   * search
   * ------------------------------------------------------------------ */

  function toggleSearch(force) {
    var show = typeof force === 'boolean' ? force : !searchOpen;
    searchOpen = show;
    if (show) {
      render();
      setTimeout(function () { try { $('searchInput').focus({ preventScroll: true }); } catch (e) {} }, 60);
    } else {
      $('searchInput').value = '';
      q = '';
      render();
    }
  }

  /* ------------------------------------------------------------------ *
   * share link (?add= / ?url=)
   * ------------------------------------------------------------------ */

  function handleShare() {
    var p;
    try { p = new URLSearchParams(location.search); } catch (e) { return; }
    var rawAdd = p.get('add') || '';
    var rawUrlParam = p.get('url') || '';
    var rawTitle = p.get('title') || '';
    var rawText = p.get('text') || '';

    if (!rawAdd && !rawUrlParam && !rawText) return;

    var url = extractUrl(rawUrlParam) || extractUrl(rawAdd) || extractUrl(rawText);
    var title = rawTitle.trim();
    var note = rawText.trim();

    if (note && url) {
      note = note.split(url).join(' ');
      if (rawUrlParam) note = note.split(rawUrlParam).join(' ');
      note = note.replace(/\s+/g, ' ').trim();
      if (note === rawAdd.trim()) note = '';
    }
    if (!url && !title && rawAdd) title = rawAdd.trim();

    shareFlow = true;
    if (url) addFromUrl(url, { title: title, note: note });
    else if (title) addNote(title);
    shareFlow = false;

    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  }

  /* ------------------------------------------------------------------ *
   * events
   * ------------------------------------------------------------------ */

  function bind() {
    /* bottom tab bar */
    $('navbar').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-view]');
      if (!b) return;
      setView(b.getAttribute('data-view'));
    });
    $('backBtn').addEventListener('click', function () { setView('profile'); });

    /* the two floating buttons on home */
    $('addFab').addEventListener('click', quickAdd);
    $('addBtn').addEventListener('click', quickAdd);
    $('aiBtn').addEventListener('click', openVoice);

    $('searchBtn').addEventListener('click', function () { toggleSearch(); });
    $('searchInput').addEventListener('input', function () {
      q = this.value.trim().toLowerCase();
      searchOpen = true;
      render();
    });

    $('feedRow').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-feed]');
      if (!b) return;
      feed = b.getAttribute('data-feed') || 'all';
      render();
    });

    /* settings */
    $('settingsBtn').addEventListener('click', openSettings);
    $('settingsSheet').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-set]');
      if (!b) return;
      var act = b.getAttribute('data-set');
      if (act === 'sync') { closeSheet('settingsSheet'); openSyncSheet(); }
      if (act === 'gemini') { closeSheet('settingsSheet'); openGeminiSheet(); }
      if (act === 'export') { closeSheet('settingsSheet'); exportJson(); }
      if (act === 'import') { closeSheet('settingsSheet'); $('importFile').click(); }
      if (act === 'install') { closeSheet('settingsSheet'); doInstall(); }
      if (act === 'about') { closeSheet('settingsSheet'); openSheet('infoSheet'); }
      if (act === 'clearDone') {
        var n = counts().done;
        if (!n) { toast('완료 폴더가 비어 있어요'); return; }
        closeSheet('settingsSheet');
        confirmSheet('완료 폴더를 비울까요?', '완료한 ' + n + '개 항목이 모두 삭제됩니다. 대기 중 항목은 그대로 남습니다.', '비우기', function () {
          var kept = items.filter(function (it) { return it.status !== 'done'; });
          var gone = items.filter(function (it) { return it.status === 'done'; });
          items = kept;
          var now = new Date().toISOString();
          gone.forEach(function (it) { markDeleted(it.id, now); });
          if (idbOk) gone.forEach(function (it) { idbDel(it.id); }); else lsSet(items);
          render();
          toast(gone.length + '개를 비웠어요');
          ghTouch();
        });
      }
    });

    /* gemini key */
    $('gSave').addEventListener('click', function () {
      var v = String($('gKey').value || '').trim();
      if (geminiKey && !v) { setGMsg('이미 저장된 키를 쓰고 있어요. 바꾸려면 새 키를 넣어 주세요.'); return; }
      if (v && v.length < 20) { setGMsg('키가 짧아 보여요. AI Studio에서 받은 키를 그대로 붙여넣어 주세요.'); return; }
      saveGemini(v || geminiKey);
      $('gKey').value = '';
      $('gKey').placeholder = geminiKey ? '저장된 키 사용 중 · 바꾸려면 새로 입력' : 'AIza…';
      setGMsg(geminiKey ? '저장했어요 · 음성 메모를 AI가 정리합니다' : '키를 지웠어요 · 받아쓴 그대로 저장합니다');
      refreshSetRows();
    });
    $('gClear').addEventListener('click', function () {
      saveGemini('');
      $('gKey').value = '';
      $('gKey').placeholder = 'AIza…';
      setGMsg('키를 지웠어요 · 받아쓴 그대로 저장합니다');
      refreshSetRows();
    });

    /* memos */
    $('memoNewBtn').addEventListener('click', function () { openMemo(null); });
    $('mSave').addEventListener('click', saveMemo);
    $('mDel').addEventListener('click', function () {
      var id = editingMemo;
      if (!id) return;
      closeSheet('memoSheet');
      editingMemo = null;
      removeMemo(id);
    });
    $('memoList').addEventListener('click', function (e) {
      var card = e.target.closest('.memo-card');
      if (!card) return;
      openMemo(card.getAttribute('data-memo'));
    });
    $('memoList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.memo-card');
      if (!card) return;
      e.preventDefault();
      openMemo(card.getAttribute('data-memo'));
    });

    /* profile folders */
    $('pFolders').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-fol]');
      if (!b) return;
      var kind = b.getAttribute('data-fol');
      if (kind === 'memo') { setView('memo'); return; }
      if (kind === 'calendar') { setView('calendar'); return; }
      if (kind === 'untagged') { openFolder({ type: 'untagged' }); return; }
      openFolder({ type: 'tag', tag: b.getAttribute('data-tag') || '' });
    });

    /* schedule */
    $('calNewBtn').addEventListener('click', function () { openEventEditor(null); });
    $('calPrev').addEventListener('click', function () {
      if (!calMonth) calMonth = monthOf(todayKey());
      calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1);
      calSel = null;
      render();
    });
    $('calNext').addEventListener('click', function () {
      if (!calMonth) calMonth = monthOf(todayKey());
      calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1);
      calSel = null;
      render();
    });
    $('calToday').addEventListener('click', function () {
      calMonth = monthOf(todayKey());
      calSel = null;
      render();
    });
    $('calGrid').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-day]');
      if (!b) return;
      var k = b.getAttribute('data-day');
      calSel = calSel === k ? null : k;
      if (calSel) calMonth = monthOf(calSel);
      render();
    });
    $('calClear').addEventListener('click', function () {
      calSel = null;
      render();
    });
    $('calRefresh').addEventListener('click', function () {
      if (!ghToken) { openSyncSheet(); return; }
      var btn = this;
      btn.disabled = true;
      ghState = 'syncing';
      flushSyncUI();
      paintCalStatus();
      ghSync().then(function () {
        btn.disabled = false;
        paintCalStatus();
        render();
        toast(ghState === 'error' ? '동기화하지 못했어요' : '구글 캘린더를 새로 고쳤어요');
      });
    });
    $('calList').addEventListener('click', function (e) {
      var row = e.target.closest('[data-ev]');
      if (!row) return;
      openEventDetail(row.getAttribute('data-ev'));
    });
    $('calList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var row = e.target.closest('[data-ev]');
      if (!row) return;
      e.preventDefault();
      openEventDetail(row.getAttribute('data-ev'));
    });
    $('evSave').addEventListener('click', saveEvent);
    $('evDel').addEventListener('click', function () {
      var id = editingEvent;
      if (!id) return;
      confirmSheet('일정을 지울까요?', '앱에 적어 둔 일정만 지웁니다. 구글 캘린더에 있는 일정은 그대로 남아요.', '지우기', function () {
        closeSheet('eventSheet');
        editingEvent = null;
        removeLocalEvent(id);
      });
    });
    $('evTime').addEventListener("keydown", function (e) {
      if (e.key === 'Enter') { e.preventDefault(); saveEvent(); }
    });

    /* voice memo */
    $('vMic').addEventListener('click', function () {
      if (recOn) stopRec(false);
      else startRec();
    });
    $('vSave').addEventListener('click', function () {
      if (voiceMode === 'search') {
        var intent = splitIntent($('vText').value);
        voiceQuery = intent.search ? intent.query : $('vText').value.trim();
        runSearch(voiceQuery, true);
        if (!voiceQuery) {
          $('vErr').hidden = false;
          $('vErr').textContent = '찾고 싶은 말을 먼저 말하거나 적어 주세요.';
        }
        return;
      }
      saveVoice();
    });
    $('vText').addEventListener('input', function () {
      voiceTouched = true;
      onVoiceText();
    });
    $('voiceSheet').addEventListener('click', function (e) {
      var modeBtn = e.target.closest('button[data-mode]');
      if (modeBtn) {
        voiceAuto = false;
        applyVoiceMode(modeBtn.getAttribute('data-mode'));
        if (voiceMode === 'search' && !voiceQuery) voiceQuery = splitIntent($('vText').value).query || $('vText').value.trim();
        runSearchSoon(0);
        return;
      }
      var hit = e.target.closest('button[data-hit-kind]');
      if (hit) { openHit(hit); return; }
      var l = e.target.closest('[data-key-link]');
      if (!l) return;
      closeSheet('voiceSheet');
      openGeminiSheet();
    });

    $('importFile').addEventListener('change', function () {
      importJson(this.files && this.files[0]);
      this.value = '';
    });

    $('filterChips').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-filter]');
      if (!b) return;
      tagFilter = b.getAttribute('data-filter') || '';
      render();
    });

    document.addEventListener('click', function (e) {
      var card = e.target.closest('.card');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var btn = e.target.closest('button[data-act]');
      if (!btn) { openDetail(id); return; }
      var act = btn.getAttribute('data-act');
      if (act === 'done') openSaveSheet(id);
      else if (act === 'back') returnToInbox(id);
      else if (act === 'open') openDetail(id);
    });

    /* a preview image that fails gets one more try through the image proxy,
       then a clean platform card instead of a broken icon */
    document.addEventListener('error', function (e) {
      var img = e.target;
      if (!img || img.tagName !== 'IMG') return;
      if (img.src.indexOf('/maxresdefault.jpg') > -1) {
        img.src = img.src.replace('/maxresdefault.jpg', '/hqdefault.jpg');
        return;
      }
      if (!img.getAttribute('data-fb') && img.src.indexOf('images.weserv.nl') < 0) {
        img.setAttribute('data-fb', '1');
        img.src = proxied(img.src);
        return;
      }
      var card = img.closest('.card');
      if (!card) return;
      var it = byId(card.getAttribute('data-id'));
      if (!it) return;
      it.thumb = '';
      it.metaState = 'fail';
      persist(it);
      render();
    }, true);

    $('dtPv').addEventListener('error', function (e) {
      var img = e.target;
      if (!img || img.tagName !== 'IMG') return;
      if (img.src.indexOf('/maxresdefault.jpg') > -1) {
        img.src = img.src.replace('/maxresdefault.jpg', '/hqdefault.jpg');
        return;
      }
      if (!img.getAttribute('data-fb') && img.src.indexOf('images.weserv.nl') < 0) {
        img.setAttribute('data-fb', '1');
        img.src = proxied(img.src);
        return;
      }
      var it = detailId ? byId(detailId) : null;
      if (!it) return;
      it.thumb = '';
      it.metaState = 'fail';
      persist(it);
      paintDetail();
      render();
    }, true);

    $('dtTags').addEventListener('click', function (e) {
      var add = e.target.closest('button[data-newtag]');
      if (add) { openTagAdd(); return; }
      var b = e.target.closest('button[data-tag]');
      if (!b) return;
      var name = b.getAttribute('data-tag');
      if (tagEdit) removeTag(name);
      else toggleTag(name);
    });
    $('dtTagEdit') && $('dtTagEdit').addEventListener('click', function () {
      tagEdit = !tagEdit;
      if (!tagEdit) closeTagAdd();
      paintDetail();
    });
    $('dtTagRestore') && $('dtTagRestore').addEventListener('click', restoreDefaultTags);
    $('dtTagForm') && $('dtTagForm').addEventListener('submit', function (e) {
      e.preventDefault();
      addTag($('dtTagInput').value);
    });
    $('dtName').addEventListener('input', queueDetailSave);
    $('dtNote').addEventListener('input', queueDetailSave);
    $('dtSummary').addEventListener('input', queueDetailSave);
    $('dtName').addEventListener('blur', function () { saveDetailText(true); });
    $('dtNote').addEventListener('blur', function () { saveDetailText(); });
    $('dtSummary').addEventListener('blur', function () { saveDetailText(); });
    $('dtDone').addEventListener('click', function () {
      var it = detailId ? byId(detailId) : null;
      if (!it) return;
      if (it.status === 'done') {
        closeSheet('detailSheet');
        returnToInbox(it.id);
      }
      openSaveSheet(it.id);
    });
    $('dtDel').addEventListener('click', function () {
      var id = detailId;
      if (!id) return;
      closeSheet('detailSheet');
      removeItem(id);
    });
    $('dtRetry').addEventListener('click', retryMeta);
    $('dtPhotoBtn').addEventListener('click', function () { $('dtPhoto').click(); });
    $('dtPhoto').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      detailPhoto(f);
      e.target.value = '';
    });
    $('dtPhotoDel').addEventListener('click', function () {
      var it = detailId ? byId(detailId) : null;
      if (!it) return;
      it.photo = '';
      it.updatedAt = new Date().toISOString();
      persist(it);
      paintDetail();
      ghTouch();
    });

    $('saveOpts').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-key]');
      if (!b) return;
      var key = b.getAttribute('data-key');
      if (key === 'custom') {
        $('saveCustom').hidden = false;
        $('customInput').focus();
        return;
      }
      var t = null;
      for (var i = 0; i < SAVE_TARGETS.length; i++) if (SAVE_TARGETS[i].key === key) t = SAVE_TARGETS[i];
      applyTarget(key, t ? t.label : '저장처');
    });

    $('customCancel').addEventListener('click', function () {
      $('saveCustom').hidden = true;
    });
    $('customOk').addEventListener('click', function () {
      var label = $('customInput').value.trim();
      if (!label) { $('customInput').focus(); return; }
      applyTarget('custom', label);
    });
    $('customInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); $('customOk').click(); }
    });

    $('pasteForm').addEventListener('submit', submitPaste);
    $('pUrl').addEventListener('paste', function () {
      var self = this;
      setTimeout(function () {
        var url = extractUrl(self.value);
        if (url) { self.value = url; setPasteErr(''); }
      }, 0);
    });

    $('pasteBtn').addEventListener('click', pasteFromClipboard);

    $('confirmOk').addEventListener('click', function () {
      var fn = confirmRun;
      confirmRun = null;
      closeSheet('confirmSheet');
      if (fn) fn();
    });

    $('scrim').addEventListener('click', function () { closeSheet(); });
    document.addEventListener('click', function (e) {
      var closer = e.target.closest('[data-close]');
      if (closer) {
        var sheet = closer.closest('.sheet');
        if (sheet) closeSheet(sheet.id);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (currentSheet) closeSheet();
      }
    });

    // a paste anywhere while the paste sheet is open fills the link
    document.addEventListener('paste', function (e) {
      if (currentSheet !== 'pasteSheet') return;
      var data = e.clipboardData || window.clipboardData;
      if (!data) return;
      var text = data.getData('text');
      var url = extractUrl(text);
      if (!url) return;
      if (document.activeElement === $('pUrl')) return;
      e.preventDefault();
      $('pUrl').value = url;
      setPasteErr('');
    });

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      installEvent = e;
    });

    // github sync
    $('syncPill').addEventListener('click', openSyncSheet);
    $('ghTest').addEventListener('click', function () { ghConnect(this); });
    $('ghNow').addEventListener('click', function () { ghSyncNow(this); });
    $('ghOff').addEventListener('click', ghDisconnect);
    $('ghToken').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); ghConnect($('ghTest')); }
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) ghResume();
    });
    window.addEventListener('focus', ghResume);
    window.addEventListener('online', ghResume);
    setInterval(ghResume, 60000);
  }

  function doInstall() {
    if (installEvent) {
      installEvent.prompt();
      installEvent = null;
      return;
    }
    openSheet('infoSheet');
    toast('Safari 공유 → 홈 화면에 추가');
  }

  /* ------------------------------------------------------------------ *
   * service worker
   * ------------------------------------------------------------------ */

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var hadController = !!navigator.serviceWorker.controller;
    var refreshed = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || refreshed) return;
      refreshed = true;
      location.reload();
    });
    var started = false;
    function start() {
      if (started) return;
      started = true;
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start);
  }

  /* ------------------------------------------------------------------ *
   * boot
   * ------------------------------------------------------------------ */

  function boot() {
    loadTags();
    loadGemini();
    loadSyncSettings();
    loadCalendar();
    bind();
    openDB().then(function (handle) {
      db = handle;
      idbOk = !!db;
      return Promise.all([idbAll(STORE), idbAll(MEMO_STORE)]);
    }).then(function (lists) {
      var list = lists && lists[0];
      var mlist = lists && lists[1];
      if (Array.isArray(list)) {
        items = list.map(normalizeItem).filter(Boolean);
      } else {
        idbOk = false;
        items = lsAll().map(normalizeItem).filter(Boolean);
      }
      memos = (Array.isArray(mlist) && idbOk ? mlist : lsMemos()).map(normalizeMemo).filter(Boolean);
      afterBoot();
    }).catch(function () {
      items = lsAll().map(normalizeItem).filter(Boolean);
      memos = lsMemos().map(normalizeMemo).filter(Boolean);
      afterBoot();
    });
  }

  function afterBoot() {
    render();
    flushSyncUI();
    handleShare();
    warmPreviews();
    backfillSummaries();
    registerSW();
    if (ghToken) ghSync();
  }

  /* fill in previews that never finished, plus older entries without one */
  function warmPreviews() {
    var todo = [];
    items.forEach(function (it) {
      if (!it.url) return;
      if (it.metaState === 'loading') todo.push(it.id);
      else if (!it.thumb && it.metaState !== 'fail') todo.push(it.id);
    });
    todo.slice(0, 4).forEach(function (id, i) {
      setTimeout(function () {
        var it = byId(id);
        if (!it) return;
        it.metaState = 'loading';
        persist(it);
        render();
        loadMeta(id);
      }, 400 + i * 900);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* small debug hook used by the release checks (merge rules, sync state) */
  window.ArchiveSync = {
    merge: mergeState,
    sig: stateSig,
    sync: ghSync,
    parse: parseRemote,
    state: function () {
      return {
        token: !!ghToken, repo: ghRepo, sha: ghSha, status: ghState, error: ghError,
        last: ghLastSync, items: items, deleted: deleted,
        memos: memos, memoDeleted: memoDeleted, view: view,
        calendar: calendarEvents.length, calSyncedAt: calSyncedAt,
        localEvents: localEvents, eventDeleted: eventDeleted
      };
    },
    setToken: function (token, repo) {
      ghToken = token || '';
      if (repo) ghRepo = repo;
      ghAuthFail = false;
      return saveSyncSettings();
    },
    add: function (url) { return addFromUrl(url); },
    open: function (id) { openDetail(id); },
    tag: function (id, t) { detailId = id; toggleTag(t); },
    filters: function () { return { tag: tagFilter, used: usedTags() }; },
    tags: function () { return { list: tags.slice(), at: tagsAt, editing: tagEdit }; },
    addTag: function (name) { return addTag(name); },
    removeTag: function (name) { removeTag(name); },
    restoreTags: restoreDefaultTags,
    editTags: function (on) { tagEdit = !!on; paintDetail(); },
    payload: function () {
      return buildPayload({
        items: items, deleted: deleted, tags: tags, tagsAt: tagsAt,
        memos: memos, memoDeleted: memoDeleted,
        localEvents: localEvents, eventDeleted: eventDeleted,
        calendarEvents: calendarEvents, calSyncedAt: calSyncedAt
      });
    },
    go: function (name) { setView(name); },
    folder: function (key) { openFolder(key); },
    voice: openVoice,
    memos: function () { return memos.map(function (m) { return { id: m.id, title: m.title, text: m.text, source: m.source }; }); },
    addMemo: function (title, text) {
      var m = normalizeMemo({ id: memoUid(), title: title, text: text, source: 'manual', createdAt: new Date().toISOString() });
      if (!m) return null;
      memos.push(m);
      persistMemo(m);
      render();
      return m;
    },
    /* the schedule tab, for the release checks */
    calendar: {
      set: function (list, at) {
        calendarEvents = (Array.isArray(list) ? list : []).map(normGoogleEvent).filter(Boolean);
        calSyncedAt = at || new Date().toISOString();
        saveCalendar();
        render();
        return calendarEvents.length;
      },
      add: function (title, date, time, note) {
        var ev = normLocalEvent({ id: evUid(), title: title, date: date, time: time, note: note, updatedAt: new Date().toISOString() });
        if (!ev) return null;
        localEvents.push(ev);
        saveLocalEvents();
        render();
        return ev;
      },
      sel: function (k) {
        calSel = k || null;
        if (k) calMonth = monthOf(k);
        render();
        return calSel;
      },
      month: function (k) {
        calMonth = monthOf(k || todayKey());
        calSel = null;
        render();
      },
      list: function () { return allEvents(); },
      local: function () { return localEvents.slice(); },
      syncedAt: function () { return calSyncedAt; },
      template: function (id) {
        var ev = eventById(id);
        return ev ? gcalTemplate(ev) : '';
      },
      merge: function (remote) { return mergeState(items, deleted, remote || {}); }
    },
    setGemini: function (k) { saveGemini(k); refreshSetRows(); return !!geminiKey; },
    search: function (q) { return collectHits(searchTerms(q), String(q || '').toLowerCase()); },
    intent: splitIntent,
    summary: function (t) { return tidySummary(t); }
  };
})();
