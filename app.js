(function () {
"use strict";
// ============================================================
// Core_Util : 文字列・日付・タグ・写真の Exif・小さな図
// ============================================================
function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function(m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
function pad2(n) { return String(n).padStart(2, '0'); }
function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function ym(d) { return ymd(d).slice(0, 7); }
function nowStamp() { var d = new Date(); return ymd(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function normDate(s) { return String(s || '').trim().replace(/\//g, '-').replace('T', ' '); }
function toDate(s) { var m = normDate(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?/); return m ? new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; }
// 並べ替え用にゼロ埋めをそろえる
function dateKey(s) { var d = toDate(s); return d ? ymd(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) : ''; }
function dateLabel(s) { var d = toDate(s); return d ? d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + '（' + '日月火水木金土'[d.getDay()] + '）' : String(s || ''); }
function normKey(t) { return String(t || '').normalize('NFKC').replace(/[\s・\-_()（）【】\[\]「」『』]+/g, '').toLowerCase(); }
function isLiked(v) { return /^(true|1|yes|❤️|♥|○|済)$/i.test(String(v || '').trim()); }
function splitList(s) { return String(s || '').split(',').map(function(x) { return x.trim(); }).filter(Boolean); }

function safeUrl(u) {
  var s = String(u || '').trim();
  if (/^https?:\/\//i.test(s)) return s;
  return /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(s) ? 'https://' + s : '';
}
function domainOf(u) { try { return new URL(safeUrl(u)).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
function mapUrl(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }

// 旧アプリの写真（Google の画像 URL）。それ以外の場所の画像は表示しない
function legacyImg(u, size) {
  var s = String(u || '').trim(), m = s.match(/lh3\.googleusercontent\.com\/d\/([\w-]+)/) || s.match(/\/file\/d\/([\w-]+)/) || s.match(/drive\.google\.com\/.*[?&]id=([\w-]+)/);
  if (m) return 'https://lh3.googleusercontent.com/d/' + m[1] + '=' + size;
  return /^\/photos\//.test(s) ? s : '';
}

var TAG_CHARS = 'a-zA-Z0-9_\\u3040-\\u30ff\\u3400-\\u9fff\\uff10-\\uff19\\uff21-\\uff3a\\uff41-\\uff5a々ー';
function extractTags(text) {
  var re = new RegExp('(?:^|[\\s\\u3000、。,.!?！？()（）「」『』【】\\[\\]])#([' + TAG_CHARS + ']{1,30})', 'g'), out = [], seen = {}, m;
  var src = String(text || '').replace(/https?:\/\/\S+/g, ' ');
  while ((m = re.exec(src)) !== null) {
    re.lastIndex--; // 区切りを共有する隣のタグも拾う
    if (/^\d+$/.test(m[1]) || seen[m[1].toLowerCase()]) continue;
    seen[m[1].toLowerCase()] = true;
    out.push('#' + m[1]);
  }
  return out;
}

// エスケープしてから、リンク・タグ・[写真1] だけを部品に置き換える
// [写真1] の位置に写真を出す（size: 一覧は thumb、詳細は full）
function richText(text, photos, size) {
  var html = '', last = 0, m;
  var re = new RegExp('(https?:\\/\\/[^\\s<>"\'）)」』】]+)|\\[(?:photo|写真)\\s*:?\\s*(\\d+)\\]|(^|[\\s\\u3000、。,.!?！？()（）「」『』【】])(#[' + TAG_CHARS + ']{1,30})', 'gi');
  var s = String(text || '');
  while ((m = re.exec(s)) !== null) {
    html += esc(s.slice(last, m.index));
    if (m[1]) html += '<a href="' + esc(m[1]) + '" target="_blank" rel="noopener noreferrer">' + esc(m[1]) + '</a>';
    else if (m[2]) {
      var p = (photos || [])[m[2] - 1];
      html += p ? '<span class="inline-photo" data-act="lightbox" data-i="' + (m[2] - 1) + '">' + photoTag(p, size || 'full') + '</span>' : esc(m[0]);
    } else html += esc(m[3]) + '<button type="button" class="tag" data-act="tag" data-tag="' + esc(m[4]) + '">' + esc(m[4]) + '</button>';
    last = m.index + m[0].length;
  }
  return html + esc(s.slice(last));
}

// 本文で場所を指定された写真の番号（0 始まり）
function placedPhotos(text, count) {
  var out = [], re = /\[(?:photo|写真)\s*:?\s*(\d+)\]/gi, m;
  while ((m = re.exec(String(text || ''))) !== null) { var i = Number(m[1]) - 1; if (i >= 0 && i < count && out.indexOf(i) < 0) out.push(i); }
  return out;
}
// 評価: 数字・意味の言葉・線
function rateLabel(r) { var n = Math.min(5, Math.floor(Number(r) || 0)), /* 4.0〜4.9 は 4 の言葉 */ g = RATE_GUIDE.filter(function(x) { return x[0] === n; })[0]; return g ? g[1] : ''; }
function ratingBlock(r, cls) {
  var n = Number(r) || 0;
  return n > 0 ? '<div class="rb ' + (cls || '') + '" aria-label="評価 ' + n.toFixed(1) + '"><b>' + n.toFixed(1) + '</b><span><em>' + esc(rateLabel(n)) + '</em><i style="--p:' + Math.min(100, n * 20) + '%"></i></span></div>' : '<div class="rb none ' + (cls || '') + '">未評価</div>';
}

// 5 項目の軽いレーダー図（0 は未評価）
// series: [[値, 'p1'], [値, 'p2']] を渡すと、ふたりの評価を重ねて描く（数字は values = 平均）
function radar(labels, values, size, series) {
  if (!labels.length || !values.some(function(v) { return Number(v) > 0; })) return '';
  var cx = 90, cy = 70, R = 46, n = labels.length, pt = function(i, r) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [(cx + Math.cos(a) * r).toFixed(1), (cy + Math.sin(a) * r).toFixed(1)]; };
  var poly = function(f) { return labels.map(function(_, i) { return pt(i, f(i)).join(','); }).join(' '); };
  var svg = '<svg class="radar" viewBox="-24 -8 228 146" width="' + size + '" height="' + Math.round(size * 146 / 228) + '" role="img" aria-label="' + esc(labels.map(function(l, i) { return l + ' ' + (Number(values[i]) || '-'); }).join('、')) + '">';
  [1, 0.8, 0.6, 0.4, 0.2].forEach(function(k) { svg += '<polygon class="grid" points="' + poly(function() { return R * k; }) + '"/>'; });
  labels.forEach(function(_, i) { var p = pt(i, R); svg += '<line class="axis" x1="' + cx + '" y1="' + cy + '" x2="' + p[0] + '" y2="' + p[1] + '"/>'; });
  (series || [[values, '']]).forEach(function(se) {
    svg += '<polygon class="val ' + se[1] + '" points="' + poly(function(i) { return R * (Number(se[0][i]) || 0) / 5; }) + '"/>';
    if (series) labels.forEach(function(_, i) { var v = Number(se[0][i]) || 0, d = pt(i, R * v / 5); if (v) svg += '<circle class="dot ' + se[1] + '" cx="' + d[0] + '" cy="' + d[1] + '" r="2"/>'; });
  });
  labels.forEach(function(l, i) {
    var v = Number(values[i]) || 0, d = pt(i, R * v / 5), p = pt(i, R + 9), dx = p[0] - cx, anchor = Math.abs(dx) < 8 ? 'middle' : dx > 0 ? 'start' : 'end';
    var y = Math.abs(dx) < 8 ? p[1] - 8 : p[1];
    if (v && !series) svg += '<circle class="dot" cx="' + d[0] + '" cy="' + d[1] + '" r="2"/>';
    svg += '<text x="' + p[0] + '" y="' + y + '" text-anchor="' + anchor + '">' + esc(l.length > 6 ? l.slice(0, 5) + '…' : l) + '<tspan class="n" x="' + p[0] + '" dy="10">' + (v || '—') + '</tspan></text>';
  });
  return svg + '</svg>';
}

// Exif から撮影位置だけを読む（JPEG のみ。写真そのものからは縮小時に落ちる）
function readGps(file) {
  return file.slice(0, 1048576).arrayBuffer().then(function(buf) {
    var v = new DataView(buf), o = 2;
    if (v.byteLength < 12 || v.getUint16(0) !== 0xFFD8) return null;
    while (o + 10 < v.byteLength) {
      var marker = v.getUint16(o), len = v.getUint16(o + 2);
      if (marker === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) { var g = gpsFromTiff(v, o + 10); if (g) return g; }
      if ((marker & 0xFF00) !== 0xFF00 || len < 2) return null;
      o += 2 + len;
    }
    return null;
  }).catch(function() { return null; });
}
function gpsFromTiff(v, t) {
  var le = v.getUint16(t) === 0x4949;
  var entries = function(dir) { var n = v.getUint16(dir, le), out = {}; for (var i = 0; i < n; i++) { var e = dir + 2 + i * 12; out[v.getUint16(e, le)] = e; } return out; };
  var root = entries(t + v.getUint32(t + 4, le));
  if (!root[0x8825]) return null;
  var g = entries(t + v.getUint32(root[0x8825] + 8, le));
  if (!g[2] || !g[4]) return null;
  var deg = function(e) {
    var p = t + v.getUint32(e + 8, le), r = [0, 1, 2].map(function(i) { var d = v.getUint32(p + i * 8 + 4, le); return d ? v.getUint32(p + i * 8, le) / d : 0; });
    return r[0] + r[1] / 60 + r[2] / 3600;
  };
  var ref = function(e) { return e ? String.fromCharCode(v.getUint8(e + 8)) : ''; };
  var lat = deg(g[2]) * (ref(g[1]) === 'S' ? -1 : 1), lng = deg(g[4]) * (ref(g[3]) === 'W' ? -1 : 1);
  return isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0) ? null : { lat: +lat.toFixed(6), lng: +lng.toFixed(6) };
}

var ICONS = {
  log: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', plan: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.700 19.4l1.200-6L3.400 9.300l6-.7z', memo: 'M6 3h9l4 4v14H6zM14 3v5h5', out: 'M12 21s7-6.500 7-12a7 7 0 10-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  plus: 'M12 5v14M5 12h14', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5', gear: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 9.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM8 19.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  flag: 'M6 21V4h11l-2 4 2 4H6',
  body: 'M3 12h4l2.500-5 4 10 2.500-5H21',
  // 天気（細い線の絵）
  wsun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  wpart: 'M8 2.500v1.500M2.500 8H4M4.100 4.100l1 1M11.900 4.100l-1 1M5.600 10.400A3.200 3.200 0 1110.900 7M9 20h8.500a3.500 3.500 0 00.300-7 5 5 0 00-9.400 1.300A2.900 2.900 0 009 20z',
  wcloud: 'M7.500 19h9.500a4 4 0 00.400-8 6 6 0 00-11.300 1.700A3.200 3.200 0 007.500 19z',
  wrain: 'M7.500 14.500h9.500a3.500 3.500 0 00.300-7 5.500 5.500 0 00-10.400 1.500A3 3 0 007.500 14.500zM8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3',
  wsnow: 'M7.500 14.500h9.500a3.500 3.500 0 00.300-7 5.500 5.500 0 00-10.400 1.500A3 3 0 007.500 14.500zM8 18.500h.010M12 18.500h.010M16 18.500h.010M10 21.500h.010M14 21.500h.010',
  wfog: 'M4 8h16M6 12h12M4 16h16M8 20h8',
  wthunder: 'M7.500 13.500h9.500a3.500 3.500 0 00.300-7 5.500 5.500 0 00-10.400 1.500A3 3 0 007.500 13.500zM13 14.500l-2.500 3.500h3.500l-2.500 3.500',
  reply: 'M4 5h16v11H10l-5 4v-4H4z', more: 'M5.5 12h.01M12 12h.01M18.5 12h.01', hash: 'M10 4L8 20M16 4l-2 16M5 9h15M4 15h15',
  bell: 'M6.5 16.5V11a5.500 5.500 0 0111 0v5.500l1.500 2h-14zM10 20.500a2 2 0 004 0',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1', book: 'M5 4.5A1.5 1.5 0 016.5 3H19v15H6.5A1.5 1.5 0 005 19.5zM5 19.5A1.5 1.5 0 006.5 21H19v-3M9 7h6M9 10.5h4', close: 'M6 6l12 12M18 6L6 18', down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', map: 'M9 4L3 6.500v13.500l6-2.500 6 2.500 6-2.500V4l-6 2.500zM9 4v13.500M15 6.500V20', heart: 'M12 20s-7.500-4.600-9-9.500C2 7 4.500 4.500 7.500 4.500c2 0 3.500 1.200 4.500 2.700 1-1.500 2.500-2.700 4.500-2.700 3 0 5.500 2.500 4.500 6C19.500 15.400 12 20 12 20z', check: 'M5 12.500l4.500 4.500L19 7.500', pin: 'M9 3h6l-1 6 4 4H6l4-4zM12 13v8', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3.500 2', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', camera: 'M4 8h4l1.500-3h5L16 8h4v11H4zM12 16.500a3.500 3.500 0 100-7 3.500 3.500 0 000 7z'
};
function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg>'; }
// 共有で届いた題名・本文・URL を分ける
function sharedParts(info) {
  var text = [info.text, info.url].filter(Boolean).join('\n'), m = text.match(/https?:\/\/[^\s<>"]+/), url = m ? m[0] : '', rest = (url ? text.split(url).join('') : text).trim(), title = String(info.title || '').trim();
  if (rest && !title && rest.length <= 80 && rest.indexOf('\n') < 0) { title = rest; rest = ''; }
  if (rest === title) rest = '';
  // 題名が空・URL だけ・アプリ名だけなら取りに行く
  var fetch = !!url && (!title || /^https?:/.test(title) || /^(YouTube|ふたりログ)$/i.test(title));
  if (fetch && !/^https?:/.test(title)) title = '';
  return { text: text, url: url, rest: rest, title: title, fetch: fetch };
}

// ============================================================
// Core_State : 端末の控え・送信待ち・取得内容の重ね合わせ（画面に依存しない。テストから直接動かす）
// ============================================================
var TYPES = ['log', 'goal', 'holiday', 'wish', 'bucket', 'memo', 'body', 'habit', 'hlog', 'reward', 'weather', 'wiki', 'stock'];
var SAVE_FN = { log: 'saveLog', memo: 'saveMemo', goal: 'savePlan', holiday: 'savePlan', wish: 'savePlan', bucket: 'savePlan', body: 'saveBody', habit: 'saveHabit', hlog: 'saveHabitLog', reward: 'saveReward', wiki: 'saveWiki', stock: 'saveStock' };
var MAX_TRIES = 6;

function emptyServer() {
  var s = { me: null, names: ['1人目', '2人目'], settings: {}, tables: {}, col: {}, syncedAt: '', syncKey: '', fullAt: 0 };
  TYPES.forEach(function(t) { s.tables[t] = {}; });
  return s;
}

// 差分同期: 前に受け取った時刻（サーバーの時計）から 10 分戻した時刻を since にする（同じ秒の書き込みや時計のずれを取りこぼさない）
var SYNC_BACK = 10, FULL_EVERY = 864e5;
function sinceOf(stamp) {
  var m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)(?::(\d\d))?$/.exec(String(stamp || ''));
  if (!m) return '';
  var d = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5] - SYNC_BACK, +(m[6] || 0)), p = function(n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

// persist: {server(obj), queue(list), failed(list)}  call: (fn, arg) => Promise  now: () => ms
function createStore(deps) {
  var st = { server: emptyServer(), queue: [], failed: [], flushing: false, doneCount: 0, views: {}, colView: null, n: 0 };

  function changed() { st.views = {}; st.colView = null; if (deps.onChange) deps.onChange(); }
  function saveQueue() { return deps.persist.queue(st.queue); }
  function saveFailed() { return deps.persist.failed(st.failed); }
  function newId(type) {
    st.n++;
    return (type === 'photo' ? 'ph_' : type + '_') + deps.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8) + st.n.toString(36);
  }
  function opKey(op) { return op.type === 'col' ? 'col:' + op.arg.kind + ':' + op.arg.key : (op.type || op.fn) + ':' + (op.id || op.qid); }

  // 控え + 未送信の変更 = 画面に出す内容。届いた内容で入力中の変更が消えることはない
  function overlay(map, type) {
    st.queue.forEach(function(op) {
      if (op.type !== type) return;
      var cur = map[op.id];
      if (op.fn === 'trash' || op.fn === 'restore') {
        if (cur) map[op.id] = Object.assign({}, cur, { deletedAt: op.fn === 'trash' ? op.at : '' });
        return;
      }
      if (!cur && !op.create) return;
      map[op.id] = Object.assign({}, cur || { id: op.id, deletedAt: '' }, op.set, { _pending: true });
    });
    return map;
  }

  function all(type) {
    if (!st.views[type]) {
      var map = overlay(Object.assign({}, st.server.tables[type]), type);
      st.views[type] = { map: map, list: Object.keys(map).map(function(k) { return map[k]; }) };
    }
    return st.views[type];
  }
  function list(type) { return all(type).list.filter(function(x) { return !x.deletedAt; }); }
  function trashed(type) { return all(type).list.filter(function(x) { return x.deletedAt; }); }
  function get(type, id) { return all(type).map[id] || null; }

  // 共有コレクション: {kind: {key: {value, by, updatedAt}}}（取り消し済みは含めない）
  function col(kind) {
    if (!st.colView) {
      var v = {};
      var put = function(k, key, o) { (v[k] = v[k] || {})[key] = o; };
      Object.keys(st.server.col).forEach(function(k) { var o = st.server.col[k]; put(o.kind, o.key, o); });
      st.queue.forEach(function(op) { if (op.type === 'col') put(op.arg.kind, op.arg.key, { kind: op.arg.kind, key: op.arg.key, value: op.arg.value, by: st.server.me ? st.server.me.name : '', updatedAt: op.at, _pending: true }); });
      Object.keys(v).forEach(function(k) { Object.keys(v[k]).forEach(function(key) { if (v[k][key].value === null || v[k][key].value === undefined) delete v[k][key]; }); });
      st.colView = v;
    }
    return st.colView[kind] || {};
  }

  function push(op) {
    op.qid = deps.now() + '_' + (++st.n);
    op.tries = 0;
    op.at = op.at || deps.stamp();
    st.queue.push(op);
    return op;
  }
  function kick() { changed(); var p = saveQueue(); flush(); return p; }

  // 変えた項目だけを積む。まだ送っていない同じ記録の変更にはまとめる（追加直後の編集も 1 件の追加になる）
  function save(type, id, set, base, create) {
    if (!create && !Object.keys(set).length) return Promise.resolve();
    var last = null;
    st.queue.forEach(function(op) { if (op.type === type && op.id === id) last = op; });
    if (last && last.fn === SAVE_FN[type] && !last.sending) {
      Object.keys(set).forEach(function(f) {
        if (!(f in last.base)) last.base[f] = (base || {})[f];
        last.set[f] = set[f];
      });
      last.create = last.create || !!create;
    } else push({ fn: SAVE_FN[type], type: type, id: id, set: Object.assign({}, set), base: Object.assign({}, base || {}), create: !!create });
    return kick();
  }
  // 今の値との差だけを保存する
  function patch(type, id, next) {
    var cur = get(type, id);
    if (!cur) return Promise.resolve();
    var set = {}, base = {};
    Object.keys(next).forEach(function(f) {
      var a = cur[f] === undefined || cur[f] === null ? '' : cur[f], b = next[f] === undefined || next[f] === null ? '' : next[f];
      if (a !== b) { set[f] = next[f]; base[f] = cur[f] === undefined ? '' : cur[f]; }
    });
    return save(type, id, set, base, false);
  }
  function add(type, values, id) { id = id || newId(type); save(type, id, values, {}, true); return id; }
  function trash(type, id) { push({ fn: 'trash', type: type, id: id }); return kick(); }
  function restore(type, id) { push({ fn: 'restore', type: type, id: id }); return kick(); }
  function setCol(kind, key, value) {
    st.queue = st.queue.filter(function(op) { return op.sending || op.type !== 'col' || op.arg.kind !== kind || op.arg.key !== key; });
    push({ fn: 'saveCollection', type: 'col', arg: { kind: kind, key: key, value: value === undefined ? null : value } });
    return kick();
  }
  function raw(fn, arg) { push({ fn: fn, arg: arg }); return kick(); }

  function argOf(op) {
    if (op.arg) return op.arg;
    if (op.fn === 'trash' || op.fn === 'restore') return { type: op.type, id: op.id };
    return { type: op.type, id: op.id, set: op.set, base: op.base, create: op.create };
  }

  // 再送で直らないもの
  function isPermanent(code) { return code === 'BAD_REQUEST' || code === 'NOT_FOUND' || code === 'UNKNOWN_ACTION'; }
  // 通信・認証の問題。1 件の問題ではないので、ここで止めて次の機会に送る
  function isOffline(code) { return code === 'NETWORK' || code === 'NO_TOKEN' || code === 'UNAUTHORIZED' || code === 'SCHEMA'; }

  function nextOp() {
    var blocked = {}, t = deps.now();
    for (var i = 0; i < st.queue.length; i++) {
      var op = st.queue[i], k = opKey(op);
      if (!blocked[k] && (op.nextAt || 0) <= t) return op;
      blocked[k] = true; // 同じ記録への操作は順番を守る。別の記録は先に進める
    }
    return null;
  }

  function remove(op) { st.queue = st.queue.filter(function(x) { return x !== op; }); }

  function accept(op, res) {
    if (op.type === 'col') { if (res && res.item) st.server.col[res.item.kind + ':' + res.item.key] = res.item; }
    else if (op.type && res && res.item) st.server.tables[op.type][res.item.id] = res.item;
  }

  function flush() {
    if (st.flushing) return Promise.resolve();
    st.flushing = true;
    var step = function() {
      var op = deps.canCall() ? nextOp() : null;
      if (!op) return Promise.resolve();
      op.sending = true;
      return deps.call(op.fn, argOf(op)).then(function(res) {
        remove(op);
        st.doneCount++;
        accept(op, res);
        changed();
        return Promise.all([saveQueue(), deps.persist.server(st.server)]).then(step);
      }, function(err) {
        op.sending = false;
        var code = err && err.code;
        op.error = (err && err.message) || '';
        if (isOffline(code)) return saveQueue();
        op.tries++;
        if (isPermanent(code) || op.tries >= MAX_TRIES) {
          remove(op);
          st.failed.push(op);
          changed();
          // 失敗の控えを先に残してから、待ち行列から外す
          return saveFailed().then(saveQueue).then(step);
        }
        op.nextAt = deps.now() + Math.min(300000, 3000 * Math.pow(2, op.tries));
        return saveQueue().then(step);
      });
    };
    return step().then(function() { st.flushing = false; }, function(e) { st.flushing = false; throw e; })
      .then(function() { if (deps.onIdle) deps.onIdle(); });
  }

  // b.partial = 変わった行だけ（手元の控えに重ねる）。そうでなければ丸ごと入れ替える
  function canMerge(b) { var o = st.server; return !!(b.partial && o && o.me && b.me && o.me.n === b.me.n && o.syncKey === b.syncKey); }
  function applyBundle(b) {
    var s = emptyServer(), old = st.server, part = canMerge(b);
    s.me = b.me; s.names = b.names || s.names; s.settings = b.settings || {}; s.syncedAt = b.serverTime || '';
    s.syncKey = b.syncKey || ''; s.fullAt = part ? old.fullAt : b.partial ? 0 : deps.now();
    if (part) { TYPES.forEach(function(t) { Object.assign(s.tables[t], old.tables[t] || {}); }); Object.assign(s.col, old.col || {}); }
    TYPES.forEach(function(t) { ((b.tables || {})[t] || []).forEach(function(o) { s.tables[t][o.id] = o; }); });
    (b.collection || []).forEach(function(o) { s.col[o.kind + ':' + o.key] = o; });
    st.server = s;
    changed();
    return deps.persist.server(s);
  }

  // 先に送ってから取得する。取得中に送信が済んだ場合、その応答は古いので取り直す
  // ふだんは変わった行だけ。full = 全部（手で押した同期・1 日に 1 回・初回・人や見せ方が変わったとき）
  function pull(full, retry) {
    return flush().then(function() {
      if (!deps.canCall()) return;
      var mark = st.doneCount, o = st.server;
      var part = !full && o.syncKey && o.syncedAt && o.fullAt && deps.now() - o.fullAt < FULL_EVERY && sinceOf(o.syncedAt);
      return deps.call('getBundle', part ? { since: sinceOf(o.syncedAt), key: o.syncKey } : {}).then(function(b) {
        if (st.doneCount !== mark && (retry || 0) < 3) return pull(full, (retry || 0) + 1);
        if (b.partial && !canMerge(b)) return (retry || 0) < 3 ? pull(true, (retry || 0) + 1) : null;
        return applyBundle(b);
      });
    });
  }

  function load(saved) {
    if (saved.server) { var e = emptyServer(); st.server = Object.assign(e, saved.server); TYPES.forEach(function(t) { if (!st.server.tables[t]) st.server.tables[t] = {}; }); }
    st.queue = (saved.queue || []).map(function(op) { op.sending = false; op.nextAt = 0; return op; });
    st.failed = saved.failed || [];
    changed();
  }

  function retryFailed(qid) {
    var op = st.failed.filter(function(x) { return x.qid === qid; })[0];
    if (!op) return Promise.resolve();
    op.tries = 0; op.nextAt = 0; op.error = '';
    st.queue.push(op);
    st.failed = st.failed.filter(function(x) { return x !== op; });
    changed();
    return saveQueue().then(saveFailed).then(flush);
  }
  function dropFailed(qid) { st.failed = st.failed.filter(function(x) { return x.qid !== qid; }); changed(); return saveFailed(); }

  return {
    st: st, all: all, list: list, trashed: trashed, get: get, col: col, save: save, patch: patch, add: add, trash: trash, restore: restore, setCol: setCol, raw: raw,
    flush: flush, pull: pull, applyBundle: applyBundle, load: load, retryFailed: retryFailed, dropFailed: dropFailed, newId: newId
  };
}

// ============================================================
// Core_Io : 端末内の保存（IndexedDB）・通信・写真
// 保存名はすべて couplelog- で始める（同じ端末の別アプリと混ざらないように）
// ============================================================
var DB_NAME = 'couplelog-db', KEY_TOKEN = 'couplelog-token', KEY_PREFS = 'couplelog-prefs', KEY_DRAFT = 'couplelog-draft';
var dbPromise = null;

function openDb() {
  if (!dbPromise) dbPromise = new Promise(function(res, rej) {
    var r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = function() { r.result.createObjectStore('kv'); r.result.createObjectStore('photos', { keyPath: 'id' }); };
    r.onsuccess = function() { res(r.result); };
    r.onerror = function() { dbPromise = null; rej(r.error); };
  });
  return dbPromise;
}
function dbRun(store, mode, fn) {
  return openDb().then(function(db) {
    return new Promise(function(res, rej) {
      var tx = db.transaction(store, mode), rq = fn(tx.objectStore(store));
      tx.oncomplete = function() { res(rq && rq.result); };
      tx.onerror = tx.onabort = function() { rej(tx.error); };
    });
  });
}
function kvGet(k) { return dbRun('kv', 'readonly', function(s) { return s.get(k); }); }
function kvSet(k, v) { return dbRun('kv', 'readwrite', function(s) { return s.put(v, k); }); }
function photoGet(id) { return dbRun('photos', 'readonly', function(s) { return s.get(id); }); }
function photoPut(p) { return dbRun('photos', 'readwrite', function(s) { return s.put(p); }); }
function photoDel(id) { return dbRun('photos', 'readwrite', function(s) { return s.delete(id); }); }
function photoAll() { return dbRun('photos', 'readonly', function(s) { return s.getAll(); }); }

function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
function prefs() { try { return JSON.parse(lsGet(KEY_PREFS)) || {}; } catch (e) { return {}; } }
function setPref(k, v) { var p = prefs(); p[k] = v; lsSet(KEY_PREFS, JSON.stringify(p)); }

// ---- 通信（POST の本文にトークンを入れ、URL には載せない） ----
var authRejected = false;
function apiError(message, code) { var e = new Error(message); e.code = code; return e; }
function canCall() { return !!lsGet(KEY_TOKEN) && !authRejected && navigator.onLine !== false && !!window.APP_ENDPOINT; }

function postApi(token, fn, arg, timeoutMs) {
  var ctrl = new AbortController(), timer = setTimeout(function() { ctrl.abort(); }, timeoutMs || 45000);
  return fetch(window.APP_ENDPOINT, { method: 'POST', redirect: 'follow', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ token: token, fn: fn, arg: arg || {} }), signal: ctrl.signal })
    .then(function(r) { return r.text(); })
    .catch(function(e) { throw apiError(e && e.name === 'AbortError' ? '通信がタイムアウトしました' : '通信できませんでした', 'NETWORK'); })
    .then(function(txt) {
      var res;
      try { res = JSON.parse(txt); } catch (e) { throw apiError('サーバーの応答を読み取れません', 'BAD_RESPONSE'); }
      if (!res || !res.ok) throw apiError((res && res.error) || 'サーバーエラー', (res && res.code) || 'ERROR');
      return res.result;
    })
    .finally(function() { clearTimeout(timer); });
}
function callApi(fn, arg, timeoutMs) {
  var token = lsGet(KEY_TOKEN);
  if (!window.APP_ENDPOINT) return Promise.reject(apiError('接続先が設定されていません', 'NETWORK'));
  if (!token) return Promise.reject(apiError('接続トークンが未設定です', 'NO_TOKEN'));
  return postApi(token, fn, arg, timeoutMs).catch(function(e) {
    if (e.code === 'UNAUTHORIZED') { authRejected = true; renderBadge(); }
    throw e;
  });
}

// ---- 写真 ----
function loadImage(file) {
  if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function() { return loadImageTag(file); });
  return loadImageTag(file);
}
function loadImageTag(file) {
  return new Promise(function(res, rej) {
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function() { res(im); setTimeout(function() { URL.revokeObjectURL(url); }, 1000); };
    im.onerror = function() { URL.revokeObjectURL(url); rej(new Error('画像を読み込めません')); };
    im.src = url;
  });
}
function shrink(img, side) {
  var w = img.width, h = img.height, k = Math.min(1, side / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  var blob = function(type) { return new Promise(function(r) { c.toBlob(r, type, 0.82); }); };
  return blob('image/webp').then(function(b) { return b && b.type === 'image/webp' ? b : blob('image/jpeg'); }).then(function(b) {
    if (!b) throw new Error('画像を縮小できません');
    return b;
  });
}
// 縮小して端末内に置く（描き直すので Exif の位置情報は残らない）。送るのは記録を保存してから
function preparePhoto(file) {
  return Promise.all([readGps(file), loadImage(file)]).then(function(r) {
    return Promise.all([shrink(r[1], 1600), shrink(r[1], 640)]).then(function(b) {
      var p = { id: store.newId('photo'), logId: '', state: 'draft', mime: b[0].type, full: b[0], thumb: b[1].type === b[0].type ? b[1] : b[0] };
      return photoPut(p).then(function() { photoUrls[p.id + ':full'] = URL.createObjectURL(p.full); photoUrls[p.id + ':thumb'] = URL.createObjectURL(p.thumb); return { id: p.id, gps: r[0] }; });
    });
  });
}
function toBase64(blob) {
  return new Promise(function(res, rej) { var r = new FileReader(); r.onload = function() { res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(blob); });
}
function fromBase64(mime, data) { var s = atob(data), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: mime }); }

// 未送信の写真: {記録の ID: [写真 ID]}。再起動後も IndexedDB から組み直す
var pendingPhotos = {}, failedPhotos = [], photoUrls = {}, uploading = false;
function refreshPending() {
  return photoAll().then(function(list) {
    pendingPhotos = {}; failedPhotos = [];
    list.forEach(function(p) {
      if ((p.state === 'pending' || p.state === 'failed') && p.logId) (pendingPhotos[p.logId] = pendingPhotos[p.logId] || []).push(p.id);
      if (p.state === 'failed') failedPhotos.push({ id: p.id, logId: p.logId, error: p.error });
    });
  });
}
// 写真を持てるのはログとメモ（ID の頭で見分ける）
function photoOwnerType(id) { return /^memo_/.test(String(id)) ? 'memo' : 'log'; }
function attachPhotos(ids, logId) {
  return Promise.all(ids.map(function(id) { return photoGet(id).then(function(p) { if (p) { p.logId = logId; p.state = 'pending'; return photoPut(p); } }); })).then(refreshPending);
}
// 1 枚ずつ送る。保存できたと分かってから記録に結び付け、最後に「送信済み」にする。
// 1 枚の失敗が、ほかの写真を止めない
function uploadPhotos() {
  if (uploading || !canCall()) return Promise.resolve();
  uploading = true;
  var tried = {};
  var fail = function(p, msg) { p.state = 'failed'; p.error = msg; return photoPut(p).then(refreshPending); };
  var step = function() {
    return photoAll().then(function(list) {
      var p = list.filter(function(x) { return x.state === 'pending' && !tried[x.id]; })[0];
      if (!p || !canCall()) return;
      tried[p.id] = true;
      return Promise.all([toBase64(p.full), toBase64(p.thumb)])
        .then(function(d) { return callApi('uploadPhoto', { id: p.id, mime: p.mime, full: d[0], thumb: d[1] }, 120000); })
        .then(function() {
          var type = photoOwnerType(p.logId), log = store.get(type, p.logId);
          if (!log) return fail(p, '写真の元の記録が見つかりません');
          var cur = log.photoIds || '', ids = splitList(cur);
          if (ids.indexOf(p.id) < 0) ids.push(p.id);
          return store.save(type, p.logId, { photoIds: ids.join(',') }, { photoIds: cur }, false).then(function() { p.state = 'done'; delete p.orig; delete p.edit; return photoPut(p); }).then(refreshPending);
        }, function(e) {
          if (e.code === 'NETWORK' || e.code === 'UNAUTHORIZED') throw e;
          p.tries = (p.tries || 0) + 1;
          return e.code === 'BAD_REQUEST' || p.tries >= MAX_TRIES ? fail(p, e.message) : photoPut(p);
        }).then(step);
    });
  };
  return step().catch(function(e) { console.warn('写真の送信を後で再開します', e && e.message); }).then(function() { uploading = false; renderSoon(); });
}

// 記録の写真: 旧写真（N 列）→ 非公開の写真（V 列）→ 未送信、の順
function photosOf(log) {
  var ids = splitList(log.photoIds), out = splitList(log.photoUrls).map(function(u) { return { url: u }; });
  ids.forEach(function(id) { out.push({ id: id }); });
  (pendingPhotos[log.id] || []).forEach(function(id) { if (ids.indexOf(id) < 0) out.push({ id: id, pending: true }); });
  return out;
}
function photoTag(p, size) {
  if (p.url) { var u = legacyImg(p.url, size === 'full' ? 's1600' : 's640'); return u ? '<img src="' + esc(u) + '" loading="lazy" referrerpolicy="no-referrer" alt="">' : '<span class="ph-none">写真</span>'; }
  var ready = photoUrls[p.id + ':' + size];
  return ready ? '<img src="' + ready + '" alt="">' : '<img data-ph="' + esc(p.id) + '" data-size="' + size + '" alt="">';
}

// 見えている分だけ取り寄せる。一度見た写真は端末に残る
var photoWait = { thumb: {}, full: {} }, photoTimer = null, photoObserver = null;
function watchPhotos(root) {
  if (!photoObserver) photoObserver = new IntersectionObserver(function(es) {
    es.forEach(function(e) { if (e.isIntersecting) { photoObserver.unobserve(e.target); requestPhoto(e.target); } });
  }, { rootMargin: '300px' });
  root.querySelectorAll('img[data-ph]').forEach(function(el) { if (!el.dataset.seen) { el.dataset.seen = '1'; photoObserver.observe(el); } });
}
function requestPhoto(el) {
  var id = el.dataset.ph, size = el.dataset.size;
  if (photoUrls[id + ':' + size]) { el.src = photoUrls[id + ':' + size]; return; }
  photoGet(id).catch(function() { return null; }).then(function(p) {
    if (p && p[size]) return showPhoto(id, size, p[size]);
    if (size === 'full' && p && p.thumb) el.src = photoUrls[id + ':thumb'] || (photoUrls[id + ':thumb'] = URL.createObjectURL(p.thumb));
    photoWait[size][id] = true;
    clearTimeout(photoTimer);
    photoTimer = setTimeout(fetchPhotos, 60);
  });
}
function showPhoto(id, size, blob) {
  var k = id + ':' + size;
  if (!photoUrls[k]) photoUrls[k] = URL.createObjectURL(blob);
  document.querySelectorAll('img[data-ph="' + id + '"][data-size="' + size + '"]').forEach(function(el) { el.src = photoUrls[k]; });
}
function fetchPhotos() {
  ['thumb', 'full'].forEach(function(size) {
    var ids = Object.keys(photoWait[size]), n = size === 'full' ? 1 : 8;
    photoWait[size] = {};
    for (var i = 0; i < ids.length; i += n) (function(part) {
      callApi('getPhotos', { ids: part, size: size }).then(function(res) {
        Object.keys(res).forEach(function(id) {
          var blob = fromBase64(res[id].mime, res[id].data);
          showPhoto(id, size, blob);
          photoGet(id).then(function(p) { p = p || { id: id, logId: '', state: 'done', mime: blob.type }; p[size] = blob; return photoPut(p); }).catch(function() {});
        });
      }).catch(function() {});
    })(ids.slice(i, i + n));
  });
}

// 機能の入り切り。false にすると入口だけを隠す（コード・シートのデータは残る）
// out: おでかけ（スタンプ帳・百名道・記念カード）。戻すときは true にして反映する
var FEATURES = { out: false };

// カテゴリの定義（旧アプリと同じ値。シートに入っている文字列と一致させる）
var CATS = {
  '日記・日常': { sub: ['日常メモ', '家事・暮らし', 'お出かけ', '購入品', '記念日・イベント', '健康・美容', '仕事・学び', 'その他'], scores: [], prices: [] },
  'グルメ': { sub: ['和食', '洋食', '中華', 'イタリアン', 'フレンチ', 'ラーメン', '焼肉・ホルモン', '居酒屋', 'カフェ・喫茶', 'カレー', 'アジア・エスニック', 'ファストフード', 'その他'], scores: ['味', '価格の納得感', '雰囲気・居心地', '接客', '料理の完成度'], prices: ['〜1,000円', '1,000〜2,000円', '2,000〜3,000円', '3,000〜5,000円', '5,000〜10,000円', '10,000円〜'] },
  'スイーツ': { sub: ['ケーキ・洋菓子', '和菓子', 'カフェスイーツ', 'パフェ', 'アイス・ジェラート', 'パン・ベーカリー', 'チョコレート', 'コンビニスイーツ', 'その他'], scores: ['風味・素材感', '甘さのバランス', '見た目', '価格の納得感', '食感'], prices: ['〜500円', '500〜1,000円', '1,000〜2,000円', '2,000〜3,000円', '3,000円〜'] },
  'お酒': { sub: ['日本酒', 'ワイン', 'ビール・クラフトビール', 'ウイスキー', '焼酎', 'カクテル・サワー', '果実酒・梅酒', 'バー・居酒屋', 'その他'], scores: ['香り', '味わい', '価格の納得感', '余韻', '奥行き'], prices: ['〜1,000円', '1,000〜2,000円', '2,000〜3,000円', '3,000〜5,000円', '5,000〜10,000円', '10,000円〜'] },
  '旅行': { sub: ['国内旅行', '海外旅行', '日帰りお出かけ', '温泉・旅館', 'ホテル・宿泊', '観光スポット', 'ドライブ', 'キャンプ・アウトドア', 'その他'], scores: ['景色・見どころ', '快適さ', '価格の納得感', '行きやすさ', '体験・食'], prices: ['〜5,000円', '5,000〜10,000円', '1〜3万円', '3〜5万円', '5〜10万円', '10万円〜'] },
  'レシピ': { sub: ['主菜（肉）', '主菜（魚）', '副菜', 'ご飯もの', '麺類', '汁物・スープ', 'おつまみ', 'お菓子・デザート', 'パン', 'ドリンク', 'その他'], scores: ['味', '手軽さ', '材料費', '見た目', '栄養バランス'], prices: ['10分以内', '15分', '30分', '45分', '1時間以上'] },
  'エンタメ': { sub: ['映画', 'ドラマ', 'アニメ', '本・小説', '漫画', '音楽・ライブ', 'ゲーム', '美術館・展示', '舞台・演劇', 'スポーツ観戦', 'YouTube・動画', 'その他'], scores: ['没入感', '内容・構成', '表現・演出', '余韻', '新しさ・発見'], prices: ['無料', '〜1,000円', '1,000〜2,000円', '2,000〜5,000円', '5,000〜10,000円', '10,000円〜'] }
};
// 項目別の評価の「5 の目安」。どの項目も 5 に近いほど良い（量や好みの強さではなく、出来の良さを聞く）
// 列 s1〜s5 の位置は前の項目と近いものに合わせてある（前の記録の値をそのまま読めるように）
var SCORE_HINTS = {
  'グルメ': ['料理そのものがとてもおいしい', '払った額に十分見合う（安さではない）', '内装・音・清潔さが心地よく、長居したくなる', '感じがよく、提供の速さや気配りも申し分ない', '見た目・量・温度・品数のバランスがよい'],
  'スイーツ': ['素材の香りや味がはっきり感じられる', '甘さ・酸味・苦みの調和がよい（甘さの強弱は問わない）', '美しい・心が躍る', '払った額に十分見合う', '口どけ・軽さ・歯ざわりが狙いどおりで心地よい'],
  'お酒': ['立ち上る香りが豊かで心地よい', '口当たりがよく、全体のバランスがよい（強い・軽いは問わない）', '払った額に十分見合う', '飲んだあとの香りや味が心地よく続く', '複雑さや個性があり、飲むほど発見がある'],
  '旅行': ['見る価値が大きく、強く心に残る', '宿・設備・混雑・清潔さが快適', '払った額に十分見合う', '移動が楽で、予約や手配もしやすい', 'その土地ならではの体験や食事が充実している'],
  'レシピ': ['とてもおいしい', '手順が簡単で、洗い物も少ない（時間は所要時間の欄へ）', '安く作れる', '食卓に出して映える', '野菜・たんぱく質などが偏らない'],
  'エンタメ': ['時間を忘れて引き込まれた', '話・曲・試合の中身がよくできている', '映像・音・演技・演奏の質が高い', '見終わったあとも心に残る', '独自性があり、新しい発見や学びがある']
};
// 総合評価 = 付けた項目の平均（小数 1 桁）。1 つも付けていなければ null（そのときは自分で付ける）
function scoreAvg(v) {
  var l = [v.s1, v.s2, v.s3, v.s4, v.s5].map(Number).filter(function(n) { return n >= 1 && n <= 5; });
  return l.length ? Math.round(l.reduce(function(s, n) { return s + n; }, 0) / l.length * 10) / 10 : null;
}
// ---- ひとりずつの評価（ログの sc1 / sc2。形は「総合|評価1,…,評価5」）。総合評価と評価1〜5は付けた人の平均（GAS でも同じ計算をする） ----
function parseSc(v) {
  var m = /^([1-5](?:\.\d)?)?\|(.*)$/.exec(String(v || ''));
  if (!m) return null;
  var s = m[2].split(',').map(function(x) { var n = Number(x); return x !== '' && n >= 1 && n <= 5 ? n : null; });
  while (s.length < 5) s.push(null);
  var r = m[1] ? Number(m[1]) : null;
  return r === null && !s.some(function(x) { return x !== null; }) ? null : { r: r, s: s.slice(0, 5) };
}
function encSc(r, s) {
  var n = Number(r), list = s.map(function(x) { var v = Number(x); return x !== null && x !== '' && x !== undefined && v >= 1 && v <= 5 ? String(Math.round(v)) : ''; });
  if (!(n >= 1 && n <= 5) && !list.some(function(x) { return x; })) return '';
  return (n >= 1 && n <= 5 ? String(Math.round(n * 10) / 10) : '') + '|' + list.join(',');
}
// n 人目の評価。前の版の記録（ひとり分の欄がない）は、書いた人の評価として読む
function logScores(x, n, nm) {
  if (!x || !n) return null;
  if (x['sc' + n]) return parseSc(x['sc' + n]);
  if (x.sc1 || x.sc2) return null;
  if ((nm || [])[n - 1] !== x.author) return null;
  return parseSc(encSc(x.rating, [x.s1, x.s2, x.s3, x.s4, x.s5]));
}
function combineSc(list) {
  var l = list.filter(function(x) { return x; });
  if (!l.length) return null;
  var avg = function(a) { a = a.filter(function(x) { return x !== null; }); return a.length ? Math.round(a.reduce(function(t, x) { return t + x; }, 0) / a.length * 10) / 10 : null; };
  return { r: avg(l.map(function(x) { return x.r; })), s: [0, 1, 2, 3, 4].map(function(i) { return avg(l.map(function(x) { return x.s[i]; })); }) };
}
// ---- 本文の行ごとの書き手（列 memoBy。1 行に 1 文字: A = 1 人目・B = 2 人目・- = 不明） ----
var BY_CH = ['-', 'A', 'B'];
// 前の本文と比べて、残った行は前の書き手のまま、足した・変えた行は me にする（行の最長共通部分で比べる）
function lineBy(oldText, oldBy, newText, me, def) {
  var b = String(newText || '');
  if (!b) return '';
  var a = String(oldText || '') ? String(oldText).split('\n') : [], nb = b.split('\n'), ob = String(oldBy || ''), m = a.length, n = nb.length, out = [];
  var who = function(i) { return ob[i] && ob[i] !== '-' ? ob[i] : def || '-'; };
  if (!m) return nb.map(function() { return me; }).join('');
  if (m * n > 400000) return nb.map(function(t, j) { return a[j] === t ? who(j) : me; }).join('');
  var w = n + 1, L = new Uint16Array((m + 1) * w);
  for (var i = m - 1; i >= 0; i--) for (var j = n - 1; j >= 0; j--) L[i * w + j] = a[i] === nb[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
  i = 0; j = 0;
  while (j < n) {
    if (i < m && a[i] === nb[j]) { out.push(who(i)); i++; j++; }
    else if (i < m && L[(i + 1) * w + j] >= L[i * w + j + 1]) i++;
    else { out.push(nb[j].trim() ? me : out.length ? out[out.length - 1] : me); j++; }
  }
  return out.join('');
}
// 続いて同じ人が書いた行をまとめる: [{ w, t }]
function memoRuns(text, by, def) {
  var out = [];
  String(text || '').split('\n').forEach(function(l, i) { var w = by && by[i] ? by[i] : def || '-', last = out[out.length - 1]; if (last && last.w === w) last.t += '\n' + l; else out.push({ w: w, t: l }); });
  return out;
}

// ---- 分類の定義 ----
// 設定シートの categories に、ふたりで共有する分類の一覧を置ける（設定の画面「分類と評価」で編集）
//  新しい形: { v: 2, list: [{ name, sub, prices, priceLabel, scores, hints, mark, color, hidden, recipe }] }（並び順もこの順）
//  前の形: { 分類名: { sub, scores, prices } }（中分類を足す・評価や価格帯を差し替える）。読むときに新しい形にそろえる
var CAT_MARK = { 'グルメ': ['食', 1], 'スイーツ': ['甘', 2], 'お酒': ['酒', 3], '旅行': ['旅', 4], 'レシピ': ['膳', 5], 'エンタメ': ['遊', 6], '日記・日常': ['日', 7] };
function catDef(name, a) {
  a = a || {};
  var mk = CAT_MARK[name] || [String(name || '記').slice(0, 1), 0];
  return { name: name, sub: (a.sub || []).slice(), prices: (a.prices || []).slice(), priceLabel: a.priceLabel || (name === 'レシピ' ? '所要時間' : '価格帯'), scores: (a.scores || []).slice(0, 5), hints: (a.hints || []).slice(0, 5),
    mark: a.mark || mk[0], color: a.color === undefined || a.color === null || a.color === '' ? mk[1] : Number(a.color) % 8, hidden: !!a.hidden, recipe: a.recipe === undefined ? name === 'レシピ' : !!a.recipe };
}
function defaultCatList() { return Object.keys(CATS).map(function(k) { return catDef(k, Object.assign({}, CATS[k], { hints: SCORE_HINTS[k] || [] })); }); }
// 全部の分類（隠したものも含む・並び順）
function catList(ex) {
  if (ex && ex.v === 2 && Array.isArray(ex.list)) return ex.list.filter(function(c) { return c && c.name; }).map(function(c) { return catDef(String(c.name), c); });
  var list = defaultCatList();
  if (!ex || typeof ex !== 'object') return list;
  Object.keys(ex).forEach(function(k) {
    var b = ex[k] || {}, c = list.filter(function(x) { return x.name === k; })[0];
    if (!c) { c = catDef(k, {}); list.push(c); }
    c.sub = c.sub.concat((b.sub || []).filter(function(s) { return c.sub.indexOf(s) < 0; }));
    if (b.scores) { c.scores = b.scores.slice(0, 5); c.hints = []; }
    if (b.prices) c.prices = b.prices.slice();
  });
  return list;
}
function allCats() { return catList(store.st.server.settings.categories); }
// 選べる分類（隠したものを除く）。{ 名前: 定義 } の形で、並び順どおり
function cats() { var out = {}; allCats().forEach(function(c) { if (!c.hidden) out[c.name] = c; }); return out; }
function catOf(c) { return allCats().filter(function(x) { return x.name === c; })[0] || catDef(c || '', {}); }
// 地図や一覧の印: [文字, 色の番号 0〜7]
function catMark(c) { var d = c ? catOf(c) : null; return d && c ? [d.mark, d.color] : ['記', 7]; }

var GOAL_CATS = ['暮らし・習慣', '旅行・お出かけ', 'グルメ・料理', '健康・運動', '家計・貯蓄', 'その他'];
var HOL_STATUS = ['白紙・募集中', '計画中', '手配済', '完了'];
var BUCKET_CATS = ['旅行・絶景', 'グルメ・食', '体験・挑戦', '暮らし・家', '記念・イベント'];
var RECIPE = '【材料（2人分）】\n・\n・\n\n【作り方】\n1. \n2. \n\n【ポイント・感想】\n';
function whenOptions() { var y = new Date().getFullYear(); return ['', y + '年内', (y + 1) + '年', (y + 2) + '年', '3年以内', '5年以内', 'いつか必ず']; }
function isDone(s) { return s === '達成' || s === '達成済' || s === '完了'; }
function isVisited(s) { return /訪問済|完了|達成/.test(String(s || '')); }

// ============================================================
// Data_Calendar : 祝日・連休・毎年の行事を計算する（通信しない。保存もしない）
// ============================================================
// 祝日は「国民の祝日に関する法律」の 2020 年以降の決まりで計算する（振替休日・国民の休日を含む）。
// 春分・秋分は 1980〜2099 年の近似式。
function calKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function calDay(s) { var m = String(s).split('-'); return new Date(+m[0], m[1] - 1, +m[2]); }
function calAdd(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
// n 番目の月曜日
function calMonday(y, m, n) { var d = new Date(y, m - 1, 1); return calKey(new Date(y, m - 1, 1 + (8 - d.getDay()) % 7 + (n - 1) * 7)); }

var CAL_CACHE = {};
function jpHolidays(y) {
  if (CAL_CACHE[y]) return CAL_CACHE[y];
  var h = {}, put = function(m, d, name) { h[y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0')] = name; }, b = y - 1980, leap = Math.floor(b / 4);
  put(1, 1, '元日'); h[calMonday(y, 1, 2)] = '成人の日'; put(2, 11, '建国記念の日'); put(2, 23, '天皇誕生日');
  put(3, Math.floor(20.8431 + 0.242194 * b - leap), '春分の日'); put(4, 29, '昭和の日'); put(5, 3, '憲法記念日'); put(5, 4, 'みどりの日'); put(5, 5, 'こどもの日');
  h[calMonday(y, 7, 3)] = '海の日'; put(8, 11, '山の日'); h[calMonday(y, 9, 3)] = '敬老の日'; put(9, Math.floor(23.2488 + 0.242194 * b - leap), '秋分の日');
  h[calMonday(y, 10, 2)] = 'スポーツの日'; put(11, 3, '文化の日'); put(11, 23, '勤労感謝の日');
  Object.keys(h).sort().forEach(function(k) {
    var d = calDay(k);
    // 振替休日: 日曜の祝日のあと、最初の祝日でない日
    if (d.getDay() === 0) { var n = calAdd(d, 1); while (h[calKey(n)]) n = calAdd(n, 1); h[calKey(n)] = '振替休日'; }
  });
  // 国民の休日: 祝日にはさまれた平日
  Object.keys(h).sort().forEach(function(k) {
    var mid = calAdd(calDay(k), 1), next = calKey(calAdd(mid, 1));
    if (!h[calKey(mid)] && h[next] && h[next] !== '振替休日' && mid.getDay() !== 0) h[calKey(mid)] = '国民の休日';
  });
  return (CAL_CACHE[y] = h);
}
function holidayName(d) { return jpHolidays(d.getFullYear())[calKey(d)] || ''; }
// 休みの日（土日・祝日。opt.newYear なら 12/29〜1/3 も）
function isOffDay(d, opt) {
  if (d.getDay() === 0 || d.getDay() === 6 || holidayName(d)) return true;
  var md = (d.getMonth() + 1) * 100 + d.getDate();
  return !!(opt && opt.newYear) && (md >= 1229 || md <= 103);
}

// 季節の行事（毎年同じ日）
var CAL_EVENTS = [[2, 14, 'バレンタインデー'], [3, 14, 'ホワイトデー'], [7, 7, '七夕'], [10, 31, 'ハロウィン'], [12, 24, 'クリスマスイブ'], [12, 25, 'クリスマス'], [12, 31, '大晦日']];
// 自動で出せるものの種類（設定で入り切りする）
var AUTO_KINDS = [['long', '祝日でできる連休（3 連休以上）'], ['bridge', '1 日休めば 4 連休以上になる日'], ['event', '季節の行事（クリスマス・バレンタインなど）'], ['yearly', '毎年の記念日（誕生日など、自分で登録したもの）'], ['newYear', '年末年始（12/29〜1/3）を休みとして数える']];
var AUTO_DEFAULT = { long: true, bridge: true, event: true, yearly: true, newYear: true };

function stretchName(days) {
  var md = days.map(function(d) { return (d.getMonth() + 1) * 100 + d.getDate(); });
  if (md.some(function(v) { return v >= 1229 || v <= 103; }) && days.length >= 5) return '年末年始';
  if (md.some(function(v) { return v >= 429 && v <= 506; }) && days.length >= 4) return 'ゴールデンウィーク';
  if (md.some(function(v) { return v >= 915 && v <= 924; }) && days.length >= 5) return 'シルバーウィーク';
  for (var i = 0; i < days.length; i++) { var n = holidayName(days[i]); if (n && n !== '振替休日' && n !== '国民の休日') return n; }
  return '連休';
}

// from（Date）から n 日の間に自動で出す予定。yearly = [{name, startDate, endDate, id}]（毎年くり返す登録）
// 返す形: {key, kind, name, startDate, endDate, days, note}
function autoPlans(from, n, opt, yearly) {
  opt = Object.assign({}, AUTO_DEFAULT, opt || {});
  var out = [], start = calAdd(from, 0), end = calAdd(start, n), off = [], i;
  // 少し前から数える（今日を含む連休を途中から切らない）
  var base = calAdd(start, -10), len = n + 20;
  for (i = 0; i < len; i++) off.push(isOffDay(calAdd(base, i), opt));
  var runs = [];
  for (i = 0; i < len; i++) if (off[i] && (i === 0 || !off[i - 1])) { var j = i; while (j + 1 < len && off[j + 1]) j++; runs.push([i, j]); }
  var inRange = function(a, b) { return calAdd(base, b) >= start && calAdd(base, a) < end; };
  var days = function(a, b) { var l = []; for (var k = a; k <= b; k++) l.push(calAdd(base, k)); return l; };
  if (opt.long) runs.forEach(function(r) {
    var L = r[1] - r[0] + 1, l = days(r[0], r[1]);
    if (L >= 3 && l.some(function(d) { return holidayName(d) || !isOffDay(d, { newYear: false }); }) && inRange(r[0], r[1]))
      out.push({ key: 'auto:long:' + calKey(l[0]), kind: 'long', name: stretchName(l) + 'の' + L + '連休', startDate: calKey(l[0]), endDate: calKey(l[L - 1]), days: L, note: '' });
  });
  // 休みにはさまれた平日 1 日
  if (opt.bridge) for (i = 1; i < runs.length; i++) {
    var a = runs[i - 1], b = runs[i];
    if (b[0] - a[1] !== 2) continue;
    var L2 = b[1] - a[0] + 1, gap = calAdd(base, a[1] + 1);
    if (L2 < 4 || !inRange(a[0], b[1])) continue;
    var l2 = days(a[0], b[1]);
    if (!l2.some(function(d) { return holidayName(d); })) continue;
    out.push({ key: 'auto:bridge:' + calKey(gap), kind: 'bridge', name: (gap.getMonth() + 1) + '/' + gap.getDate() + '（' + '日月火水木金土'[gap.getDay()] + '）を休めば' + L2 + '連休', startDate: calKey(l2[0]), endDate: calKey(l2[L2 - 1]), days: L2, note: stretchName(l2) });
  }
  var years = [start.getFullYear(), start.getFullYear() + 1, start.getFullYear() + 2];
  if (opt.event) years.forEach(function(y) {
    CAL_EVENTS.forEach(function(e) {
      var d = new Date(y, e[0] - 1, e[1]);
      if (d >= start && d < end) out.push({ key: 'auto:event:' + calKey(d), kind: 'event', name: e[2], startDate: calKey(d), endDate: '', days: 1, note: '' });
    });
  });
  if (opt.yearly) (yearly || []).forEach(function(x) {
    var m = String(x.startDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return;
    var e = String(x.endDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/), span = e ? Math.round((calDay(e[0]) - calDay(m[0])) / 864e5) : 0;
    years.forEach(function(y) {
      if (y < +m[1]) return;
      var d = new Date(y, m[2] - 1, +m[3]);
      if (d.getMonth() !== m[2] - 1) d = new Date(y, m[2] - 1, 28); // 2/29 → 平年は 2/28
      if (calAdd(d, span) < start || d >= end) return;
      var age = y - +m[1];
      out.push({ key: 'auto:yearly:' + x.id + ':' + y, kind: 'yearly', id: x.id, name: x.name, startDate: calKey(d), endDate: span ? calKey(calAdd(d, span)) : '', days: span + 1, note: age > 0 ? age + '回目' : '' });
    });
  });
  return out.sort(function(p, q) { return p.startDate < q.startDate ? -1 : p.startDate > q.startDate ? 1 : 0; });
}

// ============================================================
// Data_Habit : 習慣とご褒美の数え方（保存しない。シートには記録だけを置き、ここで数える）
// ============================================================
// 日付は 'yyyy-MM-dd'。人は '1' / '2'、ふたりの習慣は 'both'（どちらかが付ければ済み）
// 体調の項目（相手に見せない設定はまとまりごと）
var BODY_ITEMS = [['weight', '体重'], ['bp', '血圧・脈拍'], ['temp', '基礎体温'], ['period', '生理日'], ['cond', '睡眠・調子・ひとこと']];
var BODY_LINKS = [['', 'なし'], ['weight', '体重を記録した日'], ['bp', '血圧を記録した日'], ['temp', '基礎体温を記録した日']];
var BODY_LINK_FIELD = { weight: 'weight', bp: 'bpHigh', temp: 'temp' };

// 記録の索引: { hl: {ID: 行}, body: {'日付_人': 行} }
function habitIndex(hlogs, bodies) {
  var ix = { hl: {}, body: {} };
  (hlogs || []).forEach(function(r) { if (!r.deletedAt) ix.hl[r.id] = r; });
  (bodies || []).forEach(function(r) { if (!r.deletedAt) ix.body[String(r.date).slice(0, 10) + '_' + r.who] = r; });
  return ix;
}
function hlogId(habitId, key, who) { return 'hlog_' + habitId + '_' + key + '_' + who; }
function bodyId(key, who) { return 'body_' + key + '_' + who; }

function habitActive(h, key) { return h.state !== '終了' && (!h.start || key >= String(h.start).slice(0, 10)) && (!h.end || key <= String(h.end).slice(0, 10)); }
// その日にやる予定か（曜日指定のときだけ休みの日がある）
function habitScheduled(h, d) {
  if (h.freq !== 'days') return true;
  var days = String(h.days || '').split(',').filter(String);
  return !days.length || days.indexOf(String(d.getDay())) >= 0;
}
// その人がその日に済ませたか
function habitDone(h, key, who, ix) {
  if (who === 'both') return habitDone(h, key, '1', ix) || habitDone(h, key, '2', ix);
  var r = ix.hl[hlogId(h.id, key, who)], f = BODY_LINK_FIELD[h.link], b = f && ix.body[key + '_' + who];
  if (b && b[f] !== null && b[f] !== undefined && b[f] !== '') return true;
  if (!r) return false;
  return h.kind === 'num' ? Number(r.value) >= (Number(h.target) || 1) : r.done === 'true';
}
function weekStart(d) { return calAdd(d, -((d.getDay() + 6) % 7)); }
function weekCount(h, monday, who, ix, floor, until) {
  var n = 0;
  for (var i = 0; i < 7; i++) { var k = calKey(calAdd(monday, i)); if (k >= floor && k <= until && habitDone(h, k, who, ix)) n++; }
  return n;
}
// 続いている数。毎日・曜日指定は日数（今日がまだなら昨日から数える。休みの曜日は途切れさせない）、週 N 回は週の数
function habitStreak(h, who, today, ix, floor) {
  var t = calKey(today), lo = [floor || '', h.start ? String(h.start).slice(0, 10) : ''].sort().pop(), n = 0, d = today, i;
  if (h.freq === 'week') {
    var need = Number(h.perWeek) || 1, w = weekStart(today);
    if (weekCount(h, w, who, ix, lo, t) >= need) n++;
    for (w = calAdd(w, -7), i = 0; i < 260 && calKey(calAdd(w, 6)) >= lo; w = calAdd(w, -7), i++) {
      if (weekCount(h, w, who, ix, lo, t) >= need) n++; else break;
    }
    return n;
  }
  if (habitScheduled(h, d) && !habitDone(h, t, who, ix)) d = calAdd(d, -1);
  for (i = 0; i < 1000; i++, d = calAdd(d, -1)) {
    var k = calKey(d);
    if (lo && k < lo) break;
    if (!habitScheduled(h, d)) continue;
    if (habitDone(h, k, who, ix)) n++; else break;
  }
  return n;
}
// 期間の中で済ませた日の数
function habitCount(h, who, from, to, ix) {
  var n = 0, d = calDay(from), end = calDay(to);
  for (var i = 0; d <= end && i < 1000; i++, d = calAdd(d, 1)) if (habitDone(h, calKey(d), who, ix)) n++;
  return n;
}
// 今週済ませた回数（週 N 回の表示用）
function habitWeek(h, who, today, ix) { return weekCount(h, weekStart(today), who, ix, '', calKey(today)); }

// ご褒美の進み具合。だれの × 対象の習慣 ごとに数え、いちばん少ないものを進み具合にする
// 繰り返すご褒美は、前にもらった日の翌日から数え直す
function rewardProgress(r, habits, ix, today) {
  var t = calKey(today), floor = r.from ? String(r.from).slice(0, 10) : '', got = String(r.receivedAt || '').slice(0, 10);
  if (got && r.repeat) { var next = calKey(calAdd(calDay(got), 1)); if (next > floor) floor = next; }
  var to = r.to && String(r.to).slice(0, 10) < t ? String(r.to).slice(0, 10) : t, ids = String(r.habits || '').split(',').filter(String), pairs = [];
  ids.forEach(function(id) {
    var h = habits.filter(function(x) { return x.id === id; })[0];
    if (!h) return;
    var whos = h.owner === 'both' ? ['both'] : r.scope === 'both' ? [h.owner || '1'] : [r.scope || h.owner || '1'];
    if (r.scope === 'both' && h.owner === 'both') whos = ['both'];
    whos.forEach(function(w) {
      var v = r.cond === 'count' ? (floor && floor > to ? 0 : habitCount(h, w, floor || String(h.start || to).slice(0, 10), to, ix)) : habitStreak(h, w, calDay(to), ix, floor);
      pairs.push({ habit: h, who: w, value: v });
    });
  });
  var need = Number(r.need) || 1, value = pairs.length ? Math.min.apply(null, pairs.map(function(p) { return p.value; })) : 0;
  return { value: value, need: need, done: !!pairs.length && value >= need, received: r.state === 'もらった', pairs: pairs, unit: r.cond === 'count' ? '回' : pairs.some(function(p) { return p.habit.freq === 'week'; }) ? '週' : '日' };
}

// ---- グラフ用 ----
// 体調の 1 項目の点 [{k: 日付, v: 数}]（古い順）
function bodyPoints(rows, field, who, from, to) {
  return (rows || []).filter(function(r) { var k = String(r.date).slice(0, 10); return !r.deletedAt && String(r.who) === String(who) && k >= from && k <= to && r[field] !== null && r[field] !== undefined && r[field] !== '' && !isNaN(Number(r[field])); })
    .map(function(r) { return { k: String(r.date).slice(0, 10), v: Number(r[field]) }; }).sort(function(a, b) { return a.k < b.k ? -1 : 1; });
}
// n 日の移動平均（その日を含む過去 n 日にある値の平均）
function movingAvg(pts, n) {
  return pts.map(function(p) {
    var lo = calKey(calAdd(calDay(p.k), -(n - 1))), w = pts.filter(function(q) { return q.k >= lo && q.k <= p.k; });
    return { k: p.k, v: Math.round(w.reduce(function(s, q) { return s + q.v; }, 0) / w.length * 100) / 100 };
  });
}
// 生理の帯 [{from, to}]（続いた日をまとめる）
function periodBands(rows, who, from, to) {
  var days = (rows || []).filter(function(r) { var k = String(r.date).slice(0, 10); return !r.deletedAt && String(r.who) === String(who) && r.period && k >= from && k <= to; }).map(function(r) { return String(r.date).slice(0, 10); }).sort(), out = [];
  days.forEach(function(k) { var last = out[out.length - 1]; if (last && calKey(calAdd(calDay(last.to), 1)) === k) last.to = k; else out.push({ from: k, to: k }); });
  return out;
}

// extract_data.mjs が生成。名所
var STAMP_CATS = {"castle":{"name":"お城","ranks":["足軽","侍大将","城主","天下人"],"steps":[1,5,12,30]},"lighthouse":{"name":"灯台","ranks":["浜辺の旅人","灯台守見習い","岬の航海士","灯台マスター"],"steps":[1,4,10,16]},"shrine":{"name":"神社","ranks":["参拝者","一之宮巡礼者","神域の旅人","鎮守の守護者"],"steps":[1,5,15,30]},"temple":{"name":"お寺","ranks":["巡礼ビギナー","古刹めぐり達人","霊場巡礼者","大先達"],"steps":[1,5,15,33]},"museum":{"name":"美術館","ranks":["アート散歩人","美の探究者","キュレーター","巨匠の眼"],"steps":[1,5,12,25]},"science":{"name":"博物館","ranks":["好奇心の旅人","フィールド研究者","博覧強記の博士","総合学術の巨頭"],"steps":[1,5,12,25]},"michinoeki":{"name":"道の駅","ranks":["道の駅ビギナー","街道の常連","スタンプラリー王者","全国道の駅マイスター"],"steps":[1,10,30,80]},"sapa":{"name":"SA/PA","ranks":["ハイウェイ初心者","週末ドライバー","サービスエリア通","高速道路の覇者"],"steps":[1,5,15,35]}};
var STAMP_SPOTS = [
  {"id":"c_himeji","cat":"castle","name":"姫路城（白鷺城）","pref":"兵庫県","lat":34.839,"lng":134.693,"desc":"世界文化遺産。現存12天守の一つで、優美な白漆喰の群閣が世界に誇る日本の象徴。"},
  {"id":"c_matsumoto","cat":"castle","name":"松本城","pref":"長野県","lat":36.238,"lng":137.968,"desc":"国宝。現存最古の五重六階の天守を持ち、黒漆の壁がアルプスの山々に映える。"},
  {"id":"c_kumamoto","cat":"castle","name":"熊本城","pref":"熊本県","lat":32.806,"lng":130.704,"desc":"日本三名城の一つ。加藤清正が築いた武者返しと強固な石垣がそびえる名城。"},
  {"id":"c_hirosaki","cat":"castle","name":"弘前城","pref":"青森県","lat":40.607,"lng":140.463,"desc":"東北地方唯一の現存天守。日本屈指の桜の名所としても全国的に有名。"},
  {"id":"c_inuyama","cat":"castle","name":"犬山城","pref":"愛知県","lat":35.385,"lng":136.941,"desc":"木曽川の畔の小高い山に建つ、現存最古とされる国宝天守。"},
  {"id":"c_hikone","cat":"castle","name":"彦根城","pref":"滋賀県","lat":35.276,"lng":136.251,"desc":"琵琶湖畔に優美な姿を残す国宝天守。ひこにゃんのホームグラウンド。"},
  {"id":"c_matsue","cat":"castle","name":"松江城","pref":"島根県","lat":35.475,"lng":133.05,"desc":"千鳥破風の屋根が美しい「千鳥城」。国宝に指定された山陰唯一の現存天守。"},
  {"id":"c_kochi","cat":"castle","name":"高知城","pref":"高知県","lat":33.559,"lng":133.531,"desc":"本丸御殿と天守がともに現存する全国でも数少ない貴重なお城。"},
  {"id":"c_marugame","cat":"castle","name":"丸亀城","pref":"香川県","lat":34.288,"lng":133.799,"desc":"日本一の高さを誇る美しい石垣（扇の傾斜）と、日本現存12天守の一つ。"},
  {"id":"c_uwajima","cat":"castle","name":"宇和島城","pref":"愛媛県","lat":33.223,"lng":132.564,"desc":"藤堂高虎が築いたとされる、美しい独立式層塔型天守。"},
  {"id":"c_matsuyama","cat":"castle","name":"松山城","pref":"愛媛県","lat":33.843,"lng":132.765,"desc":"勝山山頂から松山市街を見下ろす、連立式天守の見事な名城。"},
  {"id":"c_edo","cat":"castle","name":"江戸城（皇居東御苑）","pref":"東京都","lat":35.685,"lng":139.752,"desc":"かつての徳川将軍家の居城。広大な石垣や富士見櫓の歴史を感じる。"},
  {"id":"l_shiriya","cat":"lighthouse","name":"尻屋崎灯台","pref":"青森県","lat":41.428,"lng":141.462,"desc":"本州最北東端。日本初の煉瓦造灯台で、周囲には寒立馬が駆け回る。"},
  {"id":"l_todo","cat":"lighthouse","name":"魹ヶ埼灯台","pref":"岩手県","lat":39.539,"lng":142.067,"desc":"本州最東端の岬に立つ、美しい白亜の灯台。"},
  {"id":"l_todohokke","cat":"lighthouse","name":"恵山岬灯台","pref":"北海道","lat":41.815,"lng":141.515,"desc":"津軽海峡を望む北海道最南東端の断崖に建つ灯台。"},
  {"id":"l_inubo","cat":"lighthouse","name":"犬吠埼灯台","pref":"千葉県","lat":35.705,"lng":140.863,"desc":"関東最東端。世界灯台100選にも選ばれた、イギリス人設計の煉瓦造灯台。"},
  {"id":"l_jogashima","cat":"lighthouse","name":"城ヶ島灯台","pref":"神奈川県","lat":35.132,"lng":139.612,"desc":"三浦半島南端、関東最古の洋式灯台。"},
  {"id":"l_nojima","cat":"lighthouse","name":"野島埼灯台","pref":"千葉県","lat":34.904,"lng":139.897,"desc":"房総半島最南端。「日本の灯台50選」に選ばれた昇れる灯台。"},
  {"id":"l_oshima","cat":"lighthouse","name":"御前埼灯台","pref":"静岡県","lat":34.601,"lng":138.135,"desc":"遠州灘の駿河湾を分かつ岬に立つ、静岡県を代表する白亜の塔。"},
  {"id":"l_iroto","cat":"lighthouse","name":"石廊崎灯台","pref":"静岡県","lat":34.603,"lng":138.878,"desc":"伊豆半島最南端の断崖絶壁に建ち、荒波を見下ろす灯台。"},
  {"id":"l_omama","cat":"lighthouse","name":"大間スイカ岬（大間埼灯台）","pref":"青森県","lat":41.534,"lng":140.908,"desc":"本州最北端の地・大間から津軽海峡を見つめる灯台。"},
  {"id":"l_tsunoshima","cat":"lighthouse","name":"角島灯台","pref":"山口県","lat":34.362,"lng":130.858,"desc":"日本海に浮かぶ角島西端、総御影石造りの美しい無塗装灯台。"},
  {"id":"l_shionomisaki","cat":"lighthouse","name":"潮岬灯台","pref":"和歌山県","lat":33.431,"lng":135.758,"desc":"本州最南端・紀伊半島の先端で太平洋の荒波を受け止める歴史的灯台。"},
  {"id":"l_ashizuri","cat":"lighthouse","name":"足摺岬灯台","pref":"高知県","lat":32.727,"lng":133.018,"desc":"四国最南端。黒潮が押し寄せる太平洋の水平線を一望する展望灯台。"},
  {"id":"s_ise","cat":"shrine","name":"伊勢神宮（内宮・外宮）","pref":"三重県","lat":34.455,"lng":136.725,"desc":"日本人の総氏神。2000年の歴史を持つ最高峰の聖地。"},
  {"id":"s_izumo","cat":"shrine","name":"出雲大社","pref":"島根県","lat":35.402,"lng":132.685,"desc":"日本屈指の縁結びの神様。大注連縄と壮大な大社造りの本殿。"},
  {"id":"s_fushimi","cat":"shrine","name":"伏見稲荷大社","pref":"京都府","lat":34.967,"lng":135.772,"desc":"全国に3万社ある稲荷神社の総本宮。圧巻の「千本鳥居」。"},
  {"id":"s_atsuta","cat":"shrine","name":"熱田神宮","pref":"愛知県","lat":35.125,"lng":136.906,"desc":"三種の神器の一つ「草薙神剣」を祀る東海地方最大の古社。"},
  {"id":"s_tsurugaoka","cat":"shrine","name":"鶴岡八幡宮","pref":"神奈川県","lat":35.326,"lng":139.556,"desc":"鎌倉の象徴。源頼朝ゆかりの歴史ある武門の守護神。"},
  {"id":"s_kamigamo","cat":"shrine","name":"上賀茂神社（賀茂別雷神社）","pref":"京都府","lat":35.055,"lng":135.753,"desc":"山城国一之宮。世界遺産に登録される京都最古級の神社。"},
  {"id":"s_suwa","cat":"shrine","name":"諏訪大社（上社・下社）","pref":"長野県","lat":36.042,"lng":138.115,"desc":"全国に約2,500社ある諏訪神社の総本社。信濃国一之宮。"},
  {"id":"s_kumano","cat":"shrine","name":"熊野本宮大社","pref":"和歌山県","lat":33.842,"lng":135.775,"desc":"熊野三山の中心。全国の熊野神社の総本宮。"},
  {"id":"s_dazaifu","cat":"shrine","name":"太宰府天満宮","pref":"福岡県","lat":33.515,"lng":130.535,"desc":"学問の神様・菅原道真公を祀る全国天満宮の総本宮。"},
  {"id":"s_kitsuki","cat":"shrine","name":"厳島神社","pref":"広島県","lat":34.295,"lng":132.319,"desc":"海上に浮かぶ大鳥居と社殿が世界的に有名な安芸の厳島。"},
  {"id":"t_kiyomizu","cat":"temple","name":"清水寺","pref":"京都府","lat":34.994,"lng":135.785,"desc":"「清水の舞台」で知られる音羽山の古刹。世界文化遺産。"},
  {"id":"t_todai","cat":"temple","name":"東大寺","pref":"奈良県","lat":34.689,"lng":135.839,"desc":"奈良の大仏（盧舎那仏）を安置する世界最大級の木造建築。"},
  {"id":"t_kinkaku","cat":"temple","name":"金閣寺（鹿苑寺）","pref":"京都府","lat":35.039,"lng":135.729,"desc":"鏡湖池に黄金の舎利殿が映える室町文化の象徴。"},
  {"id":"t_zenko","cat":"temple","name":"善光寺","pref":"長野県","lat":36.591,"lng":138.188,"desc":"「一生に一度は善光寺参り」で知られる無宗派の古刹。"},
  {"id":"t_chuson","cat":"temple","name":"中尊寺（金色堂）","pref":"岩手県","lat":38.988,"lng":141.103,"desc":"平泉の文化遺産。黄金に輝く阿弥陀堂が世界を魅了する。"},
  {"id":"t_naritasan","cat":"temple","name":"成田山新勝寺","pref":"千葉県","lat":35.783,"lng":140.318,"desc":"全国から多くの参詣者が訪れる真言宗智山派の大本山。"},
  {"id":"t_jiu","cat":"temple","name":"高野山 金剛峯寺","pref":"和歌山県","lat":34.212,"lng":135.588,"desc":"弘法大師空海が開いた真言密教の聖地。奥の院への参道。"},
  {"id":"t_byodoin","cat":"temple","name":"平等院（鳳凰堂）","pref":"京都府","lat":34.889,"lng":135.807,"desc":"10円硬貨にもデザインされる、平安時代の阿弥陀如来像を祀る名刹。"},
  {"id":"t_miyajima","cat":"temple","name":"大聖院（宮島）","pref":"広島県","lat":34.293,"lng":132.312,"desc":"弘法大師開基の厳島最古の歴史を持つ真言宗御室派の本山。"},
  {"id":"m_21st","cat":"museum","name":"金沢21世紀美術館","pref":"石川県","lat":36.561,"lng":136.658,"desc":"円形の現代的建築とレア・アンドリオールの「スイミング・プール」で有名。"},
  {"id":"m_ohara","cat":"museum","name":"大原美術館","pref":"岡山県","lat":34.595,"lng":133.771,"desc":"倉敷美観地区にある日本初の私立西洋美術館。エル・グレコの名作を所蔵。"},
  {"id":"m_noma","cat":"museum","name":"直島（地中美術館・ベネッセハウス）","pref":"香川県","lat":34.455,"lng":133.985,"desc":"安藤忠雄設計の建物にモネやジェームズ・タレルが融合したアートの島。"},
  {"id":"m_adachi","cat":"museum","name":"足立美術館","pref":"島根県","lat":35.312,"lng":133.185,"desc":"日本一と称される日本庭園と横山大観のコレクションで世界的に高名。"},
  {"id":"m_towada","cat":"museum","name":"十和田市現代美術館","pref":"青森県","lat":40.612,"lng":141.215,"desc":"街全体が美術館のような、草間彌生やロン・ミュエクの常設展示。"},
  {"id":"m_hakone","cat":"museum","name":"箱根彫刻の森美術館","pref":"神奈川県","lat":35.242,"lng":139.049,"desc":"日本初の野外美術館。大自然の中でピカソやロダンの彫刻を鑑賞。"},
  {"id":"m_saku","cat":"museum","name":"佐川美術館","pref":"滋賀県","lat":35.092,"lng":135.945,"desc":"琵琶湖畔の水面に浮かぶように佇む、平山郁夫や佐藤忠良の美術館。"},
  {"id":"sci_kahaku","cat":"science","name":"国立科学博物館（科博）","pref":"東京都","lat":35.715,"lng":139.776,"desc":"上野恩賜公園にある日本最大級の総合科学博物館。恐竜全身骨格が圧巻。"},
  {"id":"sci_railway","cat":"science","name":"鉄道博物館（鉄博）","pref":"埼玉県","lat":35.923,"lng":139.619,"desc":"日本の鉄道史を実物の車両やシミュレータで体感できる鉄道の殿堂。"},
  {"id":"sci_tamba","cat":"science","name":"福井県立恐竜博物館","pref":"福井県","lat":36.035,"lng":136.825,"desc":"世界三大恐竜博物館の一つ。ドーム型展示室に多数の恐竜骨格。"},
  {"id":"sci_yamato","cat":"science","name":"大和ミュージアム（呉市海事歴史科学館）","pref":"広島県","lat":34.242,"lng":132.552,"desc":"戦艦「大和」の1/10模型や日本の近代造船技術の歴史を伝える。"},
  {"id":"sci_nagoya","cat":"science","name":"リニア・鉄道館","pref":"愛知県","lat":35.105,"lng":136.852,"desc":"新幹線や在来線の歴代実物車両と超電導リニアの展示。"},
  {"id":"sci_toyota","cat":"science","name":"トヨタ産業技術記念館","pref":"愛知県","lat":35.185,"lng":136.882,"desc":"繊維機械から自動車製造への変遷を伝える近代化産業遺産。"},
  {"id":"rn_nanbu","cat":"michinoeki","name":"道の駅 富士吉田","pref":"山梨県","lat":35.482,"lng":138.795,"desc":"富士山の麓、日本一の湧水群公園に隣接する人気の道の駅。"},
  {"id":"rn_itaru","cat":"michinoeki","name":"道の駅 伊豆・村の駅","pref":"静岡県","lat":35.075,"lng":138.925,"desc":"伊豆の特産品やたまご専門店「TAMAGOYA」で大人気の道の駅。"},
  {"id":"rn_ootaki","cat":"michinoeki","name":"道の駅 奥久慈だいご","pref":"茨城県","lat":36.762,"lng":140.355,"desc":"温泉施設併設、袋田の滝近くの自然豊かな道の駅。"},
  {"id":"rn_kawaba","cat":"michinoeki","name":"道の駅 川場田園プラザ","pref":"群馬県","lat":36.675,"lng":139.085,"desc":"「日本一の道の駅」とも称される、グルメと自然が充実した一大スポット。"},
  {"id":"rn_michinoku","cat":"michinoeki","name":"道の駅 うまいもん処（代表）","pref":"新潟県","lat":37.125,"lng":138.855,"desc":"新潟・魚沼の美味しいお米や郷土の味が揃う拠点。"},
  {"id":"sa_hotaru","cat":"sapa","name":"海ほたるPA（東京湾アクアライン）","pref":"千葉県","lat":35.462,"lng":139.871,"desc":"東京湾の真ん中に浮かぶ豪華客船を模した世界でも珍しい海上PA。"},
  {"id":"sa_kariya","cat":"sapa","name":"刈谷PA（伊勢湾岸自動車道）","pref":"愛知県","lat":35.015,"lng":137.012,"desc":"天然温泉やデラックス・トイレ（デラックストイレ）で有名な全国屈指の人気SA。"},
  {"id":"sa_ebina","cat":"sapa","name":"海老名SA（東名高速道路）","pref":"神奈川県","lat":35.452,"lng":139.385,"desc":"メロンパンをはじめとする名物グルメが揃う東名高速の巨大旗艦SA。"},
  {"id":"sa_dangan","cat":"sapa","name":"談合坂SA（中央自動車道）","pref":"山梨県","lat":35.608,"lng":138.985,"desc":"山梨・信州のお土産やグルメが充実した中央道の人気SA。"},
  {"id":"sa_awaji","cat":"sapa","name":"淡路SA（神戸淡路鳴門自動車道）","pref":"兵庫県","lat":34.615,"lng":135.012,"desc":"明石海峡大橋の絶景と大観覧車がシンボルの淡路島玄関口SA。"}
];

// ============================================================
// Core_App : 画面の枠・操作の受付・起動
// ============================================================
var APP = { tab: 'log', sheets: [] };
var ACT = {}, INPUT = {}, SUBMIT = {}, RENDER = {};

// 操作は data-act / data-input / data-submit で受ける（HTML に処理を書かない。CSP で inline script を禁止するため）
document.addEventListener('click', function(e) {
  var el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (el.tagName === 'BUTTON' || el.tagName === 'A') e.preventDefault();
  if (ACT[el.dataset.act]) ACT[el.dataset.act](el, e);
});
['input', 'change'].forEach(function(ev) {
  document.addEventListener(ev, function(e) {
    var el = e.target.closest('[data-' + ev + ']');
    if (el && INPUT[el.dataset[ev]]) INPUT[el.dataset[ev]](el, e);
  });
});
document.addEventListener('submit', function(e) {
  e.preventDefault();
  var f = e.target;
  if (SUBMIT[f.dataset.submit]) SUBMIT[f.dataset.submit](f);
});
document.addEventListener('keydown', function(e) { if (e.key === 'Escape') { if (document.getElementById('lightbox')) closeLightbox(); else if (APP.sheets.length) closeSheet(); else closeMap(); } });

function $(id) { return document.getElementById(id); }
function options(list, cur) {
  var l = list.slice();
  if (cur && l.every(function(o) { return (Array.isArray(o) ? o[0] : o) !== cur; })) l.push(cur); // 一覧にない旧い値も失わない
  return l.map(function(o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
}

// ---- キーボード ----
// 押した瞬間に入力欄の選択が外れると、キーボードが閉じて画面が動き、ボタンを押し損ねる。選択を保ったまま押せるようにする
document.addEventListener('mousedown', function(e) {
  var b = e.target.closest('.sheet button');
  if (b && /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '')) e.preventDefault();
});
// Ctrl（Command）+ Enter でも記録できる
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.isComposing) return;
  var f = e.target.closest && e.target.closest('form');
  if (f) { e.preventDefault(); f.requestSubmit(); }
});
// キーボードで隠れていない範囲に小窓を収める
function fitViewport() {
  var v = window.visualViewport, r = document.documentElement.style;
  if (!v) return;
  r.setProperty('--vvh', Math.round(v.height) + 'px');
  r.setProperty('--vvt', Math.round(v.offsetTop) + 'px');
}
if (window.visualViewport) { visualViewport.addEventListener('resize', fitViewport); visualViewport.addEventListener('scroll', fitViewport); fitViewport(); }

// ---- 下から出る小窓 ----
function openSheet(title, body, opt) {
  opt = opt || {};
  var el = document.createElement('div');
  el.className = 'sheet-bg';
  el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2>' + (opt.form ? '<button type="submit" class="headsave" form="' + opt.form + '">' + esc(opt.save || '保存') + '</button>' : '') + '<button type="button" class="icon-btn" data-act="closeSheet" aria-label="閉じる">' + icon('close') + '</button></header><div class="sheet-body">' + body + '</div></div>';
  el.addEventListener('mousedown', function(e) { if (e.target === el) closeSheet(); });
  el._onClose = opt.onClose;
  if (opt.tabs) { var sh = el.querySelector('.sheet'); sh.classList.add('hastabs'); sh.dataset.add = opt.tabs; sh.insertAdjacentHTML('beforeend', addTabs(opt.tabs)); }
  document.body.appendChild(el);
  APP.sheets.push(el);
  document.body.classList.add('locked');
  watchPhotos(el);
  if (opt.focus) { var f = el.querySelector(opt.focus); if (f) f.focus(); }
  return el;
}
function closeSheet() {
  var el = APP.sheets.pop();
  if (!el) return;
  if (el._onClose) el._onClose();
  el.remove();
  if (!APP.sheets.length && !$('mapView')) document.body.classList.remove('locked');
}
function closeAllSheets() { while (APP.sheets.length) closeSheet(); }
function topSheet() { return APP.sheets[APP.sheets.length - 1]; }
ACT.closeSheet = closeSheet;

var toastTimer = null;
function toast(msg, undo) {
  var t = $('toast');
  t.innerHTML = '<span>' + esc(msg) + '</span>' + (undo ? '<button type="button" data-act="undo">取り消す</button>' : '');
  APP.undo = undo || null;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function() { t.classList.remove('on'); }, undo ? 7000 : 2600);
}
ACT.undo = function() { if (APP.undo) APP.undo(); APP.undo = null; $('toast').classList.remove('on'); };

// ---- 入力フォームの共通部品 ----
// fields: [{k, label, type: text|textarea|select|date|url|month, options, ph, required}]
var formSeq = 0;
function openForm(cfg) {
  var v = cfg.values || {};
  var fid = 'form' + (++formSeq), html = '<form data-submit="form" class="form" id="' + fid + '">' + (cfg.head || '') + cfg.fields.map(function(f) {
    var val = v[f.k] === undefined || v[f.k] === null ? '' : String(v[f.k]), at = ' name="' + f.k + '"' + (f.required ? ' required' : '');
    var input = f.type === 'textarea' ? '<textarea rows="4"' + at + ' placeholder="' + esc(f.ph || '') + '">' + esc(val) + '</textarea>'
      : f.type === 'select' ? '<select' + at + (f.change ? ' data-change="' + f.change + '"' : '') + '>' + options(f.options, val) + '</select>'
      : '<input type="' + (f.type || 'text') + '"' + at + ' value="' + esc(val) + '" placeholder="' + esc(f.ph || '') + '">';
    return '<label class="' + (f.half ? 'half' : '') + '"><span>' + esc(f.label) + '</span>' + input + '</label>';
  }).join('') + (cfg.extra || '') + '<div class="form-foot stick">' + (cfg.onDelete ? '<button type="button" class="btn danger" data-act="formDelete">ゴミ箱へ</button>' : '') + '<button class="btn primary" type="submit">' + esc(cfg.saveLabel || '保存') + '</button></div></form>';
  var el = openSheet(cfg.title, html, { form: fid, save: cfg.saveLabel === '記録する' ? '記録' : '保存', tabs: cfg.tabs });
  el._form = cfg;
  return el;
}
function formValues(form) { var o = {}; new FormData(form).forEach(function(val, k) { o[k] = String(val).trim(); }); return o; }
SUBMIT.form = function(form) {
  var cfg = topSheet()._form, val = formValues(form);
  if (cfg.onSave(val) === false) return;
  closeSheet();
};
ACT.formDelete = function() { var cfg = topSheet()._form; closeSheet(); cfg.onDelete(); };

function trashItem(type, id, label) {
  store.trash(type, id);
  toast((label || '記録') + 'をゴミ箱に移しました', function() { store.restore(type, id); });
}
// 編集の開始時の値を base にして、変えた項目だけを送る
function saveEdited(type, original, val) {
  var set = {}, base = {};
  Object.keys(val).forEach(function(k) {
    var a = original[k] === undefined || original[k] === null ? '' : original[k];
    if (String(a) !== String(val[k] === null || val[k] === undefined ? '' : val[k])) { set[k] = val[k]; base[k] = original[k] === undefined ? '' : original[k]; }
  });
  store.save(type, original.id, set, base, false);
}

// ---- 同期の印 ----
function renderBadge() {
  var b = $('syncBadge'); if (!b) return;
  var wait = store.st.queue.length + Object.keys(pendingPhotos).reduce(function(n, k) { return n + pendingPhotos[k].length; }, 0) - failedPhotos.length, bad = store.st.failed.length + failedPhotos.length;
  var t = bad ? '失敗 ' + bad : authRejected ? '要接続' : APP.syncError ? '同期エラー' : !lsGet(KEY_TOKEN) ? '未接続' : wait > 0 ? '未送信 ' + wait : APP.syncing ? '同期中' : '';
  b.textContent = t;
  b.className = 'badge' + (bad || authRejected || APP.syncError ? ' bad' : '');
  b.hidden = !t;
}
function sync(manual) {
  if (APP.syncing) return APP.syncing;
  if (!canCall()) { renderBadge(); if (manual) toast(lsGet(KEY_TOKEN) ? '今は通信できません' : '接続トークンが未設定です'); return Promise.resolve(); }
  APP.syncing = store.pull(!!manual).then(function() { APP.syncError = ''; seedFavorite(); return uploadPhotos(); }).then(function() { return store.flush(); }).then(function() { if (manual) toast('最新の状態です'); }, function(e) { if (e.code !== 'NETWORK') APP.syncError = e.message; if (manual) toast(e.message); console.warn(e.message); })
    .then(function() { APP.syncing = null; renderBadge(); });
  renderBadge();
  return APP.syncing;
}
ACT.sync = function() { sync(true); };

// ---- 描画 ----
var renderTimer = null;
function renderSoon() { if (!renderTimer) renderTimer = setTimeout(function() { renderTimer = null; render(); }, 0); }
// 入力中の欄があるときは作り直さない（日本語変換が切れるため）
function render() {
  renderBadge();
  renderBell();
  if ($('favBox')) $('favBox').innerHTML = favHtml();
  var a = document.activeElement, main = $('main');
  if (a && main.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) { if (RENDER[APP.tab + 'List']) RENDER[APP.tab + 'List'](); return; }
  RENDER[APP.tab]();
  watchPhotos(main);
}
function go(tab) {
  APP.tab = tab;
  document.querySelectorAll('nav [data-tab]').forEach(function(b) { b.classList.toggle('on', b.dataset.tab === tab); if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  RENDER[tab]();
  watchPhotos($('main'));
  window.scrollTo(0, 0);
}
ACT.go = function(el) { closeAllSheets(); closeMap(); go(el.dataset.tab); };

// ---- 写真の全画面 ----
function openLightbox(photos, i) {
  closeLightbox();
  var el = document.createElement('div');
  el.id = 'lightbox';
  document.body.appendChild(el);
  var x0 = null, show = function(d) {
    i = (i + d + photos.length) % photos.length;
    el.innerHTML = photoTag(photos[i], 'full') + '<button type="button" class="icon-btn lb-close" aria-label="閉じる">' + icon('close') + '</button>' + (photos.length > 1 ? '<div class="lb-count">' + (i + 1) + ' / ' + photos.length + '</div><button type="button" class="icon-btn lb-prev" aria-label="前">' + icon('left') + '</button><button type="button" class="icon-btn lb-next" aria-label="次">' + icon('right') + '</button>' : '');
    watchPhotos(el);
  };
  el.addEventListener('click', function(e) { if (e.target.closest('.lb-prev')) show(-1); else if (e.target.closest('.lb-next')) show(1); else if (e.target.closest('.lb-close') || e.target === el) closeLightbox(); });
  el.addEventListener('touchstart', function(e) { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', function(e) { var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 55 && photos.length > 1) show(dx > 0 ? -1 : 1); }, { passive: true });
  show(0);
}
function closeLightbox() { var el = $('lightbox'); if (el) el.remove(); }

// ---- 地図（開いたときだけ読む） ----
var leafletPromise = null;
function needLeaflet() {
  if (!leafletPromise) leafletPromise = new Promise(function(res, rej) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = './vendor/leaflet.css'; document.head.appendChild(l);
    var s = document.createElement('script'); s.src = './vendor/leaflet.js'; s.onload = res; s.onerror = function() { leafletPromise = null; rej(new Error('地図の部品を読み込めません')); }; document.head.appendChild(s);
  });
  return leafletPromise;
}

var store = createStore({
  persist: { server: function(v) { return kvSet('server', v); }, queue: function(v) { return kvSet('queue', v); }, failed: function(v) { return kvSet('failed', v); } },
  call: callApi, canCall: canCall, now: function() { return Date.now(); }, stamp: nowStamp,
  onChange: function() { if (APP.ready) renderSoon(); }
});
function names() { return store.st.server.names; }
function myName() { return store.st.server.me ? store.st.server.me.name : ''; }
// 画面に出す名前とアイコン（設定 people でふたりが変えられる）。記録の「投稿者」に入る名前（names）は変えない
function peopleSet() { var p = (store.st.server.settings || {}).people; return p && typeof p === 'object' ? p : {}; }
function person(n) {
  var k = (names() || [])[n - 1] || '', x = peopleSet()[n] || {}, name = String(x.name || k || n + '人目');
  return { n: n, key: k, name: name, mark: String(x.mark || name.slice(0, 1)).slice(0, 2), img: /^data:image\/jpeg;base64,/.test(x.img || '') ? x.img : '' };
}
function dispNames() { return [person(1).name, person(2).name]; }
function dispName(author) { var i = (names() || []).indexOf(author); return i >= 0 ? person(i + 1).name : String(author || ''); }
// 投稿者の選択肢: 値は記録に入る名前、見せるのは表示名
function nameOpts() { return names().map(function(k, i) { return [k, person(i + 1).name]; }); }

// 使わない機能の入口を隠す（処理とデータは残す）
function applyFeatures() { document.querySelectorAll('[data-feature]').forEach(function(el) { el.hidden = !FEATURES[el.dataset.feature]; }); document.body.dataset.out = FEATURES.out ? '1' : '0'; }
// 端末の控えだけで画面を出す。通信はその後
function boot() {
  // iPhone は 16px 未満の入力欄で画面が勝手に拡大されるため、拡大の上限だけを付ける（指での拡大は使える）
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) document.querySelector('meta[name=viewport]').content += ', maximum-scale=1';
  Promise.all([kvGet('server'), kvGet('queue'), kvGet('failed'), refreshPending()]).then(function(r) { store.load({ server: r[0], queue: r[1], failed: r[2] }); }, function(e) {
    console.warn(e);
    toast('端末内の保存領域を開けません。プライベートブラウズを解除してください');
  }).then(function() {
    APP.ready = true;
    applyFeatures();
    go(RENDER[prefs().start] && FEATURES[prefs().start] !== false ? prefs().start : 'log');
    renderBadge();
    document.body.classList.add('ready');
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function() {});
    if (!lsGet(KEY_TOKEN)) openConnect();
    takeShared();
    sync(false);
  });
  window.addEventListener('online', function() { sync(false); });
  document.addEventListener('visibilitychange', function() { if (!document.hidden) sync(false); });
  setInterval(function() { if (!document.hidden && (store.st.queue.length || Object.keys(pendingPhotos).length) && canCall()) store.flush().then(uploadPhotos); }, 20000);
  if ('serviceWorker' in navigator && !window.APP_NO_SW) navigator.serviceWorker.register('./sw.js').catch(function(e) { console.warn(e); });
}

// ============================================================
// Core_Tags : タグの読み書きと入力部品
// ============================================================
// タグ列（カンマ区切り）+ 本文の #タグ + 元の分類 から作る。
// 元の分類は書き換えず、外したものだけを「!名前」として残す（元のデータを壊さないため）
var WANT_TAG = '気になる';

function cleanTag(s) { return String(s || '').replace(/^[#＃!！\s　]+/, '').replace(/[,、，\s　]+/g, '').slice(0, 30); }
function sameTag(a, b) { return a.toLowerCase() === b.toLowerCase(); }
function hasTag(list, t) { return list.some(function(x) { return sameTag(x, t); }); }

function derivedTags(type, x) {
  var base = type === 'wish' ? [WANT_TAG, x.category, x.subCategory] : type === 'memo' ? [x.category] : [];
  var text = (x.title || '') + '\n' + ((type === 'memo' ? x.content : x.memo) || '');
  return base.filter(function(t) { return t && t !== 'その他'; }).concat(extractTags(text).map(function(t) { return t.slice(1); })).map(cleanTag);
}
function tagsOf(type, x) {
  var own = splitList(x.tags), hide = own.filter(function(t) { return t[0] === '!'; }).map(function(t) { return t.slice(1); }), out = [];
  own.filter(function(t) { return t[0] !== '!'; }).concat(derivedTags(type, x)).forEach(function(t) { if (t && !hasTag(hide, t) && !hasTag(out, t)) out.push(t); });
  return out;
}
// 選んだタグを、タグ列に書く値にする
function tagsValue(type, x, chosen) {
  var d = derivedTags(type, x);
  return chosen.filter(function(t) { return !hasTag(d, t); }).concat(d.filter(function(t, i) { return !hasTag(chosen, t) && d.findIndex(function(u) { return sameTag(u, t); }) === i; }).map(function(t) { return '!' + t; })).join(',');
}
// 使った回数の多い順。weight で同じ分類のものを優先できる
function tagStats(weight) {
  var n = {}, w = {}, label = {};
  ['log', 'memo', 'wish'].forEach(function(type) {
    store.list(type).forEach(function(x) {
      var k = weight ? weight(type, x) : 1;
      tagsOf(type, x).forEach(function(t) { var key = t.toLowerCase(); n[key] = (n[key] || 0) + 1; w[key] = (w[key] || 0) + k; label[key] = label[key] || t; });
    });
  });
  return Object.keys(n).sort(function(a, b) { return w[b] - w[a] || n[b] - n[a]; }).map(function(k) { return { tag: label[k], n: n[k] }; });
}
// 絞り込みのタグの帯（横に流す。右端の › で先へ送る）
function tagStrip(inner) { return '<div class="tagstrip"><div class="chips tagrow" data-scroll="tagEdge">' + inner + '</div><button type="button" class="tsnext" data-act="tagScroll" aria-label="ほかのタグを見る">' + icon('right') + '</button></div>'; }
ACT.tagScroll = function(el) { var r = el.previousElementSibling; r.scrollBy({ left: r.clientWidth * 0.7, behavior: 'smooth' }); };
// 端まで送ったら › を消す
document.addEventListener('scroll', function(e) { var r = e.target; if (r && r.dataset && r.dataset.scroll === 'tagEdge') tagEdge(r); }, true);
function tagEdge(r) { var end = r.scrollLeft + r.clientWidth >= r.scrollWidth - 4; r.parentNode.classList.toggle('end', end); }
function tagEdges(root) { (root || document).querySelectorAll('[data-scroll=tagEdge]').forEach(tagEdge); }
function tagButtons(list) { return list.map(function(t) { return '<button type="button" class="tag" data-act="tag" data-tag="#' + esc(t) + '">#' + esc(t) + '</button>'; }).join(''); }

// ログもメモも、タグは本文に #タグ と書く（# の候補は Mod_Memo の hashCandidates。よく使うタグはピン留めできる）

// ============================================================
// Core_Md : 書式つきの本文（手帖のページとログの本文で共通）
// 書き方: 「## 見出し」「- 箇条書き」「1. 番号」「[ ] チェック」「A | B | C で表」。表示（mdHtml）と入力のボタン（mdTools）
// ============================================================
// ---- 表示 ----
function wikiCells(line) { var c = String(line).split('|').map(function(t) { return t.trim(); }); if (c.length > 1 && c[0] === '') c.shift(); if (c.length > 1 && c[c.length - 1] === '') c.pop(); return c; }
function isTableLine(t) { return t.indexOf('|') >= 0 && !/^https?:\/\/\S+$/.test(t.trim()) && wikiCells(t).length >= 2; }
// 表のセルが名前ならその人の色で。担当の列があれば、人ごとの数を下に出す
function wikiTable(rows) {
  rows = rows.filter(function(r) { return !/^[\s|:\-]+$/.test(r); });
  if (!rows.length) return '';
  var head = wikiCells(rows[0]), body = rows.slice(1).map(wikiCells), dn = dispNames(), keys = names(), col = head.indexOf('担当'), cnt = {};
  var who = function(t) { var i = dn.indexOf(t); if (i < 0) i = keys.indexOf(t); return i >= 0 ? i + 1 : t === 'ふたり' ? 3 : 0; };
  var cell = function(t) { var w = who(t); return w ? '<span class="wwho w' + w + '">' + esc(t) + '</span>' : richText(t, []); };
  if (col >= 0) body.forEach(function(r) { var w = who(r[col] || ''); if (w) cnt[w] = (cnt[w] || 0) + 1; });
  return '<div class="wtable"><table><thead><tr>' + head.map(function(t) { return '<th>' + esc(t) + '</th>'; }).join('') + '</tr></thead><tbody>' + body.map(function(r) { return '<tr>' + head.map(function(_, i) { return '<td>' + cell(r[i] || '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
    (Object.keys(cnt).length ? '<p class="wsum">担当の数　' + [1, 2, 3].filter(function(w) { return cnt[w]; }).map(function(w) { return '<span class="wwho w' + w + '">' + esc(w === 3 ? 'ふたり' : dn[w - 1]) + '</span> ' + cnt[w]; }).join('・') + '</p>' : '');
}
// 書式つきの本文（手帖とログで共通）。photos を渡すと [写真N] をその位置に出す。check = チェックを押して付け外しできる（手帖だけ）
var MD_LINE = /^(#{2,3}\s+\S|[-*]\s+\S|\d+[.．)]\s+\S|\[( |x|X)?\]\s)/;
function hasMd(text) { return String(text || '').split('\n').some(function(l) { var t = l.trim(); return MD_LINE.test(t) || isTableLine(t); }); }
function mdHtml(body, photos, size, check) {
  var rt = function(t) { return richText(t, photos || [], size); };
  var lines = String(body || '').split('\n'), h = '', list = '', i = 0, m;
  var close = function() { if (list) { h += '</' + list + '>'; list = ''; } };
  var open = function(t) { if (list !== t) { close(); h += '<' + t + ' class="wl">'; list = t; } };
  while (i < lines.length) {
    var l = lines[i], t = l.trim();
    if (isTableLine(t)) { close(); var rows = []; while (i < lines.length && isTableLine(lines[i].trim())) rows.push(lines[i++]); h += wikiTable(rows); continue; }
    if ((m = /^(#{2,3})\s+(.+)$/.exec(t))) { close(); h += m[1].length === 2 ? '<h3 class="wh">' + rt(m[2]) + '</h3>' : '<h4 class="wh">' + rt(m[2]) + '</h4>'; }
    else if ((m = /^\[( |x|X)?\]\s*(.*)$/.exec(t))) { close(); var on = !!m[1] && m[1] !== ' '; h += check ? '<button type="button" class="wck' + (on ? ' on' : '') + '" data-act="wikiCheck" data-line="' + i + '" aria-pressed="' + on + '"><i>' + icon('check') + '</i><span>' + rt(m[2]) + '</span></button>' : '<div class="wck still' + (on ? ' on' : '') + '"><i>' + icon('check') + '</i><span>' + rt(m[2]) + '</span></div>'; }
    else if ((m = /^[-・*]\s+(.*)$/.exec(t))) { open('ul'); h += '<li>' + rt(m[1]) + '</li>'; }
    else if ((m = /^(\d+)[.．)]\s+(.*)$/.exec(t))) { if (list !== 'ol' && m[1] !== '1') { close(); h += '<ol class="wl" start="' + Number(m[1]) + '">'; list = 'ol'; } else open('ol'); h += '<li>' + rt(m[2]) + '</li>'; }
    else if (!t) { close(); h += '<div class="wsp"></div>'; }
    else { close(); h += '<p>' + rt(l) + '</p>'; }
    i++;
  }
  close();
  return h;
}
// チェックの行を付け外しした本文
function toggleCheck(body, line) {
  var l = String(body || '').split('\n');
  if (l[line] === undefined) return body;
  l[line] = l[line].replace(/^(\s*)\[( |x|X)?\]/, function(m, sp, v) { return sp + (v && v !== ' ' ? '[ ]' : '[x]'); });
  return l.join('\n');
}

// ---- 入力のボタン ----
// 書式のボタン（手帖のページとログの本文で共通）。ta = 入れる先の textarea の name
function mdTools(ta, table) {
  return '<div class="row wtools" role="toolbar" aria-label="書式"><button type="button" class="btn small" data-act="mdDate" data-ta="' + ta + '">日付</button>' + [['## ', '見出し'], ['- ', '箇条書き'], ['1. ', '番号'], ['[ ] ', 'チェック']].concat(table ? [['項目 | 担当 | メモ\n', '表']] : [['項目 | メモ\n', '表']]).map(function(b) { return '<button type="button" class="btn small" data-act="wikiIns" data-ta="' + ta + '" data-v="' + esc(b[0]) + '">' + b[1] + '</button>'; }).join('') + '</div>';
}
// 書式の印をカーソルの行の頭に入れる（表・日付はその位置に 1 行）
ACT.wikiIns = function(el) { mdInsert(el.form.elements[el.dataset.ta || 'body'], el.dataset.v); };
// すでに印がある行は入れ替える。番号は同じ見出しの中で通し（1. → 2. → 3.。間に文章があっても続く）
// 文章を書いた箇条書き・番号・チェックの行で同じボタンを押すと、次の行に次の項目を始める
var MD_HEAD = /^(#{2,3}\s+|[-*・]\s+|\d+[.．)]\s+|\[( |x|X)?\]\s*)/;
var MD_KIND = function(t) { return /^\d/.test(t) ? 'num' : /^\[/.test(t) ? 'check' : /^#/.test(t) ? 'head' : t ? 'list' : ''; };
function mdApply(v, s, mark) {
  var head = v.lastIndexOf('\n', s - 1) + 1;
  if (mark.indexOf('\n') >= 0) { var ins = (s > head ? '\n' : '') + mark; return { v: v.slice(0, s) + ins + v.slice(s), s: s + ins.length }; }
  var end = v.indexOf('\n', head); if (end < 0) end = v.length;
  var line = v.slice(head, end), old = (MD_HEAD.exec(line) || [''])[0], kind = MD_KIND(mark);
  if (kind !== 'head' && MD_KIND(old) === kind && line.slice(old.length).trim()) {
    var next = kind === 'num' ? nextNum(v.slice(0, end) + '\n', end + 1) + '. ' : kind === 'check' ? '[ ] ' : mark;
    return { v: v.slice(0, end) + '\n' + next + v.slice(end), s: end + 1 + next.length };
  }
  if (kind === 'num') mark = nextNum(v, head) + '. ';
  return { v: v.slice(0, head) + mark + v.slice(head + old.length), s: Math.max(head + mark.length, s - old.length + mark.length) };
}
// head より上を見出しまでさかのぼり、最後の番号の次（なければ 1）
function nextNum(v, head) {
  var lines = v.slice(0, head).split('\n'); lines.pop();
  for (var i = lines.length - 1; i >= 0; i--) { var t = lines[i].trim(), m = /^(\d+)[.．)]\s/.exec(t); if (m) return Number(m[1]) + 1; if (/^#{2,3}\s/.test(t)) break; }
  return 1;
}
function mdInsert(ta, mark) {
  var r = mdApply(ta.value, ta.selectionStart, mark);
  ta.value = r.v; ta.focus(); ta.setSelectionRange(r.s, r.s);
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}
// 日付の見出し（## 11/30（月））。上に日付の見出しがあればその翌日（旅行の 2 日目・3 日目…）、なければ base（ログの日付・手帖は今日）
var WDAY = '日月火水木金土';
function dateHead(d) { return '## ' + (d.getMonth() + 1) + '/' + d.getDate() + '（' + WDAY[d.getDay()] + '）'; }
function nextDate(before, base) {
  var re = /(\d{1,2})\/(\d{1,2})（[日月火水木金土]）/g, m, last = null;
  while ((m = re.exec(before)) !== null) last = m;
  if (!last) return new Date(base.getFullYear(), base.getMonth(), base.getDate());
  var d = new Date(base.getFullYear(), Number(last[1]) - 1, Number(last[2]));
  if (d - base > 183 * 864e5) d.setFullYear(d.getFullYear() - 1); else if (base - d > 183 * 864e5) d.setFullYear(d.getFullYear() + 1);
  d.setDate(d.getDate() + 1); return d;
}
ACT.mdDate = function(el) {
  var ta = el.form.elements[el.dataset.ta || 'body'], ts = el.form.elements.timestamp ? el.form.elements.timestamp.value : el.dataset.ta === 'memo' && LF ? LF.v.timestamp : '';
  var base = ts ? new Date(String(ts).slice(0, 10).replace(/-/g, '/')) : new Date();
  if (isNaN(base)) base = new Date();
  mdInsert(ta, dateHead(nextDate(ta.value.slice(0, ta.selectionStart), base)) + '\n');
};

// ============================================================
// Mod_Photo : 写真の編集（回転・傾き・切り抜き・明るさや色・被写体ごとのおまかせ）
// 端末の中だけで描き直す（外の部品・通信なし）。編集できるのは、まだ送っていない写真（drafts）
// 元の写真（p.orig）と編集の値（p.edit）を端末に残すので、何度直しても画質は落ちない。送ったら元は消す
// ============================================================
var PE_ADJ = [ // [項目, 名前, 最小, 最大]
  ['exposure', '明るさ', -100, 100], ['contrast', 'コントラスト', -100, 100], ['highlights', 'ハイライト', -100, 100], ['shadows', 'シャドウ', -100, 100],
  ['saturation', '彩度', -100, 100], ['vibrance', '自然な彩度', -100, 100], ['temp', '色温度', -100, 100], ['tint', '色かぶり', -100, 100],
  ['sharpen', 'シャープ', 0, 100], ['soft', 'ふんわり', 0, 100], ['vignette', '周辺を暗く', -100, 100], ['fade', 'フェード', 0, 100]
];
// 被写体ごとのおまかせ。値は「強さ 100%」のとき。auto は写真から計算する
var PE_PRESETS = [
  ['none', 'なし', '何もしない', {}],
  ['auto', '自動補正', '明るさと色かぶりを写真に合わせて整える', null],
  ['portrait', 'ポートレート', '肌をやわらかく明るく、周りを少し落とす', { exposure: 8, contrast: -8, highlights: -18, shadows: 14, saturation: -6, vibrance: 10, temp: 8, soft: 28, vignette: 20 }],
  ['people', '人物', '集合写真やスナップ。顔を明るく自然な肌色に', { exposure: 7, contrast: 6, highlights: -10, shadows: 18, vibrance: 12, temp: 5, tint: 3, sharpen: 15 }],
  ['food', '食事', '暖かく鮮やかに、照りを出す', { exposure: 10, contrast: 12, highlights: -12, shadows: 8, saturation: 10, vibrance: 22, temp: 14, sharpen: 22, vignette: 10 }],
  ['night', '夜景', '暗い所を持ち上げ、明かりのにじみを抑える', { exposure: 4, contrast: 14, highlights: -35, shadows: 32, saturation: 6, vibrance: 14, temp: -10, sharpen: 10 }],
  ['scenery', '風景', '空と緑をくっきり、遠くまで', { contrast: 12, highlights: -22, shadows: 12, saturation: 6, vibrance: 28, temp: -3, sharpen: 25, vignette: 8 }],
  ['indoor', '室内', '暗い部屋と電球の黄色みを整える', { exposure: 16, contrast: 4, highlights: -8, shadows: 22, vibrance: 8, temp: -16, tint: 2, sharpen: 8 }],
  ['film', 'フィルム', '淡く、少し褪せた色', { contrast: -6, highlights: -10, shadows: 6, saturation: -14, temp: 8, vignette: 16, fade: 22 }],
  ['mono', 'モノクロ', '白黒。陰影を強めに', { contrast: 20, highlights: -10, shadows: 6, saturation: -100, sharpen: 12, vignette: 10 }]
];
var PE_ASPECTS = [['free', '自由', 0], ['orig', '元の比率', -1], ['1:1', '1:1', 1], ['4:3', '4:3', 4 / 3], ['3:4', '3:4', 3 / 4], ['16:9', '16:9', 16 / 9]];
var PE = null;

function peDefault() { return { rot: 0, flip: false, angle: 0, crop: { x: 0, y: 0, w: 1, h: 1 }, aspect: 'free', preset: 'none', amt: 100, adj: {}, auto: {} }; }
function pePreset(k) { return PE_PRESETS.filter(function(p) { return p[0] === k; })[0] || PE_PRESETS[0]; }
function peClamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
// 効く値 = おまかせ × 強さ + 自分で動かした量
function peVals(P) {
  var pr = pePreset(P.preset), base = P.preset === 'auto' ? P.auto || {} : pr[3] || {}, k = (P.amt === undefined ? 100 : P.amt) / 100, out = {};
  PE_ADJ.forEach(function(a) { out[a[0]] = peClamp(Math.round(((base[a[0]] || 0) * k + (Number((P.adj || {})[a[0]]) || 0)) * 10) / 10, a[2], a[3]); });
  return out;
}
function peEdited(P) {
  var v = peVals(P), c = P.crop;
  return P.rot % 4 !== 0 || P.flip || P.angle !== 0 || c.x > 0.001 || c.y > 0.001 || c.w < 0.999 || c.h < 0.999 || PE_ADJ.some(function(a) { return v[a[0]] !== 0; });
}

// ---- 形（回転・反転・傾き・切り抜き） ----
function peFrame(sw, sh, rot) { return rot % 2 ? { W: sh, H: sw } : { W: sw, H: sh }; }
// 傾けても四隅に空白が出ないよう拡大する量
function peZoom(W, H, deg) { var a = Math.abs(deg) * Math.PI / 180; return Math.cos(a) + Math.max(W / H, H / W) * Math.sin(a); }
function peDraw(ctx, src, P, ow, oh, crop) {
  var sw = src.width, sh = src.height, f = peFrame(sw, sh, P.rot), c = crop || P.crop, k = ow / (c.w * f.W), ky = oh / (c.h * f.H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ow, oh);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.scale(k, ky);
  ctx.translate(-c.x * f.W + f.W / 2, -c.y * f.H + f.H / 2);
  ctx.rotate(P.angle * Math.PI / 180);
  var z = peZoom(f.W, f.H, P.angle);
  ctx.scale(z * (P.flip ? -1 : 1), z);
  ctx.rotate((P.rot % 4) * Math.PI / 2);
  ctx.drawImage(src, -sw / 2, -sh / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// 比率 r（横÷縦、画素で）の、枠に収まるいちばん大きい切り抜き（中央）
function peFitAspect(W, H, r) {
  if (!r) return { x: 0, y: 0, w: 1, h: 1 };
  var w = 1, h = W / (H * r);
  if (h > 1) { h = 1; w = H * r / W; }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w: w, h: h };
}
function peRatio(P, W, H) { var a = PE_ASPECTS.filter(function(x) { return x[0] === P.aspect; })[0]; return !a || !a[2] ? 0 : a[2] < 0 ? W / H : a[2]; } // W・H は回したあとの向き

// ---- 色（明るさ・コントラスト・色温度など）。画素ごとの計算は表（LUT）にまとめる ----
function peTone(x, v) {
  var y = x * Math.pow(2, v.exposure / 100), h = v.highlights / 100, s = v.shadows / 100, c = v.contrast / 100, f = v.fade / 100;
  if (h < 0) y = y / (1 + (-h) * 0.25 * y * y); else if (h > 0) y = y * (1 + h * 0.2 * y);
  y = peClamp(y, 0, 1);
  y += s * 1.5 * y * (1 - y) * (1 - y);
  y = peClamp(y, 0, 1);
  if (c > 0) { var sm = y * y * (3 - 2 * y); y = y + (sm - y) * c; y = 0.5 + (y - 0.5) * (1 + c * 0.25); }
  else if (c < 0) y = 0.5 + (y - 0.5) * (1 + c * 0.5);
  y = f * 0.12 + y * (1 - f * 0.2);
  return peClamp(y, 0, 1);
}
function peLuts(v) {
  var off = [v.temp * 0.22 + v.tint * 0.08, -v.tint * 0.16, -v.temp * 0.22 + v.tint * 0.08];
  return off.map(function(o) { var t = new Uint8ClampedArray(256); for (var i = 0; i < 256; i++) t[i] = Math.round(peTone(peClamp((i + o) / 255, 0, 1), v) * 255); return t; });
}
// 横・縦の箱ぼかし（シャープとふんわりに使う）
function peBlur(d, w, h, r) {
  var tmp = new Float32Array(w * h * 3), out = new Uint8ClampedArray(w * h * 3), n = 2 * r + 1, x, y, ch, s, i;
  for (y = 0; y < h; y++) for (ch = 0; ch < 3; ch++) {
    s = 0;
    for (x = -r; x <= r; x++) s += d[(y * w + peClamp(x, 0, w - 1)) * 4 + ch];
    for (x = 0; x < w; x++) { tmp[(y * w + x) * 3 + ch] = s / n; s += d[(y * w + Math.min(w - 1, x + r + 1)) * 4 + ch] - d[(y * w + Math.max(0, x - r)) * 4 + ch]; }
  }
  for (x = 0; x < w; x++) for (ch = 0; ch < 3; ch++) {
    s = 0;
    for (y = -r; y <= r; y++) s += tmp[(peClamp(y, 0, h - 1) * w + x) * 3 + ch];
    for (y = 0; y < h; y++) { i = (y * w + x) * 3 + ch; out[i] = s / n; s += tmp[(Math.min(h - 1, y + r + 1) * w + x) * 3 + ch] - tmp[(Math.max(0, y - r) * w + x) * 3 + ch]; }
  }
  return out;
}
function peBlurRadius(w, h) { return Math.max(1, Math.round(Math.max(w, h) / 320)); }
// src: 形を整えた画素（RGBA）。dst に色を付けて書く。blur は要るときだけ渡す
function peApply(src, dst, w, h, v, blur) {
  var L = peLuts(v), lr = L[0], lg = L[1], lb = L[2], sat = 1 + v.saturation / 100, vib = v.vibrance / 100, sh = v.sharpen / 100 * 1.2, so = v.soft / 100 * 0.6, vg = v.vignette / 100;
  var cx = w / 2, cy = h / 2, x, y, i, j, r, g, b, br, bg, bb, lum, mx, mn, k, d;
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
    i = (y * w + x) * 4; r = src[i]; g = src[i + 1]; b = src[i + 2];
    if (blur) {
      j = (y * w + x) * 3; br = blur[j]; bg = blur[j + 1]; bb = blur[j + 2];
      if (sh) { r += (r - br) * sh; g += (g - bg) * sh; b += (b - bb) * sh; }
      if (so) { r += (Math.max(r, br) - r) * so + (br - r) * so * 0.5; g += (Math.max(g, bg) - g) * so + (bg - g) * so * 0.5; b += (Math.max(b, bb) - b) * so + (bb - b) * so * 0.5; }
    }
    r = lr[r < 0 ? 0 : r > 255 ? 255 : r | 0]; g = lg[g < 0 ? 0 : g > 255 ? 255 : g | 0]; b = lb[b < 0 ? 0 : b > 255 ? 255 : b | 0];
    if (sat !== 1 || vib) {
      lum = 0.299 * r + 0.587 * g + 0.114 * b; mx = Math.max(r, g, b); mn = Math.min(r, g, b);
      k = sat * (1 + vib * (1 - (mx - mn) / 255));
      r = lum + (r - lum) * k; g = lum + (g - lum) * k; b = lum + (b - lum) * k;
    }
    if (vg) { d = ((x - cx) * (x - cx) / (cx * cx) + (y - cy) * (y - cy) / (cy * cy)) / 2; k = 1 - vg * 0.55 * d * Math.sqrt(d); r *= k; g *= k; b *= k; }
    dst[i] = r; dst[i + 1] = g; dst[i + 2] = b; dst[i + 3] = src[i + 3];
  }
}
// 自動補正の値（明るさの平均・暗い所と明るい所の幅・色かぶり）。強く直しすぎない
function peAutoVals(d, w, h) {
  var hist = new Array(256).fill(0), n = 0, sr = 0, sg = 0, sb = 0, step = Math.max(1, Math.floor(w * h / 40000)), i, l;
  for (i = 0; i < w * h; i += step) {
    var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    l = Math.round(0.299 * r + 0.587 * g + 0.114 * b); hist[l]++; n++;
    if (l > 40 && l < 220) { sr += r; sg += g; sb += b; }
  }
  var pct = function(p) { var c = 0; for (var j = 0; j < 256; j++) { c += hist[j]; if (c >= n * p) return j; } return 255; };
  var lo = pct(0.02), hi = pct(0.98), mid = pct(0.5), out = {};
  out.exposure = Math.round(peClamp(100 * Math.log(118 / Math.max(20, mid)) / Math.LN2 * 0.8, -60, 60));
  out.contrast = Math.round(peClamp((210 - (hi - lo)) / 3, -10, 35));
  out.highlights = hi > 248 ? -22 : 0;
  out.shadows = lo < 10 ? 16 : 6;
  var s = sr + sg + sb;
  if (s > 0) { out.temp = Math.round(peClamp((sb - sr) / s * 300, -25, 25)); out.tint = Math.round(peClamp((sg - (sr + sb) / 2) / s * 300, -20, 20)); }
  out.vibrance = 10;
  return out;
}
// 画面に描く（ctx に w×h で）。形と色を全部かける
function peRender(ctx, src, P, w, h, crop, cache) {
  var key = [w, h, P.rot, P.flip, P.angle, JSON.stringify(crop || P.crop)].join('|'), v = peVals(P);
  if (!cache || cache.key !== key) {
    peDraw(ctx, src, P, w, h, crop);
    var base = ctx.getImageData(0, 0, w, h);
    cache = { key: key, base: base, blur: null };
  }
  var out = ctx.createImageData(w, h);
  if ((v.sharpen || v.soft) && !cache.blur) cache.blur = peBlur(cache.base.data, w, h, peBlurRadius(w, h));
  peApply(cache.base.data, out.data, w, h, v, v.sharpen || v.soft ? cache.blur : null);
  ctx.putImageData(out, 0, 0);
  return cache;
}

// ---- 編集の画面 ----
function peCanvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function peSmall(img, side) { var k = Math.min(1, side / Math.max(img.width, img.height)), c = peCanvas(img.width * k, img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }
// id: 端末にある送る前の写真。done: 保存したあと（一覧を描き直す）
function openPhotoEditor(id, done) {
  photoGet(id).then(function(p) {
    if (!p || !p.full) throw new Error('写真が見つかりません');
    return loadImage(p.orig || p.full).then(function(img) {
      var small = peSmall(img, 1100), P = p.edit ? JSON.parse(JSON.stringify(p.edit)) : peDefault();
      var ad = small.getContext('2d').getImageData(0, 0, small.width, small.height);
      P.auto = peAutoVals(ad.data, small.width, small.height);
      PE = { id: id, p: p, img: img, small: small, P: P, first: JSON.stringify(P), mode: 'preset', cache: null, done: done, hold: false };
      var el = openSheet('写真の編集', '<div class="pe"><div class="pestage" id="peStage"><canvas id="peCv" aria-label="編集中の写真"></canvas><div class="pecrop" id="peCrop" hidden><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div>' +
        '<p class="muted pehint" id="peHint"></p>' +
        '<div class="seg pemodes" id="peModes"></div><div id="pePanel"></div>' +
        '<div class="form-foot stick"><button type="button" class="btn" data-act="peReset">元に戻す</button><button type="button" class="btn" data-act="closeSheet">やめる</button><button type="button" class="btn primary" data-act="peSave">保存</button></div></div>', { onClose: function() { PE = null; } });
      el.querySelector('.sheet').classList.add('pesheet');
      peBind();
      peDrawPanel();
    });
  }).catch(function(e) { toast(e.message || '写真を開けません'); });
}
ACT.phEdit = function(el) {
  var inLog = !!el.closest('#logForm');
  openPhotoEditor(el.dataset.id, function() { if (inLog) { if (LF && $('logForm')) drawLogForm(); } else drawPfPhotos(); });
};
function peDrawPanel() {
  if (!PE) return;
  var P = PE.P, m = PE.mode, h = '';
  $('peModes').innerHTML = [['preset', 'おまかせ'], ['adj', '調整'], ['crop', '切り抜き・回転']].map(function(x) { return '<button type="button" class="' + (m === x[0] ? 'on' : '') + '" data-act="peMode" data-v="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>'; }).join('');
  if (m === 'preset') {
    h = '<div class="pepresets">' + PE_PRESETS.map(function(pr) { return '<button type="button" class="' + (P.preset === pr[0] ? 'on' : '') + '" data-act="pePreset" data-v="' + pr[0] + '" aria-pressed="' + (P.preset === pr[0]) + '"><canvas data-k="' + pr[0] + '" width="72" height="72"></canvas><span>' + esc(pr[1]) + '</span></button>'; }).join('') + '</div>';
    var cur = pePreset(P.preset);
    if (P.preset !== 'none') h += '<p class="muted">' + esc(cur[2]) + '</p><label class="perow"><span>強さ</span><input type="range" min="0" max="150" step="5" value="' + P.amt + '" data-input="peAmt" aria-label="強さ"><b id="peAmtV">' + P.amt + '%</b></label>';
    else h += '<p class="muted">被写体に合うものを選ぶと、明るさや色がまとめて整います。選んだあと「調整」で細かく直せます。</p>';
  } else if (m === 'adj') {
    var v = peVals(P);
    h = (P.preset !== 'none' ? '<p class="muted">「' + esc(pePreset(P.preset)[1]) + '」をかけた上での値です。</p>' : '') + '<div class="peadj">' + PE_ADJ.map(function(a) {
      return '<label class="perow"><span>' + a[1] + '</span><input type="range" name="' + a[0] + '" min="' + a[2] + '" max="' + a[3] + '" step="1" value="' + v[a[0]] + '" data-input="peAdj" aria-label="' + a[1] + '"><b data-v="' + a[0] + '">' + peNum(v[a[0]]) + '</b></label>';
    }).join('') + '</div>';
  } else {
    h = '<div class="petools"><button type="button" class="btn small" data-act="peRot" data-v="-1">左に回す</button><button type="button" class="btn small" data-act="peRot" data-v="1">右に回す</button><button type="button" class="btn small' + (P.flip ? ' on' : '') + '" data-act="peFlip" aria-pressed="' + !!P.flip + '">左右反転</button></div>' +
      '<label class="perow"><span>傾き</span><input type="range" min="-15" max="15" step="0.5" value="' + P.angle + '" data-input="peAngle" aria-label="傾き"><b id="peAngV">' + peNum(P.angle) + '°</b></label>' +
      '<div class="chips wrap peasp">' + PE_ASPECTS.map(function(a) { return '<button type="button" class="chip ' + (P.aspect === a[0] ? 'on' : '') + '" data-act="peAspect" data-v="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>';
  }
  $('pePanel').innerHTML = h;
  $('peHint').textContent = m === 'crop' ? '枠の角を動かして切り抜きます。枠の中をドラッグすると位置が変わります' : '写真を押している間は、元の写真が見えます';
  peSoon();
  if (m === 'preset') setTimeout(peThumbs, 30);
}
function peNum(n) { return (n > 0 ? '+' : '') + n; }
// おまかせの小さい見本（写真の中央を正方形で）
function peThumbs() {
  if (!PE) return;
  var s = PE.small, side = Math.min(s.width, s.height), tiny = peCanvas(72, 72);
  tiny.getContext('2d').drawImage(s, (s.width - side) / 2, (s.height - side) / 2, side, side, 0, 0, 72, 72);
  var base = tiny.getContext('2d').getImageData(0, 0, 72, 72), blur = peBlur(base.data, 72, 72, 1);
  document.querySelectorAll('.pepresets canvas').forEach(function(cv) {
    var P = { preset: cv.dataset.k, amt: 100, adj: {}, auto: PE.P.auto }, v = peVals(P), ctx = cv.getContext('2d'), out = ctx.createImageData(72, 72);
    peApply(base.data, out.data, 72, 72, v, blur);
    ctx.putImageData(out, 0, 0);
  });
}
var peRaf = 0;
function peSoon() { if (peRaf) return; peRaf = requestAnimationFrame(function() { peRaf = 0; pePaint(); }); }
function pePaint() {
  if (!PE) return;
  var cv = $('peCv'), P = PE.P, s = PE.small, f = peFrame(s.width, s.height, P.rot), crop = PE.mode === 'crop' ? { x: 0, y: 0, w: 1, h: 1 } : P.crop;
  var w = PE.hold ? s.width : Math.round(f.W * crop.w), h = PE.hold ? s.height : Math.round(f.H * crop.h);
  if (cv.width !== w || cv.height !== h) { cv.width = Math.max(1, w); cv.height = Math.max(1, h); PE.cache = null; }
  var ctx = cv.getContext('2d');
  if (PE.hold) { peDraw(ctx, s, peDefault(), cv.width, cv.height); PE.cache = null; }
  else PE.cache = peRender(ctx, s, P, cv.width, cv.height, crop, PE.cache);
  $('peStage').classList.toggle('cropping', PE.mode === 'crop');
  peCropBox();
}
// 切り抜きの枠を、画面の写真の上に重ねる
function peCropBox() {
  var box = $('peCrop'), cv = $('peCv');
  if (!box || !cv) return;
  box.hidden = PE.mode !== 'crop';
  if (box.hidden) return;
  var c = PE.P.crop;
  box.style.left = (cv.offsetLeft + c.x * cv.offsetWidth) + 'px'; box.style.top = (cv.offsetTop + c.y * cv.offsetHeight) + 'px';
  box.style.width = (c.w * cv.offsetWidth) + 'px'; box.style.height = (c.h * cv.offsetHeight) + 'px';
}
// 枠を動かした結果（d: 動かした量（写真の幅・高さを 1 とする）、h: 角 nw/ne/sw/se か、中ごと move）
function peMoveCrop(c0, h, dx, dy, r, W, H) {
  var MIN = 0.08, c = { x: c0.x, y: c0.y, w: c0.w, h: c0.h };
  if (h === 'move') { c.x = peClamp(c0.x + dx, 0, 1 - c0.w); c.y = peClamp(c0.y + dy, 0, 1 - c0.h); return c; }
  var L = c0.x, T = c0.y, R = c0.x + c0.w, B = c0.y + c0.h;
  if (h.indexOf('w') >= 0) L = peClamp(L + dx, 0, R - MIN); else R = peClamp(R + dx, L + MIN, 1);
  if (h.indexOf('n') >= 0) T = peClamp(T + dy, 0, B - MIN); else B = peClamp(B + dy, T + MIN, 1);
  c = { x: L, y: T, w: R - L, h: B - T };
  if (r) { // 比率を保つ: 幅に合わせて高さを決め、はみ出すなら高さに合わせる
    var hh = c.w * W / (H * r), ax = h.indexOf('w') >= 0 ? R : L, ay = h.indexOf('n') >= 0 ? B : T, maxH = h.indexOf('n') >= 0 ? ay : 1 - ay, maxW = h.indexOf('w') >= 0 ? ax : 1 - ax;
    if (hh > maxH) { hh = maxH; }
    var ww = hh * H * r / W;
    if (ww > maxW) { ww = maxW; hh = ww * W / (H * r); }
    c.w = ww; c.h = hh;
    c.x = h.indexOf('w') >= 0 ? ax - ww : ax; c.y = h.indexOf('n') >= 0 ? ay - hh : ay;
  }
  return c;
}
function peBind() {
  var stage = $('peStage'), drag = null;
  stage.addEventListener('pointerdown', function(e) {
    if (!PE) return;
    if (PE.mode !== 'crop') { PE.hold = true; pePaint(); stage.setPointerCapture(e.pointerId); return; }
    var t = e.target, h = t.dataset && t.dataset.h ? t.dataset.h : t.id === 'peCrop' ? 'move' : null;
    if (!h) return;
    e.preventDefault();
    drag = { h: h, x: e.clientX, y: e.clientY, c: Object.assign({}, PE.P.crop) };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', function(e) {
    if (!PE || !drag) return;
    var cv = $('peCv'), s = PE.small, f = peFrame(s.width, s.height, PE.P.rot);
    PE.P.crop = peMoveCrop(drag.c, drag.h, (e.clientX - drag.x) / cv.offsetWidth, (e.clientY - drag.y) / cv.offsetHeight, peRatio(PE.P, f.W, f.H), f.W, f.H);
    peCropBox();
  });
  var up = function() { if (!PE) return; if (PE.hold) { PE.hold = false; pePaint(); } drag = null; };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('pointerleave', up);
  stage.addEventListener('contextmenu', function(e) { e.preventDefault(); });
}
ACT.peMode = function(el) { PE.mode = el.dataset.v; PE.cache = null; peDrawPanel(); };
ACT.pePreset = function(el) {
  var P = PE.P;
  if (P.preset !== el.dataset.v) { P.preset = el.dataset.v; P.amt = 100; P.adj = {}; }
  peDrawPanel();
};
INPUT.peAmt = function(el) { PE.P.amt = Number(el.value); $('peAmtV').textContent = el.value + '%'; peSoon(); };
// 「調整」の値は、おまかせの値との差として持つ
INPUT.peAdj = function(el) {
  var P = PE.P, k = el.name, now = peVals(Object.assign({}, P, { adj: Object.assign({}, P.adj, { [k]: 0 }) }))[k];
  P.adj = Object.assign({}, P.adj); P.adj[k] = Number(el.value) - now;
  var b = el.parentNode.querySelector('b'); if (b) b.textContent = peNum(Number(el.value));
  peSoon();
};
INPUT.peAngle = function(el) { PE.P.angle = Number(el.value); $('peAngV').textContent = peNum(PE.P.angle) + '°'; PE.cache = null; peSoon(); };
function peResetCrop() { var s = PE.small, f = peFrame(s.width, s.height, PE.P.rot); PE.P.crop = peFitAspect(f.W, f.H, peRatio(PE.P, f.W, f.H)); }
ACT.peRot = function(el) { var P = PE.P; P.rot = (P.rot + (el.dataset.v === '-1' ? 3 : 1)) % 4; peResetCrop(); PE.cache = null; peDrawPanel(); };
ACT.peFlip = function() { PE.P.flip = !PE.P.flip; PE.cache = null; peDrawPanel(); };
ACT.peAspect = function(el) { PE.P.aspect = el.dataset.v; peResetCrop(); peDrawPanel(); };
ACT.peReset = function() { var a = PE.P.auto; PE.P = peDefault(); PE.P.auto = a; PE.cache = null; peDrawPanel(); toast('元の写真に戻しました（保存するまで写真は変わりません）'); };
// 保存: 元の写真から大きく描き直し、送る用（1600）と一覧用（640）を作り直す
ACT.peSave = function(el) {
  if (!PE) return;
  var me = PE, P = me.P, p = me.p;
  if (JSON.stringify(P) === me.first) { closeSheet(); return; }
  el.disabled = true; el.textContent = '保存中…';
  setTimeout(function() {
    var f = peFrame(me.img.width, me.img.height, P.rot), w = f.W * P.crop.w, h = f.H * P.crop.h, k = Math.min(1, 1600 / Math.max(w, h));
    var cv = peCanvas(w * k, h * k), done;
    try { peRender(cv.getContext('2d'), me.img, P, cv.width, cv.height, P.crop, null); } catch (e) { el.disabled = false; el.textContent = '保存'; toast('写真が大きすぎて編集できません'); return; }
    var edited = peEdited(P);
    done = edited ? Promise.all([shrink(cv, 1600), shrink(cv, 640)]) : loadImage(p.orig || p.full).then(function(img) { return Promise.all([shrink(img, 1600), shrink(img, 640)]); });
    done.then(function(b) {
      if (!p.orig) p.orig = p.full;
      p.full = b[0]; p.thumb = b[1].type === b[0].type ? b[1] : b[0]; p.mime = b[0].type;
      if (edited) p.edit = Object.assign({}, P, { auto: {} }); else { delete p.edit; }
      return photoGet(p.id).then(function(cur) { if (!cur) throw new Error('この写真は外されました'); return photoPut(p); });
    }).then(function() {
      ['full', 'thumb'].forEach(function(s) { var u = photoUrls[p.id + ':' + s]; if (u) URL.revokeObjectURL(u); photoUrls[p.id + ':' + s] = URL.createObjectURL(p[s]); });
      if (PE === me) closeSheet();
      if (me.done) me.done();
      toast(edited ? '写真を直しました' : '元の写真に戻しました');
    }).catch(function(e) { el.disabled = false; el.textContent = '保存'; toast(e.message || '保存できませんでした'); });
  }, 30);
};

// ============================================================
// Mod_Log : ログの一覧（写真 / ブログ / カード / 表 / 地図）・詳細・再訪・タイムカプセル
// ============================================================
var LV = { view: ['photo', 'blog', 'card'].indexOf(prefs().logView) >= 0 ? prefs().logView : 'photo', q: '', cat: '', sub: '', rating: '', author: '', sort: 'new', shown: 30, open: false, capsule: 0, capsuleOff: false, long: {} };

function sortedLogs() { return store.list('log').slice().sort(function(a, b) { return dateKey(b.timestamp).localeCompare(dateKey(a.timestamp)) || String(b.id).localeCompare(String(a.id)); }); }
function scoresOf(l) { return [l.s1, l.s2, l.s3, l.s4, l.s5]; }
function matches(text, q) { var t = text.normalize('NFKC').toLowerCase(); return q.normalize('NFKC').toLowerCase().split(/\s+/).every(function(w) { return t.indexOf(w) >= 0; }); }

function filteredLogs() {
  var l = sortedLogs().filter(function(x) {
    if (LV.cat && x.category !== LV.cat) return false;
    if (LV.sub && x.subCategory !== LV.sub) return false;
    if (LV.rating && Math.min(5, Math.floor(Number(x.rating) || 0)) !== Number(LV.rating)) return false;
    if (LV.author && x.author !== LV.author) return false;
    if (LV.q[0] === '#') return hasTag(tagsOf('log', x), LV.q.slice(1)) || (LV.typing && matches(tagsOf('log', x).join(' '), LV.q.slice(1)));
    return !LV.q || matches([x.title, x.memo, x.category, x.subCategory, x.address, x.author, tagsOf('log', x).join(' ')].join(' '), LV.q);
  });
  if (LV.sort === 'old') l.reverse();
  if (LV.sort === 'rate') l.sort(function(a, b) { return (b.rating || 0) - (a.rating || 0); });
  return l;
}

// 同じタイトルの記録: {鍵: [古い順の ID]}（一覧を作るときに 1 度だけ数える）
function visitIndex() {
  var ix = {};
  sortedLogs().reverse().forEach(function(l) { var k = normKey(l.title); if (k) (ix[k] = ix[k] || []).push(l.id); });
  return ix;
}
function visitBadge(l, ix) {
  var v = ix[normKey(l.title)];
  if (!v || v.length < 2) return '';
  return '<button type="button" class="pill ' + (v.length >= 3 ? 'gold' : '') + '" data-act="visits" data-id="' + esc(l.id) + '">' + (v.indexOf(l.id) + 1) + '回目' + (v.length >= 3 ? '・殿堂入り' : '') + '</button>';
}

function logTags() {
  var n = {};
  store.list('log').forEach(function(l) { tagsOf('log', l).forEach(function(t) { n[t] = (n[t] || 0) + 1; }); });
  return Object.keys(n).sort(function(a, b) { return n[b] - n[a]; });
}
function taglist(type, x) { var t = tagsOf(type, x); return t.length ? '<div class="taglist">' + tagButtons(t) + '</div>' : ''; }

RENDER.log = function() {
  var views = [['photo', '写真'], ['blog', 'ブログ'], ['card', 'カード']];
  var active = [LV.cat, LV.sub, LV.rating, LV.author].filter(Boolean).length;
  $('main').innerHTML = '<div class="seg">' + views.map(function(v) { return '<button type="button" class="' + (LV.view === v[0] ? 'on' : '') + '" data-act="logView" data-v="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '<button type="button" data-act="openMap" data-layer="log">地図</button></div>' +
    '<div class="row"><input type="search" class="grow" placeholder="検索・#タグ" value="' + esc(LV.q) + '" data-input="logQ" aria-label="ログを検索"><button type="button" class="btn" data-act="logFilter" aria-expanded="' + LV.open + '">絞り込み' + (active ? ' ' + active : '') + '</button></div>' +
    '<div class="filters"' + (LV.open ? '' : ' hidden') + '>' +
      '<select data-change="logF" data-k="cat" aria-label="大分類">' + options([['', '大分類']].concat(Object.keys(cats())), LV.cat) + '</select>' +
      '<select data-change="logF" data-k="sub" aria-label="中分類">' + options([['', '中分類']].concat(catOf(LV.cat).sub), LV.sub) + '</select>' +
      '<select data-change="logF" data-k="rating" aria-label="評価">' + options([['', '評価'], ['5', '5.0'], ['4', '4.0〜4.9'], ['3', '3.0〜3.9'], ['2', '2.0〜2.9'], ['1', '1.0〜1.9']], LV.rating) + '</select>' +
      '<select data-change="logF" data-k="author" aria-label="投稿者">' + options([['', '投稿者']].concat(nameOpts()), LV.author) + '</select>' +
      '<select data-change="logF" data-k="sort" aria-label="並べ替え">' + options([['new', '新しい順'], ['old', '古い順'], ['rate', '評価の高い順']], LV.sort) + '</select>' +
      '<button type="button" class="btn small" data-act="logClear">消す</button></div>' +
    tagStrip(logTags().slice(0, 30).map(function(t) { return '<button type="button" class="chip ' + (LV.q.toLowerCase() === '#' + t.toLowerCase() ? 'on' : '') + '" data-act="tag" data-tag="#' + esc(t) + '">#' + esc(t) + '</button>'; }).join('')) +
    '<div id="capsule"></div><div id="logList"></div>';
  RENDER.logList();
};
RENDER.logList = function() {
  renderCapsule();
  var box = $('logList'), l = filteredLogs(), ix = visitIndex();
  if (!l.length) { box.innerHTML = '<div class="empty">' + (store.list('log').length ? '条件に合う記録がありません' : '下の ＋ から最初の記録を追加できます') + '</div>'; return; }
  var page = l.slice(0, LV.shown), html = '';
  if (LV.view === 'photo') html = '<div class="pgrid">' + page.map(function(x) {
    var p = photosOf(x);
    return '<button type="button" class="pcell" data-act="logOpen" data-id="' + esc(x.id) + '">' + (p.length ? photoTag(p[0], 'thumb') : '<span class="nophoto">' + esc(String(x.memo || '').slice(0, 40)) + '</span>') + (p.length > 1 ? '<span class="cnt">' + p.length + '</span>' : '') + '<span class="cap">' + esc(x.title || '無題') + '</span>' + (x.rating ? '<span class="score">' + esc(Number(x.rating).toFixed(1)) + '</span>' : '') + '</button>';
  }).join('') + '</div>';
  else html = page.map(function(x) { return LV.view === 'blog' ? blogCard(x, ix) : dataCard(x, ix); }).join('');
  box.innerHTML = html + (l.length > LV.shown ? '<button type="button" class="btn more" data-act="logMore">もっと見る（残り ' + (l.length - LV.shown) + '）</button>' : '');
  watchPhotos($('main'));
  checkLong(box);
  box.querySelectorAll('.long img').forEach(function(img) { if (!img.complete) img.addEventListener('load', function() { checkLong(box); }, { once: true }); });
};

// 長い文章は畳み、「続きを読む」で全部を開く（畳む必要があるときだけボタンを出す）
// ログの本文: 書式（## 見出し・- 箇条書き・表など）を使っていれば手帖と同じ形で、そうでなければこれまでどおり
function logText(text, photos, size) { return hasMd(text) ? mdHtml(text, photos, size) : richText(text, photos, size); }
function mdCls(text) { return hasMd(text) ? ' mdtext' : ''; }
function longText(text, photos, key, lines, size) {
  if (!text) return '';
  var open = LV.long[key];
  var m = /^log:(.+)$/.exec(key);
  // ログの記事は、押すと詳細を開く（折り畳んだ続きもそこで読む）
  if (m) return '<div class="long"><div class="text tap' + mdCls(text) + '" style="--lines:' + lines + '" data-act="logOpen" data-id="' + esc(m[1]) + '">' + logText(text, photos, size) + '</div><button type="button" class="morelink" data-act="logOpen" data-id="' + esc(m[1]) + '" hidden>続きを読む</button></div>';
  return '<div class="long' + (open ? ' open' : '') + '"><div class="text' + mdCls(text) + '" style="--lines:' + lines + '">' + logText(text, photos, size) + '</div><button type="button" class="morelink" data-act="longToggle" data-key="' + esc(key) + '"' + (open ? '' : ' hidden') + '>' + (open ? '閉じる' : '続きを読む') + '</button></div>';
}
function checkLong(root) { root.querySelectorAll('.long:not(.open)').forEach(function(el) { var t = el.firstChild, over = t.scrollHeight > t.clientHeight + 2; el.lastChild.hidden = !over; el.classList.toggle('clip', over); }); tagEdges(root.parentNode || root); }
ACT.longToggle = function(el) {
  var box = el.parentNode, on = box.classList.toggle('open');
  LV.long[el.dataset.key] = on;
  el.textContent = on ? '閉じる' : '続きを読む';
  if (on) watchPhotos(box); else box.closest('article').scrollIntoView({ block: 'nearest' });
};
function catLine(x) { var mk = x.category ? catMark(x.category) : null; return '<span class="cats">' + (mk ? '<i class="cdot pin-' + mk[1] + '"></i>' : '') + '<b>' + esc(x.category || '未分類') + '</b>' + (x.subCategory ? '<span>' + esc(x.subCategory) + '</span>' : '') + '</span>'; }
function scoreLine(x) {
  var l = catOf(x.category).scores, v = scoresOf(x);
  return l.length && v.some(function(s) { return s > 0; }) ? '<div class="scoreline">' + l.map(function(t, i) { return '<span>' + esc(t) + '<b>' + (v[i] || '—') + '</b></span>'; }).join('') + '</div>' : '';
}
// 写真の並べ方: 本文に [写真N] があればその位置に。ほかの写真は、1 枚目を本文の前、残りを本文の後に並べる（旧版と同じ）
function photoFlow(x, p, key, lines, size) {
  var placed = placedPhotos(x.memo, p.length), rest = p.map(function(_, i) { return i; }).filter(function(i) { return placed.indexOf(i) < 0; });
  var cell = function(i) { return '<div data-act="lightbox" data-i="' + i + '">' + photoTag(p[i], 'thumb') + '</div>'; };
  var lead = !placed.length && rest.length ? rest.shift() : -1;
  return (lead >= 0 ? '<div class="lead-photo">' + cell(lead) + '</div>' : '') + (key ? longText(x.memo, p, key, placed.length ? 14 : lines, size) : x.memo ? '<div class="text full' + mdCls(x.memo) + '">' + logText(x.memo, p, size) + '</div>' : '') + (rest.length ? '<div class="photo-grid">' + rest.map(cell).join('') + '</div>' : '');
}
function blogCard(x, ix) {
  var p = photosOf(x), id = esc(x.id);
  return '<article class="entry blog" data-id="' + id + '"><div class="row between">' + catLine(x) + '<span class="muted">' + esc(dateLabel(x.timestamp)) + '</span></div><h2 class="ttl tap" data-act="logOpen" data-id="' + id + '">' + esc(x.title || '無題') + '</h2><div class="row between wrap">' + ratingBlock(x.rating) + '<span class="row">' + visitBadge(x, ix) + (x._pending ? '<span class="pill">未送信</span>' : '') + '</span></div>' + scoreLine(x) +
    photoFlow(x, p, 'log:' + x.id, 8, 'thumb') + taglist('log', x) +
    '<div class="row between foot"><span class="muted ell">' + esc(x.address) + '</span><span class="muted">' + esc(dispName(x.author)) + '</span></div></article>';
}
function dataCard(x, ix) {
  var p = photosOf(x), m = catMark(x.category), id = esc(x.id), chart = radar(catOf(x.category).scores, scoresOf(x), 150);
  return '<article class="entry dcard" data-id="' + id + '"><div class="dmain"><div class="dtop"><button type="button" class="dthumb" data-act="logOpen" data-id="' + id + '" aria-label="' + esc(x.title) + '">' + (p.length ? photoTag(p[0], 'thumb') : '<span class="pin pin-' + m[1] + '">' + m[0] + '</span>') + '</button>' +
    '<div class="dbody">' + catLine(x) + '<h2 class="ttl tap ell" data-act="logOpen" data-id="' + id + '">' + esc(x.title || '無題') + '</h2></div></div>' +
    ratingBlock(x.rating) + '<div class="muted ell">' + esc([dateLabel(x.timestamp), dispName(x.author), x.price].filter(Boolean).join('・')) + '</div><div class="row wrap">' + visitBadge(x, ix) + (x._pending ? '<span class="pill">未送信</span>' : '') + taglist('log', x) + '</div></div>' + (chart || '') + '</article>';
}


ACT.logView = function(el) { LV.view = el.dataset.v; LV.shown = 30; setPref('logView', LV.view); RENDER.log(); };
ACT.logFilter = function() { LV.open = !LV.open; RENDER.log(); };
ACT.logClear = function() { LV.cat = LV.sub = LV.rating = LV.author = LV.q = ''; LV.sort = 'new'; RENDER.log(); };
ACT.logMore = function() { LV.shown += 30; RENDER.logList(); };
INPUT.logQ = function(el) { LV.typing = true; LV.q = el.value.trim(); LV.shown = 30; RENDER.logList(); };
INPUT.logF = function(el) { LV[el.dataset.k] = el.value; if (el.dataset.k === 'cat') LV.sub = ''; LV.shown = 30; RENDER.log(); };
ACT.tag = function(el) {
  var t = el.dataset.tag;
  closeAllSheets(); closeMap();
  if (APP.tab === 'memo') { MV.tag = MV.tag && sameTag(MV.tag, t.slice(1)) ? '' : t.slice(1); RENDER.memo(); return; }
  LV.typing = false; LV.q = LV.q.toLowerCase() === t.toLowerCase() ? '' : t; LV.shown = 30;
  go('log');
};
ACT.lightbox = function(el) { var host = el.closest('[data-id]'), x = host && store.get(host.dataset.type || 'log', host.dataset.id); if (x) openLightbox(photosOf(x), Number(el.dataset.i)); };

// ---- 詳細 ----
ACT.logOpen = function(el) { openLog(el.dataset.id); };
function openLog(id) {
  var x = store.get('log', id);
  if (!x) return;
  var nm = names(), dn = dispNames(), sc = [logScores(x, 1, nm), logScores(x, 2, nm)], two = sc[0] && sc[1], chart = radar(catOf(x.category).scores, scoresOf(x), 220, two ? [[sc[0].s, 'p1'], [sc[1].s, 'p2']] : null);
  var p = photosOf(x), labels = catOf(x.category).scores, tags = tagsOf('log', x), q = [x.title, x.address].filter(Boolean).join(' '), placed = placedPhotos(x.memo, p.length), heroIdx = p.map(function(_, i) { return i; }).filter(function(i) { return placed.indexOf(i) < 0; });
  var item = function(k, v) { return '<div><dt>' + k + '</dt><dd>' + (v || '<span class="muted">—</span>') + '</dd></div>'; };
  var place = x.address || x.lat ? '<a href="' + esc(mapUrl(x.address ? q : x.lat + ',' + x.lng)) + '" target="_blank" rel="noopener noreferrer">' + esc(x.address || '座標あり') + '</a>' + (x.lat ? ' <button type="button" class="btn small" data-act="openMap" data-layer="log" data-id="' + esc(id) + '">地図</button>' : '') : '';
  openSheet('記録', '<div class="detail" data-id="' + esc(id) + '">' +
    (heroIdx.length ? '<div class="blog-photos hero ' + (heroIdx.length === 1 ? 'one' : '') + '">' + heroIdx.map(function(i) { return '<div data-act="lightbox" data-i="' + i + '">' + photoTag(p[i], 'thumb') + '</div>'; }).join('') + '</div>' : '') +
    '<div class="row between">' + catLine(x) + '<span class="row">' + visitBadge(x, visitIndex()) + (x._pending ? '<span class="pill">未送信</span>' : '') + '</span></div><h2 class="ttl big">' + esc(x.title || '無題') + '</h2><p class="muted">' + esc(dateLabel(x.timestamp)) + ' ' + esc(dateKey(x.timestamp).slice(11)) + '・' + esc(dispName(x.author)) + '</p>' +
    '<div class="card dscore"><div>' + ratingBlock(x.rating, 'big') + (sc[0] || sc[1] ? '<div class="who2">' + [1, 2].map(function(n) { var s = sc[n - 1]; return s ? '<span><i class="sw p' + n + '"></i>' + esc(dn[n - 1] || '') + ' <b>' + (s.r ? s.r.toFixed(1) : '—') + '</b></span>' : ''; }).join('') + (two ? '' : '<span class="muted">' + esc(dn[sc[0] ? 1 : 0] || '') + 'はまだ</span>') + '</div>' : '') + '</div>' + chart + '</div>' +
    '<dl class="facts">' + item('大分類', esc(x.category)) + item('中分類', esc(x.subCategory)) + item('タグ', tags.length ? '<span class="taglist">' + tagButtons(tags) + '</span>' : '') + (catOf(x.category).prices.length || x.price ? item(catOf(x.category).priceLabel, esc(x.price)) : '') + item('場所', place) + '</dl>' +
    (x.memo ? memoByHtml(x, p) : '') +
    '<div class="dtrash"><button type="button" class="sadd danger" data-act="logTrash">この記録をゴミ箱へ移す</button></div><div class="form-foot stick"><button type="button" class="btn" data-act="closeSheet">閉じる</button><button type="button" class="btn primary" data-act="logEdit">編集</button></div></div>');
}
// 本文: 行ごとの書き手で色を分ける（ふたりの行が混ざるときは、名前の見本も出す）
function memoByHtml(x, p) {
  var runs = memoRuns(x.memo, x.memoBy, BY_CH[authorNo(x.author)] || '-'), who = runs.map(function(r) { return r.w; }).filter(function(w, i, a) { return w !== '-' && a.indexOf(w) === i; }).sort(), dn = dispNames();
  return (who.length > 1 ? '<p class="bylegend">' + who.map(function(w) { var n = BY_CH.indexOf(w); return '<span class="by' + n + '"><i></i>' + esc(dn[n - 1]) + '</span>'; }).join('') + '</p>' : '') +
    '<div class="text full' + mdCls(x.memo) + '">' + runs.map(function(r) { return '<div class="by' + Math.max(0, BY_CH.indexOf(r.w)) + '">' + (hasMd(x.memo) ? mdHtml(r.t, p) : richText(r.t, p)) + '</div>'; }).join('') + '</div>';
}
ACT.logTrash = function(el) { var id = el.closest('[data-id]').dataset.id; closeSheet(); trashItem('log', id); };
ACT.logEdit = function(el) { var id = el.closest('[data-id]').dataset.id; closeSheet(); openLogForm({ id: id }); };

ACT.visits = function(el) {
  var l = store.get('log', el.dataset.id), k = normKey(l.title), v = sortedLogs().filter(function(x) { return normKey(x.title) === k; }).reverse();
  var rated = v.filter(function(x) { return x.rating > 0; }), avg = rated.length ? (rated.reduce(function(s, x) { return s + x.rating; }, 0) / rated.length).toFixed(1) : '-';
  openSheet(l.title + ' の記録', '<p class="muted">' + v.length + ' 回・平均 ' + avg + '（未評価を除く）</p><div class="trend">' + v.map(function(x, i) { return '<div>' + (x.rating ? esc(x.rating) : '—') + '<i class="' + (x.rating >= 4 ? 'hi' : '') + '" style="height:' + (x.rating ? Math.round(x.rating * 10) : 3) + 'px"></i>' + (i + 1) + '回目<br>' + esc(dateKey(x.timestamp).slice(2, 10).replace(/-/g, '/')) + '</div>'; }).join('') + '</div><div class="card list">' + v.slice().reverse().map(function(x) { return '<div class="item tap" data-act="logOpen" data-id="' + esc(x.id) + '"><div class="grow"><div>' + esc(dateLabel(x.timestamp)) + '</div>' + ratingBlock(x.rating) + '<div class="muted ell">' + esc(x.memo) + '</div></div></div>'; }).join('') + '</div>');
};

// ---- タイムカプセル: 過去年の同じ頃 → 同じ季節の高評価 → 高評価 ----
function capsuleCandidates(logs, now) {
  var dated = logs.map(function(l) { return { l: l, d: toDate(l.timestamp) }; }).filter(function(x) { return x.d; }), y = now.getFullYear();
  var past = dated.filter(function(x) { return x.d.getFullYear() < y; });
  var near = past.filter(function(x) { return [y - 1, y, y + 1].some(function(yy) { return Math.abs(new Date(yy, x.d.getMonth(), x.d.getDate()) - now) / 864e5 <= 14; }) && (now - x.d) / 864e5 > 180; });
  if (near.length) return near.map(function(x) { return { label: Math.max(1, Math.round((now - x.d) / 864e5 / 365.25)) + '年前のこの頃', l: x.l }; });
  var season = past.filter(function(x) { var m = Math.abs(x.d.getMonth() - now.getMonth()); return (m <= 1 || m >= 11) && x.l.rating >= 4; });
  if (season.length) return season.map(function(x) { return { label: '同じ季節の高評価', l: x.l }; });
  return dated.filter(function(x) { return x.l.rating >= 4; }).map(function(x) { return { label: 'お気に入りの振り返り', l: x.l }; });
}
function renderCapsule() {
  var box = $('capsule'), c = LV.capsuleOff || LV.q ? [] : capsuleCandidates(sortedLogs(), new Date());
  if (!c.length) { box.innerHTML = ''; return; }
  var e = c[LV.capsule % c.length], p = photosOf(e.l);
  box.innerHTML = '<div class="card capsule row">' + (p.length ? '<div class="thumb">' + photoTag(p[0], 'thumb') + '</div>' : icon('clock')) + '<div class="grow tap" data-act="logOpen" data-id="' + esc(e.l.id) + '"><div class="muted">' + esc(e.label) + '・' + esc(dateKey(e.l.timestamp).slice(0, 10)) + '</div><div class="ell"><b>' + esc(e.l.title) + '</b></div></div>' + (c.length > 1 ? '<button type="button" class="btn small" data-act="capNext">次</button>' : '') + '<button type="button" class="icon-btn" data-act="capClose" aria-label="閉じる">' + icon('close') + '</button></div>';
  watchPhotos(box);
}
ACT.capNext = function() { LV.capsule++; renderCapsule(); };
ACT.capClose = function() { LV.capsuleOff = true; renderCapsule(); };

// ============================================================
// Mod_LogForm : ログの追加・編集（書きかけを端末に残す）
// ============================================================
var LF = null; // {id, isNew, original, v(値), tags, urls, ids(送信済み), pend(未送信), drafts(今回足した写真)}

function readDraft() { try { return JSON.parse(lsGet(KEY_DRAFT)) || null; } catch (e) { return null; } }
// 別の書きかけがあるときに（気になるの「訪問した」などから）開いた場合は、元の書きかけに触らない
function saveDraft() {
  if (!LF || !LF.isNew || !LF.ownsDraft) return;
  var any = String(LF.v.title || LF.v.memo || '').trim() || LF.drafts.length;
  lsSet(KEY_DRAFT, any ? JSON.stringify({ v: LF.v, drafts: LF.drafts, tags: LF.tags, noteKey: LF.noteKey || '' }) : '');
}
function clearDraft() { if (LF && LF.ownsDraft) lsSet(KEY_DRAFT, ''); }

// opt: {id} 編集 / {preset, noteKey, photos} 追加
function openLogForm(opt) {
  opt = opt || {};
  if (opt.id) {
    var x = store.get('log', opt.id);
    if (!x) return;
    LF = { id: x.id, isNew: false, original: Object.assign({}, x), v: Object.assign({}, x, { timestamp: dateKey(x.timestamp) }), tags: tagsOf('log', x), urls: splitList(x.photoUrls), ids: splitList(x.photoIds), pend: (pendingPhotos[x.id] || []).slice(), drafts: [], removed: [] };
  } else {
    var d = opt.preset ? null : readDraft();
    LF = { id: store.newId('log'), isNew: true, v: Object.assign({ title: '', timestamp: nowStamp(), category: prefs().lastCat || 'グルメ', subCategory: '', rating: 0, s1: null, s2: null, s3: null, s4: null, s5: null, price: '', memo: '', author: myName(), address: '', lat: null, lng: null }, (d && d.v) || opt.preset || {}), urls: [], ids: [], pend: [], drafts: (d && d.drafts) || opt.photos || [], removed: [], tags: (d && d.tags) || (opt.preset && opt.preset.tagList) || [], noteKey: (d && d.noteKey) || opt.noteKey || '', ownsDraft: !opt.preset || !readDraft() };
    delete LF.v.tagList;
    if (d) toast('書きかけの続きです');
  }
  LF.v.memo = withTags(LF.v.title, LF.v.memo, LF.tags); LF.tags = [];
  lfMine(opt.id ? store.get('log', opt.id) : null);
  openSheet(LF.isNew ? '追加' : '記録を編集', '<form data-submit="log" class="form" id="logForm"></form>', { form: 'logForm', save: LF.isNew ? '記録' : '保存', tabs: LF.isNew ? 'log' : '', onClose: function() { saveDraft(); LF = null; } });
  drawLogForm();
}

// 本文と題名にない tags を、本文の末尾に #タグ で足す
function withTags(title, memo, tags) {
  var inText = extractTags((title || '') + '\n' + (memo || '')).map(function(t) { return t.slice(1); }), extra = (tags || []).filter(function(t) { return t && t !== WANT_TAG && !hasTag(inText, t); });
  return extra.length ? String(memo || '') + (memo ? '\n' : '') + extra.map(function(t) { return '#' + t; }).join(' ') : String(memo || '');
}
function formPhotos() { return LF.urls.map(function(u) { return { kind: 'urls', key: u, p: { url: u } }; }).concat(LF.ids.map(function(i) { return { kind: 'ids', key: i, p: { id: i } }; }), LF.pend.map(function(i) { return { kind: 'pend', key: i, p: { id: i } }; }), LF.drafts.map(function(i) { return { kind: 'drafts', key: i, p: { id: i } }; })); }

// 評価の目安（全カテゴリ共通）
var RATE_GUIDE = [[5, '感動・殿堂入り', '誰にでも自信をもってお勧めできる。絶対にリピートしたい。'], [4, '大満足・おすすめ', '期待以上。良い点が多く、また行きたい・購入したい。'], [3, '普通・満足', '納得感あり。機会があれば再訪・再購入。'], [2, '物足りない・惜しい', '気になるデメリット、不満点があった。'], [1, '残念・おすすめしない', '全体的に満足度が低く、再訪・再購入はしない。']];
// 評価の欄は自分の評価。相手の評価は見るだけ
function lfMine(x) {
  var me = store.st.server.me;
  LF.partner = me && x ? logScores(x, 3 - me.n, names()) : null;
  if (!me || !x) return;
  var m = logScores(x, me.n, names());
  LF.v.rating = m && m.r ? m.r : 0;
  [1, 2, 3, 4, 5].forEach(function(i) { LF.v['s' + i] = m ? m.s[i - 1] : null; });
}
function partnerLine() {
  var me = store.st.server.me, p = LF.partner;
  if (!me || !p) return '';
  return '<p class="muted pscore"><span class="sw p' + (3 - me.n) + '"></span>' + esc(dispNames()[2 - me.n]) + 'の評価 <b>' + (p.r ? p.r.toFixed(1) : '—') + '</b>' + (p.s.some(function(v) { return v; }) ? '（' + catOf(LF.v.category).scores.map(function(t, i) { return esc(t) + ' ' + (p.s[i] || '—'); }).join('・') + '）' : '') + '</p>';
}
function scoreHint(cat, i) { return catOf(cat).hints[i] || ''; }
// 総合評価の欄。項目を 1 つでも付けたら平均（自動）、なければ自分で選ぶ
function rateSection() {
  var v = LF.v, avg = catOf(v.category).scores.length ? scoreAvg(v) : null;
  var mine = store.st.server.me ? '（' + esc(myName()) + '）' : '';
  if (avg !== null) return '<h3>総合評価' + mine + '<small>項目の平均（自動）</small></h3>' + ratingBlock(avg, 'big') + partnerLine();
  return '<h3>総合評価<small>' + (catOf(v.category).scores.length ? '項目を付けると平均が入ります。付けないときはここで選ぶ' : 'もう一度押すと未評価') + '</small></h3><div class="guide">' + RATE_GUIDE.map(function(g) { var on = (v.rating || 0) === g[0]; return '<button type="button" class="' + (on ? 'on' : '') + '" data-act="lfRate" data-v="' + g[0] + '" aria-pressed="' + on + '"><span class="st">' + g[0] + '.0</span><span class="grow"><b>' + g[1] + '</b><span class="muted blk">' + g[2] + '</span></span></button>'; }).join('') + '</div>' + partnerLine();
}
function scoreDots(k) { var s = Number(LF.v[k]) || 0; return '<span class="dots">' + [1, 2, 3, 4, 5].map(function(n) { return '<button type="button" class="' + (n <= s ? 'on' : '') + '" data-act="lfScore" data-k="' + k + '" data-v="' + n + '" aria-label="' + n + '" aria-pressed="' + (n === s) + '">' + n + '</button>'; }).join('') + '</span>'; }
function lfSummary() { return [dateLabel(LF.v.timestamp) + ' ' + String(LF.v.timestamp).slice(11, 16), dispName(LF.v.author), LF.v.address].filter(Boolean).join('・'); }
// 追加の画面の一番下: ログ・メモ・からだの切り替え（親指で届く位置）
var ADD_TABS = [['log', 'ログ', 'log'], ['memo', 'メモ', 'memo'], ['body', 'からだ', 'body']];
function addTabs(cur) { return '<div class="addtabs" role="tablist" aria-label="記録の種類">' + ADD_TABS.map(function(t) { var on = cur === t[0]; return '<button type="button" role="tab" class="' + (on ? 'on' : '') + '" aria-selected="' + on + '" data-act="addSwitch" data-v="' + t[0] + '">' + icon(t[2]) + '<span>' + t[1] + '</span></button>'; }).join('') + '</div>'; }
// ログ⇔メモは書いた文と写真を持っていく。からだへ移るとき、ログは書きかけとして残す
ACT.addSwitch = function(el) {
  if (el.classList.contains('on')) return;
  var to = el.dataset.v, sh = el.closest('.sheet'), from = sh.dataset.add, form = sh.querySelector('form'), f = form ? form.elements : {}, title = '', text = '', tags = [], photos = [];
  if (from === 'memo') {
    text = [f.text.value, f.url.value].filter(Boolean).join('\n');
    if (to === 'body' && (text.trim() || (PF && PF.drafts.length))) { toast('書きかけのメモがあります。記録するか消してから切り替えてください'); return; }
    if (PF) { photos = PF.drafts.slice(); PF.drafts = []; }
  }
  if (from === 'log' && to === 'memo') { title = f.title.value; text = f.memo.value; photos = LF.drafts.slice(); clearDraft(); LF.isNew = false; }
  closeSheet();
  if (to === 'log') openLogForm(from === 'memo' ? { preset: { title: '', memo: text }, photos: photos } : {});
  else if (to === 'memo') noteForm(null, { title: title, body: text, tags: tags, photos: photos });
  else bodyRecord();
};

function drawLogForm() {
  var v = LF.v, c = catOf(v.category), ph = formPhotos(), sec = function(t, body, note) { return '<section class="fs"><h3>' + t + (note ? '<small>' + note + '</small>' : '') + '</h3>' + body + '</section>'; };
  $('logForm').innerHTML =
    sec('タイトル', '<input name="title" value="' + esc(v.title) + '" data-input="lf" data-change="lfTitle" required autocomplete="off" placeholder="店名・場所・作品名・出来事" aria-label="タイトル">') +
    sec('分類', '<div class="chips wrap">' + Object.keys(cats()).concat(v.category && !cats()[v.category] ? [v.category] : []).map(function(k) { return '<button type="button" class="chip ' + (k === v.category ? 'on' : '') + '" data-act="lfCat" data-v="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') + '</div><div class="two"><select name="subCategory" data-change="lf" aria-label="中分類">' + options([['', '中分類']].concat(c.sub), v.subCategory) + '</select>' + (c.prices.length ? '<select name="price" data-change="lf" aria-label="価格帯・時間">' + options([['', c.priceLabel]].concat(c.prices), v.price) + '</select>' : '') + '</div>') +
    (c.scores.length ? sec('項目別の評価', '<div class="scores">' + c.scores.map(function(t, i) { var h = scoreHint(v.category, i); return '<div><span>' + esc(t) + (h ? '<small class="muted blk">5: ' + esc(h) + '</small>' : '') + '</span>' + scoreDots('s' + (i + 1)) + '</div>'; }).join('') + '</div>', '5 に近いほど良い') : '') +
    '<section class="fs" id="lfRating">' + rateSection() + '</section>' +
    sec('写真', '<div class="fphotos">' + ph.map(function(f, i) { return '<div>' + photoTag(f.p, 'thumb') + (f.kind === 'drafts' ? '<button type="button" class="e" data-act="phEdit" data-id="' + esc(f.key) + '" aria-label="写真' + (i + 1) + 'を編集">' + icon('edit') + '</button>' : '') + '<button type="button" class="n" data-act="lfMark" data-n="' + (i + 1) + '" aria-label="写真' + (i + 1) + 'を本文に入れる">本文へ ' + (i + 1) + '</button><button type="button" class="x" data-act="lfDel" data-kind="' + f.kind + '" data-key="' + esc(f.key) + '" aria-label="写真を外す">' + icon('close') + '</button></div>'; }).join('') + '<label>' + icon('camera') + '<input type="file" accept="image/*" multiple data-change="lfFile" aria-label="写真を選ぶ"></label></div>' + (ph.length ? '<p class="muted hint">「本文へ」を押すと、感想・メモのカーソルの位置に写真が入ります（写真→文章→写真の順に並べられます）。鉛筆を押すと、回転・切り抜き・明るさなどを直せます</p>' : '') + '<div id="lfGps">' + gpsHint() + '</div>', '位置情報は取り除いて保存') +
    sec('感想・メモ', '<div class="pwrite"><textarea name="memo" rows="5" data-input="lfMemo" aria-label="感想・メモ" placeholder="感想・メモ（# でタグ）">' + esc(v.memo) + '</textarea><div class="hashsug" role="listbox" hidden></div></div>' + pinChips() + mdTools('memo') + '<div class="row lftools"><button type="button" class="btn small" data-act="hashKey">' + icon('hash') + 'タグ</button>' + (c.recipe ? '<button type="button" class="btn small" data-act="lfRecipe">レシピのひな形</button>' : '') + '</div>', '# を押すと使ったタグが並びます。「## 」で見出し、「- 」で箇条書き、「|」で区切ると表になります') +
    '<section class="fs"><button type="button" class="moreh" data-act="lfMore" aria-expanded="' + !!LF.more + '"><h3>日時・場所・投稿者</h3><span class="muted ell" id="lfSum">' + esc(lfSummary()) + '</span>' + icon(LF.more ? 'up' : 'down') + '</button>' + (LF.more ? '<div class="two"><input type="datetime-local" name="timestamp" value="' + esc(normDate(v.timestamp).replace(' ', 'T').slice(0, 16)) + '" data-input="lf" aria-label="日時"><select name="author" data-change="lf" aria-label="投稿者">' + options(nameOpts(), v.author) + '</select></div><div class="row"><input name="address" value="' + esc(v.address) + '" data-input="lf" placeholder="住所・場所（空ならタイトルで調べます）" aria-label="場所"><button type="button" class="btn small" data-act="lfGeo">調べる</button></div>' : '') + '</section>' +
    '<div class="form-foot stick">' + (LF.isNew ? '<button type="button" class="btn danger" data-act="lfDiscard">消す</button>' : '') + '<button type="submit" class="btn primary">' + (LF.isNew ? '記録する' : '保存') + '</button></div>';
  drawPinChips($('logForm').elements.memo);
  watchPhotos($('logForm'));
}
// 場所の状態: 入っていれば場所と出どころ、写真に位置がなければ代わりの手段を出す
var PLACE_SRC = { photo: '写真の位置情報から', title: 'タイトルから推定', here: '現在地から', search: '検索から' };
function gpsHint() {
  var v = LF.v, g = LF.place || {};
  if (g.loading) return '<div class="place muted">場所を調べています</div>';
  if (v.address || v.lat) return '<div class="place">' + icon('out') + '<span class="grow ell">' + esc(v.address || v.lat + ', ' + v.lng) + '</span>' + (g.src ? '<span class="muted">' + PLACE_SRC[g.src] + '</span>' : '') + '<button type="button" class="btn small" data-act="lfPlaceClear">消す</button></div>';
  if (!formPhotos().length) return '';
  return '<div class="place wrap"><span class="muted grow">' + (g.none ? '写真に位置情報がありません' : '場所は未入力です') + '</span>' + '<button type="button" class="btn small" data-act="lfGeo">タイトルから</button><button type="button" class="btn small" data-act="lfHere">現在地</button><label class="btn small">元の写真から読む<input type="file" data-change="lfGpsFile" hidden></label></div>';
}
function drawPlace() { var el = $('lfGps'); if (el) el.innerHTML = gpsHint(); var sum = $('lfSum'); if (sum) sum.textContent = lfSummary(); var a = $('logForm') && $('logForm').elements.address; if (a && document.activeElement !== a) a.value = LF.v.address || ''; }
// 自分で書いた・消した場所は、自動では書き換えない
function canAutoPlace(me) { return LF === me && !me.manual && !me.v.address && !me.v.lat; }
function setPlace(me, p, src) {
  if (LF !== me) return;
  me.v.lat = p.lat; me.v.lng = p.lng; me.place = { src: src };
  if (p.address) me.v.address = p.address;
  saveDraft(); drawPlace();
  if (!p.address && canCall()) {
    me.place.loading = true; drawPlace();
    callApi('reverseGeocode', { lat: p.lat, lng: p.lng }).then(function(g) { if (g.found && me.v.lat === p.lat && !me.manual) me.v.address = g.address; }).catch(function() {}).then(function() { if (LF !== me || !me.place) return; me.place.loading = false; saveDraft(); drawPlace(); });
  }
}
// 写真に位置がないときは、タイトルで調べて入れる（日記とレシピは除く。推定だと分かるように出し、消せる）
function placeFromTitle(me, manual) {
  var q = String(me.v.address || me.v.title || '').trim();
  if (!manual && (!canAutoPlace(me) || q.length < 2 || /日記|レシピ/.test(me.v.category) || me.triedTitle === q)) return Promise.resolve();
  if (!canCall()) { if (manual) toast('今は通信できません'); return Promise.resolve(); }
  me.triedTitle = q;
  me.place = { loading: true }; drawPlace();
  return callApi('geocode', { query: q }).then(function(g) {
    if (LF !== me) return;
    me.place = { none: true };
    if (g.found && (manual || canAutoPlace(me))) { if (manual) me.manual = false; setPlace(me, g, manual ? 'search' : 'title'); }
    else if (!g.found && manual) toast('場所が見つかりません');
  }).catch(function(e) { if (LF !== me) return; me.place = { none: true }; if (manual) toast(e.message); }).then(function() { if (LF === me) drawPlace(); });
}
ACT.lfPlaceClear = function() { LF.v.address = ''; LF.v.lat = LF.v.lng = null; LF.place = null; LF.manual = true; saveDraft(); drawPlace(); };
ACT.lfHere = function() {
  var me = LF;
  if (!navigator.geolocation) { toast('この端末では現在地を使えません'); return; }
  me.place = { loading: true }; drawPlace();
  navigator.geolocation.getCurrentPosition(function(p) { me.manual = false; setPlace(me, { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }, 'here'); }, function() { if (LF !== me) return; me.place = { none: true }; drawPlace(); toast('現在地を取得できません'); }, { enableHighAccuracy: true, timeout: 10000 });
};
// 位置情報を読むためだけに元のファイルを選ぶ（写真は追加しない）。Android は写真の選択画面が位置情報を落とすため
INPUT.lfGpsFile = function(el) {
  var me = LF, f = (el.files || [])[0];
  el.value = '';
  if (f) readGps(f).then(function(g) { if (LF !== me) return; if (g) { me.manual = false; setPlace(me, g, 'photo'); } else toast('このファイルにも位置情報がありません'); });
};

INPUT.lf = function(el) {
  var k = el.name, val = el.value;
  if (k === 'timestamp') LF.v[k] = normDate(val).slice(0, 16);
  else LF.v[k] = val;
  var sum = $('lfSum'); if (sum) sum.textContent = lfSummary();
  if (k === 'address') { LF.v.lat = LF.v.lng = null; LF.manual = true; LF.place = null; drawPlace(); } // 住所を書き換えたら、古い位置は使わない
  saveDraft();
};
INPUT.lfMemo = function(el, e) { INPUT.lf(el, e); if (!e || !e.isComposing) drawHashSug(el); };
// 写真のあとにタイトルを書いた場合
INPUT.lfTitle = function() { if (LF && formPhotos().length && LF.place && LF.place.none) placeFromTitle(LF); };
ACT.lfCat = function(el) { LF.v.category = el.dataset.v; if (catOf(el.dataset.v).sub.indexOf(LF.v.subCategory) < 0) LF.v.subCategory = ''; if (catOf(el.dataset.v).prices.indexOf(LF.v.price) < 0) LF.v.price = ''; saveDraft(); drawLogForm(); };
ACT.lfRate = function(el) { var n = Number(el.dataset.v); LF.v.rating = LF.v.rating === n ? 0 : n; document.querySelectorAll('#logForm .guide button').forEach(function(b) { var on = Number(b.dataset.v) === LF.v.rating; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); saveDraft(); };
ACT.lfScore = function(el) { var k = el.dataset.k, n = Number(el.dataset.v); LF.v[k] = LF.v[k] === n ? null : n; el.parentNode.outerHTML = scoreDots(k); $('lfRating').innerHTML = rateSection(); saveDraft(); };
ACT.lfMore = function() { LF.more = !LF.more; drawLogForm(); };
function insertMemo(text, replace) {
  var ta = $('logForm').elements.memo, s = ta.selectionStart === undefined ? ta.value.length : ta.selectionStart, before = ta.value.slice(0, s), after = ta.value.slice(s);
  if (replace) before = before.replace(replace, '');
  ta.value = before + text + after;
  ta.focus(); ta.setSelectionRange((before + text).length, (before + text).length);
  INPUT.lf(ta);
}
ACT.lfRecipe = function() { insertMemo((LF.v.memo ? '\n\n' : '') + RECIPE); };
ACT.lfMark = function(el) { insertMemo('[写真' + el.dataset.n + ']\n'); };
// 写真を外す。保存するまでは端末からも消さない（未保存の新しい写真だけは消す）
ACT.lfDel = function(el) {
  var kind = el.dataset.kind, key = el.dataset.key;
  LF[kind] = LF[kind].filter(function(x) { return x !== key; });
  if (kind === 'drafts') photoDel(key); else LF.removed.push({ kind: kind, key: key });
  saveDraft(); drawLogForm();
};
INPUT.lfFile = function(el) {
  var files = Array.from(el.files || []), me = LF, bad = 0;
  el.value = '';
  files.reduce(function(p, f) {
    return p.then(function() { return preparePhoto(f); }).then(function(r) {
      if (LF !== me) { photoDel(r.id); return; }
      me.drafts.push(r.id);
      if (r.gps && canAutoPlace(me)) setPlace(me, r.gps, 'photo');
      saveDraft(); drawLogForm();
    }).catch(function() { bad++; });
  }, Promise.resolve()).then(function() { if (bad) toast(bad + ' 枚の写真を読み込めませんでした'); if (canAutoPlace(me) && files.length > bad) { me.place = { none: true }; drawPlace(); return placeFromTitle(me); } });
};

ACT.lfGeo = function() { if (!(LF.v.address || LF.v.title)) { toast('タイトルを入力してください'); return; } placeFromTitle(LF, true); };
ACT.lfDiscard = function() {
  var ids = LF.drafts.slice();
  LF.isNew = false; // 閉じるときに書き戻さない
  clearDraft(); closeSheet();
  ids.forEach(photoDel);
  toast('書きかけを消しました');
};

SUBMIT.log = function() {
  var f = LF, v = f.v, val = {};
  if (!String(v.title || '').trim()) { toast('タイトルを入力してください'); return; }
  ['title', 'timestamp', 'category', 'subCategory', 'rating', 's1', 's2', 's3', 's4', 's5', 'price', 'memo', 'author', 'address', 'lat', 'lng'].forEach(function(k) { val[k] = v[k]; });
  val.title = val.title.trim();
  val.tags = tagsValue('log', val, derivedTags('log', val)); // タグは題名と本文の #
  if (!catOf(val.category).scores.length) val.s1 = val.s2 = val.s3 = val.s4 = val.s5 = null;
  else if (scoreAvg(val) !== null) val.rating = scoreAvg(val); // 項目を付けたら総合はその平均
  // ひとりずつの評価: 自分の欄に書き、一覧に出す総合と評価1〜5はふたりの平均（GAS でも同じ計算をする）
  var meN = store.st.server.me ? store.st.server.me.n : 0;
  if (meN) {
    val['sc' + meN] = encSc(val.rating, [val.s1, val.s2, val.s3, val.s4, val.s5]);
    var both = combineSc([parseSc(val['sc' + meN]), f.partner]);
    val.rating = both ? both.r : null;
    [1, 2, 3, 4, 5].forEach(function(i) { val['s' + i] = both ? both.s[i - 1] : null; });
    if (!f.isNew && (f.original['sc' + meN] || '') === val['sc' + meN]) delete val['sc' + meN];
    // 本文の行ごとの書き手（自分が足した・変えた行が自分の色になる）
    var o = f.isNew ? {} : f.original;
    val.memoBy = lineBy(o.memo, o.memoBy, val.memo, BY_CH[meN], BY_CH[authorNo(o.author || val.author)] || '-');
    if (!f.isNew && (o.memoBy || '') === val.memoBy) delete val.memoBy;
  }
  if (!f.isNew && dateKey(f.original.timestamp) === val.timestamp) val.timestamp = f.original.timestamp;
  if (!f.isNew) {
    if ((f.original.rating || 0) === (val.rating || 0)) val.rating = f.original.rating;
    [1, 2, 3, 4, 5].forEach(function(n) { if ((f.original['s' + n] || 0) === (val['s' + n] || 0)) val['s' + n] = f.original['s' + n]; });
  }
  if (!f.isNew && f.removed.length) { val.photoUrls = f.urls.join(','); val.photoIds = f.ids.join(','); }
  setPref('lastCat', val.category);
  // 記録を先に端末へ置き、写真はその記録に結び付けて裏で送る
  if (f.isNew) store.add('log', val, f.id); else saveEdited('log', f.original, val);
  var drop = f.removed.filter(function(x) { return x.kind === 'pend'; }).map(function(x) { return photoDel(x.key); });
  attachPhotos(f.drafts, f.id).then(function() { return Promise.all(drop); }).then(refreshPending).then(function() { renderSoon(); return store.flush(); }).then(uploadPhotos);
  var gone = f.removed.filter(function(x) { return x.kind === 'ids'; }).map(function(x) { return x.key; });
  if (gone.length) store.raw('trashPhotos', { ids: gone });
  // 編集中に送信が済んでいた写真を外した場合
  var sent = f.removed.filter(function(x) { return x.kind === 'pend'; }).map(function(x) { return x.key; }), now = splitList((store.get('log', f.id) || {}).photoIds);
  if (now.some(function(i) { return sent.indexOf(i) >= 0; })) store.patch('log', f.id, { photoIds: now.filter(function(i) { return sent.indexOf(i) < 0; }).join(',') });
  var note = f.noteKey && noteByKey(f.noteKey); // 気になるからログを書いたら「叶った」に
  if (note) setNoteDone(note, true);
  f.isNew = false;
  clearDraft(); closeSheet();
  toast('保存しました');
};

// ============================================================
// Mod_Plan : 目標・連休・月のまとめ / やりたいこと100（「気になる」はメモに統合）
// ============================================================
var PV = { sub: 'dash', date: new Date(), bSort: 'num', bCat: '', bStatus: 'all' };

function pairLikes(type, x) {
  var me = store.st.server.me;
  return [1, 2].map(function(n) {
    var on = isLiked(x['like' + n]);
    return '<button type="button" class="like ' + (on ? 'on' : '') + '" data-act="like" data-type="' + type + '" data-id="' + esc(x.id) + '" data-n="' + n + '" aria-pressed="' + on + '"' + (me && me.n !== n ? ' disabled' : '') + '>' + icon('heart') + esc(dispNames()[n - 1]) + '</button>';
  }).join('');
}
// 自分の分の 1 項目だけを送る
ACT.like = function(el) {
  var me = store.st.server.me, n = Number(el.dataset.n), x = store.get(el.dataset.type, el.dataset.id), k = 'like' + n, set = {};
  if (!me) { toast('一度接続すると押せるようになります'); return; }
  if (me.n !== n) return;
  set[k] = isLiked(x[k]) ? '' : 'true';
  store.patch(el.dataset.type, x.id, set);
};

RENDER.plan = function() {
  $('main').innerHTML = '<div class="seg">' + [['dash', '目標・連休'], ['bucket', 'やりたいこと100']].map(function(t) { return '<button type="button" class="' + (PV.sub === t[0] ? 'on' : '') + '" data-act="planSub" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="planBox"></div>';
  $('planBox').innerHTML = PV.sub === 'dash' ? planDash() : planBucket();
};
ACT.planSub = function(el) { PV.sub = el.dataset.v; RENDER.plan(); };
INPUT.planF = function(el) { PV[el.dataset.k] = el.value; RENDER.plan(); };

function goalYm(s) { var m = normDate(s).match(/^(\d{4})(?:-(\d{1,2}))?/); return m ? m[1] + (m[2] ? '-' + pad2(m[2]) : '') : ''; }
// 目標は書いて残す場所（チェックは付けない。押すと編集）
function goalRows(l, empty) {
  return l.length ? '<div class="hlist">' + l.map(function(g) {
    return '<div class="hrow tap goal" data-act="goalEdit" data-id="' + esc(g.id) + '"><div class="grow"><div class="ell"><b>' + esc(g.title) + '</b></div>' + (g.memo ? '<div class="muted ell">' + esc(g.memo) + '</div>' : '') + '</div><span class="muted">' + esc(dispName(g.owner)) + '</span></div>';
  }).join('') + '</div>' : '<p class="muted gempty">' + empty + '</p>';
}
function planDash() {
  var d = PV.date, cur = ym(d), y = cur.slice(0, 4), goals = store.list('goal');
  var logs = store.list('log').filter(function(l) { return dateKey(l.timestamp).slice(0, 7) === cur; }), rated = logs.filter(function(l) { return l.rating > 0; }), n = {};
  logs.forEach(function(l) { n[l.category] = (n[l.category] || 0) + 1; });
  var top = Object.keys(n).sort(function(a, b) { return n[b] - n[a]; })[0] || '-';
  var hl = holidayLists();
  return '<div class="section"><button type="button" class="icon-btn" data-act="planMonth" data-v="-1" aria-label="前の月">' + icon('left') + '</button><h2>' + d.getFullYear() + '年' + (d.getMonth() + 1) + '月</h2><button type="button" class="icon-btn" data-act="planMonth" data-v="1" aria-label="次の月">' + icon('right') + '</button></div>' +
    '<div class="card kpi"><div><b>' + logs.length + '</b><span class="muted">記録</span></div><div><b>' + (rated.length ? (rated.reduce(function(s, l) { return s + l.rating; }, 0) / rated.length).toFixed(1) : '-') + '</b><span class="muted">平均評価</span></div><div><b class="ell">' + esc(top) + '</b><span class="muted">いちばん多い</span></div></div>' +
    '<div class="rvlink"><button type="button" class="sadd" data-act="review" data-v="month">' + icon('camera') + 'この月の振り返りを画像に</button><button type="button" class="sadd" data-act="review" data-v="year">' + icon('camera') + y + '年の振り返り</button></div>' +
    '<div class="section"><h3>今月の目標</h3><button type="button" class="sadd" data-act="goalAdd" data-v="月間">' + icon('plus') + '追加</button></div>' + goalRows(goals.filter(function(g) { return g.periodType !== '年間' && goalYm(g.targetYm) === cur; }), 'この月の目標はまだありません') +
    '<div class="section"><h3>' + y + '年の目標</h3><button type="button" class="sadd" data-act="goalAdd" data-v="年間">' + icon('plus') + '追加</button></div>' + goalRows(goals.filter(function(g) { return g.periodType === '年間' && goalYm(g.targetYm).slice(0, 4) === y; }), '年間の目標はまだありません') +
    '<div class="section"><h3>連休・長期休み</h3><span class="row"><button type="button" class="sadd" data-act="autoSet">' + icon('gear') + '自動表示</button><button type="button" class="sadd" data-act="holEdit">' + icon('plus') + '追加</button></span></div>' +
    (hl.up.length ? '<div class="hlist">' + hl.up.map(holRow).join('') + '</div>' : '<p class="muted">これからの予定はありません</p>') +
    (hl.past.length ? '<details><summary class="muted">過去の連休 ' + hl.past.length + ' 件</summary><div class="hlist">' + hl.past.map(holRow).join('') + '</div></details>' : '');
}

// ---- 連休: 登録したもの＋自動で出すもの（自動のものは保存しない。押すと予定として登録できる） ----
var YEARLY = '毎年';
function autoPrefs() { return Object.assign({}, AUTO_DEFAULT, prefs().auto || {}); }
function holidayLists() {
  var now = new Date(), today = ymd(now), all = store.list('holiday'), yearly = all.filter(function(h) { return h.repeat === YEARLY; });
  var plain = all.filter(function(h) { return h.repeat !== YEARLY; }).map(function(h) { return { rec: h, startDate: dateKey(h.startDate).slice(0, 10), endDate: dateKey(h.endDate).slice(0, 10) }; });
  var mine = plain.map(function(r) { return [r.startDate, r.endDate || r.startDate]; });
  var hit = function(a) { var s = a.startDate, e = a.endDate || a.startDate; return mine.some(function(m) { return m[0] && m[0] <= e && m[1] >= s; }); };
  var auto = autoPlans(new Date(now.getFullYear(), now.getMonth(), now.getDate()), 366, autoPrefs(), yearly)
    .filter(function(a) { return a.kind === 'yearly' || a.kind === 'event' ? !plain.some(function(r) { return r.startDate === a.startDate && r.rec.name === a.name; }) : !hit(a); });
  PV.auto = {};
  auto.forEach(function(a) { PV.auto[a.key] = a; });
  var up = plain.filter(function(r) { return !r.startDate || (r.endDate || r.startDate) >= today; }).concat(auto);
  up.sort(function(a, b) { return (a.startDate || '9') < (b.startDate || '9') ? -1 : (a.startDate || '9') > (b.startDate || '9') ? 1 : 0; });
  return { up: up, past: plain.filter(function(r) { return up.indexOf(r) < 0; }).sort(function(a, b) { return a.startDate < b.startDate ? 1 : -1; }) };
}
// 細い 1 行: 日付・名前・補足・状態
function holRow(r) {
  var h = r.rec, s = r.startDate ? toDate(r.startDate) : null, e = r.endDate ? toDate(r.endDate) : null, wd = function(d) { return '日月火水木金土'[d.getDay()]; };
  var dcls = function(d) { return d.getDay() === 6 ? 'sat' : d.getDay() === 0 || holidayName(d) ? 'sun' : ''; };
  var len = s && e ? Math.round((e - s) / 864e5) + 1 : 0, left = s ? Math.ceil((s - new Date(new Date().setHours(0, 0, 0, 0))) / 864e5) : null;
  var sub = [len > 1 ? (s.getMonth() + 1) + '/' + s.getDate() + '〜' + (e.getMonth() + 1) + '/' + e.getDate() + '・' + len + '日' : '', left > 0 ? 'あと' + left + '日' : left === 0 || (left < 0 && e && e >= new Date(new Date().setHours(0, 0, 0, 0))) ? '今日' : ''];
  var date = s ? '<span class="hdate ' + dcls(s) + '"><b>' + (s.getMonth() + 1) + '/' + s.getDate() + '</b><small>' + wd(s) + '</small></span>' : '<span class="hdate"><b>未定</b></span>';
  if (h) return '<div class="hrow tap" data-act="holEdit" data-id="' + esc(h.id) + '">' + date + '<div class="grow"><div class="ell"><b>' + esc(h.name) + '</b></div><div class="muted ell">' + esc(sub.concat([h.destination, h.mainPlan]).filter(Boolean).join('・')) + '</div></div><span class="pill' + (h.status === '手配済' ? ' green' : h.status === '計画中' ? ' gold' : '') + '">' + esc(h.status || '') + '</span></div>';
  var kind = { long: '連休', bridge: '休めば', event: '行事', yearly: '毎年' }[r.kind];
  return '<div class="hrow auto k-' + r.kind + ' tap" data-act="holAuto" data-key="' + esc(r.key) + '">' + date + '<div class="grow"><div class="ell"><b>' + esc(r.name) + '</b></div><div class="muted ell">' + esc(sub.concat([r.note]).filter(Boolean).join('・')) + '</div></div><span class="hk">' + kind + '</span></div>';
}
// 自動の候補から予定を作る
ACT.holAuto = function(el) {
  var a = PV.auto && PV.auto[el.dataset.key];
  if (a && a.kind === 'yearly') holForm(store.get('holiday', a.id));
  else if (a) holForm(null, { name: a.kind === 'bridge' ? a.note + '（' + a.days + '連休）' : a.name, startDate: a.startDate, endDate: a.endDate, status: HOL_STATUS[0] });
};
ACT.autoSet = function() {
  var p = autoPrefs();
  openSheet('連休・行事の自動表示', '<p class="muted">祝日と土日から計算して、連休・長期休みの一覧に候補を出します。押すと予定として登録できます。</p><div class="card list">' + AUTO_KINDS.map(function(k) { return '<label class="item swrow"><span class="grow">' + esc(k[1]) + '</span><input type="checkbox" data-change="autoKind" data-k="' + k[0] + '"' + (p[k[0]] ? ' checked' : '') + '></label>'; }).join('') + '</div><p class="muted">誕生日や記念日は「追加」で登録し、繰り返しを「毎年」にしてください。この表示の設定は端末ごとです。</p>');
};
INPUT.autoKind = function(el) { var p = prefs().auto || {}; p[el.dataset.k] = el.checked; setPref('auto', p); if (APP.tab === 'plan') RENDER.plan(); };
ACT.planMonth = function(el) { PV.date = new Date(PV.date.getFullYear(), PV.date.getMonth() + Number(el.dataset.v), 1); RENDER.plan(); };
function goalForm(g, period) {
  var fields = [
    { k: 'title', label: '目標', required: true }, { k: 'periodType', label: '期間', type: 'select', options: ['月間', '年間'], half: true }, { k: 'targetYm', label: '対象（2026-11 / 2026）', half: true, required: true },
    { k: 'owner', label: '担当', type: 'select', options: ['ふたり共通'].concat(nameOpts()), half: true }, { k: 'category', label: 'カテゴリ', type: 'select', options: GOAL_CATS, half: true },
    { k: 'memo', label: 'メモ（中身・やり方）', type: 'textarea' }];
  var v = g || { periodType: period, targetYm: period === '年間' ? ym(PV.date).slice(0, 4) : ym(PV.date), owner: 'ふたり共通', category: GOAL_CATS[0], status: '未達成' };
  openForm({ title: g ? '目標を編集' : period + '目標を追加', fields: fields, values: v, onDelete: g ? function() { trashItem('goal', g.id, '目標'); } : null, onSave: function(val) {
    val.targetYm = goalYm(val.targetYm);
    if (val.periodType === '年間') val.targetYm = val.targetYm.slice(0, 4);
    else if (val.targetYm.length < 7) { toast('対象は 2026-11 の形で入力してください'); return false; }
    if (g) saveEdited('goal', g, val); else store.add('goal', val);
  } });
}
ACT.goalAdd = function(el) { goalForm(null, el.dataset.v); };
ACT.goalEdit = function(el) { goalForm(store.get('goal', el.dataset.id)); };
ACT.holEdit = function(el) { holForm(el.dataset.id ? store.get('holiday', el.dataset.id) : null); };
function holForm(h, init) {
  openForm({ title: h ? '連休を編集' : '連休を追加', values: h || init || { status: HOL_STATUS[0] }, fields: [{ k: 'name', label: '名前（連休名・誕生日など）', required: true }, { k: 'startDate', label: '開始', type: 'date', half: true }, { k: 'endDate', label: '終了', type: 'date', half: true }, { k: 'status', label: '状態', type: 'select', options: HOL_STATUS, half: true }, { k: 'repeat', label: '繰り返し', type: 'select', options: [['', 'しない'], [YEARLY, '毎年（誕生日・記念日）']], half: true }, { k: 'budget', label: '予算目安', half: true }, { k: 'destination', label: '行き先' }, { k: 'mainPlan', label: 'メインの予定', type: 'textarea' }, { k: 'memo', label: 'メモ', type: 'textarea' }],
    onDelete: h ? function() { trashItem('holiday', h.id, '連休'); } : null, onSave: function(val) {
      if (val.startDate && val.endDate && val.endDate < val.startDate) { toast('終了日が開始日より前です'); return false; }
      if (h) saveEdited('holiday', h, val); else store.add('holiday', val);
    } });
}


// ---- やりたいこと100 ----
function planBucket() {
  var all = store.list('bucket'), done = all.filter(function(b) { return isDone(b.status); }).length, when = whenOptions();
  var l = all.filter(function(b) { return (!PV.bCat || b.category === PV.bCat) && (PV.bStatus === 'all' || isDone(b.status) === (PV.bStatus === 'done')); });
  l.sort(function(a, b) {
    var r = 0;
    if (PV.bSort === 'category') r = String(a.category).localeCompare(String(b.category), 'ja');
    if (PV.bSort === 'when') r = (when.indexOf(a.when || '') + 1 || 99) % 99 - (when.indexOf(b.when || '') + 1 || 99) % 99 || String(a.when).localeCompare(String(b.when), 'ja');
    return r || (a.num || 999) - (b.num || 999);
  });
  return '<div class="card"><div class="row between"><b>' + done + ' / ' + all.length + ' 達成</b><button type="button" class="sadd" data-act="bucketEdit">' + icon('plus') + '追加</button></div><div class="bar" style="margin-top:8px"><i style="width:' + (all.length ? Math.round(done / all.length * 100) : 0) + '%"></i></div></div><div class="filters"><select data-change="planF" data-k="bSort" aria-label="並べ替え">' + options([['num', '番号順'], ['category', 'カテゴリ別'], ['when', '時期順']], PV.bSort) + '</select><select data-change="planF" data-k="bCat" aria-label="カテゴリ">' + options([['', '全カテゴリ']].concat(BUCKET_CATS), PV.bCat) + '</select><select data-change="planF" data-k="bStatus" aria-label="状態">' + options([['all', 'すべて'], ['active', '未達成'], ['done', '達成済']], PV.bStatus) + '</select></div>' +
    (l.length ? '<div class="card list">' + l.map(function(b) {
      var d = isDone(b.status);
      return '<div class="item bitem" style="flex-wrap:wrap"><button type="button" class="ck ' + (d ? 'on' : '') + '" data-act="bucketDone" data-id="' + esc(b.id) + '" aria-label="達成" aria-pressed="' + d + '">' + icon('check') + '</button><div class="grow tap" data-act="bucketEdit" data-id="' + esc(b.id) + '"><div class="' + (d ? 'done-t' : '') + '"><span class="muted">' + esc(b.num || '') + '</span> ' + esc(b.title) + '</div><div class="muted">' + [b.category, b.when, d && b.doneDate ? '達成 ' + b.doneDate : ''].filter(Boolean).map(esc).join('・') + '</div></div><div class="row">' + pairLikes('bucket', b) + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">当てはまるものがありません</div>');
}
ACT.bucketDone = function(el) { var b = store.get('bucket', el.dataset.id), d = !isDone(b.status); store.patch('bucket', b.id, { status: d ? '達成済' : '未達成', doneDate: d ? ymd(new Date()) : '' }); };
ACT.bucketEdit = function(el) {
  var b = el.dataset.id ? store.get('bucket', el.dataset.id) : null, used = {}, n = 1;
  store.list('bucket').forEach(function(x) { used[x.num] = true; });
  while (used[n]) n++;
  openForm({ title: b ? 'やりたいことを編集' : 'やりたいことを追加', values: b || { num: n, category: BUCKET_CATS[0], proposer: 'ふたり', status: '未達成' }, fields: [{ k: 'title', label: 'やりたいこと', required: true }, { k: 'num', label: '番号', type: 'number', half: true }, { k: 'category', label: 'カテゴリ', type: 'select', options: BUCKET_CATS, half: true }, { k: 'proposer', label: '提案者', type: 'select', options: ['ふたり'].concat(nameOpts()), half: true }, { k: 'when', label: '時期目安', type: 'select', options: whenOptions().map(function(w) { return [w, w || '未定']; }), half: true }, { k: 'status', label: '状態', type: 'select', options: ['未達成', '達成済'], half: true }, { k: 'doneDate', label: '達成日', type: 'date', half: true }, { k: 'memo', label: 'メモ', type: 'textarea' }],
    onDelete: b ? function() { trashItem('bucket', b.id, 'やりたいこと'); } : null, onSave: function(val) {
      val.num = Number(val.num) || null;
      if (b) saveEdited('bucket', b, val); else store.add('bucket', val);
    } });
};

// ============================================================
// Mod_Memo : メモ（旧「メモ・ナレッジ」と旧「気になるリスト」を 1 つの一覧で扱い、タグで分ける）
// シートは元のまま 2 枚。新しいものは「メモ・ナレッジ」に入れる
// ============================================================
var MV = { q: '', tag: '', f: { want: false, due: false, done: false }, both: false, pin: false, shown: 40, open: {}, thread: {} };

// 題名はなし（つぶやきの形）。昔の題名は本文の 1 行目として見せ、編集して保存したときに本文へ移す
function postText(title, body) { title = String(title || '').trim(); body = String(body || ''); return title && body.indexOf(title) !== 0 ? title + (body ? '\n' + body : '') : body || title; }
// 2 つのシートの行を同じ形にそろえる。parent があるものは返信
function noteOf(type, x) {
  var tags = tagsOf(type, x), l1 = isLiked(x.like1), l2 = isLiked(x.like2), body = type === 'memo' ? x.content : x.memo;
  return { type: type, id: x.id, key: type + ':' + x.id, x: x, title: x.title, body: body, text: postText(x.title, body), parent: type === 'memo' ? x.parent || '' : '', created: dateKey(type === 'memo' ? x.createdAt : x.regDate), url: x.url, tags: tags, want: l1 || l2 || hasTag(tags, WANT_TAG), mutual: l1 && l2, due: x.due || '', like1: x.like1, like2: x.like2, pinned: !!x.pinned, author: x.author, done: type === 'memo' ? x.state === '完了' : isVisited(x.status), date: dateKey(type === 'memo' ? x.editedAt || x.createdAt : x.regDate), _pending: x._pending };
}
function notes() { return store.list('memo').map(function(x) { return noteOf('memo', x); }).concat(store.list('wish').map(function(x) { return noteOf('wish', x); })); }
function noteByKey(key) { var p = String(key).split(':'), x = store.get(p[0], p[1]); return x && (p[0] === 'memo' || p[0] === 'wish') ? noteOf(p[0], x) : null; }
// 気になるを押した・外したときに書く項目。ふたりとも外れたら「気になる」のタグも外す
function wantPatch(n, me, on) {
  var out = {}, other = isLiked(n.x['like' + (3 - me)]), tags = n.tags.filter(function(t) { return !sameTag(t, WANT_TAG); });
  out['like' + me] = on ? 'true' : '';
  if (on || other) tags.push(WANT_TAG);
  out.tags = tagsValue(n.type, n.x, tags);
  return out;
}

// 期限（イベントの終了日など）。当日は終わっていない
function dueInfo(due, now) {
  var d = toDate(due);
  if (!d) return null;
  var t = now || new Date(), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
  return { days: days, short: days < 0 ? '終了' : days === 0 ? '今日' : days <= 14 ? 'あと' + days + '日' : (d.getMonth() + 1) + '/' + d.getDate(), cls: days < 0 ? 'over' : days === 0 ? 'soon today' : days <= 7 ? 'soon' : '', label: days < 0 ? '終了（' + (d.getMonth() + 1) + '/' + d.getDate() + '）' : days === 0 ? '今日まで' : days === 1 ? '明日まで' : days <= 14 ? 'あと' + days + '日（' + (d.getMonth() + 1) + '/' + d.getDate() + '）' : (d.getFullYear() === t.getFullYear() ? '' : d.getFullYear() + '/') + (d.getMonth() + 1) + '/' + d.getDate() + 'まで' };
}
// 期限の札（時計の印＋残り日数と日付）。7 日以内は色を付け、当日は太く
function dueBadge(d) { return d ? '<span class="pill due ' + d.cls + '">' + icon('clock') + esc(d.label) + '</span>' : ''; }
function filteredNotes() {
  var l = notes().filter(function(n) {
    if (n.parent) return false;
    if (MV.f.done ? !n.done : n.done) return false;
    if (MV.f.want && !n.want) return false;
    if (MV.f.due && !n.due) return false;
    if (MV.both && !n.mutual) return false;
    if (MV.pin && !n.pinned) return false;
    if (MV.tag && !hasTag(n.tags, MV.tag)) return false;
    return !MV.q || matches([n.text, n.url, n.author, n.tags.join(' ')].join(' '), MV.q);
  });
  var rank = function(n) { var d = dueInfo(n.due); return d && d.days >= 0 && d.days <= 14 ? d.days : 99; };
  return l.sort(function(a, b) {
    if (MV.f.due) { var x = dueInfo(a.due), y = dueInfo(b.due); return (x.days < 0) - (y.days < 0) || x.days - y.days; }
    return b.pinned - a.pinned || rank(a) - rank(b) || (b.created || b.date).localeCompare(a.created || a.date);
  });
}

RENDER.memo = function() {
  var all = notes().filter(function(n) { return !n.done && !n.parent; }), cnt = {}, tags;
  all.forEach(function(n) { n.tags.forEach(function(t) { cnt[t] = (cnt[t] || 0) + 1; }); });
  tags = Object.keys(cnt).filter(function(t) { return t !== WANT_TAG; }).sort(function(a, b) { return pinRank(a) - pinRank(b) || cnt[b] - cnt[a]; }).slice(0, 14);
  if (MV.tag && !hasTag(tags, MV.tag)) tags.unshift(MV.tag);
  $('main').innerHTML = '<div class="row mfilter"><input type="search" class="grow" placeholder="メモを検索" value="' + esc(MV.q) + '" data-input="memoQ" aria-label="メモを検索">' + [['want', 'heart', WANT_TAG], ['due', 'clock', '期限あり'], ['done', 'check', '完了']].map(function(t) { return '<button type="button" class="fbtn f-' + t[0] + (MV.f[t[0]] ? ' on' : '') + '" data-act="noteSeg" data-v="' + t[0] + '" aria-pressed="' + MV.f[t[0]] + '" aria-label="' + t[2] + '" title="' + t[2] + '">' + icon(t[1]) + '<small>' + t[2] + '</small></button>'; }).join('') + '</div>' +
    tagStrip('<button type="button" class="chip ' + (MV.pin ? 'on' : '') + '" data-act="notePinF">' + icon('pin') + 'ピン留め</button><button type="button" class="chip ' + (MV.both ? 'on' : '') + '" data-act="noteBoth">両想い<small>' + all.filter(function(n) { return n.mutual; }).length + '</small></button>' + tags.map(function(t) { return '<button type="button" class="chip ' + (MV.tag && sameTag(MV.tag, t) ? 'on' : '') + '" data-act="tag" data-tag="#' + esc(t) + '">#' + esc(t) + '<small>' + (cnt[t] || 0) + '</small></button>'; }).join('')) + '<div id="memoList"></div>';
  RENDER.memoList();
  tagEdges($('main'));
};
RENDER.memoList = function() {
  var l = filteredNotes(), rep = repliesByParent();
  $('memoList').innerHTML = (l.length ? '<div class="tl">' + l.slice(0, MV.shown).map(function(n) { return postHtml(n, rep[n.id] || []); }).join('') + '</div>' : '<div class="empty">' + (MV.f.done ? '「完了」「叶った」にしたメモがここに並びます' : MV.f.want && !MV.f.due ? 'ハートを押すと「気になる」になり、ここに並びます' : '当てはまるメモがありません') + '</div>') + (l.length > MV.shown ? '<button type="button" class="btn more" data-act="memoMore">もっと見る（残り ' + (l.length - MV.shown) + '）</button>' : '');
  watchPhotos($('memoList'));
};
// 返信: 親の ID ごとに古い順
function repliesByParent() {
  var out = {};
  notes().forEach(function(n) { if (n.parent) (out[n.parent] = out[n.parent] || []).push(n); });
  Object.keys(out).forEach(function(k) { out[k].sort(function(a, b) { return a.created.localeCompare(b.created); }); });
  return out;
}
function authorNo(name) { var i = names().indexOf(name); return i >= 0 ? i + 1 : 0; }
function ava(name) { var n = authorNo(name), p = n ? person(n) : null; return avaOf(n, p ? p.mark : String(name || '・').slice(0, 1), p ? p.img : ''); }
function avaOf(n, mark, img) { return img ? '<span class="pava a' + n + ' pimg" aria-hidden="true"><img src="' + esc(img) + '" alt=""></span>' : '<span class="pava a' + n + (mark.length > 1 ? ' m2' : '') + '" aria-hidden="true">' + esc(mark) + '</span>'; }
// 表示用の本文: #タグ は右にまとめて出すので、行末とタグだけの行の #タグ は消し、文中のものは # を外して言葉として残す
function viewText(text) {
  var tail = new RegExp('(^|[\\s\\u3000]+)(?:[#＃][' + TAG_CHARS + ']{1,30}[\\s\\u3000]*)+$'), mid = new RegExp('(^|[\\s\\u3000、。,.!?！？()（）「」『』【】])[#＃]([' + TAG_CHARS + ']{1,30})', 'g'), out = [];
  String(text || '').split('\n').forEach(function(l) {
    var t = l.replace(tail, '');
    if (l.trim() && !t.trim()) return;
    out.push(t.replace(mid, '$1$2'));
  });
  return out.join('\n').replace(/\s+$/, '');
}
// 投稿日時: 月/日 時:分（今年でなければ年も。時刻のない昔の行は日付だけ）
function postWhen(s, now) {
  var d = toDate(s);
  now = now || new Date();
  if (!d) return '';
  return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '/') + (d.getMonth() + 1) + '/' + d.getDate() + (/\d:\d/.test(s) ? ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) : '');
}
// 本文で場所を指定していない写真を、本文の下に最大 4 枚
function postPhotos(n) {
  var p = photosOf(n.x), placed = placedPhotos(n.text, p.length), rest = p.map(function(_, i) { return i; }).filter(function(i) { return placed.indexOf(i) < 0; });
  return rest.length ? '<div class="pphotos n' + Math.min(rest.length, 4) + '">' + rest.slice(0, 4).map(function(i, k) { return '<div data-act="lightbox" data-i="' + i + '">' + photoTag(p[i], 'thumb') + (k === 3 && rest.length > 4 ? '<span class="pmore">+' + (rest.length - 4) + '</span>' : '') + '</div>'; }).join('') + '</div>' : '';
}
function postHtml(n, replies) {
  var me = store.st.server.me, k = esc(n.key), d = dueInfo(n.due), mine = me && isLiked(n.x['like' + me.n]), other = me && isLiked(n.x['like' + (3 - me.n)]), url = safeUrl(n.url), open = MV.open[n.key], thread = MV.thread[n.key];
  var who = n.mutual ? '両想い' : other && !mine ? dispNames()[2 - me.n] + 'が気になる' : mine ? '気になる' : '';
  var tags = n.tags.filter(function(t) { return t !== WANT_TAG; }), shown = viewText(n.text); // タグはいつも右に小さく
  return '<article class="post' + (n.done ? ' is-done' : '') + (n.pinned ? ' is-pin' : '') + '" data-type="' + n.type + '" data-id="' + esc(n.id) + '">' + ava(n.author) + '<div class="pmain">' +
    '<div class="phead"><b>' + esc(dispName(n.author)) + '</b><span class="muted">' + esc(postWhen(n.created || n.date)) + '</span>' + (n.pinned ? '<span class="ppinned">' + icon('pin') + 'ピン留め</span>' : '') + (n.done ? '<span class="pill okp">' + (n.want ? '叶った' : '完了') + '</span>' : '') + (n._pending ? '<span class="muted">未送信</span>' : '') + '</div>' + (d && !n.done ? '<div class="pdue">' + dueBadge(d) + '</div>' : '') +
    (shown ? '<div class="ptext">' + richText(shown, photosOf(n.x), 'thumb') + '</div>' : '') + postPhotos(n) +
    (url && String(n.text).indexOf(url) < 0 ? '<a class="plink ell" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"><b>' + esc(domainOf(url)) + '</b> <span class="muted">' + esc(url.replace(/^https?:\/\/(www\.)?[^\/]+/, '')) + '</span></a>' : '') +
    '<div class="pacts"><button type="button" class="pact" data-act="noteThread" data-key="' + k + '" aria-label="返信">' + icon('reply') + '<span>' + (replies.length || '') + '</span></button>' +
    '<button type="button" class="pact ppin' + (n.pinned ? ' on' : '') + '" data-act="notePin" data-key="' + k + '" aria-pressed="' + n.pinned + '" aria-label="' + (n.pinned ? 'ピンを外す' : 'ピン留め（上に固定）') + '">' + icon('pin') + '</button>' +
    '<button type="button" class="pact pedit' + (open ? ' on' : '') + '" data-act="noteOpen" data-key="' + k + '" aria-label="編集・ほかの操作" aria-expanded="' + !!open + '">' + icon('edit') + '</button>' +
    '<button type="button" class="pact want ' + (n.mutual ? 'both' : mine ? 'mine' : other ? 'theirs' : '') + '" data-act="want" data-key="' + k + '" aria-pressed="' + !!mine + '" aria-label="気になる">' + icon('heart') + '<span>' + esc(who) + '</span></button>' +
    (tags.length ? '<span class="ptags ell">' + tagButtons(tags) + '</span>' : '') + '</div>' +
    (open ? '<div class="row acts"><button type="button" class="btn small" data-act="noteEdit" data-key="' + k + '">編集</button><button type="button" class="btn small" data-act="noteLog" data-key="' + k + '">ログに書く</button><button type="button" class="btn small" data-act="noteDone" data-key="' + k + '">' + (n.done ? '未完了に戻す' : n.want ? '叶った' : '完了にする') + '</button>' + (d ? '<span class="muted">期限 ' + esc(d.label) + '</span>' : '') + '<button type="button" class="icon-btn aclose" data-act="noteOpen" data-key="' + k + '" aria-label="閉じる">' + icon('close') + '</button></div>' : '') +
    (thread ? '<div class="replies">' + replies.map(replyHtml).join('') + (thread === 'view' ? '<button type="button" class="sadd ragain" data-act="replyOpen" data-key="' + k + '">' + icon('reply') + '返信する</button>' : thread ? '<form class="rbox" data-submit="reply" data-key="' + k + '"><textarea name="text" rows="1" placeholder="返信する" aria-label="返信" data-input="replyGrow"></textarea><button type="submit" class="btn small primary">返信</button></form>' : '') + '</div>' : '') +
    '</div></article>';
}
function replyHtml(r) {
  var own = !store.st.server.me || r.author === myName();
  return '<div class="reply">' + ava(r.author) + '<div class="grow"><div class="phead"><b>' + esc(dispName(r.author)) + '</b><span class="muted">' + esc(postWhen(r.created)) + '</span>' + (r._pending ? '<span class="muted">未送信</span>' : '') + (own ? '<button type="button" class="rdel" data-act="replyDel" data-id="' + esc(r.id) + '" aria-label="返信を消す">' + icon('close') + '</button>' : '') + '</div><div class="ptext">' + richText(r.text, [], 'thumb') + '</div></div></div>';
}
ACT.noteThread = function(el) {
  var k = el.dataset.key, box;
  MV.thread[k] = MV.thread[k] ? false : 'box';
  RENDER.memoList();
  box = MV.thread[k] && [].filter.call(document.querySelectorAll('.rbox'), function(f) { return f.dataset.key === k; })[0];
  if (box) box.elements.text.focus();
};
INPUT.replyGrow = function(el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; };
// 返信もメモの行として保存する（返信先 = 親の ID）。返信は一覧には出さない
SUBMIT.reply = function(f) {
  var n = noteByKey(f.dataset.key), t = f.elements.text.value.trim();
  if (!n || !t) return;
  store.add('memo', { content: t, parent: n.id, author: myName() || names()[0], createdAt: nowStamp() });
  MV.thread[n.key] = 'view'; // 送ったら欄は閉じる
};
ACT.replyOpen = function(el) { var k = el.dataset.key; MV.thread[k] = 'box'; RENDER.memoList(); var box = [].filter.call(document.querySelectorAll('.rbox'), function(f) { return f.dataset.key === k; })[0]; if (box) box.elements.text.focus(); };
ACT.replyDel = function(el) { trashItem('memo', el.dataset.id, '返信'); };
ACT.noteOpen = function(el) { var k = el.dataset.key; MV.open[k] = !MV.open[k]; RENDER.memoList(); };
// 自分の「気になる」だけを付け外しする。相手の分には触れない
ACT.want = function(el) {
  var me = store.st.server.me, n = noteByKey(el.dataset.key);
  if (!me) { toast('一度接続すると押せるようになります'); return; }
  var on = !isLiked(n.x['like' + me.n]), other = isLiked(n.x['like' + (3 - me.n)]);
  store.patch(n.type, n.id, wantPatch(n, me.n, on));
  toast(on ? (other ? '両想いになりました' : '気になるに入れました') : '気になるを外しました');
};
ACT.noteSeg = function(el) { var k = el.dataset.v; MV.f[k] = !MV.f[k]; MV.shown = 40; RENDER.memo(); };
ACT.notePinF = function() { MV.pin = !MV.pin; RENDER.memo(); };
ACT.noteBoth = function() { MV.both = !MV.both; RENDER.memo(); };
// 完了（気になるものは「叶った」）。完了にしたものは一覧から外れ、「完了」で見られる
function setNoteDone(n, on) { store.patch(n.type, n.id, n.type === 'memo' ? { state: on ? '完了' : '' } : { status: on ? '訪問済' : '気になる' }); }
ACT.noteDone = function(el) { MV.open[el.dataset.key] = false; var n = noteByKey(el.dataset.key), on = !n.done; setNoteDone(n, on); toast(on ? (n.want ? '「叶った」にしました' : '完了にしました') : '未完了に戻しました', function() { setNoteDone(n, !on); }); };
ACT.notePin = function(el) { var n = noteByKey(el.dataset.key); store.patch(n.type, n.id, { pinned: n.pinned ? '' : 'true' }); toast(n.pinned ? 'ピンを外しました' : 'いちばん上に固定しました'); };
// 「済み」になるのは、ログを保存できたとき（途中でやめても状態が変わらない）
ACT.noteLog = function(el) {
  MV.open[el.dataset.key] = false; RENDER.memoList();
  var n = noteByKey(el.dataset.key), c = n.type === 'wish' && cats()[n.x.category] ? n.x.category : Object.keys(cats()).filter(function(k) { return hasTag(n.tags, k); })[0] || prefs().lastCat || 'グルメ';
  var lines = String(n.text || '').split('\n'), first = (lines[0] || '').replace(/#\S+/g, '').trim();
  openLogForm({ preset: { title: first.slice(0, 60) || domainOf(n.url), category: c, subCategory: n.type === 'wish' ? n.x.subCategory || '' : '', memo: [lines.slice(first ? 1 : 0).join('\n').trim(), n.url].filter(Boolean).join('\n'), tagList: n.tags.filter(function(t) { return t !== WANT_TAG && t !== c; }) }, noteKey: n.want ? n.key : '' });
};
ACT.noteEdit = function(el) { MV.open[el.dataset.key] = false; RENDER.memoList(); noteForm(noteByKey(el.dataset.key)); };

// 投稿の画面（つぶやきの形。題名はなし）。n: 編集する投稿 / null なら追加（preset: text, title, body, url, tags, due, want, photos）
// タグは本文に #タグ と書く。# を押すと、使ったことのあるタグが下に並ぶ
var PF = null; // {n, drafts: 今回足した写真, ids: 送信済みの写真, removed}
function noteForm(n, preset) {
  preset = preset || {};
  var x = n && n.x, me = store.st.server.me, other = me ? dispNames()[2 - me.n] : '', mine = n ? me && isLiked(n.x['like' + me.n]) : !!preset.want;
  var text = n ? n.text : preset.text !== undefined ? preset.text : postText(preset.title, preset.body);
  // タグ列だけにあるタグは本文の末尾に書き出す（以後は本文で付け外しする）
  var inText = extractTags(text).map(function(t) { return t.slice(1); }), extra = (n ? n.tags : preset.tags || []).filter(function(t) { return t !== WANT_TAG && !hasTag(inText, t); });
  if (extra.length) text = text + (text ? '\n' : '') + extra.map(function(t) { return '#' + t; }).join(' ');
  PF = { n: n, drafts: (preset.photos || []).slice(), ids: n ? splitList(n.x.photoIds) : [], removed: [], saved: false };
  var v = { text: text, url: n ? n.url : preset.url || '', due: n ? n.due : preset.due || '', author: n ? n.author : myName() || names()[0] };
  var el = openForm({
    title: n ? '投稿を編集' : '追加', values: v, saveLabel: n ? '保存' : '記録する',
    tabs: n ? '' : 'memo',
    fields: [],
    extra: '<div class="pwrite"><textarea name="text" rows="5" data-input="postText" aria-label="本文" placeholder="いまどうしてる？ 気になるものは？（# でタグ）">' + esc(v.text) + '</textarea><div id="hashSug" class="hashsug" role="listbox" hidden></div></div>' + pinChips() +
      '<div class="ptools"><label class="tool want' + (mine ? ' on' : '') + '" title="気になる"><input type="checkbox" name="want" data-change="pfWant"' + (mine ? ' checked' : '') + (me ? '' : ' disabled') + '>' + icon('heart') + '<span>気になる</span></label>' +
      '<button type="button" class="tool" data-act="hashKey" title="タグ">' + icon('hash') + '<span>タグ</span></button><label class="tool" title="写真">' + icon('camera') + '<span>写真</span><input type="file" accept="image/*" multiple data-change="pfFile" aria-label="写真を選ぶ"></label>' +
      '<button type="button" class="tool" data-act="notePaste" title="貼り付け">' + icon('edit') + '<span>貼り付け</span></button><button type="button" class="tool tmore' + (v.url || v.due ? ' has' : '') + '" data-act="pfMore" aria-expanded="false" title="URL・期限・投稿者">' + icon('more') + '<span>詳細</span></button></div>' +
      (other ? '<p class="muted pwho">' + esc(n && isLiked(n.x['like' + (3 - me.n)]) ? other + 'も気になる（押すと両想い）' : '') + '</p>' : '') +
      '<div class="fphotos" id="pfPhotos"></div>' +
      '<div class="pextra" id="pfMore" hidden><label><span>URL</span><input name="url" value="' + esc(v.url) + '" placeholder="https://" inputmode="url"></label><div class="row"><button type="button" class="btn small" data-act="fetchMeta">URL のページ名を本文に入れる</button></div>' +
      '<label class="half"><span>期限（イベントの終了日など）</span><input type="date" name="due" value="' + esc(v.due) + '"></label><label class="half"><span>投稿者</span><select name="author">' + options(nameOpts(), v.author) + '</select></label></div>' +
      (v.url || v.due ? '<p class="muted pmeta" data-act="pfMore">' + esc([v.due ? '期限 ' + v.due : '', v.url ? domainOf(v.url) || v.url : ''].filter(Boolean).join('・')) + '</p>' : ''),
    onDelete: n ? function() { trashItem(n.type, n.id, 'メモ'); } : null,
    onSave: function(val) { return savePost(val, mine); }
  });
  el._onClose = function() { if (PF && !PF.saved) PF.drafts.forEach(photoDel); PF = null; };
  var ta = el.querySelector('[name=text]');
  drawPfPhotos(); drawPinChips(ta);
  if (!n) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
}
function savePost(val, mine) {
  var n = PF.n, me = store.st.server.me, type = n ? n.type : 'memo', x = n && n.x, text = val.text || '';
  var keep = PF.ids.filter(function(i) { return PF.removed.indexOf(i) < 0; });
  if (!text && !val.url && !keep.length && !PF.drafts.length) { toast('内容を入力してください'); return false; }
  var out = { title: '', url: val.url, due: val.due, author: val.author };
  out[type === 'memo' ? 'content' : 'memo'] = text;
  if (!n) { out.createdAt = nowStamp(); out.category = ''; }
  var want = val.want === 'on', other = n && me && isLiked(n.x['like' + (3 - me.n)]);
  // タグは本文の #タグ ＋「気になる」。本文から消した分類は「!名前」で隠す
  var chosen = extractTags(text).map(function(t) { return cleanTag(t.slice(1)); });
  if (want || other || (n && n.want && !mine && !isLiked(n.x.like1) && !isLiked(n.x.like2))) chosen.push(WANT_TAG);
  out.tags = tagsValue(type, Object.assign({}, x || {}, out), chosen);
  if (me && (!n || want !== !!mine)) out['like' + me.n] = want ? 'true' : '';
  if (n && PF.removed.length) out.photoIds = keep.join(',');
  var id = n ? n.id : store.newId('memo');
  if (n) saveEdited(type, x, out); else store.add('memo', out, id);
  PF.saved = true;
  var drafts = PF.drafts.slice(), gone = PF.removed.slice();
  if (drafts.length) attachPhotos(drafts, id).then(function() { renderSoon(); return store.flush(); }).then(uploadPhotos);
  if (gone.length) store.raw('trashPhotos', { ids: gone });
  toast('保存しました');
}
function drawPfPhotos() {
  var box = $('pfPhotos');
  if (!box || !PF) return;
  var l = PF.ids.filter(function(i) { return PF.removed.indexOf(i) < 0; }).map(function(i) { return ['ids', i]; }).concat(PF.drafts.map(function(i) { return ['drafts', i]; }));
  box.innerHTML = l.map(function(f) { return '<div>' + photoTag({ id: f[1] }, 'thumb') + (f[0] === 'drafts' ? '<button type="button" class="e" data-act="phEdit" data-id="' + esc(f[1]) + '" aria-label="写真を編集">' + icon('edit') + '</button>' : '') + '<button type="button" class="x" data-act="pfDel" data-kind="' + f[0] + '" data-key="' + esc(f[1]) + '" aria-label="写真を外す">' + icon('close') + '</button></div>'; }).join('');
  box.hidden = !l.length;
  watchPhotos(box);
}
INPUT.pfFile = function(el) {
  var files = [].slice.call(el.files || []), me = PF;
  el.value = '';
  files.reduce(function(p, f) { return p.then(function() { return preparePhoto(f); }).then(function(r) { if (PF !== me) { photoDel(r.id); return; } me.drafts.push(r.id); drawPfPhotos(); }, function() { toast('読み込めない写真がありました'); }); }, Promise.resolve());
};
ACT.pfDel = function(el) {
  var k = el.dataset.key;
  if (el.dataset.kind === 'drafts') { PF.drafts = PF.drafts.filter(function(i) { return i !== k; }); photoDel(k); } else PF.removed.push(k);
  drawPfPhotos();
};

// ---- # を押すとタグの一覧が下に並ぶ（打った文字で絞り込む） ----
var HASH_RE = /(^|[\s　、。,.!?！？()（）「」『』【】])[#＃]([^\s　#＃]{0,30})$/;
function hashToken(ta) { var m = HASH_RE.exec(ta.value.slice(0, ta.selectionStart)); return m ? { q: m[2], at: ta.selectionStart - m[2].length - 1 } : null; }
function hashCandidates(q, used) {
  var st = tagStats(), n = {}, l = [];
  st.forEach(function(s) { n[s.tag.toLowerCase()] = s.n; });
  tagPins().map(function(t) { return { tag: t, n: n[t.toLowerCase()] || 0 }; }).concat(st).forEach(function(s) { if (s.tag !== WANT_TAG && !hasTag(used, s.tag) && !l.some(function(x) { return sameTag(x.tag, s.tag); }) && (!q || s.tag.toLowerCase().indexOf(q.toLowerCase()) >= 0)) l.push(s); });
  return l.slice(0, 40);
}
function hashBox(ta) { var w = ta.closest && ta.closest('.pwrite'); return w ? w.querySelector('.hashsug') : $('hashSug'); }
function hashArea(el) { var f = el.closest('form'); return f ? f.querySelector('.pwrite textarea') : null; }
function drawHashSug(ta) {
  var box = hashBox(ta), t = hashToken(ta);
  if (!box) return;
  if (!t) { box.hidden = true; drawPinChips(ta); return; }
  var used = extractTags(ta.value).map(function(x) { return x.slice(1); }).filter(function(x) { return !t.q || !sameTag(x, t.q); }), l = hashCandidates(t.q, used);
  box.innerHTML = (t.q && !l.some(function(s) { return sameTag(s.tag, t.q); }) ? '<button type="button" class="hopt new" role="option" data-act="hashPick" data-tag="' + esc(cleanTag(t.q)) + '">#' + esc(cleanTag(t.q)) + '<small>新しく作る</small></button>' : '') + l.map(function(s) { var on = isPinned(s.tag); return '<div class="hrow2"><button type="button" class="hopt" role="option" data-act="hashPick" data-tag="' + esc(s.tag) + '">#' + esc(s.tag) + '<small>' + s.n + '</small></button><button type="button" class="hpin' + (on ? ' on' : '') + '" data-act="tagPin" data-tag="' + esc(s.tag) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'ピンを外す' : 'よく使うタグにピン留め') + '">' + icon('pin') + '</button></div>'; }).join('');
  box.hidden = !box.innerHTML;
  drawPinChips(ta);
}
// 本文の下に、ピン留めしたタグを並べる（押すと付く・付いていれば外す）
function pinChips() { var l = tagPins(); return '<div class="chips wrap tagpins"' + (l.length ? '' : ' hidden') + '>' + l.map(function(t) { return '<button type="button" class="chip" data-act="pinIns" data-tag="' + esc(t) + '">' + icon('pin') + '#' + esc(t) + '</button>'; }).join('') + '</div>'; }
function drawPinChips(ta) {
  var box = ta.form && ta.form.querySelector('.tagpins'), used = extractTags(ta.value).map(function(x) { return x.slice(1); });
  if (box) box.querySelectorAll('.chip').forEach(function(b) { var on = hasTag(used, b.dataset.tag); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
function setText(ta, v, pos) { ta.value = v; ta.focus(); ta.setSelectionRange(pos, pos); ta.dispatchEvent(new Event('input', { bubbles: true })); }
// 本文から #タグ を外す（前後の空白も 1 つにまとめる）
function dropHash(text, tag) {
  var low = tag.toLowerCase();
  return text.replace(new RegExp('(^|[\\s\\u3000])[#＃]([^\\s\\u3000#＃]+)', 'g'), function(m, a, t) { return cleanTag(t).toLowerCase() === low ? a + '\u0000' : m; }).replace(/[ \u3000]*\u0000[ \u3000]?/g, function(m) { return /^[ \u3000]/.test(m) && /[ \u3000]$/.test(m) ? ' ' : ''; }).replace(/[ \u3000]+$/gm, '');
}
ACT.pinIns = function(el) {
  var ta = hashArea(el); if (!ta) return;
  var t = el.dataset.tag, used = extractTags(ta.value).map(function(x) { return x.slice(1); });
  if (hasTag(used, t)) { var v = dropHash(ta.value, t); setText(ta, v, v.length); return; }
  var s = ta.selectionStart === undefined ? ta.value.length : ta.selectionStart, before = ta.value.slice(0, s), ins = (before && !/[\s　]$/.test(before) ? ' ' : '') + '#' + t + ' ';
  setText(ta, before + ins + ta.value.slice(s).replace(/^[ 　]/, ''), before.length + ins.length);
};
// よく使うタグ（ふたりで共有。設定 tagPins）
function tagPins() { var l = (store.st.server.settings || {}).tagPins; return Array.isArray(l) ? l.filter(Boolean) : []; }
function isPinned(t) { return hasTag(tagPins(), t); }
function pinRank(t) { var i = tagPins().findIndex(function(x) { return sameTag(x, t); }); return i < 0 ? 999 : i; }
ACT.tagPin = function(el) {
  var t = el.dataset.tag, l = tagPins(), on = !isPinned(t);
  l = on ? l.concat([t]).slice(-40) : l.filter(function(x) { return !sameTag(x, t); });
  store.st.server.settings.tagPins = l;
  store.raw('saveSettings', { key: 'tagPins', value: l });
  toast(on ? '#' + t + ' をよく使うタグにしました' : 'ピンを外しました');
  var ta = hashArea(el);
  if (ta) { var box = ta.form.querySelector('.tagpins'); if (box) box.outerHTML = pinChips(); drawHashSug(ta); }
};
INPUT.postText = function(el, e) { if (!e || !e.isComposing) drawHashSug(el); };
ACT.hashPick = function(el) {
  var ta = hashArea(el), t = ta && hashToken(ta);
  if (!t) return;
  var before = ta.value.slice(0, t.at), after = ta.value.slice(ta.selectionStart), ins = '#' + el.dataset.tag + ' ';
  setText(ta, before + ins + after.replace(/^[ 　]/, ''), before.length + ins.length);
};
ACT.hashKey = function(el) {
  var ta = hashArea(el);
  if (!ta) return;
  var s = ta.selectionStart, before = ta.value.slice(0, s), ins = (before && !/[\s　]$/.test(before) ? ' ' : '') + '#';
  setText(ta, before + ins + ta.value.slice(ta.selectionEnd), s + ins.length);
};
ACT.pfMore = function() { var m = $('pfMore'), b = topSheet().querySelector('[data-act=pfMore].tool'); m.hidden = !m.hidden; if (b) b.setAttribute('aria-expanded', String(!m.hidden)); var p = topSheet().querySelector('.pmeta'); if (p) p.hidden = !m.hidden; };
INPUT.pfWant = function(el) { el.closest('.tool').classList.toggle('on', el.checked); };
// コピーした内容を貼り付ける（iPhone は共有先になれないため）
ACT.notePaste = function(el) {
  var f = el.form;
  var put = function(t) {
    var m = String(t || '').match(/https?:\/\/\S+/), rest = String(t || '').replace(m ? m[0] : '', '').trim();
    if (m) f.elements.url.value = m[0];
    if (rest) f.elements.text.value = [f.elements.text.value, rest].filter(Boolean).join('\n');
    if (m && !rest) fillMeta(f, null, true);
  };
  if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(put).catch(function() { toast('入力欄を長押しして貼り付けてください'); });
  else toast('入力欄を長押しして貼り付けてください');
};

INPUT.memoQ = function(el) { MV.q = el.value.trim(); RENDER.memoList(); };
ACT.memoMore = function() { MV.shown += 40; RENDER.memoList(); };

// サーバー経由で題名を取る。待っている間に書き換えた欄は上書きしない
ACT.fetchMeta = function(el) { fillMeta(el.form, el, false); };
// quiet: 共有から開いたときの自動取得（失敗しても知らせない。題名が URL だけなら置き換える）
function fillMeta(f, el, quiet) {
  var url = safeUrl(f.elements.url.value), title = f.elements.title || f.elements.text, asText = !f.elements.title;
  if (!/^https:/i.test(url)) { if (!quiet) toast('https の URL を入力してください'); return Promise.resolve(); }
  if (el) el.disabled = true;
  var before = title.value, isUrl = /^\s*https?:\/\//.test(before);
  var ph = title.placeholder;
  if (quiet) title.placeholder = '題名を取得しています…';
  return callApi('fetchWebMetadata', { url: url }).then(function(r) {
    var body = f.elements.body || f.elements.note;
    if (asText) { if (r.title && title.value.indexOf(r.title) < 0) title.value = r.title + (title.value ? '\n' + title.value : ''); }
    else if (r.title && (!title.value || (isUrl && title.value === before))) title.value = r.title;
    if (!asText && r.description && body && !body.value) body.value = r.description;
    if (!r.title && !quiet) toast('題名が見つかりません');
  }).catch(function(e) { if (!quiet) toast(e.message); }).then(function() { if (el) el.disabled = false; title.placeholder = ph; });
}

// ============================================================
// Mod_Body : からだ（体調の記録・習慣のチェック・ご褒美）
// 体調と習慣の記録は自分の行だけを書く（ID は 日付＋人 で決まるので、2 台から付けても重ならない）
// ============================================================
var BV = { sub: 'today', date: null, range: 30, week: null, shown: 30 };

function bodyMe() { var me = store.st.server.me; return me ? String(me.n) : ''; }
function bodyOther() { var me = bodyMe(); return me ? String(3 - Number(me)) : ''; }
function whoName(w) { return w === 'both' ? 'ふたり' : dispNames()[Number(w) - 1] || ''; }
// 体調の項目の設定（人ごと）。記録する on と、相手に見せる share
function bodyCfg(who) {
  var c = (store.st.server.settings['body_' + who] || {}).items || {}, out = {};
  BODY_ITEMS.forEach(function(it) { var x = c[it[0]] || {}; out[it[0]] = { on: x.on !== false, share: x.share !== false }; });
  return out;
}
function bodyRow(key, who) { return store.get('body', bodyId(key, who)); }
// その日より前の、いちばん新しい値（入力欄に薄く出す）
function bodyLast(field, key, who) {
  var l = store.list('body').filter(function(r) { return r.who === who && String(r.date) < key && r[field] !== null && r[field] !== undefined && r[field] !== ''; });
  l.sort(function(a, b) { return String(b.date).localeCompare(String(a.date)); });
  return l[0] ? l[0][field] : '';
}
function habitIx() { return habitIndex(store.list('hlog'), store.list('body')); }

RENDER.body = function() {
  if (!BV.week) BV.week = weekStart(new Date());
  $('main').innerHTML = '<div class="seg">' + [['today', '記録'], ['graph', 'グラフ'], ['goals', '目標とご褒美']].map(function(t) { return '<button type="button" class="' + (BV.sub === t[0] ? 'on' : '') + '" data-act="bodySub" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '<button type="button" class="sadd bset" data-act="bodySet">' + icon('gear') + '設定</button></div><div id="bodyBox"></div>';
  $('bodyBox').innerHTML = BV.sub === 'today' ? bodyList() : BV.sub === 'graph' ? bodyGraph() : bodyGoals();
  rewardNotice();
  weatherRefresh();
};
ACT.bodySub = function(el) { BV.sub = el.dataset.v; RENDER.body(); };

// ---- 天気（地域を設定していれば、1 日の最初に開いたときなどに GAS が取りに行く） ----
var WX_CODE = [[0, '快晴'], [1, '晴れ'], [2, '晴れ時々くもり'], [3, 'くもり'], [48, '霧'], [57, '霧雨'], [65, '雨'], [67, '冷たい雨'], [77, '雪'], [82, 'にわか雨'], [86, 'にわか雪'], [99, '雷雨']];
function wxLabel(code) { if (code === null || code === undefined || code === '') return ''; for (var i = 0; i < WX_CODE.length; i++) if (Number(code) <= WX_CODE[i][0]) return WX_CODE[i][1]; return ''; }
function wxRow(key) { return store.get('weather', 'wx_' + key); }
// 天気・気温・気圧（前日との差）を 1 行に
function wxLine(key) {
  var w = wxRow(key);
  if (!w) return '';
  var prev = wxRow(calKey(calAdd(calDay(key), -1))), dp = prev && w.pmean !== null && prev.pmean !== null ? Math.round(w.pmean - prev.pmean) : null;
  return '<span class="wx">' + (w.code !== null && w.code !== '' ? wxIcon(w.code) : '') + esc([w.tmax !== null ? Math.round(w.tmax) + '°/' + Math.round(w.tmin) + '°' : '', w.pmean !== null ? Math.round(w.pmean) + 'hPa' : ''].filter(Boolean).join('　')) + (dp ? '<small class="' + (dp <= -5 ? 'down' : '') + '">' + (dp > 0 ? '+' : '') + dp + '</small>' : '') + '</span>';
}
var wxBusy = false;
function weatherRefresh() {
  var place = store.st.server.settings.weather, stamp = calKey(new Date()) + ':' + Math.floor(new Date().getHours() / 3);
  if (!place || wxBusy || (prefs().wxAt === stamp && wxRow(calKey(new Date()))) || !canCall()) return;
  wxBusy = true;
  callApi('getWeather', {}).then(function(r) { setPref('wxAt', stamp); if (r && r.saved) return store.pull(); }).catch(function(e) { console.warn('天気', e && e.message); }).then(function() { wxBusy = false; });
}

// ---- 記録の一覧（日ごと。新しい日が上） ----
function bodyList() {
  var me = bodyMe(), today = calKey(new Date()), days = {};
  store.list('body').forEach(function(r) { days[String(r.date).slice(0, 10)] = 1; });
  store.list('hlog').forEach(function(r) { if (r.done === 'true' || (r.value !== null && r.value !== '')) days[String(r.date).slice(0, 10)] = 1; });
  days[today] = 1;
  var keys = Object.keys(days).filter(function(k) { return k <= today; }).sort().reverse(), shown = keys.slice(0, BV.shown || 30);
  return (me ? '' : '<p class="empty">接続すると、体調と習慣を記録できます</p>') + moodCalendar() + habitWeek7() +
    '<div class="section"><h3>ご褒美</h3><button type="button" class="sadd" data-act="bodySub" data-v="goals">すべて' + icon('right') + '</button></div>' + rewardList(2) +
    '<div class="section"><h3>日々の記録</h3><span class="muted">記録ボタンから</span></div><div class="dlist">' + shown.map(dayHtml).join('') + '</div>' +
    (keys.length > shown.length ? '<button type="button" class="btn more" data-act="bodyMore">もっと見る（残り ' + (keys.length - shown.length) + ' 日）</button>' : '');
}
// ---- 気分のカレンダー（月ごと。日には調子と天気。押すとその日の記録） ----
function moodCalendar() {
  var m = BV.cal || new Date(new Date().getFullYear(), new Date().getMonth(), 1), y = m.getFullYear(), mo = m.getMonth(), first = new Date(y, mo, 1), days = new Date(y, mo + 1, 0).getDate(), today = calKey(new Date());
  var whos = [bodyMe() || '1', bodyOther() || '2'].filter(function(w) { return bodyCfg(w).cond.on && (w === bodyMe() || bodyCfg(w).cond.share); }), lead = (first.getDay() + 6) % 7, cells = '';
  for (var i = 0; i < lead; i++) cells += '<span class="cc blank"></span>';
  for (var d = 1; d <= days; d++) {
    var dt = new Date(y, mo, d), k = calKey(dt), fut = k > today, w = wxRow(k), dc = dt.getDay() === 0 || holidayName(dt) ? ' sun' : dt.getDay() === 6 ? ' sat' : '';
    var marks = whos.map(function(p) { var r = bodyRow(k, p), v = r && r.mood ? Number(r.mood) : 0; return '<i class="md md' + v + ' p' + p + '">' + (v || '') + '</i>'; }).join('');
    cells += (fut ? '<span class="cc fut' : '<button type="button" class="cc' + (k === today ? ' now' : '')) + dc + '"' + (fut ? '' : ' data-act="bodyOpen" data-date="' + k + '" aria-label="' + (mo + 1) + '月' + d + '日の記録"') + '><b>' + d + '</b>' + (w && w.code !== null && w.code !== '' ? '<em>' + wxIcon(w.code) + '</em>' : '') + '<span class="mds">' + (fut ? '' : marks) + '</span>' + (fut ? '</span>' : '</button>');
  }
  var next = new Date(y, mo + 1, 1) > new Date();
  return '<div class="section"><h3>気分のカレンダー</h3><span class="row"><button type="button" class="icon-btn sm" data-act="calMove" data-v="-1" aria-label="前の月">' + icon('left') + '</button><span class="muted">' + y + '年' + (mo + 1) + '月</span><button type="button" class="icon-btn sm" data-act="calMove" data-v="1" aria-label="次の月"' + (next ? ' disabled' : '') + '>' + icon('right') + '</button></span></div>' +
    '<div class="cal"><div class="cwk">' + ['月', '火', '水', '木', '金', '土', '日'].map(function(t, i) { return '<span class="' + (i === 5 ? 'sat' : i === 6 ? 'sun' : '') + '">' + t + '</span>'; }).join('') + '</div><div class="cgrid">' + cells + '</div>' +
    '<div class="clegend muted"><span>' + esc(whos.map(function(p, i) { return (whos.length > 1 ? (i ? '右の丸' : '左の丸') : '丸') + '：' + whoName(p); }).join('　')) + '</span><span>数字は調子（1 よくない〜5 とてもよい）・右上は天気</span></div></div>';
}
ACT.calMove = function(el) { var m = BV.cal || new Date(new Date().getFullYear(), new Date().getMonth(), 1), n = new Date(m.getFullYear(), m.getMonth() + Number(el.dataset.v), 1); if (n <= new Date()) BV.cal = n; RENDER.body(); };
ACT.bodyMore = function() { BV.shown = (BV.shown || 30) + 30; RENDER.body(); };
// その人のその日の値を短く（相手は見せている項目だけ）
function bodyParts(r, who) {
  var c = bodyCfg(who), p = [];
  if (!r) return p;
  if (c.weight.on && r.weight) p.push(r.weight + 'kg');
  if (c.bp.on && r.bpHigh) p.push(r.bpHigh + '/' + (r.bpLow || '-') + (r.pulse ? '・脈' + r.pulse : ''));
  if (c.temp.on && r.temp) p.push(r.temp + '℃');
  if (c.period.on && r.period) p.push('生理');
  if (c.cond.on && r.sleep) p.push('睡眠' + r.sleep + 'h');
  if (c.cond.on && r.mood) p.push('調子' + r.mood);
  return p;
}
function dayHtml(key) {
  var d = calDay(key), ix = habitIx(), isToday = key === calKey(new Date()), whos = [bodyMe() || '1', bodyOther() || '2'];
  var lines = whos.map(function(w) {
    var r = bodyRow(key, w), parts = bodyParts(r, w), done = habitsOn(key).filter(function(h) { return (h.owner === w || h.owner === 'both') && habitDone(h, key, w, ix); }).map(function(h) { return h.name; });
    if (!parts.length && !done.length && !(r && r.note)) return '';
    return '<div class="dperson">' + ava(names()[Number(w) - 1]) + '<div class="grow"><div class="dvals">' + esc(parts.join('・')) + (done.length ? '<span class="dhab">' + done.map(function(n) { return '<i>' + icon('check') + esc(n) + '</i>'; }).join('') + '</span>' : '') + '</div>' + (r && r.note && bodyCfg(w).cond.on ? '<div class="muted dnote">' + esc(r.note) + '</div>' : '') + '</div></div>';
  }).join('');
  return '<article class="day tap" data-act="bodyOpen" data-date="' + key + '"><div class="dhead"><b>' + (d.getMonth() + 1) + '/' + d.getDate() + '<small>（' + '日月火水木金土'[d.getDay()] + '）</small></b>' + (isToday ? '<span class="dtoday">きょう</span>' : '') + wxLine(key) + '</div>' + (lines || '<p class="muted dempty">' + (isToday ? 'まだ記録がありません。記録ボタンから付けられます' : '記録なし') + '</p>') + '</article>';
}
ACT.bodyOpen = function(el) { bodyRecord(el.dataset.date); };

// ---- 今週の習慣（7 日の表。自分の分は押して付け外しできる） ----
function habitWeek7() {
  var w0 = BV.week, me = bodyMe(), ix = habitIx(), today = calKey(new Date()), days = [0, 1, 2, 3, 4, 5, 6].map(function(i) { return calAdd(w0, i); });
  var l = store.list('habit').filter(function(h) { return days.some(function(d) { return habitActive(h, calKey(d)); }); });
  var head = '<div class="section"><h3>習慣</h3><span class="row"><button type="button" class="icon-btn sm" data-act="weekMove" data-v="-7" aria-label="前の週">' + icon('left') + '</button><span class="muted">' + (days[0].getMonth() + 1) + '/' + days[0].getDate() + '〜' + (days[6].getMonth() + 1) + '/' + days[6].getDate() + '</span><button type="button" class="icon-btn sm" data-act="weekMove" data-v="7" aria-label="次の週"' + (calKey(days[6]) >= today ? ' disabled' : '') + '>' + icon('right') + '</button><button type="button" class="sadd" data-act="habitAdd">' + icon('plus') + '追加</button></span></div>';
  if (!l.length) return head + '<p class="muted gempty">運動・自炊・早寝など、続けたいことを「追加」から書いてください</p>';
  return head + '<div class="wgrid"><div class="wrow whead"><span></span>' + days.map(function(d) { var k = calKey(d); return '<span class="' + (k === today ? 'now' : '') + (d.getDay() === 0 ? ' sun' : d.getDay() === 6 ? ' sat' : '') + '">' + '日月火水木金土'[d.getDay()] + '<small>' + d.getDate() + '</small></span>'; }).join('') + '<span>連続</span></div>' +
    l.map(function(h) {
      var who = h.owner === 'both' ? 'both' : h.owner, mine = h.owner === me || h.owner === 'both', st = habitStreak(h, who, new Date(), ix);
      return '<div class="wrow"><span class="wname tap ell" data-act="habitEdit" data-id="' + esc(h.id) + '">' + esc(h.name) + (h.owner !== me && h.owner !== 'both' ? '<small>' + esc(whoName(h.owner)) + '</small>' : '') + '</span>' + days.map(function(d) {
        var k = calKey(d), on = habitActive(h, k), sch = habitScheduled(h, d), done = on && habitDone(h, k, who, ix), fut = k > today;
        var cls = 'wc' + (done ? ' on' : '') + (!on || fut ? ' off' : !sch ? ' rest' : '');
        return mine && on && !fut && h.kind !== 'num' && !h.link ? '<button type="button" class="' + cls + '" data-act="habitCheck" data-id="' + esc(h.id) + '" data-date="' + k + '" aria-pressed="' + done + '" aria-label="' + esc(h.name) + ' ' + (d.getMonth() + 1) + '/' + d.getDate() + '"><i></i></button>'
          : '<span class="' + cls + '"><i></i></span>';
      }).join('') + '<span class="wst' + (st ? '' : ' zero') + '"><b>' + st + '</b>' + (h.freq === 'week' ? '週' : '日') + '</span></div>';
    }).join('') + '</div>';
}
ACT.weekMove = function(el) { var n = calAdd(BV.week, Number(el.dataset.v)); if (calKey(n) <= calKey(new Date())) BV.week = n; RENDER.body(); };

// ---- 記録の画面（記録ボタン・日付を押したとき）。保存したときに、変えた項目だけを送る ----
function bodyRecord(key) {
  var me = bodyMe();
  if (!me) { toast('一度接続すると記録できます'); return; }
  key = key || calKey(new Date());
  if (key > calKey(new Date())) key = calKey(new Date());
  var d = calDay(key), isToday = key === calKey(new Date());
  openSheet('体調・習慣を記録', '<form class="form brec" data-submit="bodyRec" id="bodyRecForm" data-date="' + key + '"><div class="bday"><button type="button" class="icon-btn" data-act="bodyDay" data-v="-1" aria-label="前の日">' + icon('left') + '</button><b>' + (d.getMonth() + 1) + '/' + d.getDate() + '（' + '日月火水木金土'[d.getDay()] + '）' + (isToday ? '<small>きょう</small>' : '') + '</b><button type="button" class="icon-btn" data-act="bodyDay" data-v="1" aria-label="次の日"' + (isToday ? ' disabled' : '') + '>' + icon('right') + '</button>' + wxLine(key) + '</div>' +
    bodyForm(key, me) + '<div class="lbl">習慣</div>' + habitToday(key) + '<div class="form-foot stick"><button type="button" class="btn" data-act="closeSheet">閉じる</button><button type="submit" class="btn primary">記録する</button></div></form>', { form: 'bodyRecForm', save: '記録', tabs: 'body' });
}
ACT.bodyDay = function(el) {
  var f = $('bodyRecForm'), k = calKey(calAdd(calDay(f.dataset.date), Number(el.dataset.v)));
  closeSheet(); bodyRecord(k);
};
function bodyNum(f, key, me, r, unit, step, label) {
  var v = r && r[f] !== null && r[f] !== undefined ? r[f] : '', last = bodyLast(f, key, me);
  return '<label class="bnum"><span>' + label + '</span><span class="bin"><input type="number" name="' + f + '" inputmode="decimal" step="' + step + '" min="0" max="400" value="' + esc(v) + '" placeholder="' + esc(last) + '" aria-label="' + label + '"><small>' + unit + '</small></span></label>';
}
function bodyForm(key, me) {
  var c = bodyCfg(me), r = bodyRow(key, me), h = '';
  if (c.weight.on) h += bodyNum('weight', key, me, r, 'kg', '0.1', '体重');
  if (c.bp.on) h += bodyNum('bpHigh', key, me, r, '', '1', '血圧 上') + bodyNum('bpLow', key, me, r, '', '1', '下') + bodyNum('pulse', key, me, r, '/分', '1', '脈拍');
  if (c.temp.on) h += bodyNum('temp', key, me, r, '℃', '0.01', '基礎体温');
  if (c.cond.on) h += bodyNum('sleep', key, me, r, '時間', '0.5', '睡眠');
  var mood = r && r.mood ? Number(r.mood) : 0, per = r && r.period;
  var extra = (c.cond.on ? '<div class="bmood"><span>調子</span><input type="hidden" name="mood" value="' + (mood || '') + '"><span class="dots">' + [1, 2, 3, 4, 5].map(function(n) { return '<button type="button" class="' + (n === mood ? 'on' : '') + '" data-act="bodyMood" data-v="' + n + '" aria-pressed="' + (n === mood) + '">' + n + '</button>'; }).join('') + '</span></div>' : '') +
    (c.period.on ? '<label class="chip bper' + (per ? ' on' : '') + '"><input type="checkbox" name="period" data-change="bodyPeriod"' + (per ? ' checked' : '') + '>生理</label>' : '') +
    (c.cond.on ? '<input class="bnote" name="note" value="' + esc(r && r.note || '') + '" placeholder="ひとこと（任意）" aria-label="ひとこと">' : '');
  return h || extra ? '<div class="bform"><div class="bgrid">' + h + '</div>' + extra + '</div>' : '<p class="muted">記録する項目がありません。右上の「設定」から選べます</p>';
}
ACT.bodyMood = function(el) {
  var box = el.closest('.bmood'), inp = box.querySelector('[name=mood]'), v = el.dataset.v, off = inp.value === v;
  inp.value = off ? '' : v;
  box.querySelectorAll('.dots button').forEach(function(b) { var on = !off && b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
};
INPUT.bodyPeriod = function(el) { el.closest('.bper').classList.toggle('on', el.checked); };
// 変えた項目だけを送る。その日の行がなければ作る
function bodySave(set, key) {
  var me = bodyMe(), id = bodyId(key, me);
  if (!me || !Object.keys(set).length) return;
  if (store.get('body', id)) store.patch('body', id, set);
  else store.add('body', Object.assign({ date: key, who: me, author: myName() }, set), id);
}
SUBMIT.bodyRec = function(f) {
  var key = f.dataset.date, me = bodyMe(), r = bodyRow(key, me) || {}, set = {}, bad = '';
  ['weight', 'bpHigh', 'bpLow', 'pulse', 'temp', 'sleep', 'mood'].forEach(function(k) {
    if (!f.elements[k]) return;
    var s = String(f.elements[k].value).trim(), v = s === '' ? null : Number(s);
    if (v !== null && (isNaN(v) || v < 0 || v > 400)) bad = k;
    var cur = r[k] === undefined || r[k] === '' ? null : r[k];
    if (String(cur === null ? '' : cur) !== String(v === null ? '' : v)) set[k] = v;
  });
  if (bad) { toast('数字を確かめてください'); return; }
  if (f.elements.note && String(f.elements.note.value).trim() !== String(r.note || '')) set.note = String(f.elements.note.value).trim();
  if (f.elements.period && !!f.elements.period.checked !== !!r.period) set.period = f.elements.period.checked ? 'あり' : '';
  bodySave(set, key);
  habitsOn(key).forEach(function(h) {
    if (h.owner !== me && h.owner !== 'both') return;
    var cur = store.get('hlog', hlogId(h.id, key, me)) || {}, c = f.elements['hc_' + h.id], v = f.elements['hv_' + h.id];
    if (c && (c.checked ? 'true' : '') !== (cur.done || '')) hlogSave(h, { done: c.checked ? 'true' : '' }, key);
    if (v) { var n = String(v.value).trim() === '' ? null : Number(v.value); if (String(n === null ? '' : n) !== String(cur.value === null || cur.value === undefined ? '' : cur.value)) hlogSave(h, { value: n }, key); }
  });
  closeSheet();
  toast('記録しました');
};

// ---- 習慣のチェック ----
function habitsOn(key) { return store.list('habit').filter(function(h) { return habitActive(h, key); }); }
// 記録の画面の習慣（その日の分。自分とふたりの習慣だけ付けられる）
function habitToday(key) {
  var d = calDay(key), ix = habitIx(), me = bodyMe();
  var l = habitsOn(key).filter(function(h) { return (h.owner === me || h.owner === 'both') && (habitScheduled(h, d) || h.freq === 'week'); });
  if (!l.length) return '<p class="muted gempty">この日の習慣はありません</p>';
  return '<div class="hlist">' + l.map(function(h) {
    var row = ix.hl[hlogId(h.id, key, me)] || {}, auto = h.link && habitDone(h, key, me, ix), other = h.owner === 'both' && habitDone(h, key, bodyOther(), ix);
    var ctl = h.kind === 'num' ? '<span class="hnum"><input type="number" name="hv_' + esc(h.id) + '" inputmode="decimal" value="' + esc(row.value === null || row.value === undefined ? '' : row.value) + '" aria-label="' + esc(h.name) + '"><small>' + esc(h.unit || '') + '</small></span>'
      : '<label class="ck' + (row.done === 'true' || auto ? ' on' : '') + '"><input type="checkbox" name="hc_' + esc(h.id) + '" data-change="habitTick"' + (row.done === 'true' ? ' checked' : '') + ' aria-label="' + esc(h.name) + '">' + icon('check') + '</label>';
    return '<div class="hrow habit">' + ctl + '<div class="grow"><div class="ell"><b>' + esc(h.name) + '</b>' + (h.kind === 'num' && h.target ? '<small class="muted">　目安 ' + esc(h.target) + esc(h.unit || '') + '</small>' : '') + '</div>' + (auto || other ? '<div class="muted">' + (auto ? '体調の記録で済み' : whoName(bodyOther()) + 'が済み') + '</div>' : '') + '</div></div>';
  }).join('') + '</div>';
}
INPUT.habitTick = function(el) { el.closest('.ck').classList.toggle('on', el.checked); };
function hlogSave(h, set, key) {
  var me = bodyMe(), id = hlogId(h.id, key, me);
  if (!me) { toast('一度接続すると付けられます'); return; }
  if (store.get('hlog', id)) store.patch('hlog', id, set);
  else store.add('hlog', Object.assign({ date: key, habit: h.id, who: me, author: myName() }, set), id);
}
// 今週の表で押したとき
ACT.habitCheck = function(el) {
  var h = store.get('habit', el.dataset.id), key = el.dataset.date, r = store.get('hlog', hlogId(h.id, key, bodyMe())), on = !(r && r.done === 'true');
  hlogSave(h, { done: on ? 'true' : '' }, key);
  if (on) { var st = habitStreak(h, h.owner === 'both' ? 'both' : h.owner, new Date(), habitIx()); if (st >= 2) toast(h.name + '：' + st + (h.freq === 'week' ? '週' : '日') + '続いています'); }
  RENDER.body();
};

// ---- ご褒美 ----
function rewardRows() {
  var habits = store.list('habit'), ix = habitIx(), today = new Date();
  return store.list('reward').map(function(r) { return { r: r, p: rewardProgress(r, habits, ix, today) }; });
}
function rewardHtml(x) {
  var r = x.r, p = x.p, pct = Math.min(100, Math.round(p.value / p.need * 100)), cond = (r.cond === 'count' ? '期間内に ' : '') + p.need + p.unit + (r.cond === 'count' ? '' : '続ける');
  var state = p.received ? '<span class="pill">もらった ' + esc(String(r.receivedAt || '').slice(5, 10).replace('-', '/')) + '</span><button type="button" class="sadd" data-act="rewLog" data-id="' + esc(r.id) + '">ログを書く</button>'
    : p.done ? '<button type="button" class="btn small primary" data-act="rewGot" data-id="' + esc(r.id) + '">達成・もらった</button>'
    : '<span class="muted">あと ' + (p.need - p.value) + p.unit + '</span>';
  return '<div class="rew' + (p.done && !p.received ? ' ready' : '') + (p.received ? ' got' : '') + '"><div class="row between"><b class="ell tap" data-act="rewEdit" data-id="' + esc(r.id) + '">' + esc(r.name) + '</b>' + state + '</div>' +
    '<div class="rbar"><i style="width:' + pct + '%"></i></div><div class="muted ell">' + esc([whoName(r.scope || 'both'), p.pairs.map(function(q) { return q.habit.name; }).join('・') + ' を' + cond, r.repeat ? '達成するたび' + (Number(r.times) ? '（' + r.times + '回目まで済み）' : '') : ''].filter(Boolean).join('　')) + '</div></div>';
}
function rewardList(max) {
  var l = rewardRows().filter(function(x) { return !x.p.received; }).sort(function(a, b) { return (b.p.done - a.p.done) || (b.p.value / b.p.need - a.p.value / a.p.need); });
  if (max) l = l.slice(0, max);
  return l.length ? '<div class="rews">' + l.map(rewardHtml).join('') + '</div>' : '<p class="muted gempty">まだご褒美がありません。「目標とご褒美」から作れます</p>';
}
ACT.rewGot = function(el) {
  var r = store.get('reward', el.dataset.id), t = calKey(new Date()), set = { receivedAt: t, times: (Number(r.times) || 0) + 1 }, before = { receivedAt: r.receivedAt || '', times: r.times, state: r.state || '' };
  if (!r.repeat) set.state = 'もらった';
  store.patch('reward', r.id, set);
  toast('「' + r.name + '」おめでとう', function() { store.patch('reward', r.id, before); });
  RENDER.body();
};
ACT.rewLog = function(el) { var r = store.get('reward', el.dataset.id); openLogForm({ preset: { title: r.name, memo: 'ご褒美：' + r.name } }); };
// 条件を満たしたご褒美を、開いたときに 1 回だけ知らせる（端末ごと）
function rewardNotice() {
  var seen = prefs().rewSeen || {}, hit = rewardRows().filter(function(x) { return x.p.done && !x.p.received && !seen[x.r.id + ':' + (x.r.times || 0)]; });
  if (!hit.length) return;
  hit.forEach(function(x) { seen[x.r.id + ':' + (x.r.times || 0)] = 1; });
  setPref('rewSeen', seen);
  toast('ご褒美「' + hit[0].r.name + '」の条件を満たしました' + (hit.length > 1 ? '（ほか ' + (hit.length - 1) + ' 件）' : ''));
}

// ---- 目標とご褒美 ----
function bodyGoals() {
  var key = calKey(new Date()), all = store.list('habit'), on = all.filter(function(h) { return habitActive(h, key); }), off = all.filter(function(h) { return !habitActive(h, key); }), ix = habitIx(), today = new Date();
  var row = function(h) {
    var who = h.owner === 'both' ? 'both' : h.owner, st = habitStreak(h, who, today, ix);
    return '<div class="hrow tap habit" data-act="habitEdit" data-id="' + esc(h.id) + '"><div class="grow"><div class="ell"><b>' + esc(h.name) + '</b></div><div class="muted ell">' + esc([whoName(who), habitFreqLabel(h) + (h.freq === 'week' ? '（今週 ' + habitWeek(h, who, today, ix) + '回）' : ''), h.end ? String(h.end).slice(5, 10).replace('-', '/') + 'まで' : ''].filter(Boolean).join('・')) + '</div></div><span class="streak' + (st ? '' : ' zero') + '"><b>' + st + '</b>' + (h.freq === 'week' ? '週' : '日') + '連続</span></div>';
  };
  var rews = rewardRows(), got = rews.filter(function(x) { return x.p.received; });
  return '<div class="section"><h3>習慣</h3><button type="button" class="sadd" data-act="habitAdd">' + icon('plus') + '追加</button></div>' + (on.length ? '<div class="hlist">' + on.map(row).join('') + '</div>' : '<p class="muted gempty">運動・自炊・早寝など、続けたいことを書いてください</p>') +
    (off.length ? '<details><summary class="muted">終わった習慣 ' + off.length + ' 件</summary><div class="hlist">' + off.map(row).join('') + '</div></details>' : '') +
    '<div class="section"><h3>ご褒美</h3><button type="button" class="sadd" data-act="rewAdd">' + icon('plus') + '追加</button></div>' + rewardList(0) +
    (got.length ? '<details><summary class="muted">もらったご褒美 ' + got.length + ' 件</summary><div class="rews">' + got.map(rewardHtml).join('') + '</div></details>' : '');
}
function habitFreqLabel(h) { return h.freq === 'week' ? '週に' + (h.perWeek || 1) + '回' : h.freq === 'days' ? String(h.days || '').split(',').filter(String).map(function(n) { return '日月火水木金土'[n]; }).join('') + '曜' : '毎日'; }
function whoOptions(bothLabel) { return [['1', dispNames()[0]], ['2', dispNames()[1]], ['both', bothLabel]]; }

function habitForm(h) {
  var me = bodyMe() || '1', v = h ? Object.assign({}, h) : { owner: me, kind: 'check', freq: 'daily', perWeek: 3, start: calKey(new Date()) }, days = String(v.days || '').split(',');
  openForm({
    title: h ? '習慣を編集' : '習慣を追加', values: v, saveLabel: h ? '保存' : '記録する',
    fields: [{ k: 'name', label: '続けたいこと', required: true, ph: '自炊する・30分歩く・記録をつける' }, { k: 'owner', label: 'だれの', type: 'select', options: whoOptions('ふたりで（どちらかが付ければ済み）'), half: true }, { k: 'kind', label: '記録のしかた', type: 'select', options: [['check', 'チェック'], ['num', '数を入れる']], half: true },
      { k: 'unit', label: '単位（数のとき）', half: true, ph: '分・歩' }, { k: 'target', label: '1日の目安（数のとき）', type: 'number', half: true },
      { k: 'freq', label: '頻度', type: 'select', options: [['daily', '毎日'], ['week', '週に何回'], ['days', '曜日を決める']], half: true }, { k: 'perWeek', label: '週の回数', type: 'number', half: true },
      { k: 'link', label: '体調と結ぶ（自動で済み）', type: 'select', options: BODY_LINKS }, { k: 'start', label: '始める日', type: 'date', half: true }, { k: 'end', label: '終わる日（任意）', type: 'date', half: true }, { k: 'memo', label: 'メモ', type: 'textarea' }],
    extra: '<div><span class="lbl">曜日（「曜日を決める」のとき）</span><div class="chips wrap">' + [1, 2, 3, 4, 5, 6, 0].map(function(n) { return '<label class="chip wd"><input type="checkbox" name="d' + n + '"' + (days.indexOf(String(n)) >= 0 ? ' checked' : '') + '>' + '日月火水木金土'[n] + '</label>'; }).join('') + '</div></div>' + (h ? '<button type="button" class="btn small" data-act="habitEnd" data-id="' + esc(h.id) + '">' + (h.state === '終了' ? '再開する' : 'この習慣を終える') + '</button>' : ''),
    onDelete: h ? function() { trashItem('habit', h.id, '習慣'); } : null,
    onSave: function(val) {
      var out = { name: val.name, owner: val.owner, kind: val.kind, unit: val.unit, target: val.target === '' ? null : Number(val.target), freq: val.freq, perWeek: val.perWeek === '' ? null : Number(val.perWeek), link: val.link, start: val.start, end: val.end, memo: val.memo };
      out.days = [0, 1, 2, 3, 4, 5, 6].filter(function(n) { return val['d' + n] === 'on'; }).join(',');
      if (out.freq === 'days' && !out.days) { toast('曜日を選んでください'); return false; }
      if (out.end && out.start && out.end < out.start) { toast('終わる日が始める日より前です'); return false; }
      if (h) saveEdited('habit', h, out); else store.add('habit', Object.assign({ author: myName() }, out));
    }
  });
}
ACT.habitAdd = function() { habitForm(null); };
ACT.habitEdit = function(el) { habitForm(store.get('habit', el.dataset.id)); };
ACT.habitEnd = function(el) { var h = store.get('habit', el.dataset.id); closeSheet(); store.patch('habit', h.id, { state: h.state === '終了' ? '' : '終了' }); };

function rewardForm(r) {
  var habits = store.list('habit').filter(function(h) { return habitActive(h, calKey(new Date())) || (r && String(r.habits).split(',').indexOf(h.id) >= 0); }), sel = String(r ? r.habits : '').split(',');
  if (!habits.length) { toast('先に習慣を作ってください'); return; }
  var v = r ? Object.assign({}, r) : { scope: 'both', cond: 'streak', need: 7, from: calKey(new Date()) };
  openForm({
    title: r ? 'ご褒美を編集' : 'ご褒美を追加', values: v, saveLabel: r ? '保存' : '記録する',
    fields: [{ k: 'name', label: 'ご褒美', required: true, ph: '外食・欲しかった本・温泉' }, { k: 'scope', label: 'だれの', type: 'select', options: whoOptions('ふたりとも'), half: true }, { k: 'cond', label: '条件', type: 'select', options: [['streak', '続けた日数（連続）'], ['count', '期間内の回数']], half: true },
      { k: 'need', label: '必要な数（日・週・回）', type: 'number', required: true, half: true }, { k: 'repeat', label: '繰り返し', type: 'select', options: [['', '1回だけ'], ['毎回', '達成するたびに']], half: true },
      { k: 'from', label: '数え始める日', type: 'date', half: true }, { k: 'to', label: '期間の終わり（回数のとき）', type: 'date', half: true }, { k: 'memo', label: 'メモ', type: 'textarea' }],
    extra: '<div><span class="lbl">対象の習慣（複数なら、すべてを満たしたら達成）</span><div class="chips wrap">' + habits.map(function(h) { return '<label class="chip wd"><input type="checkbox" name="h_' + esc(h.id) + '"' + (sel.indexOf(h.id) >= 0 || habits.length === 1 ? ' checked' : '') + '>' + esc(h.name) + '</label>'; }).join('') + '</div></div>',
    onDelete: r ? function() { trashItem('reward', r.id, 'ご褒美'); } : null,
    onSave: function(val) {
      var ids = habits.filter(function(h) { return val['h_' + h.id] === 'on'; }).map(function(h) { return h.id; });
      if (!ids.length) { toast('対象の習慣を選んでください'); return false; }
      var out = { name: val.name, scope: val.scope, cond: val.cond, need: Number(val.need) || 1, repeat: val.repeat, from: val.from, to: val.to, memo: val.memo, habits: ids.join(',') };
      if (r) saveEdited('reward', r, out); else store.add('reward', Object.assign({ author: myName(), times: 0 }, out));
    }
  });
}
ACT.rewAdd = function() { rewardForm(null); };
ACT.rewEdit = function(el) { rewardForm(store.get('reward', el.dataset.id)); };

// ---- 体調の項目の設定（自分の分だけ。ふたりで共有する設定に置く） ----
ACT.bodySet = function() {
  var me = bodyMe();
  if (!me) { toast('一度接続すると設定できます'); return; }
  var c = bodyCfg(me);
  var wx = store.st.server.settings.weather;
  openSheet('からだの設定', '<h3 class="stitle">天気の地域（ふたりで共通）</h3><div class="card wxset"><div class="row between"><b>' + esc(wx && wx.name || '未設定') + '</b><button type="button" class="btn small" data-act="wxHere">現在地から</button></div><form class="row" data-submit="wxFind"><input name="q" placeholder="市区町村名で探す（例: 横浜市）" aria-label="地域を探す"><button type="submit" class="btn small">探す</button></form><p class="muted">天気・気温・気圧は Open-Meteo（外部の天気サービス）から、約 10km 単位に丸めた位置で取ります。</p></div>' +
    '<h3 class="stitle">体調の項目（' + esc(myName()) + '）</h3><p class="muted">記録する項目と、' + esc(whoName(bodyOther())) + 'に見せるかを選びます。「自分だけ」の項目は相手の端末に届きません。</p><div class="card list">' + BODY_ITEMS.map(function(it) {
    var x = c[it[0]];
    return '<div class="item bcfg"><span class="grow">' + esc(it[1]) + '</span><label class="swrow"><input type="checkbox" data-change="bodyCfg" data-g="' + it[0] + '" data-k="on"' + (x.on ? ' checked' : '') + '>記録</label><label class="swrow"><input type="checkbox" data-change="bodyCfg" data-g="' + it[0] + '" data-k="share"' + (x.share ? ' checked' : '') + '>見せる</label></div>';
  }).join('') + '</div><p class="muted">スプレッドシートを直接開ける人には、「自分だけ」の項目も見えます。</p>');
};
// 天気の地域: 住所は市区町村まで。位置は丸めてから保存する（GAS でも丸める）
function wxPlaceName(addr) { var m = String(addr || '').replace(/^日本、?\s*(〒?\d{3}-?\d{4}\s*)?/, '').match(/^(.+?[都道府県])(.+?[市区町村])?/); return m ? m[1] + (m[2] || '') : String(addr || '').slice(0, 20); }
function wxSetPlace(lat, lng, name) {
  var v = { lat: Math.round(lat * 10) / 10, lng: Math.round(lng * 10) / 10, name: name };
  store.st.server.settings.weather = v;
  store.raw('saveSettings', { key: 'weather', value: v });
  setPref('wxAt', '');
  toast('天気の地域を「' + name + '」にしました');
  closeSheet();
  store.flush().then(function() { weatherRefresh(); });
  if (APP.tab === 'body') RENDER.body();
}
ACT.wxHere = function(el) {
  if (!navigator.geolocation) { toast('この端末では現在地を使えません'); return; }
  el.disabled = true;
  navigator.geolocation.getCurrentPosition(function(p) {
    var lat = Math.round(p.coords.latitude * 100) / 100, lng = Math.round(p.coords.longitude * 100) / 100;
    callApi('reverseGeocode', { lat: lat, lng: lng }).then(function(g) { wxSetPlace(lat, lng, g.found ? wxPlaceName(g.address) : '現在地の周り'); }).catch(function(e) { el.disabled = false; toast(e.message); });
  }, function() { el.disabled = false; toast('現在地を取得できませんでした'); }, { timeout: 15000, maximumAge: 600000 });
};
SUBMIT.wxFind = function(f) {
  var q = f.elements.q.value.trim();
  if (q.length < 2) return;
  callApi('geocode', { query: q }).then(function(g) { if (!g.found) { toast('見つかりませんでした'); return; } wxSetPlace(g.lat, g.lng, wxPlaceName(g.address)); }).catch(function(e) { toast(e.message); });
};
INPUT.bodyCfg = function(el) {
  var me = bodyMe(), key = 'body_' + me, cur = JSON.parse(JSON.stringify(store.st.server.settings[key] || { items: {} }));
  cur.items = cur.items || {};
  cur.items[el.dataset.g] = Object.assign({ on: true, share: true }, cur.items[el.dataset.g] || {});
  cur.items[el.dataset.g][el.dataset.k] = el.checked;
  store.st.server.settings[key] = cur;
  store.raw('saveSettings', { key: key, value: cur });
  if (APP.tab === 'body') RENDER.body();
};

// ---- グラフ（SVG を自前で描く。外部部品を使わない） ----
// 見られる人: 自分＋相手（相手が記録していて、見せている項目だけ。届かない項目はサーバーが空にしている）
function graphWhos(g) {
  var me = bodyMe(), o = bodyOther(), out = [];
  if (me && bodyCfg(me)[g].on) out.push(me);
  if (o && bodyCfg(o)[g].on && bodyCfg(o)[g].share) out.push(o);
  return out;
}
// 天気を 1 文字で（グラフの上の帯に置く）
// 天気の絵: [名前, 色の印, 絵]
function wxMark(code) { var c = Number(code); return c <= 1 ? ['晴れ', 'm-sun', 'wsun'] : c === 2 ? ['晴れ時々くもり', 'm-sun', 'wpart'] : c === 3 ? ['くもり', '', 'wcloud'] : c <= 48 ? ['霧', '', 'wfog'] : c >= 95 ? ['雷雨', 'm-rain', 'wthunder'] : (c >= 71 && c <= 77) || c === 85 || c === 86 ? ['雪', 'm-snow', 'wsnow'] : ['雨', 'm-rain', 'wrain']; }
function wxIcon(code) { var m = wxMark(code), t = wxLabel(code) || m[0]; return '<span class="wxi ' + m[1] + '" title="' + t + '" role="img" aria-label="' + t + '">' + icon(m[2]) + '</span>'; }
// 左右の軸で描く。opt: {from, to, lines: [{pts, cls, dash, label, axis: 'l'|'r'}], guides: [{v, label, axis}], bands, wx: [{k, code}], digits, rdigits}
function chartSvg(opt) {
  var hasR = opt.lines.some(function(l) { return l.axis === 'r' && l.pts.length; }), W = 340, H = 158, L = 34, R = hasR ? 36 : 10, T = opt.wx && opt.wx.length ? 22 : 10, B = 20;
  if (!opt.lines.some(function(l) { return l.pts.length; })) return '<p class="muted gempty">この期間の記録がありません</p>';
  var range = function(axis) {
    var all = [];
    opt.lines.forEach(function(l) { if ((l.axis || 'l') === axis) l.pts.forEach(function(p) { all.push(p.v); }); });
    (opt.guides || []).forEach(function(g) { if ((g.axis || 'l') === axis) all.push(g.v); });
    if (!all.length) return null;
    if (axis === 'l' && opt.lo !== undefined) return [opt.lo, opt.hi];
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.12 || Math.max(Math.abs(hi) * 0.02, 0.5);
    return [lo - pad, hi + pad];
  };
  var sl = range('l') || range('r'), sr = range('r'), d0 = calDay(opt.from).getTime(), span = Math.max(1, calDay(opt.to).getTime() - d0);
  var x = function(k) { return L + (calDay(k).getTime() - d0) / span * (W - L - R); }, f = function(n) { return Math.round(n * 10) / 10; };
  var y = function(v, axis) { var s = axis === 'r' && sr ? sr : sl; return T + (s[1] - v) / (s[1] - s[0]) * (H - T - B); };
  var dg = opt.digits === undefined ? 1 : opt.digits, rd = opt.rdigits === undefined ? dg : opt.rdigits, svg = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.title || '') + '">';
  (opt.bands || []).forEach(function(b) { var a = x(b.from), z = x(calKey(calAdd(calDay(b.to), 1))); svg += '<rect class="band" x="' + f(a) + '" y="' + T + '" width="' + f(Math.max(2, z - a)) + '" height="' + (H - T - B) + '"></rect>'; });
  for (var i = 0; i <= 3; i++) {
    var yy = f(T + (H - T - B) * i / 3), vl = sl[1] - (sl[1] - sl[0]) * i / 3;
    svg += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"></line><text class="ax" x="' + (L - 4) + '" y="' + f(yy + 3) + '" text-anchor="end">' + vl.toFixed(dg) + '</text>';
    if (hasR) svg += '<text class="ax axr" x="' + (W - R + 4) + '" y="' + f(yy + 3) + '">' + (sr[1] - (sr[1] - sr[0]) * i / 3).toFixed(rd) + '</text>';
  }
  (opt.guides || []).forEach(function(g) { var yy = f(y(g.v, g.axis)); svg += '<line class="guide" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"></line><text class="gl" x="' + (W - R - 2) + '" y="' + f(yy - 3) + '" text-anchor="end">' + esc(g.label) + '</text>'; });
  // 天気: 日が多いときは間引く（1 文字 9px 以上あける）
  if (opt.wx && opt.wx.length) {
    var lastX = -99;
    opt.wx.forEach(function(w) { var xx = x(w.k); if (xx - lastX < 12) return; lastX = xx; var m = wxMark(w.code); svg += '<svg class="wxm ' + m[1] + '" x="' + f(xx - 5.5) + '" y="2" width="11" height="11" viewBox="0 0 24 24"><title>' + m[0] + '</title><path d="' + ICONS[m[2]] + '"></path></svg>'; });
  }
  var fd = calDay(opt.from), td = calDay(opt.to);
  svg += '<text class="ax" x="' + L + '" y="' + (H - 5) + '">' + (fd.getMonth() + 1) + '/' + fd.getDate() + '</text><text class="ax" x="' + (W - R) + '" y="' + (H - 5) + '" text-anchor="end">' + (td.getMonth() + 1) + '/' + td.getDate() + '</text>';
  opt.lines.forEach(function(l) {
    if (!l.pts.length) return;
    svg += '<polyline class="ln ' + l.cls + (l.dash ? ' dash' : '') + '" points="' + l.pts.map(function(p) { return f(x(p.k)) + ',' + f(y(p.v, l.axis)); }).join(' ') + '"></polyline>';
    if (!l.dash && l.pts.length <= 45) l.pts.forEach(function(p) { svg += '<circle class="pt ' + l.cls + '" cx="' + f(x(p.k)) + '" cy="' + f(y(p.v, l.axis)) + '" r="1.8"></circle>'; });
  });
  return svg + '</svg>';
}
function chartBlock(title, lines, opt) {
  var last = lines.filter(function(l) { return !l.dash && l.pts.length; }).map(function(l) { var p = l.pts[l.pts.length - 1]; return '<span class="lg ' + l.cls + '"><i></i>' + esc(l.label) + (l.axis === 'r' ? '<small>右</small>' : '') + ' <b>' + esc(String(p.v)) + '</b>' + esc(l.unit || opt.unit || '') + '</span>'; }).join('');
  return '<section class="gbox"><div class="ghead"><h3>' + esc(title) + '</h3><span class="glegend">' + last + '</span></div>' + chartSvg(Object.assign({ title: title, lines: lines }, opt)) + (opt.note ? '<p class="muted gnote">' + esc(opt.note) + '</p>' : '') + '</section>';
}

// 選べる系列: 体調（人ごと）と天気
function graphSeries(from, to) {
  var rows = store.list('body'), out = {}, wx = store.list('weather');
  var add = function(key, label, unit, digits, pts) { if (pts.length) out[key] = { key: key, label: label, unit: unit, digits: digits, pts: pts }; };
  [['weight', 'weight', '体重', 'kg', 1], ['bp', 'bpHigh', '血圧 上', '', 0], ['bp', 'bpLow', '血圧 下', '', 0], ['bp', 'pulse', '脈拍', '', 0], ['temp', 'temp', '基礎体温', '℃', 2], ['cond', 'sleep', '睡眠', '時間', 1], ['cond', 'mood', '調子', '', 0]].forEach(function(s) {
    graphWhos(s[0]).forEach(function(w) { add(s[1] + ':' + w, s[2] + '（' + whoName(w) + '）', s[3], s[4], bodyPoints(rows, s[1], w, from, to)); });
  });
  var wp = function(f) { return wx.filter(function(r) { var k = String(r.date).slice(0, 10); return k >= from && k <= to && r[f] !== null && r[f] !== ''; }).map(function(r) { return { k: String(r.date).slice(0, 10), v: Number(r[f]) }; }).sort(function(a, b) { return a.k < b.k ? -1 : 1; }); };
  add('tmax', '最高気温', '℃', 0, wp('tmax')); add('tmin', '最低気温', '℃', 0, wp('tmin')); add('pmean', '気圧', 'hPa', 0, wp('pmean')); add('pmin', '気圧（最低）', 'hPa', 0, wp('pmin'));
  return out;
}
function wxCodes(from, to) { return store.list('weather').filter(function(r) { var k = String(r.date).slice(0, 10); return k >= from && k <= to && r.code !== null && r.code !== ''; }).map(function(r) { return { k: String(r.date).slice(0, 10), code: r.code }; }).sort(function(a, b) { return a.k < b.k ? -1 : 1; }); }
function graphPrefs() { return Object.assign({ off: {}, l: '', r: 'pmean', wx: true }, prefs().graph || {}); }
function setGraphPref(k, v) { var g = graphPrefs(); g[k] = v; setPref('graph', g); }

function bodyGraph() {
  var rows = store.list('body'), to = calKey(new Date()), from = calKey(calAdd(new Date(), -(BV.range - 1))), S = graphSeries(from, to), gp = graphPrefs(), me = bodyMe() || '1', charts = [];
  var nm = function(w) { return whoName(w); }, cls = function(w) { return 'p' + w; }, wxs = wxCodes(from, to);
  // 決まったグラフ（id, 名前, 中身）
  ['1', '2'].forEach(function(w) {
    var s = S['weight:' + w];
    if (s) charts.push(['weight:' + w, '体重（' + nm(w) + '）', function() { var l = [{ pts: s.pts, cls: cls(w), label: nm(w) }]; if (s.pts.length >= 3) l.push({ pts: movingAvg(s.pts, 7), cls: cls(w), dash: true, label: '' }); return chartBlock('体重（' + nm(w) + '）', l, { from: from, to: to, unit: 'kg', note: s.pts.length >= 3 ? '点線は 7 日の平均' : '' }); }]);
  });
  ['1', '2'].forEach(function(w) {
    if (S['bpHigh:' + w]) charts.push(['bp:' + w, '血圧（' + nm(w) + '）', function() { return chartBlock('血圧（' + nm(w) + '）', [{ pts: S['bpHigh:' + w].pts, cls: cls(w), label: '上' }, { pts: (S['bpLow:' + w] || { pts: [] }).pts, cls: cls(w) + ' lo', label: '下' }], { from: from, to: to, digits: 0, guides: [{ v: 135, label: '135' }, { v: 85, label: '85' }], note: '細い点線は家庭血圧の目安（135/85）。判断は医師に' }); }]);
  });
  ['1', '2'].forEach(function(w) {
    if (S['temp:' + w]) charts.push(['temp:' + w, '基礎体温（' + nm(w) + '）', function() { var c = bodyCfg(w), band = c.period.on && (w === bodyMe() || c.period.share); return chartBlock('基礎体温（' + nm(w) + '）', [{ pts: S['temp:' + w].pts, cls: cls(w), label: nm(w) }], { from: from, to: to, unit: '℃', digits: 2, bands: band ? periodBands(rows, w, from, to) : [], note: band ? '薄い帯は生理の日' : '' }); }]);
  });
  if (S['sleep:1'] || S['sleep:2']) charts.push(['sleep', '睡眠', function() { return chartBlock('睡眠', ['1', '2'].filter(function(w) { return S['sleep:' + w]; }).map(function(w) { return { pts: S['sleep:' + w].pts, cls: cls(w), label: nm(w) }; }), { from: from, to: to, unit: '時間' }); }]);
  if (S['mood:1'] || S['mood:2']) charts.push(['mood', '調子', function() { return chartBlock('調子', ['1', '2'].filter(function(w) { return S['mood:' + w]; }).map(function(w) { return { pts: S['mood:' + w].pts, cls: cls(w), label: nm(w) }; }), { from: from, to: to, digits: 0, lo: 0.5, hi: 5.5, note: '1（よくない）〜 5（とてもよい）' }); }]);
  if (S.tmax || S.tmin) charts.push(['wx', '気温と天気', function() {
    var l = [];
    if (S.tmax) l.push({ pts: S.tmax.pts, cls: 'wx2', label: '最高' });
    if (S.tmin) l.push({ pts: S.tmin.pts, cls: 'wx3', label: '最低' });
    return chartBlock('気温と天気', l, { from: from, to: to, digits: 0, unit: '℃', wx: wxs, note: '上の絵はその日の天気' });
  }]);
  if (S.pmean) charts.push(['press', '気圧', function() { return chartBlock('気圧', [{ pts: S.pmean.pts, cls: 'wx1', label: '平均' }].concat(S.pmin ? [{ pts: S.pmin.pts, cls: 'wx1', dash: true, label: '' }] : []), { from: from, to: to, digits: 0, unit: 'hPa', note: '点線はその日の最低。急に下がる日は体調に注意' }); }]);
  // 組み合わせ（左右の軸を選ぶ）
  var keys = Object.keys(S), lk = S[gp.l] ? gp.l : S['weight:' + me] ? 'weight:' + me : keys[0], rk = gp.r && S[gp.r] && gp.r !== lk ? gp.r : '';
  var opts = function(cur, none) { return (none ? '<option value="">なし</option>' : '') + keys.map(function(k) { return '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(S[k].label) + '</option>'; }).join(''); };
  var combo = keys.length ? '<section class="gbox combo"><div class="ghead"><h3>組み合わせて見る</h3></div><div class="cpick"><label><span class="lbl">左の軸</span><select data-change="graphAxis" data-k="l">' + opts(lk, false) + '</select></label><label><span class="lbl">右の軸</span><select data-change="graphAxis" data-k="r">' + opts(rk, true) + '</select></label><label class="swrow"><input type="checkbox" data-change="graphAxis" data-k="wx"' + (gp.wx ? ' checked' : '') + (wxs.length ? '' : ' disabled') + '>天気</label></div>' +
    chartBlock('', [{ pts: S[lk].pts, cls: 'cl', label: S[lk].label, unit: S[lk].unit }].concat(rk ? [{ pts: S[rk].pts, cls: 'cr', label: S[rk].label, unit: S[rk].unit, axis: 'r' }] : []), { from: from, to: to, digits: S[lk].digits, rdigits: rk ? S[rk].digits : 0, wx: gp.wx ? wxs : [] }).replace('<section class="gbox">', '<div class="cchart">').replace(/<\/section>$/, '</div>') + '</section>' : '';
  var range = '<div class="chips grange">' + [[30, '1か月'], [90, '3か月'], [365, '1年']].map(function(r) { return '<button type="button" class="chip' + (BV.range === r[0] ? ' on' : '') + '" data-act="graphRange" data-v="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div>';
  if (!keys.length) return range + '<p class="empty">グラフにできる記録がありません。右上の「設定」で項目と天気の地域を選べます</p>';
  var pick = '<details class="gpick"><summary>' + icon('gear') + '表示するグラフ</summary><div class="chips wrap">' + charts.map(function(c) { return '<button type="button" class="chip' + ((c[0] === 'combo' ? gp.combo : !gp.off[c[0]]) ? ' on' : '') + '" data-act="graphShow" data-id="' + esc(c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div></details>';
  if (combo) charts.push(['combo', '組み合わせ（左右の軸）', function() { return combo; }]);
  return range + pick + charts.filter(function(c) { return c[0] === 'combo' ? gp.combo : !gp.off[c[0]]; }).map(function(c) { return c[2](); }).join('');
}
ACT.graphRange = function(el) { BV.range = Number(el.dataset.v); RENDER.body(); };
ACT.graphShow = function(el) { var g = graphPrefs(), id = el.dataset.id; if (id === 'combo') g.combo = !g.combo; else g.off[id] = !g.off[id]; setPref('graph', g); RENDER.body(); var d = document.querySelector('.gpick'); if (d) d.open = true; };
INPUT.graphAxis = function(el) { setGraphPref(el.dataset.k, el.type === 'checkbox' ? el.checked : el.value); RENDER.body(); };

// ============================================================
// Mod_Out : おでかけ（スタンプ帳・道路・記念カード・お気に入り）。ふたりで共有する
// ============================================================
var OV = { sub: 'stamp', cat: 'castle', region: '', status: '', q: '', shown: 40 };
var HYAKU = null, hyakuLoading = false;

function byLine(o) { return o && o.by ? esc(o.by) + (o.updatedAt ? '・' + esc(o.updatedAt.slice(0, 10)) : '') : ''; }

RENDER.out = function() {
  $('main').innerHTML = '<div class="seg">' + [['stamp', 'スタンプ'], ['road', '道路'], ['card', 'カード'], ['fav', 'お気に入り']].map(function(t) { return '<button type="button" class="' + (OV.sub === t[0] ? 'on' : '') + '" data-act="outSub" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="outBox"></div>';
  ({ stamp: outStamp, road: outRoad, card: outCard, fav: outFav })[OV.sub]();
};
RENDER.outList = function() { if (OV.sub === 'road') drawRoads(); };
ACT.outSub = function(el) { OV.sub = el.dataset.v; OV.shown = 40; RENDER.out(); };

// ---- スタンプ帳 ----
// 手で押した記録を優先し、無ければログの文章から見つける（見つけた結果は保存せず、毎回ログから数える）
function stampStates() {
  var saved = store.col('stamp'), out = {};
  var logs = sortedLogs().reverse().map(function(l) { return { t: [l.title, l.memo, l.address].join(' ').normalize('NFKC').toLowerCase(), d: dateKey(l.timestamp).slice(0, 10), a: l.author }; });
  STAMP_SPOTS.forEach(function(s) {
    var o = saved[s.id];
    if (o) { if (!o.value.off) out[s.id] = { date: o.value.date, by: o.by, auto: !!o.value.auto }; return; }
    var name = s.name.split('（')[0].normalize('NFKC').toLowerCase(), hit = name.length >= 3 && logs.filter(function(l) { return l.t.indexOf(name) >= 0; })[0];
    if (hit) out[s.id] = { date: hit.d, by: hit.a, auto: true };
  });
  return out;
}
function stampTitle(cat, n) { var t = ''; cat.steps.forEach(function(s, i) { if (n >= s) t = cat.ranks[Math.min(i, cat.ranks.length - 1)]; }); return t; }
function outStamp() {
  var st = stampStates(), cat = STAMP_CATS[OV.cat], spots = STAMP_SPOTS.filter(function(s) { return s.cat === OV.cat; }), n = spots.filter(function(s) { return st[s.id]; }).length, total = Object.keys(st).length;
  $('outBox').innerHTML = '<div class="chips" style="margin-bottom:10px">' + Object.keys(STAMP_CATS).map(function(k) { return '<button type="button" class="chip ' + (k === OV.cat ? 'on' : '') + '" data-act="stampCat" data-v="' + k + '">' + esc(STAMP_CATS[k].name) + '</button>'; }).join('') + '</div><div class="card"><div class="row between"><b>' + esc(stampTitle(cat, n) || '称号はこれから') + '</b><span class="muted">' + n + ' / ' + spots.length + '（全体 ' + total + ' / ' + STAMP_SPOTS.length + '）</span><button type="button" class="btn small" data-act="openMap" data-layer="stamp">地図</button></div></div>' +
    spots.map(function(s) {
      var v = st[s.id];
      return '<div class="card stamp ' + (v ? 'on' : '') + '"><button type="button" class="seal" data-act="stamp" data-id="' + s.id + '" aria-pressed="' + !!v + '" aria-label="' + esc(s.name) + ' を訪問済みにする">' + icon('check') + '</button><div class="grow"><div class="muted">' + esc(s.pref) + (v ? '・' + (v.auto ? 'ログから ' : '') + esc([v.date, v.by].filter(Boolean).join(' ')) : '') + '</div><b>' + esc(s.name) + '</b><div class="muted">' + esc(s.desc) + '</div><a class="muted" href="' + esc(mapUrl(s.name + ' ' + s.pref)) + '" target="_blank" rel="noopener noreferrer">地図</a></div></div>';
    }).join('');
}
ACT.stampCat = function(el) { OV.cat = el.dataset.v; RENDER.out(); };
ACT.stamp = function(el) {
  var id = el.dataset.id, on = stampStates()[id], prev = store.col('stamp')[id], back = prev ? prev.value : null;
  store.setCol('stamp', id, on ? { off: true } : { date: ymd(new Date()) });
  toast(on ? '取り消しました' : 'スタンプを押しました', function() { store.setCol('stamp', id, back); });
  if (MP) { drawMapCard(); drawPins(); }
};

// ---- 道路（百名道） ----
function roads() {
  return (HYAKU || []).map(function(h) { return { id: 'hyaku_' + h[0], no: h[0], name: h[1], region: h[2], prefs: h[3].split('・'), rank: h[4], feature: h[5], from: h[6], to: h[7], desc: h[8], section: h[3] + '（' + h[5] + '）' }; });
}
function roadStatus(id) { var o = store.col('road')[id]; return o ? o.value.status : ''; }
function loadHyaku() {
  if (HYAKU || hyakuLoading) return;
  hyakuLoading = true;
  kvGet('hyaku').catch(function() { return null; }).then(function(v) { return v || callApi('getRoadData', {}).then(function(r) { kvSet('hyaku', r.hyaku).catch(function() {}); return r.hyaku; }); })
    .then(function(h) { HYAKU = h; }).catch(function() {}).then(function() { hyakuLoading = false; if (MP) drawPins(); if (APP.tab !== 'out' || OV.sub !== 'road') return; if (HYAKU) RENDER.out(); else drawRoads(); });
}
function outRoad() {
  loadHyaku();
  var regs = ['北海道', '東北', '関東', '中部', '関西', '中国', '四国', '九州'], c = store.col('road'), done = Object.keys(c).filter(function(k) { return k.indexOf('hyaku_') === 0 && c[k].value.status === 'done'; }).length;
  $('outBox').innerHTML = '<div class="card"><div class="row between"><b>百名道 ' + done + ' / 100 走破</b></div><div class="bar" style="margin-top:8px"><i style="width:' + done + '%"></i></div></div><div class="filters"><select data-change="roadF" data-k="status" aria-label="状態">' + options([['', 'すべて'], ['done', '走破済み'], ['want', '走りたい'], ['none', '未走破']], OV.status) + '</select><select data-change="roadF" data-k="region" aria-label="地方">' + options([['', '全国']].concat(regs), OV.region) + '</select><input type="search" style="grid-column:1/-1" placeholder="番号・名前・県" value="' + esc(OV.q) + '" data-input="roadQ" aria-label="道路を検索"></div>' + '<div class="row between" style="margin-bottom:8px"><button type="button" class="btn small" data-act="openMap" data-layer="road">地図で見る</button><span class="muted">点線は起点と終点を結ぶ目安</span></div><div id="roadList"></div>';
  drawRoads();
}
function filteredRoads() {
  return roads().filter(function(r) {
    var s = roadStatus(r.id);
    if (OV.region && r.region !== OV.region) return false;
    if (OV.status && (OV.status === 'none' ? s : s !== OV.status)) return false;
    if (/^\d+$/.test(OV.q)) return String(r.no) === OV.q || String(r.no).indexOf(OV.q) === 0;
    return !OV.q || matches([r.name, r.section, r.prefs.join(' ')].join(' '), OV.q);
  });
}
function sign(r, s) {
  var f = s === 'done' ? 'var(--gold-d)' : s === 'want' ? 'var(--red)' : 'var(--green)';
  return '<svg class="sign" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="' + f + '"/><text x="18" y="22" text-anchor="middle" fill="#fff" font-size="12" font-weight="800">' + r.no + '</text></svg>';
}
function drawRoads() {
  var box = $('roadList'); if (!box) return;
  if (!HYAKU) { box.innerHTML = '<div class="empty">' + (hyakuLoading ? '読み込み中です' : '百名道の一覧は、一度接続すると表示できます') + '</div>'; return; }
  var l = filteredRoads();
  box.innerHTML = (l.length ? '<div class="card list">' + l.slice(0, OV.shown).map(function(r) { var s = roadStatus(r.id); return '<div class="item tap" data-act="roadOpen" data-id="' + r.id + '">' + sign(r, s) + '<div class="grow"><div><b>' + esc(r.name) + '</b> ' + (r.rank ? '<span class="pill">' + esc(r.rank) + '</span>' : '') + '</div><div class="muted ell">' + esc(r.section) + '</div></div>' + (s ? '<span class="pill ' + (s === 'done' ? 'gold' : 'red') + '">' + (s === 'done' ? '走破済み' : '走りたい') + '</span>' : '') + '</div>'; }).join('') + '</div>' : '<div class="empty">当てはまる道路がありません</div>') + (l.length > OV.shown ? '<button type="button" class="btn more" data-act="roadMore">もっと見る（残り ' + (l.length - OV.shown) + '）</button>' : '');
}
INPUT.roadF = function(el) { OV[el.dataset.k] = el.value; OV.shown = 40; RENDER.out(); };
INPUT.roadQ = function(el) { OV.q = el.value.trim(); OV.shown = 40; drawRoads(); };
ACT.roadMore = function() { OV.shown += 60; drawRoads(); };
ACT.roadOpen = function(el) { openRoad(el.dataset.id); };
function openRoad(id) {
  var r = roads().filter(function(x) { return x.id === id; })[0], o = store.col('road')[id], s = roadStatus(id), m = store.col('roadMemo')[id];
  openSheet(r.name, '<form data-submit="roadMemo" data-id="' + id + '"><div class="row">' + sign(r, s) + '<div class="grow"><div>' + esc(r.section) + '</div><div class="muted">' + esc(r.prefs.join('・')) + (o ? '・記録 ' + byLine(o) : '') + '</div></div></div>' + (r.desc ? '<p class="text" style="margin:8px 0">' + esc(r.desc) + '</p>' : '') + '<div class="seg" style="margin-top:10px">' + [['', '未走破'], ['want', '走りたい'], ['done', '走破済み']].map(function(t) { return '<button type="button" class="' + (s === t[0] ? 'on' : '') + '" data-act="roadSet" data-id="' + id + '" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><label><span class="lbl">メモ</span><textarea name="text" rows="3">' + esc(m ? m.value.text : '') + '</textarea></label><div class="form-foot"><a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(mapUrl(r.name + ' ' + r.prefs[0])) + '">地図</a><button type="button" class="btn" data-act="roadLog" data-id="' + id + '">ログに書く</button><button type="submit" class="btn primary">メモを保存</button></div></form>');
}
ACT.roadSet = function(el) {
  store.setCol('road', el.dataset.id, el.dataset.v ? { status: el.dataset.v, date: ymd(new Date()) } : null);
  el.parentNode.querySelectorAll('button').forEach(function(b) { b.classList.toggle('on', b === el); });
};
SUBMIT.roadMemo = function(f) { var t = f.elements.text.value.trim(); store.setCol('roadMemo', f.dataset.id, t ? { text: t } : null); closeSheet(); toast('保存しました'); };
ACT.roadLog = function(el) { var r = roads().filter(function(x) { return x.id === el.dataset.id; })[0]; closeSheet(); closeMap(); openLogForm({ preset: { title: r.name, category: '旅行', subCategory: 'ドライブ', memo: r.section, tagList: ['百名道'] } }); };

// ---- 記念カード ----
var CARD_TYPES = [['1', '訪問カード'], ['2', '登城・参拝印'], ['3', 'チケット'], ['4', '認定証']];
function cardHtml(c, key) {
  var head = { 1: 'TRAVEL CARD', 2: '登城記念・参拝之証', 3: 'MUSEUM & SPOT PASS', 4: '訪問認定証' }[c.type] || 'TRAVEL CARD';
  return '<div class="kcard t' + (Number(c.type) || 1) + '"' + (key ? ' data-act="cardEdit" data-key="' + esc(key) + '"' : '') + '><small>' + esc(head) + '</small><h3>' + esc(c.spotName) + '</h3><div class="text">' + esc(c.memo) + '</div><div class="row between"><span>' + esc(c.pref) + '</span><span>' + esc(c.date) + '</span></div></div>';
}
function outCard() {
  var c = store.col('card'), keys = Object.keys(c).sort(function(a, b) { return String(c[b].value.date).localeCompare(String(c[a].value.date)); });
  $('outBox').innerHTML = '<div class="section"><h3>アルバム ' + keys.length + ' 枚</h3><button type="button" class="btn small" data-act="cardEdit">カードを作る</button></div>' + (keys.map(function(k) { return cardHtml(c[k].value, k); }).join('') || '<div class="empty">まだカードがありません</div>');
}
ACT.cardEdit = function(el) {
  var key = el.dataset.key, v = key ? store.col('card')[key].value : { type: 1, date: ymd(new Date()) };
  openForm({ title: key ? 'カードを編集' : 'カードを作る', values: v, fields: [{ k: 'spotName', label: '場所', required: true }, { k: 'pref', label: '都道府県', half: true }, { k: 'date', label: '日付', type: 'date', half: true }, { k: 'type', label: 'デザイン', type: 'select', options: CARD_TYPES }, { k: 'memo', label: '思い出', type: 'textarea' }],
    onDelete: key ? function() { store.setCol('card', key, null); toast('カードを外しました', function() { store.setCol('card', key, v); }); } : null,
    onSave: function(val) { val.type = Number(val.type) || 1; store.setCol('card', key || store.newId('card'), val); toast('保存しました'); } });
};

// ---- お気に入り ----
function outFav() { $('outBox').innerHTML = favHtml(); }
function favHtml() {
  var c = store.col('favorite'), keys = Object.keys(c).sort(function(a, b) { return String(c[a].value.title).localeCompare(String(c[b].value.title), 'ja'); });
  return '<div class="section"><h3>お気に入りサイト</h3><button type="button" class="btn small" data-act="favEdit">追加</button></div>' + (keys.length ? '<div class="favs">' + keys.map(function(k) { var f = c[k].value; return '<div class="fav"><a href="' + esc(safeUrl(f.url)) + '" target="_blank" rel="noopener noreferrer"><span class="fi">' + esc((f.title || domainOf(f.url)).slice(0, 1)) + '</span><span class="grow"><b class="ell blk">' + esc(f.title || domainOf(f.url)) + '</b><span class="muted ell blk">' + esc(f.note || domainOf(f.url)) + '</span></span></a><button type="button" class="icon-btn" data-act="favEdit" data-key="' + esc(k) + '" aria-label="編集">' + icon('edit') + '</button></div>'; }).join('') + '</div>' : '<div class="empty">まだありません</div>');
}
// どの画面からも開けるように、上部の星から出す
ACT.favs = function() { openSheet('お気に入り', '<div id="favBox">' + favHtml() + '</div>'); };
// 最初から入れておくもの。外したあとに勝手に戻さない（取り消した行が残るため）
var FAV_FIRST = { title: 'ゆる～と（全国日帰り温泉・銭湯マップ）', url: 'https://yuru-to.net/', icon: '', note: '全国の日帰り温泉・銭湯を地図から探せる' };
function seedFavorite() {
  var key = FAV_FIRST.url.replace(/\/+$/, '');
  if (!store.st.server.me || store.st.server.col['favorite:' + key] || store.col('favorite')[key]) return;
  store.setCol('favorite', key, FAV_FIRST);
}
ACT.favEdit = function(el) {
  var key = el.dataset.key, v = key ? store.col('favorite')[key].value : {};
  openForm({ title: key ? 'お気に入りを編集' : 'お気に入りを追加', values: v, fields: [{ k: 'url', label: 'URL', required: true }, { k: 'title', label: '名前' }, { k: 'note', label: 'メモ' }], extra: '<button type="button" class="btn small" data-act="fetchMeta">URL から題名を取得</button>',
    onDelete: key ? function() { store.setCol('favorite', key, null); toast('外しました', function() { store.setCol('favorite', key, v); }); } : null,
    onSave: function(val) {
      val.url = safeUrl(val.url);
      if (!val.url || val.url.length > 190) { toast('URL を確認してください（190 文字まで）'); return false; }
      val.icon = v.icon || '';
      var next = val.url.replace(/\/+$/, '');
      if (key && key !== next) store.setCol('favorite', key, null);
      store.setCol('favorite', next, val);
    } });
};

// ============================================================
// Mod_Map : 全画面の地図（右端のボタンから左へ開くパネル・分類のアイコン・名前の表示）
// 地図の画像は国土地理院 / OpenStreetMap から取得する（表示した範囲が伝わる）
// ============================================================
var MAP_BASES = {
  std: ['標準', 'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png', 18], pale: ['淡色', 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', 18],
  photo: ['写真', 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', 18], osm: ['OSM', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', 19]
};
// 分類の印は Data_Master の catMark（設定で変えられる）
var MP = null;

function mapPrefs() { var o = Object.assign({ base: 'pale', off: {}, rate: 0, names: true, log: true, stamp: false, road: false }, prefs().map || {}); if (!FEATURES.out) { o.log = true; o.stamp = o.road = false; } return o; }
ACT.openMap = function(el) { openMap(el && el.dataset.layer, el && el.dataset.id); };
function openMap(layer, id) {
  closeAllSheets();
  closeMap();
  var el = document.createElement('div');
  el.id = 'mapView';
  el.innerHTML = '<div id="mapCanvas"></div><div class="map-brand">ふたりの地図</div><div class="map-count" id="mapCount"></div><div class="map-panel" id="mapPanel"></div>' +
    '<div class="map-btns">' + [['base', '地図'], ['show', '表示'], ['find', '検索'], ['here', '現在地'], ['fit', '全体'], ['close', '閉じる']].map(function(b) { return '<button type="button" data-act="mapBtn" data-v="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '</div><div class="map-card" id="mapCard"></div>';
  document.body.appendChild(el);
  document.body.classList.add('locked');
  MP = { o: mapPrefs(), panel: '', q: '', sel: id ? 'log:' + id : '', layer: null, map: null };
  if (layer) { MP.o.log = layer === 'log'; MP.o.stamp = layer === 'stamp'; MP.o.road = layer === 'road'; }
  if (MP.o.road) loadHyaku();
  needLeaflet().then(function() {
    if (!MP || !$('mapCanvas')) return;
    MP.map = L.map($('mapCanvas'), { zoomControl: false }).setView([36.2, 137.8], 5);
    L.control.zoom({ position: 'bottomright' }).addTo(MP.map);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(MP.map);
    MP.layer = L.layerGroup().addTo(MP.map);
    setMapBase();
    MP.map.on('zoomend moveend', drawPins);
    MP.map.on('click', function() { MP.sel = ''; mapPanel(''); drawMapCard(); drawPins(); });
    fitMap();
    if (MP.sel) drawMapCard();
  }).catch(function(e) { toast(e.message); closeMap(); });
}
function closeMap() {
  if (MP && MP.map) MP.map.remove();
  MP = null;
  var el = $('mapView'); if (el) el.remove();
  if (!APP.sheets.length) document.body.classList.remove('locked');
}
function saveMapPrefs() { setPref('map', MP.o); }
function setMapBase() {
  var b = MAP_BASES[MP.o.base] || MAP_BASES.pale;
  if (MP.tile) MP.tile.remove();
  MP.tile = L.tileLayer(b[1], { maxZoom: 19, maxNativeZoom: b[2], attribution: MP.o.base === 'osm' ? '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' : '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>' }).addTo(MP.map);
}

// 表示の条件に合う点
function mapSpots() {
  var o = MP.o, out = [];
  if (o.log) sortedLogs().forEach(function(x) {
    if (!x.lat || !x.lng || o.off[x.category] || (o.rate && !(x.rating >= o.rate))) return;
    var m = catMark(x.category);
    out.push({ key: 'log:' + x.id, kind: 'log', id: x.id, at: [x.lat, x.lng], name: x.title, mark: m[0], color: 'pin-' + m[1], rating: x.rating || 0, sub: [dateKey(x.timestamp).slice(0, 10), x.category, x.address].filter(Boolean).join('・') });
  });
  if (o.stamp) { var st = stampStates(); STAMP_SPOTS.forEach(function(s) { out.push({ key: 'stamp:' + s.id, kind: 'stamp', id: s.id, at: [s.lat, s.lng], name: s.name, mark: '印', color: st[s.id] ? 'pin-1' : 'pin-0', rating: 0, sub: STAMP_CATS[s.cat].name + '・' + s.pref + (st[s.id] ? '・訪問済み' : '') }); }); }
  if (o.road) roads().forEach(function(r) { var s = roadStatus(r.id); out.push({ key: 'road:' + r.id, kind: 'road', id: r.id, at: r.from, to: r.to, name: r.name, mark: r.no, color: s === 'done' ? 'pin-2' : s === 'want' ? 'pin-1' : 'pin-5', rating: 0, sub: r.section + (s === 'done' ? '・走破済み' : s === 'want' ? '・走りたい' : '') }); });
  return out;
}

// 画面上で近いものは 1 つにまとめる（数字を出し、押すと広がる）
function drawPins() {
  if (!MP || !MP.map) return;
  var spots = mapSpots(), z = MP.map.getZoom(), view = MP.map.getBounds().pad(0.2), cells = {}, shown = 0;
  MP.layer.clearLayers();
  spots.forEach(function(s) {
    if (s.to) L.polyline([s.at, s.to], { color: '#5d6778', weight: 2, dashArray: '4 5', interactive: false }).addTo(MP.layer);
    if (!view.contains(s.at)) return;
    shown++;
    var p = MP.map.project(s.at, z), k = z >= 18 ? s.key : Math.floor(p.x / 46) + ':' + Math.floor(p.y / 46);
    (cells[k] = cells[k] || []).push(s);
  });
  var keys = Object.keys(cells), names = MP.o.names && (z >= 12 || keys.length <= 25);
  keys.forEach(function(k) {
    var g = cells[k].sort(function(a, b) { return (b.key === MP.sel) - (a.key === MP.sel) || b.rating - a.rating; }), s = g[0], many = g.length > 1;
    // まとまりは丸い数字、1 件は四角い印。評価は名前の後ろに書き、印には重ねない（★5 は金の縁）
    var html = many ? '<div class="cluster' + (s.key === MP.sel ? ' sel' : '') + '">' + g.length + '</div>' : '<div class="pin ' + s.color + (s.rating >= 5 ? ' best' : '') + (s.key === MP.sel ? ' sel' : '') + '">' + esc(s.mark) + '</div>' + (names ? '<div class="pin-name">' + esc(s.name) + (s.rating ? '<em>' + esc(Number(s.rating).toFixed(1)) + '</em>' : '') + '</div>' : '');
    L.marker(s.at, { icon: L.divIcon({ className: 'pin-wrap', html: html, iconSize: many ? [30, 30] : [22, 22], iconAnchor: many ? [15, 15] : [11, 11] }), zIndexOffset: s.key === MP.sel ? 1000 : s.rating * 10, title: s.name }).addTo(MP.layer).on('click', function() {
      if (many && s.key !== MP.sel) { var b = L.latLngBounds(g.map(function(x) { return x.at; })); if (b.getNorthEast().distanceTo(b.getSouthWest()) > 15) { MP.map.fitBounds(b, { padding: [70, 70], maxZoom: 17 }); return; } }
      MP.group = g; MP.sel = s.key; mapPanel(''); drawMapCard(); drawPins();
    });
  });
  $('mapCount').textContent = shown + ' 件';
}
function fitMap() {
  var s = mapSpots(), one = s.filter(function(x) { return x.key === MP.sel; })[0];
  if (one) MP.map.setView(one.at, 15); else if (s.length) MP.map.fitBounds(s.map(function(x) { return x.at; }), { padding: [50, 50], maxZoom: 14 });
  drawPins();
}
function drawMapCard() {
  var box = $('mapCard'), s = MP.sel && mapSpots().filter(function(x) { return x.key === MP.sel; })[0];
  box.classList.toggle('on', !!s);
  if (!s) return;
  var x = s.kind === 'log' ? store.get('log', s.id) : null, p = x ? photosOf(x) : [], same = (MP.group || []).filter(function(g) { return g.key !== s.key; });
  box.innerHTML = '<div class="row">' + (p.length ? '<div class="thumb">' + photoTag(p[0], 'thumb') + '</div>' : '<div class="pin ' + s.color + '">' + esc(s.mark) + '</div>') + '<div class="grow"><b class="ell blk">' + esc(s.name) + '</b>' + (s.rating ? ratingBlock(s.rating) : '') + '<div class="muted ell">' + esc(s.sub) + '</div></div></div>' +
    '<div class="row acts">' + (s.kind === 'log' ? '<button type="button" class="btn small primary" data-act="logOpen" data-id="' + esc(s.id) + '">記録を見る</button>' : s.kind === 'road' ? '<button type="button" class="btn small primary" data-act="roadOpen" data-id="' + esc(s.id) + '">くわしく</button>' : '<button type="button" class="btn small primary" data-act="stamp" data-id="' + esc(s.id) + '">スタンプ</button>') + '<a class="btn small" target="_blank" rel="noopener noreferrer" href="' + esc(mapUrl(s.kind === 'log' && x.address ? x.title + ' ' + x.address : s.at.join(','))) + '">Google マップ</a></div>' +
    (same.length ? '<div class="chips">' + same.slice(0, 12).map(function(g) { return '<button type="button" class="chip" data-act="mapPick" data-key="' + esc(g.key) + '">' + esc(g.name) + '</button>'; }).join('') + '</div>' : '');
  watchPhotos(box);
}
ACT.mapPick = function(el) {
  var s = mapSpots().filter(function(x) { return x.key === el.dataset.key; })[0];
  if (!s) return;
  if (!MP.group || !MP.group.some(function(g) { return g.key === s.key; })) MP.group = [];
  MP.sel = s.key; mapPanel('');
  MP.map.setView(s.at, Math.max(MP.map.getZoom(), 15));
  drawMapCard(); drawPins();
};

// ---- 右端のボタンとパネル ----
ACT.mapBtn = function(el) {
  var v = el.dataset.v;
  if (v === 'close') { closeMap(); return; }
  if (!MP.map) return;
  if (v === 'fit') { MP.sel = ''; mapPanel(''); drawMapCard(); fitMap(); return; }
  if (v === 'here') { mapPanel(''); locateMe(); return; }
  mapPanel(MP.panel === v ? '' : v);
};
function mapPanel(v) {
  MP.panel = v;
  document.querySelectorAll('.map-btns button').forEach(function(b) { b.classList.toggle('on', b.dataset.v === v); });
  var o = MP.o, cell = function(act, val, label, on) { return '<button type="button" class="' + (on ? 'on' : '') + '" data-act="mapSet" data-k="' + act + '" data-v="' + esc(val) + '" aria-pressed="' + !!on + '">' + esc(label) + '</button>'; };
  var lack = v === 'show' ? store.list('log').filter(function(x) { return !(x.lat && x.lng) && x.address; }).length : 0;
  $('mapPanel').className = 'map-panel p-' + v;
  $('mapPanel').innerHTML = v === 'base' ? '<div class="cells">' + Object.keys(MAP_BASES).map(function(k) { return cell('base', k, MAP_BASES[k][0], o.base === k); }).join('') + '</div>'
    : v === 'show' ? '<div class="cells">' + (FEATURES.out ? cell('layer', 'log', 'ログ', o.log) + cell('layer', 'stamp', '名所', o.stamp) + cell('layer', 'road', '百名道', o.road) : '') + cell('names', '1', '名前', o.names) + '</div><div class="cells">' + Object.keys(cats()).map(function(k) { return cell('cat', k, k, !o.off[k]); }).join('') + '</div><div class="cells">' + [[0, '全評価'], [3, '3.0〜'], [4, '4.0〜'], [5, '5.0']].map(function(r) { return cell('rate', r[0], r[1], o.rate === r[0]); }).join('') + '</div>' + (lack ? '<button type="button" class="wide" data-act="fillGeo">住所だけの ' + lack + ' 件の位置を調べる</button>' : '')
    : v === 'find' ? '<input type="search" data-input="mapFind" placeholder="店名・場所・タグ" aria-label="地図の中を検索"><div id="mapFound"></div>' : '';
  if (v === 'find') { INPUT.mapFind({ value: '' }); $('mapPanel').querySelector('input').focus(); }
}
ACT.mapSet = function(el) {
  var o = MP.o, k = el.dataset.k, v = el.dataset.v;
  if (k === 'base') { o.base = v; setMapBase(); }
  if (k === 'layer') { o[v] = !o[v]; if (v === 'road' && o.road) loadHyaku(); }
  if (k === 'names') o.names = !o.names;
  if (k === 'cat') { if (o.off[v]) delete o.off[v]; else o.off[v] = true; }
  if (k === 'rate') o.rate = Number(v);
  saveMapPrefs();
  mapPanel(MP.panel); drawMapCard(); drawPins();
};
INPUT.mapFind = function(el) {
  var q = el.value.trim(), l = mapSpots().filter(function(s) { var x = s.kind === 'log' ? store.get('log', s.id) : null; return !q || matches([s.name, s.sub, x ? x.memo + ' ' + tagsOf('log', x).join(' ') : ''].join(' '), q); });
  $('mapFound').innerHTML = l.slice(0, 8).map(function(s) { return '<button type="button" class="found" data-act="mapPick" data-key="' + esc(s.key) + '"><b class="ell blk">' + esc(s.name) + '</b><span class="muted ell blk">' + esc(s.sub) + '</span></button>'; }).join('') || '<p class="muted">見つかりません</p>';
};
function locateMe() {
  if (!navigator.geolocation) { toast('この端末では現在地を使えません'); return; }
  navigator.geolocation.getCurrentPosition(function(p) {
    if (!MP || !MP.map) return;
    var at = [p.coords.latitude, p.coords.longitude];
    if (MP.me) MP.me.remove();
    MP.me = L.circleMarker(at, { radius: 7, color: '#fff', weight: 2, fillColor: '#284379', fillOpacity: 1 }).addTo(MP.map);
    MP.map.setView(at, 14);
  }, function() { toast('現在地を取得できません'); }, { enableHighAccuracy: true, timeout: 10000 });
}
// 座標はサーバーで求めてシートに保存する（次からは求めない）
ACT.fillGeo = function(el) {
  var lack = store.list('log').filter(function(x) { return !(x.lat && x.lng) && x.address; }).slice(0, 20), ok = 0;
  el.disabled = true;
  lack.reduce(function(p, x) {
    return p.then(function() { return callApi('geocode', { query: x.address }); }).then(function(g) { if (g.found) { ok++; store.patch('log', x.id, { lat: g.lat, lng: g.lng }); } });
  }, Promise.resolve()).then(function() { toast(ok + ' 件の位置が分かりました'); if (MP) { mapPanel('show'); drawPins(); } }, function(e) { toast(e.message); });
};

// ============================================================
// Mod_Notify : お知らせ（上部の鈴と一覧）。届いた記録から端末で作る（サーバーに保存しない）
// 相手の投稿・ログ・返信・両想い、期限の前日と当日、からだの記録の忘れ、連休が近いこと
// アプリを開いている間（開いた時の同期も含む）は、スマホの通知としても出せる（設定で選ぶ）
// ============================================================
var KEY_NOTICE = 'couplelog-notice', NOTICE_DAYS = 14;

// d: { me, names, logs, notes, bodyOn, bodyToday, holidays: [{ name, startDate }] }。純粋な計算（テストできるように）
function buildNotices(d, now) {
  if (!d.me) return [];
  var out = [], other = d.names[2 - d.me] || '', mine = d.names[d.me - 1] || '', od = (d.disp || d.names)[2 - d.me] || other, since = new Date(now.getTime() - NOTICE_DAYS * 864e5);
  var recent = function(s) { var t = toDate(s); return t && t >= since; };
  var day = function(off) { var x = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off); return ymd(x); };
  var short = function(s) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 36 ? s.slice(0, 35) + '…' : s; };
  var byId = {};
  d.notes.forEach(function(n) { byId[n.id] = n; });
  if (other) {
    d.logs.forEach(function(l) { if (l.author === other && recent(l.updatedAt)) out.push({ key: 'log:' + l.id, at: dateKey(l.updatedAt), kind: 'log', title: od + 'がログを記録しました', sub: short(l.title), go: { log: l.id } }); });
    d.notes.forEach(function(n) {
      if (n.author !== other) return;
      if (!n.parent && recent(n.created)) out.push({ key: 'post:' + n.key, at: n.created, kind: 'memo', title: od + 'が投稿しました', sub: short(n.text), go: { note: n.key } });
      var p = n.parent && byId[n.parent];
      if (p && p.author === mine && recent(n.created)) out.push({ key: 'reply:' + n.key, at: n.created, kind: 'memo', title: od + 'が返信しました', sub: short(n.text), go: { note: p.key, thread: true } });
    });
  }
  // 相手が「買う」に入れた品目（1 日分をまとめて 1 件）
  var buy = (d.stocks || []).filter(function(x) { return x.need === '1' && String(x.changedBy) === String(3 - d.me) && recent(x.needAt); });
  if (buy.length) { var last = buy.map(function(x) { return dateKey(x.needAt); }).sort().pop(); out.push({ key: 'buy:' + last, at: last, kind: 'buy', title: od + 'が買うものを足しました', sub: short(buy.map(function(x) { return x.name; }).join('・')), go: { tab: 'wiki', shop: true } }); }
  d.notes.forEach(function(n) {
    if (n.parent) return;
    if (n.mutual && recent(n.x.updatedAt)) out.push({ key: 'both:' + n.key, at: dateKey(n.x.updatedAt), kind: 'heart', title: '両想いになりました', sub: short(n.text), go: { note: n.key } });
    if (n.due && !n.done && (n.due === day(0) || n.due === day(1))) out.push({ key: 'due:' + n.key + ':' + n.due, at: day(0), kind: 'due', title: n.due === day(0) ? '今日が期限です' : '明日が期限です', sub: short(n.text), go: { note: n.key } });
  });
  if (d.bodyOn && !d.bodyToday && now.getHours() >= 20) out.push({ key: 'body:' + day(0), at: day(0) + ' 20:00', kind: 'body', title: '今日のからだの記録がまだです', sub: '体調と習慣を記録しましょう', go: { tab: 'body' } });
  d.holidays.forEach(function(h) {
    var s = toDate(h.startDate); if (!s) return;
    var n = Math.round((new Date(s.getFullYear(), s.getMonth(), s.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if (n >= 1 && n <= 14) out.push({ key: 'hol:' + h.name + ':' + h.startDate, at: day(0), kind: 'plan', title: 'あと ' + n + ' 日で' + h.name, sub: h.startDate.slice(5).replace('-', '/') + 'から', go: { tab: 'plan' } });
  });
  out.sort(function(a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
  return out;
}
function noticeData() {
  var me = store.st.server.me, n = me ? me.n : 0, today = calKey(new Date());
  var cfg = n ? bodyCfg(String(n)) : {}, bodyOn = n && Object.keys(cfg).some(function(k) { return cfg[k].on; }) && store.list('habit').concat(store.list('body')).length > 0;
  var hl = [];
  try { hl = holidayLists().up.map(function(r) { return { name: r.rec ? r.rec.name : r.name, startDate: r.startDate || '' }; }).filter(function(h) { return h.startDate && h.name; }); } catch (e) {}
  return {
    me: n, names: names(), disp: dispNames(), stocks: store.list('stock'), logs: store.list('log'), notes: notes(), bodyOn: !!bodyOn, holidays: hl,
    bodyToday: store.list('body').some(function(r) { return r.who === String(n) && dateKey(r.date).slice(0, 10) === today; }) || store.list('hlog').some(function(r) { return r.who === String(n) && dateKey(r.date).slice(0, 10) === today; })
  };
}
function noticeState() { try { return JSON.parse(lsGet(KEY_NOTICE)) || {}; } catch (e) { return {}; } }
function saveNoticeState(s) { ['seen', 'sent'].forEach(function(k) { if (s[k] && s[k].length > 600) s[k] = s[k].slice(-600); }); lsSet(KEY_NOTICE, JSON.stringify(s)); }
// 初めての時は、今あるお知らせを既読にしてから始める（急にたくさん出さない）
function noticeList() {
  var l = buildNotices(noticeData(), new Date()), st = noticeState();
  if (!st.seen && store.st.server.me) { st.seen = l.filter(function(x) { return /^(log|post|reply|both):/.test(x.key); }).map(function(x) { return x.key; }); st.sent = l.map(function(x) { return x.key; }); saveNoticeState(st); }
  var seen = st.seen || [];
  l.forEach(function(x) { x.unread = seen.indexOf(x.key) < 0; });
  return l;
}
// 上部の鈴（未読の数）。新しいものはスマホの通知にも（設定がオンのとき、1 回だけ）
function renderBell() {
  var b = $('bell'); if (!b || !APP.ready) return;
  var l = noticeList(), n = l.filter(function(x) { return x.unread; }).length;
  b.innerHTML = icon('bell') + (n ? '<span class="bdot">' + (n > 9 ? '9+' : n) + '</span>' : '');
  b.setAttribute('aria-label', 'お知らせ' + (n ? '（未読 ' + n + ' 件）' : ''));
  sendNotices(l);
}
function sendNotices(l) {
  if (!prefs().notify || !window.Notification || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
  var st = noticeState(), sent = st.sent || [], fresh = l.filter(function(x) { return x.unread && sent.indexOf(x.key) < 0; });
  if (!fresh.length) return;
  st.sent = sent.concat(fresh.map(function(x) { return x.key; }));
  saveNoticeState(st);
  navigator.serviceWorker.ready.then(function(r) {
    var top = fresh.slice(0, 3);
    top.forEach(function(x) { r.showNotification(x.title, { body: x.sub, tag: x.key, icon: './icon-192.png', badge: './icon-192.png' }); });
    if (fresh.length > 3) r.showNotification('ほかに ' + (fresh.length - 3) + ' 件のお知らせ', { tag: 'more', icon: './icon-192.png' });
  }).catch(function() {});
}
var NOTICE_ICON = { buy: 'check', log: 'log', memo: 'reply', heart: 'heart', due: 'flag', body: 'body', plan: 'plan' };
ACT.notices = function() {
  var l = noticeList(), on = !!prefs().notify && window.Notification && Notification.permission === 'granted';
  APP.notices = l;
  openSheet('お知らせ', (l.length ? '<div class="nlist">' + l.map(function(x, i) {
    return '<button type="button" class="nrow' + (x.unread ? ' unread' : '') + ' k-' + x.kind + '" data-act="noticeGo" data-i="' + i + '">' + icon(NOTICE_ICON[x.kind] || 'plan') + '<span class="grow"><b>' + esc(x.title) + '</b><span class="muted blk ell">' + esc(x.sub) + '</span></span><span class="muted nwhen">' + esc(noticeWhen(x.at)) + '</span></button>';
  }).join('') + '</div>' : '<p class="muted gempty">お知らせはありません。相手の投稿や期限が近いものがあると、ここに出ます。</p>') +
    '<div class="card nset"><div class="row between"><span><b>スマホの通知</b><span class="muted blk">アプリを開いた時や開いている間に、新しいお知らせを通知します</span></span><button type="button" class="btn small' + (on ? ' on' : '') + '" data-act="noticePush">' + (on ? 'オン' : 'オフ') + '</button></div>' +
    (window.Notification && Notification.permission === 'denied' ? '<p class="muted">この端末では通知が止められています。端末の設定でこのアプリの通知を許可してください。</p>' : '') + '</div>');
  var st = noticeState(); st.seen = (st.seen || []).concat(l.filter(function(x) { return x.unread; }).map(function(x) { return x.key; })); saveNoticeState(st);
  renderBell();
};
function noticeWhen(at) {
  var d = toDate(at); if (!d) return '';
  var now = new Date(), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return days <= 0 ? (String(at).length > 10 ? String(at).slice(11, 16) : '今日') : days === 1 ? '昨日' : days + '日前';
}
ACT.noticeGo = function(el) {
  var x = (APP.notices || [])[Number(el.dataset.i)]; if (!x) return;
  closeAllSheets();
  if (x.go.log) { go('log'); openLog(x.go.log); return; }
  if (x.go.shop) setPref('wikiView', 'shop');
  if (x.go.tab) { go(x.go.tab); return; }
  if (x.go.note) {
    MV.q = ''; MV.tag = ''; MV.f = { want: false, due: false, done: false }; MV.pin = false; MV.both = false; MV.shown = 400;
    if (x.go.thread) MV.thread[x.go.note] = 'view';
    go('memo');
    var id = x.go.note.split(':')[1], a = document.querySelector('article.post[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    if (a) { a.scrollIntoView({ block: 'center' }); a.classList.add('flash'); setTimeout(function() { a.classList.remove('flash'); }, 1600); }
  }
};
ACT.noticePush = function(el) {
  if (!window.Notification || !navigator.serviceWorker) { toast('この端末では通知を使えません'); return; }
  if (prefs().notify && Notification.permission === 'granted') { setPref('notify', false); el.textContent = 'オフ'; el.classList.remove('on'); return; }
  Notification.requestPermission().then(function(p) {
    if (p !== 'granted') { toast('通知が許可されませんでした'); return; }
    setPref('notify', true); el.textContent = 'オン'; el.classList.add('on');
    var st = noticeState(); st.sent = (st.sent || []).concat(noticeList().map(function(x) { return x.key; })); saveNoticeState(st); // 今あるものは送らない
    toast('通知をオンにしました');
  });
};

// ============================================================
// Mod_Review : 振り返り（月・年のまとめを 1 枚の画像に。SNS に載せる・保存する）
// 端末の中で canvas に描く。地図は地理院タイル（淡色）を広めの縮尺で（住まいの辺りが分からないよう、拡大しすぎない）
// ============================================================
var RV = null, REVIEW_MAX_ZOOM = 9;

// 期間の記録をまとめる（純粋な計算）。mode: 'month' | 'year'
function reviewData(logs, mode, d) {
  var key = mode === 'year' ? String(d.getFullYear()) : ym(d), len = key.length;
  var list = logs.filter(function(l) { return dateKey(l.timestamp).slice(0, len) === key; });
  var rated = list.filter(function(l) { return Number(l.rating) > 0; }), cats = {}, months = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  list.forEach(function(l) { cats[l.category || 'その他'] = (cats[l.category || 'その他'] || 0) + 1; months[Number(dateKey(l.timestamp).slice(5, 7)) - 1]++; });
  var catList = Object.keys(cats).map(function(k) { return [k, cats[k]]; }).sort(function(a, b) { return b[1] - a[1]; });
  var best = rated.slice().sort(function(a, b) { return Number(b.rating) - Number(a.rating) || (dateKey(a.timestamp) < dateKey(b.timestamp) ? -1 : 1); }).slice(0, 3);
  return {
    key: key, count: list.length, avg: rated.length ? Math.round(rated.reduce(function(s, l) { return s + Number(l.rating); }, 0) / rated.length * 10) / 10 : null,
    topCat: catList.length ? catList[0][0] : '', cats: catList, best: best, months: months,
    points: list.filter(function(l) { return Number(l.lat) && Number(l.lng); }).map(function(l) { return [Number(l.lat), Number(l.lng)]; }),
    // 写真は評価の高い記録から 1 枚ずつ（新しい写真 = id、前の版の写真 = url）
    photos: best.concat(list.filter(function(l) { return best.indexOf(l) < 0 && Number(l.rating) >= 4; })).map(function(l) { var id = splitList(l.photoIds)[0], u = splitList(l.photoUrls)[0]; return id ? { id: id } : u ? { url: u } : null; }).filter(Boolean).slice(0, 3)
  };
}
// 点が全部入る縮尺（上限 REVIEW_MAX_ZOOM）と中心（世界座標の画素）
function reviewView(points, w, h) {
  var wx = function(lng, z) { return (lng + 180) / 360 * 256 * Math.pow(2, z); };
  var wy = function(lat, z) { var s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, z); };
  for (var z = REVIEW_MAX_ZOOM; z >= 3; z--) {
    var xs = points.map(function(p) { return wx(p[1], z); }), ys = points.map(function(p) { return wy(p[0], z); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    if (x1 - x0 <= w * 0.8 && y1 - y0 <= h * 0.8) return { z: z, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, px: function(p) { return [wx(p[1], z), wy(p[0], z)]; } };
  }
  return null;
}

ACT.review = function(el) {
  RV = { mode: el.dataset.v === 'year' ? 'year' : 'month', date: new Date((PV && PV.date) || new Date()), map: true, photo: true, name: true, url: '', blob: null, seq: 0 };
  openSheet('振り返り', '<div class="rv"><div class="seg" id="rvSeg"></div><div class="section rvnav"><button type="button" class="icon-btn" data-act="rvMove" data-v="-1" aria-label="前へ">' + icon('left') + '</button><h3 id="rvLabel"></h3><button type="button" class="icon-btn" data-act="rvMove" data-v="1" aria-label="次へ">' + icon('right') + '</button></div>' +
    '<div class="chips wrap rvopt"><label class="chip wd"><input type="checkbox" data-change="rvOpt" name="map" checked>地図</label><label class="chip wd"><input type="checkbox" data-change="rvOpt" name="photo" checked>写真</label><label class="chip wd"><input type="checkbox" data-change="rvOpt" name="name" checked>ふたりの名前</label></div>' +
    '<div class="rvimg" id="rvBox"><p class="muted">作っています…</p></div>' +
    '<p class="muted">地図は広めの縮尺で、写真は評価の高い記録から選びます。載せる前に内容を確かめてください。</p>' +
    '<div class="form-foot stick"><button type="button" class="btn" data-act="rvSave">画像を保存</button><button type="button" class="btn primary" data-act="rvShare">共有する</button></div></div>', { onClose: function() { if (RV && RV.url) URL.revokeObjectURL(RV.url); RV = null; } });
  drawReview();
};
function drawReview() {
  if (!RV) return;
  $('rvSeg').innerHTML = [['month', '月'], ['year', '年']].map(function(m) { return '<button type="button" class="' + (RV.mode === m[0] ? 'on' : '') + '" data-act="rvMode" data-v="' + m[0] + '">' + m[1] + 'の振り返り</button>'; }).join('');
  $('rvLabel').textContent = RV.mode === 'year' ? RV.date.getFullYear() + '年' : RV.date.getFullYear() + '年' + (RV.date.getMonth() + 1) + '月';
  var seq = ++RV.seq;
  $('rvBox').innerHTML = '<p class="muted">作っています…</p>';
  reviewImage(reviewData(store.list('log'), RV.mode, RV.date), RV).then(function(blob) {
    if (!RV || seq !== RV.seq) return;
    if (RV.url) URL.revokeObjectURL(RV.url);
    RV.blob = blob; RV.url = URL.createObjectURL(blob);
    $('rvBox').innerHTML = '<img src="' + RV.url + '" alt="振り返りの画像">';
  }).catch(function(e) { if (RV && seq === RV.seq) $('rvBox').innerHTML = '<p class="muted">画像を作れませんでした（' + esc(e.message || '') + '）</p>'; });
}
ACT.rvMode = function(el) { RV.mode = el.dataset.v; drawReview(); };
ACT.rvMove = function(el) { var d = RV.date, k = Number(el.dataset.v); RV.date = RV.mode === 'year' ? new Date(d.getFullYear() + k, d.getMonth(), 1) : new Date(d.getFullYear(), d.getMonth() + k, 1); drawReview(); };
INPUT.rvOpt = function(el) { RV[el.name] = el.checked; drawReview(); };
function reviewFile() { return new File([RV.blob], 'futarilog-' + reviewData([], RV.mode, RV.date).key + '.png', { type: 'image/png' }); }
ACT.rvSave = function() {
  if (!RV || !RV.blob) return;
  var a = document.createElement('a'); a.href = RV.url; a.download = reviewFile().name; document.body.appendChild(a); a.click(); a.remove();
  toast('画像を保存しました');
};
ACT.rvShare = function() {
  if (!RV || !RV.blob) return;
  var f = reviewFile();
  if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'ふたりログ ' + $('rvLabel').textContent }).catch(function() {});
  else { ACT.rvSave(); toast('この端末では共有できないので、画像を保存しました'); }
};

// ---- 画像を描く ----
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim() || '#333'; }
function rvPhoto(ph) {
  if (ph.url) return new Promise(function(res) { var u = legacyImg(ph.url, 's1000'), im = new Image(); if (!u) { res(null); return; } im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = function() { res(im); }; im.onerror = function() { res(null); }; im.src = u; });
  var id = ph.id;
  return photoGet(id).catch(function() { return null; }).then(function(p) {
    if (p && (p.full || p.thumb)) return p.full || p.thumb;
    return callApi('getPhotos', { ids: [id], size: 'thumb' }).then(function(res) { return res[id] ? fromBase64(res[id].mime, res[id].data) : null; });
  }).then(function(b) { return b ? loadImage(b) : null; }).catch(function() { return null; });
}
function rvTile(z, x, y) {
  return new Promise(function(res) {
    var n = Math.pow(2, z), im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function() { res(im); }; im.onerror = function() { res(null); };
    im.src = 'https://cyberjapandata.gsi.go.jp/xyz/pale/' + z + '/' + ((x % n) + n) % n + '/' + y + '.png';
  });
}
function rvMap(points, w, h) {
  var v = reviewView(points, w, h);
  if (!v) return Promise.resolve(null);
  var x0 = v.cx - w / 2, y0 = v.cy - h / 2, tiles = [];
  for (var tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + w) / 256); tx++) for (var ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + h) / 256); ty++) if (ty >= 0 && ty < Math.pow(2, v.z)) tiles.push([tx, ty]);
  return Promise.all(tiles.map(function(t) { return rvTile(v.z, t[0], t[1]); })).then(function(ims) {
    if (ims.some(function(im) { return !im; })) return null; // 欠けた地図は載せない
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.filter = 'grayscale(.55) sepia(.18) contrast(.95)';
    tiles.forEach(function(t, i) { g.drawImage(ims[i], t[0] * 256 - x0, t[1] * 256 - y0); });
    g.filter = 'none';
    points.forEach(function(p) { var q = v.px(p); g.beginPath(); g.arc(q[0] - x0, q[1] - y0, 9, 0, Math.PI * 2); g.fillStyle = cssVar('red'); g.globalAlpha = .82; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); });
    return c;
  });
}
function rvFit(g, s, w) { s = String(s || ''); if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }
function rvRound(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function reviewImage(d, o) {
  var W = 1080, P = 72, IW = W - P * 2, MAP_H = 380, PH = Math.floor((IW - 24) / 3);
  var wantPhotos = o.photo && d.photos.length, wantMap = o.map && d.points.length;
  return Promise.all([wantPhotos ? Promise.all(d.photos.map(rvPhoto)) : [], wantMap ? rvMap(d.points, IW, MAP_H).catch(function() { return null; }) : null]).then(function(r) {
    var photos = (r[0] || []).filter(Boolean), map = r[1], font = getComputedStyle(document.body).fontFamily;
    var C = { bg: cssVar('card'), ink: cssVar('ink'), ink2: cssVar('ink2'), muted: cssVar('muted'), line: cssVar('line'), line2: cssVar('line2'), gold: cssVar('gold'), accent: cssVar('accent') };
    var catRows = d.cats.slice(0, 5), H = P + 200 + 190 + (photos.length ? PH + 48 : 0) + (map ? MAP_H + 48 : 0) + (d.best.length ? 70 + d.best.length * 92 : 0) + (catRows.length ? 64 + catRows.length * 44 : 0) + (o.mode === 'year' ? 230 : 0) + 110;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), y = P, f = function(px, wt) { g.font = (wt || 400) + ' ' + px + 'px ' + font; };
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = C.line2; g.lineWidth = 2; g.strokeRect(24, 24, W - 48, H - 48);
    g.textBaseline = 'alphabetic'; g.fillStyle = C.ink2; f(28, 700); g.fillText('ふたりログ', P, y + 28);
    var label = o.mode === 'year' ? o.date.getFullYear() + '年' : o.date.getFullYear() + '年' + (o.date.getMonth() + 1) + '月';
    g.fillStyle = C.ink; f(62, 700); g.fillText(label + 'の振り返り', P, y + 110);
    var nm = dispNames().filter(Boolean);
    g.fillStyle = C.muted; f(30, 400); g.fillText(o.name && nm.length ? nm.join(' と ') : 'ふたりの記録', P, y + 162);
    y += 200; g.fillStyle = C.line; g.fillRect(P, y, IW, 2); y += 24;
    // 数字 3 つ
    [[String(d.count), '件の記録'], [d.avg ? d.avg.toFixed(1) : '—', '平均の評価'], [d.topCat || '—', 'いちばん多い分類']].forEach(function(k, i) {
      var x = P + i * (IW / 3);
      g.fillStyle = i === 1 ? C.gold : C.ink2; f(i === 2 ? 50 : 86, 700); g.fillText(rvFit(g, k[0], IW / 3 - 20), x, y + 100);
      g.fillStyle = C.muted; f(26, 400); g.fillText(k[1], x, y + 142);
    });
    y += 166;
    if (photos.length) {
      photos.forEach(function(im, i) {
        var x = P + i * (PH + 12), s = Math.min(im.width, im.height);
        g.save(); rvRound(g, x, y, PH, PH, 14); g.clip(); g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, x, y, PH, PH); g.restore();
      });
      y += PH + 48;
    }
    if (map) { g.save(); rvRound(g, P, y, IW, MAP_H, 14); g.clip(); g.drawImage(map, P, y); g.restore(); g.strokeStyle = C.line2; g.lineWidth = 2; rvRound(g, P, y, IW, MAP_H, 14); g.stroke(); y += MAP_H + 48; }
    if (d.best.length) {
      g.fillStyle = C.ink2; f(30, 700); g.fillText('評価の高かった記録', P, y + 30); y += 70;
      d.best.forEach(function(l, i) {
        g.fillStyle = C.muted; f(28, 700); g.fillText(String(i + 1), P, y + 40);
        g.fillStyle = C.ink; f(34, 700); g.fillText(rvFit(g, l.title || '無題', IW - 240), P + 50, y + 38);
        g.fillStyle = C.muted; f(24, 400); g.fillText(rvFit(g, [l.category, dateKey(l.timestamp).slice(5, 10).replace('-', '/')].filter(Boolean).join('・'), IW - 240), P + 50, y + 74);
        g.fillStyle = C.ink; f(44, 700); g.textAlign = 'right'; g.fillText(Number(l.rating).toFixed(1), W - P, y + 44); g.textAlign = 'left';
        g.fillStyle = C.gold; g.fillRect(W - P - 110, y + 60, 110 * Math.min(1, Number(l.rating) / 5), 4);
        y += 92;
      });
    }
    if (catRows.length) {
      y += 14; g.fillStyle = C.ink2; f(30, 700); g.fillText('分類', P, y + 30); y += 64;
      var mx = catRows[0][1];
      catRows.forEach(function(k) {
        g.fillStyle = C.ink; f(26, 400); g.fillText(rvFit(g, k[0], 220), P, y + 26);
        g.fillStyle = C.line; g.fillRect(P + 240, y + 14, IW - 340, 6); g.fillStyle = C.accent; g.fillRect(P + 240, y + 14, (IW - 340) * k[1] / mx, 6);
        g.fillStyle = C.muted; g.textAlign = 'right'; g.fillText(k[1] + '件', W - P, y + 26); g.textAlign = 'left';
        y += 44;
      });
    }
    if (o.mode === 'year') {
      y += 20; g.fillStyle = C.ink2; f(30, 700); g.fillText('月ごとの記録', P, y + 30); y += 60;
      var mm = Math.max.apply(null, d.months.concat([1])), bw = IW / 12;
      d.months.forEach(function(n, i) {
        var bh = 110 * n / mm, x = P + i * bw;
        g.fillStyle = n ? C.accent : C.line; g.fillRect(x + bw * 0.28, y + 110 - Math.max(bh, 3), bw * 0.44, Math.max(bh, 3));
        g.fillStyle = C.muted; f(20, 400); g.textAlign = 'center'; g.fillText(String(i + 1), x + bw / 2, y + 140); g.textAlign = 'left';
      });
      y += 170;
    }
    g.fillStyle = C.muted; f(22, 400);
    g.fillText(map ? '地図: 国土地理院（地理院タイル）' : '', P, H - P + 10);
    g.textAlign = 'right'; g.fillStyle = C.ink2; f(24, 700); g.fillText('#ふたりログ', W - P, H - P + 10); g.textAlign = 'left';
    return new Promise(function(res, rej) { c.toBlob(function(b) { if (b) res(b); else rej(new Error('画像にできません')); }, 'image/png'); });
  });
}

// ============================================================
// Mod_Cats : 分類と評価の設定（ふたりで共有。設定シートの categories に { v: 2, list } で保存）
// 評価は記録の 1〜5 番目の欄に位置で入るので、項目は並べ替えず、空欄は最後だけにする
// 分類の名前を変えたら、過去の記録の分類も新しい名前に直す（行は消さない・隠すだけ）
// ============================================================
var CE = null;

function saveCatList(list) {
  var value = { v: 2, list: list.map(function(c) { return { name: c.name, sub: c.sub, prices: c.prices, priceLabel: c.priceLabel, scores: c.scores, hints: c.hints, mark: c.mark, color: c.color, hidden: c.hidden, recipe: c.recipe }; }) };
  store.st.server.settings.categories = value;
  store.raw('saveSettings', { key: 'categories', value: value });
  renderSoon();
}
// 1 行に 1 つ（重複と空行を除く）
function catLines(s) { var out = []; String(s || '').split(/\r?\n/).forEach(function(t) { t = t.trim().slice(0, 30); if (t && out.indexOf(t) < 0) out.push(t); }); return out.slice(0, 60); }
// 入力を確かめて定義にする。エラーなら { error }
function catFromForm(v, list, oldName) {
  var name = String(v.name || '').trim().replace(/,/g, '、');
  if (!name) return { error: '分類の名前を入れてください' };
  if (name.length > 16) return { error: '分類の名前は 16 文字までにしてください' };
  if (list.some(function(c) { return c.name === name && c.name !== oldName; })) return { error: '同じ名前の分類があります' };
  var scores = [], hints = [], gap = false;
  for (var i = 0; i < 5; i++) {
    var s = String(v['s' + i] || '').trim().slice(0, 16), h = String(v['h' + i] || '').trim().slice(0, 60);
    if (!s) { if (h) return { error: (i + 1) + ' 番目の評価項目の名前を入れてください' }; gap = true; continue; }
    if (gap) return { error: '評価項目の空欄は最後にまとめてください（記録の欄が位置で決まるため）' };
    scores.push(s); hints.push(h);
  }
  return { def: catDef(name, { sub: catLines(v.sub), prices: catLines(v.prices), priceLabel: String(v.priceLabel || '').trim().slice(0, 10) || '価格帯', scores: scores, hints: hints, mark: String(v.mark || '').trim().slice(0, 2) || name.slice(0, 1), color: Number(v.color) || 0, hidden: v.hidden === 'on', recipe: v.recipe === 'on' }) };
}
// 評価項目の名前を変えた・外した欄のうち、過去の記録に値が入っているもの（[欄の番号, 前の名前, 件数]）
function scoreChanges(before, after, logs) {
  var out = [];
  before.forEach(function(t, i) {
    if (after[i] === t) return;
    var n = logs.filter(function(l) { return Number(l['s' + (i + 1)]) > 0 || (parseSc(l.sc1) || { s: [] }).s[i] || (parseSc(l.sc2) || { s: [] }).s[i]; }).length;
    if (n) out.push([i + 1, t, n]);
  });
  return out;
}
function catLogs(name) { return store.list('log').filter(function(l) { return l.category === name; }); }

ACT.catSettings = function() {
  var list = allCats(), count = {};
  store.list('log').forEach(function(l) { count[l.category] = (count[l.category] || 0) + 1; });
  var body = '<p class="muted">ふたりで共有します。分類を選ぶと、中分類・価格の選択肢・評価の項目を変えられます。使わない分類は隠せます（記録は消えません）。</p>' +
    '<div class="clist">' + list.map(function(c, i) {
      return '<div class="crow' + (c.hidden ? ' hid' : '') + '"><button type="button" class="grow cmain" data-act="catEdit" data-i="' + i + '"><i class="cmark pin-' + c.color + '">' + esc(c.mark) + '</i><span class="grow"><b>' + esc(c.name) + '</b><span class="muted blk ell">' + (c.hidden ? '隠しています・' : '') + '記録 ' + (count[c.name] || 0) + ' 件・評価 ' + (c.scores.length ? c.scores.map(esc).join('／') : 'なし') + '</span></span></button>' +
        '<button type="button" class="icon-btn" data-act="catMove" data-i="' + i + '" data-v="-1" aria-label="上へ"' + (i ? '' : ' disabled') + '>' + icon('up') + '</button><button type="button" class="icon-btn" data-act="catMove" data-i="' + i + '" data-v="1" aria-label="下へ"' + (i < list.length - 1 ? '' : ' disabled') + '>' + icon('down') + '</button></div>';
    }).join('') + '</div><button type="button" class="btn more" data-act="catEdit" data-i="-1">' + icon('plus') + '分類を追加</button>';
  if (APP.sheets.length && topSheet().querySelector('.clist')) { topSheet().querySelector('.sheet-body').innerHTML = body; return; }
  openSheet('分類と評価', body);
};
ACT.catMove = function(el) {
  var list = allCats(), i = Number(el.dataset.i), j = i + Number(el.dataset.v);
  if (j < 0 || j >= list.length) return;
  var t = list[i]; list[i] = list[j]; list[j] = t;
  saveCatList(list); ACT.catSettings();
};
ACT.catEdit = function(el) {
  var list = allCats(), i = Number(el.dataset.i), c = i >= 0 ? list[i] : catDef('', { color: 0, mark: '' }), isNew = i < 0;
  CE = { i: i, old: c.name, scores: c.scores.slice(), sure: false };
  var n = isNew ? 0 : catLogs(c.name).length;
  var rows = [0, 1, 2, 3, 4].map(function(k) { return '<div class="cscore"><span class="cnum">' + (k + 1) + '</span><input name="s' + k + '" value="' + esc(c.scores[k] || '') + '" placeholder="' + (k === 0 ? '例: 味' : '（使わないなら空欄）') + '" aria-label="評価項目 ' + (k + 1) + '" maxlength="16"><input name="h' + k + '" value="' + esc(c.hints[k] || '') + '" placeholder="5 の目安（例: とてもおいしい）" aria-label="評価項目 ' + (k + 1) + ' の 5 の目安" maxlength="60"></div>'; }).join('');
  openSheet(isNew ? '分類を追加' : '分類を編集', '<form class="form cedit" data-submit="catSave" id="catForm">' +
    '<label><span>分類の名前</span><input name="name" value="' + esc(c.name) + '" required maxlength="16" placeholder="例: カフェ巡り"></label>' +
    (n ? '<p class="muted">この分類の記録が ' + n + ' 件あります。名前を変えると、その記録の分類も新しい名前に直します。</p>' : '') +
    '<div class="two"><label><span>地図と一覧の印（1〜2 文字）</span><input name="mark" value="' + esc(c.mark) + '" maxlength="2" placeholder="例: 珈"></label><div><span class="lbl">印の色</span><div class="cpick">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function(k) { return '<label class="cdotpick"><input type="radio" name="color" value="' + k + '"' + (k === c.color ? ' checked' : '') + '><i class="pin-' + k + '"></i></label>'; }).join('') + '</div></div></div>' +
    '<label><span>中分類（1 行に 1 つ）</span><textarea name="sub" rows="4" placeholder="例:\n喫茶店\nスタンド">' + esc(c.sub.join('\n')) + '</textarea></label>' +
    '<div class="two"><label><span>価格の欄の名前</span><input name="priceLabel" value="' + esc(c.priceLabel) + '" maxlength="10" placeholder="価格帯"></label><span class="muted chint">「所要時間」「入場料」などにも変えられます</span></div>' +
    '<label><span>その選択肢（1 行に 1 つ。空なら欄を出さない）</span><textarea name="prices" rows="3" placeholder="例:\n〜1,000円\n1,000〜2,000円">' + esc(c.prices.join('\n')) + '</textarea></label>' +
    '<div class="lbl">評価の項目（最大 5 つ）</div><p class="muted">どの項目も「5 に近いほど良い」形にしてください。「また行きたい」のような結果や、「甘さ」のような好みの強さは避けると、総合評価（項目の平均）が正しくなります。</p>' +
    (n ? '<p class="muted">記録の値は 1〜5 番目の欄に入っています。項目の名前を変えると、過去の値はその新しい名前で表示されます。</p>' : '') + rows +
    '<label class="chk"><input type="checkbox" name="recipe"' + (c.recipe ? ' checked' : '') + '>感想の欄に「レシピのひな形」のボタンを出す</label>' +
    (isNew ? '' : '<label class="chk"><input type="checkbox" name="hidden"' + (c.hidden ? ' checked' : '') + '>この分類を隠す（記録は残り、選ぶ一覧から外れます）</label>') +
    '<p class="muted cwarn" id="catWarn" hidden></p>' +
    '<div class="form-foot stick">' + (!isNew && !n ? '<button type="button" class="btn danger" data-act="catDel">消す</button>' : '') + '<button type="button" class="btn" data-act="closeSheet">やめる</button><button type="submit" class="btn primary">保存</button></div></form>', { form: 'catForm', save: '保存' });
};
SUBMIT.catSave = function(f) {
  var list = allCats(), v = formValues(f);
  v.hidden = f.elements.hidden && f.elements.hidden.checked ? 'on' : ''; v.recipe = f.elements.recipe.checked ? 'on' : '';
  var r = catFromForm(v, list, CE.old), warn = $('catWarn');
  if (r.error) { warn.textContent = r.error; warn.hidden = false; return; }
  var logs = CE.i >= 0 ? catLogs(CE.old) : [], ch = scoreChanges(CE.scores, r.def.scores, logs);
  // 値が入っている欄の項目を変えるときは、もう一度押してもらう
  if (ch.length && !CE.sure) {
    CE.sure = true;
    warn.textContent = ch.map(function(x) { return x[0] + ' 番目「' + x[1] + '」→「' + (r.def.scores[x[0] - 1] || 'なし') + '」（値のある記録 ' + x[2] + ' 件）'; }).join('、') + '。過去の値は新しい項目として表示されます。よければもう一度「保存」を押してください。';
    warn.hidden = false; return;
  }
  if (CE.i >= 0) list[CE.i] = r.def; else list.push(r.def);
  saveCatList(list);
  var renamed = CE.i >= 0 && CE.old && CE.old !== r.def.name ? renameCategory(CE.old, r.def.name) : 0;
  closeSheet(); ACT.catSettings();
  toast(renamed ? '保存しました。記録 ' + renamed + ' 件の分類を「' + r.def.name + '」に直しました' : '保存しました');
};
// 分類の名前を変えたとき: 記録・気になる（前の版）の分類を直す。選んでいた絞り込みや前回の分類も
function renameCategory(from, to) {
  var n = 0;
  store.list('log').forEach(function(l) { if (l.category === from) { store.patch('log', l.id, { category: to }); n++; } });
  store.list('wish').forEach(function(w) { if (w.category === from) store.patch('wish', w.id, { category: to }); });
  if (prefs().lastCat === from) setPref('lastCat', to);
  if (LV.cat === from) LV.cat = to;
  return n;
}
ACT.catDel = function(el) {
  if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = '本当に消す'; return; }
  var list = allCats(); list.splice(CE.i, 1);
  saveCatList(list); closeSheet(); ACT.catSettings(); toast('分類を消しました');
};

// ============================================================
// Mod_Wiki : ふたりの手帖（夫婦の wiki）。家事の分担・お金のルール・暮らしのコツなどをページにまとめる
// ページはシート「ふたりの手帖」の 1 行。ふたりとも編集でき、最後に直した人（editedBy = 1 / 2）を残す
// 本文の書き方: 「## 見出し」「- 箇条書き」「1. 番号」「[ ] チェック」「A | B | C で表」。#タグ と URL も使える
// ============================================================
var WIKI_SECTIONS = ['家事', 'お金', '暮らし', '料理', '健康', '決めごと', 'コツ・ナレッジ', 'その他'];
var WV = { q: '', sec: '' };

// ひな形（{1} {2} はふたりの名前に置きかえる）
var WIKI_TPL = [
  { name: '白紙', section: 'その他', title: '', body: '' },
  { name: '家事の分担', section: '家事', title: '家事の分担', body: ['## 毎日の家事', '家事 | 担当 | メモ', '夕食づくり | {1} |', '食器洗い | {2} |', '洗濯 | ふたり |', 'ゴミ出し | {1} | 曜日はゴミの日のページへ', '', '## ときどきの家事', '家事 | 担当 | 頻度', 'お風呂掃除 | {2} | 週 1', 'トイレ掃除 | {1} | 週 1', '布団を干す | ふたり | 月 1', '', '## 決めたこと', '- 手が空いている方が先にやる', '- 体調が悪い日は無理をしない', '[ ] 3 か月に一度、分担を見直す'].join('\n') },
  { name: 'お金のルール', section: 'お金', title: 'お金のルール', body: ['## 共通の財布', '- 毎月 　円ずつ入れる', '- 食費・日用品・家賃はここから払う', '', '## 相談すること', '- 　円以上の買い物は相談する', '', '## 毎月の支払い', '項目 | 金額 | 支払日 | 担当', '家賃 |  | 27 日 | {1}', '電気・ガス・水道 |  | 引き落とし | {2}'].join('\n') },
  { name: '家のこと', section: '暮らし', title: '家のこと', body: ['## ゴミの日', '曜日 | 種類', '月・木 | 燃えるごみ', '水 | 資源ごみ', '', '## 家電と保証', '名前 | 買った日 | 保証', '冷蔵庫 |  |', '', '## 困ったときの連絡先', '- 管理会社：', '- 水まわり：'].join('\n') },
  { name: 'コツ・やり方', section: 'コツ・ナレッジ', title: '', body: ['## やり方', '1. ', '2. ', '', '## コツ', '- ', '', '## 参考', '- '].join('\n') },
  { name: 'チェックリスト', section: '決めごと', title: '', body: ['## 出かける前', '[ ] 戸締まり', '[ ] ガスの元栓', '[ ] エアコン'].join('\n') }
];
function tplText(s) { var d = dispNames(); return String(s).replace(/\{1\}/g, d[0]).replace(/\{2\}/g, d[1]); }

function wikiPages() { return store.list('wiki'); }
function wikiSec(x) { return x.section || 'その他'; }
function wikiPinned(x) { return x.pinned === 'true' || x.pinned === '1' || x.pinned === true; }
// 本文の 1 行目（見出し・表・印を除く）を、一覧の説明に
function wikiExcerpt(body) {
  var l = String(body || '').split('\n').map(function(t) { return t.trim(); }).filter(function(t) { return t && !/^#{2,3}\s/.test(t) && t.indexOf('|') < 0; })[0] || '';
  return l.replace(/^(\[[ xX]?\]|[-・*]|\d+[.．)])\s*/, '');
}
function wikiWho(x) { var n = Number(x.editedBy) || authorNo(x.author); return n ? person(n).name : dispName(x.author); }

// 本文の表示と書式のボタンは Core_Md.js（ログと共通）
function wikiHtml(body) { return mdHtml(body, [], '', true); }

// ---- 一覧 ----
// 手帖のタブ: 上で「買い物ボード」と「ページ」を切り替える（端末ごとに覚える）
function wikiTabs(view) { return '<div class="wseg" role="tablist" aria-label="手帖の表示">' + [['shop', '買い物ボード'], ['pages', 'ページ']].map(function(t) { var on = t[0] === view; return '<button type="button" role="tab" class="' + (on ? 'on' : '') + '" aria-selected="' + on + '" data-act="wikiView" data-v="' + t[0] + '">' + t[1] + (t[0] === 'shop' ? '<small>' + stockItems().filter(stockNeed).length + '</small>' : '') + '</button>'; }).join('') + '</div>'; }
ACT.wikiView = function(el) { setPref('wikiView', el.dataset.v); RENDER.wiki(); };
RENDER.wiki = function() {
  if (prefs().wikiView !== 'pages') { $('main').innerHTML = wikiTabs('shop') + '<div id="stockBox">' + stockBoard() + '</div>'; return; }
  var secs = WIKI_SECTIONS.concat(wikiPages().map(wikiSec).filter(function(s) { return WIKI_SECTIONS.indexOf(s) < 0; })).filter(function(s, i, a) { return a.indexOf(s) === i && wikiPages().some(function(x) { return wikiSec(x) === s; }); });
  $('main').innerHTML = wikiTabs('pages') + '<p class="muted wkhead">家事の分担やお金のルール、暮らしのコツを、ふたりでまとめておく場所です。</p>' +
    '<div class="row mfilter"><input type="search" class="grow" placeholder="手帖を検索" value="' + esc(WV.q) + '" data-input="wikiQ" aria-label="手帖を検索"><button type="button" class="btn primary small" data-act="wikiNew">' + icon('plus') + 'ページ</button></div>' +
    (secs.length > 1 ? tagStrip(['<button type="button" class="chip' + (WV.sec ? '' : ' on') + '" data-act="wikiSecF" data-v="">すべて</button>'].concat(secs.map(function(s) { return '<button type="button" class="chip' + (WV.sec === s ? ' on' : '') + '" data-act="wikiSecF" data-v="' + esc(s) + '">' + esc(s) + '</button>'; })).join('')) : '') +
    '<div id="wikiList"></div>';
  RENDER.wikiList();
};
RENDER.wikiList = function() {
  if (!$('wikiList')) return;
  var all = wikiPages(), l = all.filter(function(x) { return (!WV.sec || wikiSec(x) === WV.sec) && (!WV.q || matches([x.title, x.body, x.section].join(' '), WV.q)); });
  l.sort(function(a, b) { return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')); });
  var row = function(x) { return '<button type="button" class="wkrow" data-act="wikiOpen" data-id="' + esc(x.id) + '"><span class="grow"><b class="ell blk">' + (wikiPinned(x) ? icon('pin') : '') + esc(x.title || '無題') + '</b><span class="muted ell blk">' + esc(wikiExcerpt(x.body) || '（本文なし）') + '</span></span><span class="muted wmeta">' + esc(wikiWho(x)) + '<br>' + esc(postWhen(dateKey(x.updatedAt || x.createdAt))) + '</span></button>'; };
  var groups = [];
  if (WV.q || WV.sec) groups.push(['', l]);
  else {
    var pin = l.filter(wikiPinned);
    if (pin.length) groups.push(['ピン留め', pin]);
    var rest = l.filter(function(x) { return !wikiPinned(x); }), secs = WIKI_SECTIONS.concat(rest.map(wikiSec)).filter(function(s, i, a) { return a.indexOf(s) === i; });
    secs.forEach(function(s) { var g = rest.filter(function(x) { return wikiSec(x) === s; }); if (g.length) groups.push([s, g]); });
  }
  $('wikiList').innerHTML = all.length ? (l.length ? groups.map(function(g) { return (g[0] ? '<h3 class="wgh">' + esc(g[0]) + '<small>' + g[1].length + '</small></h3>' : '') + '<div class="wlist">' + g[1].map(row).join('') + '</div>'; }).join('') : '<div class="empty">当てはまるページがありません</div>') :
    '<div class="wfirst"><p>まずはひな形から始めると書きやすいです。</p><div class="wtpls">' + WIKI_TPL.slice(1).map(function(t, i) { return '<button type="button" class="btn" data-act="wikiTpl" data-i="' + (i + 1) + '">' + esc(t.name) + '</button>'; }).join('') + '</div></div>';
};
INPUT.wikiQ = function(el) { WV.q = el.value.trim(); RENDER.wikiList(); };
ACT.wikiSecF = function(el) { WV.sec = el.dataset.v; RENDER.wiki(); };

// ---- ページを見る ----
ACT.wikiOpen = function(el) { openWiki(el.dataset.id); };
function openWiki(id) {
  var x = store.get('wiki', id);
  if (!x) return;
  var body = '<div class="wpage" data-id="' + esc(id) + '"><p class="muted wcrumb">' + esc(wikiSec(x)) + '</p><h2 class="ttl big">' + esc(x.title || '無題') + '</h2><p class="muted">' + esc(wikiWho(x)) + 'が ' + esc(postWhen(dateKey(x.updatedAt || x.createdAt))) + ' に更新' + (x._pending ? '・未送信' : '') + '</p>' +
    '<div class="wbody">' + (x.body ? wikiHtml(x.body) : '<p class="muted">本文はまだありません。「編集」から書けます。</p>') + '</div>' +
    '<div class="dtrash"><button type="button" class="sadd" data-act="wikiPin">' + icon('pin') + (wikiPinned(x) ? 'ピンを外す' : '一覧の上に固定する') + '</button><button type="button" class="sadd danger" data-act="wikiTrash">このページをゴミ箱へ移す</button></div>' +
    '<div class="form-foot stick"><button type="button" class="btn" data-act="closeSheet">閉じる</button><button type="button" class="btn primary" data-act="wikiEdit">編集</button></div></div>';
  if (APP.sheets.length && topSheet().querySelector('.wpage[data-id="' + id + '"]')) { topSheet().querySelector('.sheet-body').innerHTML = body; return; }
  openSheet('手帖', body);
}
function wikiId(el) { return el.closest('[data-id]').dataset.id; }
ACT.wikiCheck = function(el) { var id = wikiId(el), x = store.get('wiki', id); store.patch('wiki', id, { body: toggleCheck(x.body, Number(el.dataset.line)) }); openWiki(id); };
ACT.wikiPin = function(el) { var id = wikiId(el), x = store.get('wiki', id); store.patch('wiki', id, { pinned: wikiPinned(x) ? '' : 'true' }); openWiki(id); };
ACT.wikiTrash = function(el) { var id = wikiId(el); closeSheet(); trashItem('wiki', id, 'ページ'); };
ACT.wikiEdit = function(el) { var id = wikiId(el); closeSheet(); wikiForm(store.get('wiki', id)); };

// ---- 書く ----
ACT.wikiNew = function() {
  openSheet('ページを作る', '<p class="muted">ひな形を選ぶと、書き方の見本が入った状態で始まります。</p><div class="wtpllist">' + WIKI_TPL.map(function(t, i) { return '<button type="button" class="wkrow" data-act="wikiTpl" data-i="' + i + '"><span class="grow"><b class="blk">' + esc(t.name) + '</b><span class="muted ell blk">' + esc(i ? t.section + '・' + wikiExcerpt(tplText(t.body)) : '何も入っていないページ') + '</span></span></button>'; }).join('') + '</div>');
};
ACT.wikiTpl = function(el) { var t = WIKI_TPL[Number(el.dataset.i)] || WIKI_TPL[0]; if (APP.sheets.length) closeSheet(); wikiForm(null, { title: t.title, section: WV.sec || t.section, body: tplText(t.body) }); };
var WF = null;
function wikiForm(x, preset) {
  var v = x || Object.assign({ title: '', section: 'その他', body: '' }, preset || {});
  WF = { id: x ? x.id : '', original: x ? Object.assign({}, x) : null };
  var secs = WIKI_SECTIONS.concat(wikiPages().map(wikiSec)).filter(function(s, i, a) { return a.indexOf(s) === i; });
  openSheet(x ? 'ページを編集' : 'ページを作る', '<form class="form wform" data-submit="wikiSave" id="wikiForm">' +
    '<label><span>題名</span><input name="title" value="' + esc(v.title) + '" required maxlength="60" placeholder="例: 家事の分担" autocomplete="off"></label>' +
    '<label><span>分類</span><select name="section">' + options(secs, wikiSec(v)) + '</select></label>' +
    '<div><span class="lbl">本文</span>' +
    '<textarea name="body" rows="14" aria-label="本文" placeholder="## 見出し&#10;- 箇条書き&#10;[ ] チェック&#10;家事 | 担当（表は | で区切る）">' + esc(v.body) + '</textarea>' +
    '<p class="muted hint">「## 」で見出し、「- 」で箇条書き、「[ ] 」でチェック（見るときに押して付け外し）、「|」で区切ると表になります。表の「担当」の列に名前を書くと、人ごとの数を出します。</p></div>' +
    '<div class="form-foot stick wfoot">' + mdTools('body', true) + '<div class="row wbtns"><button type="button" class="btn" data-act="closeSheet">やめる</button><button type="submit" class="btn primary">保存</button></div></div></form>', { form: 'wikiForm', save: '保存', onClose: function() { WF = null; } });
  if (!x) topSheet().querySelector('[name=' + (v.title ? 'body' : 'title') + ']').focus();
}
SUBMIT.wikiSave = function(f) {
  var val = { title: f.elements.title.value.trim().slice(0, 60), section: f.elements.section.value, body: f.elements.body.value.replace(/\s+$/, '') };
  if (!val.title) { toast('題名を入れてください'); return; }
  var id = WF && WF.id;
  if (id) saveEdited('wiki', WF.original, val);
  else { val.createdAt = nowStamp(); val.pinned = ''; id = store.add('wiki', val); }
  closeSheet(); renderSoon(); openWiki(id);
  toast('保存しました');
};

// ============================================================
// Mod_Stock : 買い物ボード（冷蔵庫のストックマグネットのデジタル版）。手帖のタブの上に置く
// 品目はシート「ストック」の 1 行（ふたりが同時に別の札を動かしてもぶつからない）
// 札を押すと「ある」⇔「買う」。買い物の画面では、買えたものを押すと「ある」に戻る
// need = '1' で買うもの。needAt = 動かした時刻。changedBy = 動かした人（GAS が入れる）
// item = いつもの商品（銘柄・種類）。url = ネットで買う所（買い物の画面から開く。同じ物を買えるように）
// ============================================================
var STOCK_GROUPS = ['冷蔵', '野菜・果物', '肉・魚', '主食・乾物', '調味料', '飲み物', '日用品', 'その他'];
var STOCK_COLOR = { '冷蔵': 4, '野菜・果物': 5, '肉・魚': 1, '主食・乾物': 2, '調味料': 3, '飲み物': 6, '日用品': 0, 'その他': 7 };
var STOCK_START = [
  ['冷蔵', '牛乳,乳', '卵,卵', 'ヨーグルト,ヨ', '納豆,納', '豆腐,豆', 'バター,バ', 'チーズ,チ'],
  ['野菜・果物', '玉ねぎ,玉', 'にんじん,人', 'じゃがいも,芋', 'キャベツ,キ', 'ねぎ,葱', 'バナナ,バ'],
  ['肉・魚', '鶏肉,鶏', '豚肉,豚', 'ひき肉,挽', '魚,魚'],
  ['主食・乾物', '米,米', 'パン,パ', 'パスタ,パ', '麺,麺'],
  ['調味料', 'しょうゆ,醤', 'みそ,味', '砂糖,砂', '塩,塩', '油,油', 'マヨネーズ,マ'],
  ['飲み物', 'お茶,茶', 'コーヒー,珈'],
  ['日用品', 'ティッシュ,テ', 'トイレットペーパー,ト', '洗剤,洗', 'ゴミ袋,袋', 'ラップ,ラ']
];
var SV = { edit: false };

function stockItems() { return store.list('stock'); }
function stockNeed(x) { return x.need === '1' || x.need === true || x.need === 1; }
function stockGroup(x) { return x.group || 'その他'; }
// 分類の順 → 並び → 名前 の順にそろえる
function stockSort(list) {
  return list.slice().sort(function(a, b) {
    var ga = STOCK_GROUPS.indexOf(stockGroup(a)), gb = STOCK_GROUPS.indexOf(stockGroup(b));
    return (ga < 0 ? 99 : ga) - (gb < 0 ? 99 : gb) || (Number(a.order) || 0) - (Number(b.order) || 0) || String(a.name).localeCompare(String(b.name), 'ja');
  });
}
// [[分類, [品目]]]
function stockGroups(list) {
  var out = [];
  stockSort(list).forEach(function(x) { var g = stockGroup(x), last = out[out.length - 1]; if (last && last[0] === g) last[1].push(x); else out.push([g, [x]]); });
  return out;
}
// 送ったり貼ったりする文（LINE などに）
function shopText(list, now) {
  var need = stockSort(list.filter(stockNeed)), d = now || new Date();
  if (!need.length) return '';
  return '買うもの（' + (d.getMonth() + 1) + '/' + d.getDate() + '）\n' + need.map(function(x) { var u = stockUrl(x), s = [x.item, x.memo].filter(Boolean).join('・'); return '・' + x.name + (s ? '（' + s + '）' : '') + (u ? '\n　' + u : ''); }).join('\n');
}
function stockUrl(x) { var u = safeUrl(x && x.url); return /^https?:\/\/[^\s<>"]+$/i.test(u) ? u : ''; }
function stockSub(x) { return [x.item, x.memo].filter(Boolean).join('・'); }
function stockLink(x, cls) { var u = stockUrl(x); return u ? '<a class="btn small ' + (cls || '') + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + icon('link') + esc(domainOf(u) || '開く') + '</a>' : ''; }
function stockMark(x) { return String(x.mark || x.name || '・').slice(0, 2); }
function stockChip(x) {
  var c = STOCK_COLOR[stockGroup(x)], n = stockNeed(x);
  return '<button type="button" class="stchip' + (n ? ' need' : '') + '" ' + (SV.edit ? 'data-act="stockEdit"' : 'data-act="stockFlip"') + ' data-id="' + esc(x.id) + '" aria-pressed="' + n + '" aria-label="' + esc(x.name) + (n ? '（買う）' : '（ある）') + '"><i class="cmark pin-' + (c === undefined ? 7 : c) + '">' + esc(stockMark(x)) + '</i><span class="grow"><b>' + esc(x.name) + '</b>' + (stockSub(x) ? '<small>' + esc(stockSub(x)) + '</small>' : '') + '</span>' + (SV.edit ? icon('edit') : stockUrl(x) ? '<i class="stnet" title="ネットで買う所あり">' + icon('link') + '</i>' : '') + '</button>';
}

// ---- ボード（手帖のタブの「買い物」） ----
function stockBoard() {
  var all = stockItems(), have = all.filter(function(x) { return !stockNeed(x); }), need = all.filter(stockNeed);
  if (!all.length) return '<div class="wfirst"><p>冷蔵庫のストックボードのように、品目の札を「ある」と「買う」に分けて使います。札を押すと反対側へ移ります。</p><div class="wtpls"><button type="button" class="btn primary" data-act="stockStart">定番の品目を入れる</button><button type="button" class="btn" data-act="stockEdit" data-id="">自分で品目を作る</button></div></div>';
  return '<div class="row sthead"><span class="grow muted">札を押すと「ある」⇔「買う」が入れ替わります</span><button type="button" class="btn small' + (SV.edit ? ' on' : '') + '" data-act="stockEditMode" aria-pressed="' + SV.edit + '">' + icon('edit') + (SV.edit ? '直し終える' : '札を直す') + '</button></div>' +
    '<div class="stboard"><section class="stcol have"><h3>ある<small>' + have.length + '</small></h3>' + (have.length ? stockGroups(have).map(function(g) { return '<p class="stg">' + esc(g[0]) + '</p>' + g[1].map(stockChip).join(''); }).join('') : '<p class="muted stnone">全部「買う」に入っています</p>') + '</section>' +
    '<section class="stcol buy"><h3>買う<small>' + need.length + '</small></h3>' + (need.length ? stockSort(need).map(stockChip).join('') : '<p class="muted stnone">買うものはありません</p>') + (need.length ? '<button type="button" class="btn primary stgo" data-act="stockShop">買い物へ</button>' : '') + '</section></div>' +
    '<div class="row stfoot"><button type="button" class="btn" data-act="stockEdit" data-id="">' + icon('plus') + '品目を足す</button></div>';
}
function drawStock() { var b = $('stockBox'); if (b) b.innerHTML = stockBoard(); }
ACT.stockFlip = function(el) {
  var x = store.get('stock', el.dataset.id); if (!x) return;
  var on = !stockNeed(x);
  store.patch('stock', x.id, { need: on ? '1' : '', needAt: nowStamp() });
  drawStock();
};
ACT.stockEditMode = function() { SV.edit = !SV.edit; drawStock(); };
ACT.stockStart = function() {
  STOCK_START.forEach(function(g, gi) { g.slice(1).forEach(function(s, i) { var p = s.split(','); store.add('stock', { name: p[0], mark: p[1], group: g[0], need: '', memo: '', order: i }); }); });
  drawStock(); toast('定番の品目を入れました。要らない札は「札を直す」から消せます');
};

// ---- 買い物の画面（買えたものを押すと「ある」に戻る） ----
ACT.stockShop = function() { openSheet('買い物', '<div id="shopBox">' + shopHtml() + '</div>'); };
function shopHtml() {
  var need = stockItems().filter(stockNeed);
  if (!need.length) return '<p class="muted gempty">買うものはもうありません。</p><div class="form-foot stick"><button type="button" class="btn primary" data-act="closeSheet">閉じる</button></div>';
  return '<p class="muted">買えたものを押すと「ある」に戻ります。</p>' + stockGroups(need).map(function(g) { return '<h3 class="wgh">' + esc(g[0]) + '<small>' + g[1].length + '</small></h3><div class="wlist">' + g[1].map(function(x) { return '<div class="stline"><button type="button" class="strow" data-act="stockGot" data-id="' + esc(x.id) + '"><i class="stck">' + icon('check') + '</i><span class="grow"><b>' + esc(x.name) + '</b>' + (stockSub(x) ? '<small class="muted blk">' + esc(stockSub(x)) + '</small>' : '') + '</span></button>' + stockLink(x) + '</div>'; }).join('') + '</div>'; }).join('') +
    '<div class="form-foot stick"><button type="button" class="btn" data-act="stockCopy">文字でコピー</button><button type="button" class="btn primary" data-act="closeSheet">閉じる</button></div>';
}
ACT.stockGot = function(el) {
  var id = el.dataset.id;
  el.classList.add('got');
  store.patch('stock', id, { need: '', needAt: nowStamp() });
  setTimeout(function() { var b = $('shopBox'); if (b) b.innerHTML = shopHtml(); drawStock(); }, 260);
  toast('「ある」に戻しました', function() { store.patch('stock', id, { need: '1', needAt: nowStamp() }); var b = $('shopBox'); if (b) b.innerHTML = shopHtml(); drawStock(); });
};
ACT.stockCopy = function() {
  var t = shopText(stockItems());
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function() { toast('コピーしました。LINE などに貼り付けられます'); }, function() { toast('コピーできませんでした'); });
  else toast('この端末ではコピーできません');
};

// ---- 品目を足す・直す ----
var SE = null;
ACT.stockEdit = function(el) {
  var x = el.dataset.id ? store.get('stock', el.dataset.id) : null, v = x || { name: '', mark: '', group: STOCK_GROUPS[0], memo: '', item: '', url: '' };
  SE = { x: x };
  openSheet(x ? '品目を直す' : '品目を足す', '<form class="form" data-submit="stockSave" id="stockForm">' +
    '<div class="two"><label><span>名前</span><input name="name" value="' + esc(v.name) + '" required maxlength="20" placeholder="例: 牛乳" autocomplete="off"></label><label><span>札の印（1〜2 文字）</span><input name="mark" value="' + esc(v.mark || '') + '" maxlength="2" placeholder="例: 乳" autocomplete="off"></label></div>' +
    '<label><span>売り場</span><select name="group">' + options(STOCK_GROUPS, stockGroup(v)) + '</select></label>' +
    '<label><span>ひとこと（数など）</span><input name="memo" value="' + esc(v.memo || '') + '" maxlength="30" placeholder="例: 2 本" autocomplete="off"></label>' +
    '<label><span>いつもの商品（銘柄・種類・香りなど）</span><input name="item" value="' + esc(v.item || '') + '" maxlength="60" placeholder="例: ○○ シャンプー 詰め替え 400ml" autocomplete="off"></label>' +
    '<label><span>ネットで買う所の URL</span><input name="url" type="url" inputmode="url" value="' + esc(v.url || '') + '" maxlength="1000" placeholder="商品のページを貼り付け" autocomplete="off"></label>' +
    (x && stockUrl(x) ? '<div class="row">' + stockLink(x) + '</div>' : '') +
    '<div class="form-foot stick">' + (x ? '<button type="button" class="btn danger" data-act="stockDel">消す</button>' : '') + '<button type="button" class="btn" data-act="closeSheet">やめる</button><button type="submit" class="btn primary">保存</button></div></form>', { form: 'stockForm', save: '保存', focus: x ? '' : '[name=name]' });
};
SUBMIT.stockSave = function(f) {
  var e = f.elements, val = { name: e.name.value.trim().slice(0, 20), mark: e.mark.value.trim().slice(0, 2), group: e.group.value, memo: e.memo.value.trim().slice(0, 30), item: e.namedItem('item').value.trim().slice(0, 60), url: e.url.value.trim() ? stockUrl({ url: e.url.value.trim() }) : '' };
  if (!val.name) { toast('名前を入れてください'); return; }
  if (e.url.value.trim() && !val.url) { toast('URL は https:// で始まる形で入れてください'); return; }
  if (val.url.length > 1000) { toast('URL が長すぎます'); return; }
  if (!SE.x && stockItems().some(function(x) { return x.name === val.name; })) { toast('同じ名前の品目があります'); return; }
  if (SE.x) saveEdited('stock', SE.x, val); else { val.need = ''; store.add('stock', val); }
  closeSheet(); drawStock(); toast('保存しました');
};
ACT.stockDel = function() { var x = SE.x; closeSheet(); trashItem('stock', x.id, '品目'); drawStock(); };

// ============================================================
// Mod_Misc : 記録＋・横断検索・設定・接続・共有メニュー
// ============================================================

// ---- 記録＋（写真なしなら 3 操作: ＋ → タイトル → 記録する） ----
// 押すとボタンの上に「ログ・メモ・からだ」の小窓。今のタブの種類を一番下（指の近く）に置く
ACT.quick = function() {
  if ($('fabMenu')) { closeFabMenu(); return; }
  var cur = APP.tab === 'memo' || APP.tab === 'body' ? APP.tab : 'log', l = ADD_TABS.filter(function(t) { return t[0] !== cur; }).concat(ADD_TABS.filter(function(t) { return t[0] === cur; }));
  var desc = { log: 'お店・旅行・作品の記録', memo: 'つぶやき・気になるもの', body: '体調と習慣' };
  var el = document.createElement('div');
  el.id = 'fabMenu'; el.className = 'fabmenu';
  el.innerHTML = '<div class="fabpop" role="menu" aria-label="記録の種類">' + l.map(function(t) { return '<button type="button" role="menuitem" class="' + (t[0] === cur ? 'on' : '') + '" data-act="quickAdd" data-v="' + t[0] + '">' + icon(t[2]) + '<span><b>' + t[1] + '</b><small>' + desc[t[0]] + '</small></span></button>'; }).join('') + '</div>';
  el.addEventListener('click', function(e) { if (e.target === el) closeFabMenu(); });
  document.body.appendChild(el);
  $('fab').classList.add('open');
  var b = el.querySelector('.on'); if (b) b.focus();
};
function closeFabMenu() { var m = $('fabMenu'); if (m) m.remove(); $('fab').classList.remove('open'); }
ACT.quickAdd = function(el) { closeFabMenu(); var v = el.dataset.v; if (v === 'memo') noteForm(null); else if (v === 'body') bodyRecord(); else openLogForm(); };
document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && $('fabMenu')) closeFabMenu(); });

// ---- 横断検索 ----
ACT.search = function() {
  openSheet('横断検索', '<input type="search" data-input="gq" placeholder="ログ・プラン・メモ・タグ" aria-label="横断検索"><div id="gres" style="margin-top:10px"></div>', { focus: 'input' });
  INPUT.gq({ value: '' });
};
INPUT.gq = function(el) {
  var q = el.value.trim(), box = $('gres');
  if (!q) { box.innerHTML = '<div class="chips wrap">' + tagStats().slice(0, 30).map(function(t) { return '<button type="button" class="chip" data-act="tag" data-tag="#' + esc(t.tag) + '">#' + esc(t.tag) + '<small>' + t.n + '</small></button>'; }).join('') + '</div>'; return; }
  var defs = [['log', 'ログ', ['title', 'memo', 'category', 'subCategory', 'address', 'author'], 'logOpen', 'timestamp'], ['memo', 'メモ', ['title', 'content', 'url', 'category', 'author'], 'noteEdit', 'due'], ['wish', 'メモ（気になる）', ['title', 'memo', 'category', 'subCategory', 'author'], 'noteEdit', 'due'], ['bucket', 'やりたいこと', ['title', 'memo', 'category', 'when'], 'bucketEdit', 'status'], ['goal', '目標', ['title', 'memo', 'category', 'targetYm'], 'goalEdit', 'targetYm'], ['holiday', '連休', ['name', 'destination', 'mainPlan', 'memo'], 'holEdit', 'startDate']];
  box.innerHTML = defs.map(function(d) {
    var l = (d[0] === 'log' ? sortedLogs() : store.list(d[0])).filter(function(x) { return matches(d[2].map(function(k) { return x[k] || ''; }).concat(/^(log|memo|wish)$/.test(d[0]) ? tagsOf(d[0], x) : []).join(' '), q); });
    return l.length ? '<h3>' + d[1] + ' ' + l.length + '</h3><div class="card list">' + l.slice(0, 10).map(function(x) { return '<div class="item tap" data-act="' + d[3] + '" data-id="' + esc(x.id) + '" data-key="' + d[0] + ':' + esc(x.id) + '"><div class="grow ell">' + esc(x.title || x.name || x.content || x.url) + '</div><span class="muted">' + esc(String(x[d[4]] || '').slice(0, 10)) + '</span></div>'; }).join('') + '</div>' : '';
  }).join('') || '<div class="empty">一致するものがありません</div>';
};

// ---- 設定 ----
var TYPE_LABEL = { log: 'ログ', goal: '目標', holiday: '連休', wish: '気になる', bucket: 'やりたいこと', memo: 'メモ', body: '体調', habit: '習慣', hlog: '習慣の記録', reward: 'ご褒美', wiki: '手帖', stock: '買い物の品目', col: 'おでかけ' };
function opLabel(op) { var s = op.set || {}, cur = op.id && store.get(op.type, op.id); return (TYPE_LABEL[op.type] || '写真の整理') + '：' + (s.title || s.name || (cur && (cur.title || cur.name)) || (op.arg && op.arg.key) || op.id || ''); }
ACT.settings = function() {
  var st = store.st, pend = Object.keys(pendingPhotos).reduce(function(n, k) { return n + pendingPhotos[k].length; }, 0) - failedPhotos.length, tr = TYPES.reduce(function(n, t) { return n + store.trashed(t).length; }, 0);
  openSheet('設定', '<div class="card"><div class="row between"><b>' + (lsGet(KEY_TOKEN) ? (authRejected ? 'トークンが一致しません' : '接続済み' + (myName() ? '（' + esc(dispName(myName())) + '）' : '')) : '未接続') + '</b><button type="button" class="btn small" data-act="connect">接続トークン</button></div><p class="muted">最終同期 ' + esc(st.server.syncedAt || '-') + '・未送信 ' + st.queue.length + ' 件・未送信の写真 ' + pend + ' 枚</p><button type="button" class="btn small" data-act="sync">今すぐ同期</button></div>' +
    (st.failed.length || failedPhotos.length ? '<div class="card"><b>送信できなかったもの</b><p class="muted">内容はこの端末に残っています。</p>' + st.failed.map(function(op) { return '<div class="item" style="flex-wrap:wrap"><div class="grow"><div class="ell">' + esc(opLabel(op)) + '</div><div class="muted">' + esc(op.error) + '</div><details><summary class="muted">内容</summary><div class="text">' + esc(Object.keys(op.set || {}).map(function(k) { return op.set[k] ? k + ': ' + op.set[k] : ''; }).filter(Boolean).join('\n')) + '</div></details></div><button type="button" class="btn small" data-act="failRetry" data-id="' + esc(op.qid) + '">再送</button><button type="button" class="btn small danger" data-act="failDrop" data-id="' + esc(op.qid) + '">破棄</button></div>'; }).join('') + failedPhotos.map(function(p) { return '<div class="item"><div class="thumb">' + photoTag({ id: p.id }, 'thumb') + '</div><div class="grow muted">写真：' + esc(p.error) + '</div><button type="button" class="btn small" data-act="phRetry" data-id="' + esc(p.id) + '">再送</button><button type="button" class="btn small danger" data-act="phDrop" data-id="' + esc(p.id) + '">破棄</button></div>'; }).join('') + '</div>' : '') +
    '<div class="card"><label><span class="lbl">起動したときの画面</span><select data-change="startTab">' + options([['log', 'ログ'], ['plan', 'プラン'], ['memo', 'メモ'], ['body', 'からだ'], ['wiki', '手帖']].concat(FEATURES.out ? [['out', 'おでかけ']] : []), FEATURES[prefs().start] === false ? 'log' : prefs().start || 'log') + '</select></label><label><span class="lbl">記録ボタンの位置</span><select data-change="fabSide">' + options([['right', '右下'], ['left', '左下（左手で押しやすい）']], prefs().fab === 'left' ? 'left' : 'right') + '</select></label><label><span class="lbl">文字の大きさ（この端末）</span><select data-change="fontSize">' + options(FONT_SIZES.map(function(f) { return [f[0], f[1]]; }), fontKey()) + '</select></label></div>' +
    '<button type="button" class="btn more" data-act="peopleSettings">ふたりの名前とアイコン</button><button type="button" class="btn more" data-act="catSettings">分類と評価の設定</button><button type="button" class="btn more" data-act="trashBox">ゴミ箱（' + tr + '）</button>' + (FEATURES.out ? '<button type="button" class="btn more" data-act="handover">旧アプリのデータを取り込む</button>' : '') + '<p class="muted">版 ' + esc(window.APP_VERSION || 'preview') + '</p>');
};
function reopenSettings() { closeSheet(); ACT.settings(); }
INPUT.startTab = function(el) { setPref('start', el.value); };
INPUT.fabSide = function(el) { setPref('fab', el.value); applyFab(); };
function applyFab() { document.body.classList.toggle('fab-left', prefs().fab === 'left'); }
applyFab();
// 文字の大きさ（端末ごと）。CSS の文字の大きさに --fz を掛ける（入力欄は 16px を下回らない）
var FONT_SIZES = [['s', '小さめ', 0.92], ['m', '標準', 1], ['l', '大きめ', 1.1], ['xl', 'とても大きい', 1.22]];
function fontKey() { var k = prefs().font; return FONT_SIZES.some(function(f) { return f[0] === k; }) ? k : 'm'; }
function applyFont() { var f = FONT_SIZES.filter(function(x) { return x[0] === fontKey(); })[0]; document.documentElement.style.setProperty('--fz', String(f[2])); }
applyFont();
INPUT.fontSize = function(el) { setPref('font', el.value); applyFont(); };

// ---- ふたりの名前とアイコン（ふたりで共有。設定 people） ----
var PPL = null;
ACT.peopleSettings = function() {
  PPL = { img: { 1: person(1).img, 2: person(2).img } };
  var me = store.st.server.me;
  openSheet('ふたりの名前とアイコン', '<form class="form" data-submit="peopleSave" id="pplForm"><p class="muted">ふたりで共有します。画面に出る名前とアイコンが変わります（記録の「投稿者」の中身はそのままです）。</p>' + [1, 2].map(function(n) {
    var p = person(n), x = peopleSet()[n] || {};
    return '<fieldset class="pplrow"><legend>' + n + '人目' + (me && me.n === n ? '（自分）' : '') + '</legend><div class="pplhead"><span class="pplava" id="pplAva' + n + '">' + avaOf(n, p.mark, p.img) + '</span><label class="grow"><span>名前</span><input name="name' + n + '" value="' + esc(x.name || '') + '" placeholder="' + esc(p.key || n + '人目') + '" maxlength="12" data-input="pplPrev" data-n="' + n + '" autocomplete="off"></label></div>' +
      '<div class="two"><label><span>アイコンの文字（1〜2 文字）</span><input name="mark' + n + '" value="' + esc(x.mark || '') + '" maxlength="2" placeholder="' + esc(p.name.slice(0, 1)) + '" data-input="pplPrev" data-n="' + n + '" autocomplete="off"></label><div><span class="lbl">写真のアイコン</span><div class="row"><label class="btn small pplfile">' + icon('camera') + '選ぶ<input type="file" accept="image/*" data-change="pplFile" data-n="' + n + '" aria-label="アイコンの写真を選ぶ"></label><button type="button" class="btn small" data-act="pplNoImg" data-n="' + n + '" id="pplNo' + n + '"' + (PPL.img[n] ? '' : ' hidden') + '>外す</button></div></div></div></fieldset>';
  }).join('') + '<p class="muted cwarn" id="pplWarn" hidden></p><div class="form-foot stick"><button type="button" class="btn" data-act="closeSheet">やめる</button><button type="submit" class="btn primary">保存</button></div></form>', { form: 'pplForm', save: '保存' });
};
function pplVals(f, n) { return { name: f.elements['name' + n].value.trim().slice(0, 12), mark: f.elements['mark' + n].value.trim().slice(0, 2), img: PPL.img[n] || '' }; }
function pplRefresh(n) {
  var f = $('pplForm'); if (!f) return;
  var v = pplVals(f, n), p = person(n);
  $('pplAva' + n).innerHTML = avaOf(n, v.mark || (v.name || p.key || '・').slice(0, 1), v.img);
  $('pplNo' + n).hidden = !v.img;
}
INPUT.pplPrev = function(el) { pplRefresh(Number(el.dataset.n)); };
// 写真は真ん中を正方形に切り、128px の JPEG にして設定に入れる
INPUT.pplFile = function(el) {
  var file = el.files && el.files[0], n = Number(el.dataset.n);
  el.value = '';
  if (!file) return;
  var url = URL.createObjectURL(file), im = new Image();
  im.onload = function() {
    var s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas');
    c.width = c.height = 128;
    c.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 128, 128);
    URL.revokeObjectURL(url);
    if (!PPL) return;
    PPL.img[n] = c.toDataURL('image/jpeg', 0.82);
    pplRefresh(n);
  };
  im.onerror = function() { URL.revokeObjectURL(url); toast('読み込めない写真です'); };
  im.src = url;
};
ACT.pplNoImg = function(el) { var n = Number(el.dataset.n); PPL.img[n] = ''; pplRefresh(n); };
SUBMIT.peopleSave = function(f) {
  var v = { 1: pplVals(f, 1), 2: pplVals(f, 2) }, a = v[1].name || names()[0], b = v[2].name || names()[1], warn = $('pplWarn');
  if (a && a === b) { warn.textContent = 'ふたりの名前を別にしてください'; warn.hidden = false; return; }
  store.st.server.settings.people = v;
  store.raw('saveSettings', { key: 'people', value: v });
  closeSheet(); renderSoon(); toast('保存しました');
};
ACT.failRetry = function(el) { store.retryFailed(el.dataset.id); reopenSettings(); };
// 取り返しがつかないので 2 回押させる
function twice(el, fn) { if (el.dataset.sure) return fn(); el.dataset.sure = '1'; el.textContent = '本当に破棄'; }
ACT.failDrop = function(el) { twice(el, function() { store.dropFailed(el.dataset.id).then(reopenSettings); }); };
ACT.phRetry = function(el) { photoGet(el.dataset.id).then(function(p) { p.state = 'pending'; p.tries = 0; p.error = ''; return photoPut(p); }).then(refreshPending).then(function() { reopenSettings(); uploadPhotos(); }); };
ACT.phDrop = function(el) { twice(el, function() { photoDel(el.dataset.id).then(refreshPending).then(reopenSettings); }); };

ACT.trashBox = function() {
  var l = [];
  TYPES.forEach(function(t) { store.trashed(t).forEach(function(x) { l.push([t, x]); }); });
  l.sort(function(a, b) { return String(b[1].deletedAt).localeCompare(String(a[1].deletedAt)); });
  openSheet('ゴミ箱', '<p class="muted">30 日を過ぎたものは、切替が済んだあと自動で消えます。</p>' + (l.length ? '<div class="card list">' + l.map(function(r) { return '<div class="item"><div class="grow"><div class="ell">' + esc(r[1].title || r[1].name || r[1].content || '無題') + '</div><div class="muted">' + TYPE_LABEL[r[0]] + '・' + esc(String(r[1].deletedAt).slice(0, 16)) + '</div></div><button type="button" class="btn small" data-act="untrash" data-type="' + r[0] + '" data-id="' + esc(r[1].id) + '">戻す</button></div>'; }).join('') + '</div>' : '<div class="empty">空です</div>'));
};
ACT.untrash = function(el) { store.restore(el.dataset.type, el.dataset.id); el.closest('.item').remove(); toast('戻しました'); };

// ---- 接続 ----
ACT.connect = function() { openConnect(); };
function openConnect() {
  openSheet('接続', '<form data-submit="connect" class="form"><p>この端末で最初に 1 回だけ、自分の接続トークンを入力してください。未接続でも記録でき、接続後にまとめて送信されます。</p><input type="password" name="token" autocomplete="off" aria-label="接続トークン" required><p class="muted" id="connMsg"></p><div class="form-foot"><button type="button" class="btn" data-act="closeSheet">あとで</button><button type="submit" class="btn primary">接続する</button></div></form>');
}
SUBMIT.connect = function(f) {
  var token = f.elements.token.value.trim(), btn = f.querySelector('[type=submit]');
  if (!window.APP_ENDPOINT) { $('connMsg').textContent = '接続先がまだ設定されていません（公開前のビルドです）。'; return; }
  btn.disabled = true;
  postApi(token, 'ping', {}, 30000).then(function(r) {
    lsSet(KEY_TOKEN, token);
    authRejected = false;
    closeSheet();
    toast(r.name + ' として接続しました');
    sync(false);
  }).catch(function(e) { $('connMsg').textContent = e.code === 'UNAUTHORIZED' ? 'トークンが違います。' : e.message; }).then(function() { btn.disabled = false; });
};

// ---- 旧アプリの端末内データの引き継ぎ ----
ACT.handover = function() {
  openSheet('旧アプリのデータを取り込む', '<form data-submit="handover" class="form"><p>旧アプリの「引き継ぎ」でコピーした内容を貼り付けてください。何度取り込んでも増えません。</p><textarea name="json" rows="6" aria-label="引き継ぎの内容" required></textarea><p class="muted" id="hoMsg"></p><div class="form-foot"><button type="submit" class="btn primary">取り込む</button></div></form>');
};
SUBMIT.handover = function(f) {
  var d, btn = f.querySelector('[type=submit]');
  try { d = JSON.parse(f.elements.json.value); } catch (e) { $('hoMsg').textContent = '内容を読み取れません。もう一度コピーしてください。'; return; }
  var n = function(v) { return Array.isArray(v) ? v.length : Object.keys(v || {}).length; };
  var src = { road: n(d.lifelog_road_status_v2), roadMemo: n(d.lifelog_road_memo_v2), stamp: n(d.lifelog_stamp_status_v1), card: n(d.lifelog_card_album_v1), favorite: n(d.lifelog_web_favorites_v1) };
  btn.disabled = true;
  callApi('importLocalData', { data: d }, 120000).then(function(r) {
    $('hoMsg').innerHTML = [['road', '道路'], ['roadMemo', '道路メモ'], ['stamp', 'スタンプ'], ['card', 'カード'], ['favorite', 'お気に入り']].map(function(t) { return t[1] + '：端末 ' + src[t[0]] + ' 件 → 取り込み ' + r.count[t[0]] + ' 件' + (src[t[0]] === r.count[t[0]] ? '' : '（不一致）'); }).join('<br>');
    return store.pull();
  }).catch(function(e) { $('hoMsg').textContent = e.message; }).then(function() { btn.disabled = false; });
};

// ---- 共有メニュー（Android）。Service Worker が端末内に置いたものを受け取る ----
// iPhone のショートカットなどからは ?share=1&url=…&title=…&text=… で受け取る
function takeShared() {
  if (!/[?&]share=1/.test(location.search)) return;
  var qs = new URLSearchParams(location.search), get = { title: qs.get('title') || '', text: qs.get('text') || '', url: qs.get('url') || '' };
  history.replaceState(null, '', './');
  if (get.title || get.text || get.url) { openShared(get, []); return; }
  if (!window.caches) return;
  caches.open('couplelog-inbox').then(function(c) {
    return c.match('./inbox.json').then(function(r) { return r ? r.json() : null; }).then(function(info) {
      if (!info) return;
      return Promise.all((info.files || []).map(function(k) { return c.match(k).then(function(r) { return r && r.blob(); }); })).then(function(blobs) {
        return Promise.all(blobs.filter(Boolean).map(function(b) { return preparePhoto(b).then(function(p) { return p.id; }, function() { return null; }); }));
      }).then(function(ids) {
        openShared(info, ids.filter(Boolean));
        return caches.delete('couplelog-inbox');
      });
    });
  }).catch(function(e) { console.warn(e); });
}

// 写真があればログ、なければメモ。URL があれば題名を自動で取る（YouTube は動画名とチャンネル名）
function openShared(info, ids) {
  var s = sharedParts(info);
  if (ids.length) { openLogForm({ preset: { title: s.title, memo: s.text }, photos: ids }); return; }
  noteForm(null, { title: s.title, url: s.url, body: s.rest });
  var f = topSheet() && topSheet().querySelector('form');
  if (f && s.fetch) fillMeta(f, null, true);
}

document.querySelectorAll('[data-icon]').forEach(function(b) { b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)); });
boot();

})();
