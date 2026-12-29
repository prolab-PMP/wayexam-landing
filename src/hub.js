/**
 * wayexam 자격증 허브 — 서버 렌더링
 *
 *   /                  홈: 1단계(상단 탭) 선택 + 추천 썸네일 + 게시판
 *   /types             2단계: 시험종류 선택 (기술사·기사·기능장 …)
 *   /type/:id          3단계: 분야 선택 (분야가 하나뿐이면 바로 종목)
 *   /type/:id/:gi      4단계: 종목 선택
 *   /cert/:name        자격증 상세: 서브노트·동영상·인강·교재·무료 자료·게시글
 *   /list/:kind        종류별 전체 목록
 *   /board             종목별 게시판 목록
 *   /board/:name       종목 게시판: 후기(합격·면접) · 자유게시판 · 뉴스
 *   /criteria          출제기준·제도 변경
 *   /apps              공부 앱
 *   /search            자격증 이름 검색
 *   /soon              준비 중 안내(로그인·CBT 기출후기)
 *
 * 데이터: data/taxonomy.json(시험 트리), data/items.json(자료), data/posts.json(게시글).
 * 배포할 때 읽는다.
 */
const fs = require('fs');
const path = require('path');
const { iconName, svg } = require('./icons');

const DATA = path.join(__dirname, '..', 'data');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const TAX = readJson('taxonomy.json');
let CSS_V = '1';
let LOGO_V = '1';
try { LOGO_V = Math.round(fs.statSync(path.join(__dirname, '..', 'public', 'logo-wayexam.svg')).mtimeMs).toString(36); } catch (e) { /* 그대로 둔다 */ }
try { CSS_V = Math.round(fs.statSync(path.join(__dirname, '..', 'public', 'hub.css')).mtimeMs).toString(36); } catch (e) { /* 그대로 둔다 */ }
const RAW = readJson('items.json');
const RAW_POSTS = readJson('posts.json');
const CRITERIA = (readJson('criteria.json').items || []).filter((c) => c && c.title);
const APPS = (readJson('apps.json').apps || []).filter((a) => a && a.name && /^https:\/\//.test(a.url || '')).sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0));
const SITE = 'https://wayexam.com';

const KINDS = [
  { id: 'all', name: '시험종류', icon: 'tree' },
  { id: 'note', name: '서브노트', sub: '기출분석 기반 답안 노트', shape: 'land', icon: 'note' },
  { id: 'video', name: '동영상', sub: '유튜브 강의·리딩 영상', shape: 'wide', icon: 'screen' },
  { id: 'lecture', name: '인강', sub: '학원·플랫폼 강의 판매본', shape: 'wide', icon: 'cap' },
  { id: 'book', name: '교재', sub: '시험별 수험서', shape: 'tall', icon: 'book' },
  { id: 'free', name: '무료 자료', sub: '기출문제 풀이 · 출제분석', shape: 'box', icon: 'down' },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
const HOME_ROWS = ['note', 'video', 'lecture', 'book'];
const POST_TYPES = { pass: '합격후기', interview: '면접후기', free: '자유게시판', news: '기사' };
// 게시판 안의 갈래: 후기(합격·면접) · 자유게시판 · 뉴스
const CATS = [
  { id: 'news', name: '기사·정보', types: ['news'] },
  { id: 'free', name: '자유게시판', types: ['free'] },
  { id: 'review', name: '후기', types: ['pass', 'interview'] },
];
const COMMON = '공통';
// 면접이 있는 시험(기술사·지도사 등)은 면접 탭을 따로 둔다
const INTERVIEW = new Set([...TAX.types.filter((t) => t.interview).flatMap((t) => t.groups.flatMap((g) => g.certs)), ...(TAX.interviewCerts || [])]);
const catsFor = (name) => (INTERVIEW.has(name)
  ? [CATS[0], CATS[1], { id: 'review', name: '후기', types: ['pass'] }, { id: 'interview', name: '면접', types: ['interview'] }]
  : CATS);

// 종목 → { type, group }
const CERT = new Map();
TAX.types.forEach((t) => t.groups.forEach((g) => g.certs.forEach((c) => CERT.set(c, { type: t, group: g }))));

const okUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
const okImg = (u) => typeof u === 'string' && /^https:\/\//i.test(u);
// 추천 순서: 자체 상품 → 리뷰가 많은 자료 → 최근 확인한 자료
const ITEMS = (RAW.items || [])
  .filter((i) => i && i.title && KIND[i.kind] && i.kind !== 'all' && okUrl(i.url))
  .sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0)
    || (b.reviews || 0) - (a.reviews || 0)
    || String(b.checkedAt || '').localeCompare(String(a.checkedAt || '')));
const POSTS = (RAW_POSTS.posts || [])
  .filter((p) => p && p.title && POST_TYPES[p.type] && okUrl(p.url))
  .sort((a, b) => String(b.postedAt || '').localeCompare(String(a.postedAt || '')));
const byKind = (k) => ITEMS.filter((i) => i.kind === k);
const byCert = (c) => ITEMS.filter((i) => i.cert === c);
const boardOf = (p) => p.cert || COMMON;
const boardPosts = (name) => POSTS.filter((p) => boardOf(p) === name);
const boardHref = (name, cat) => `/board/${encodeURIComponent(name)}${cat ? '?t=' + cat : ''}`;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kq = (k) => (k && k !== 'all' ? '?k=' + k : '');
const certHref = (c, kind) => `/cert/${encodeURIComponent(c)}${kind && kind !== 'all' ? '#' + kind : ''}`;
const typesHref = (k) => `/types${kq(k)}`;
const typeHref = (t, k) => `/type/${t}${kq(k)}`;
const groupHref = (t, gi, k) => `/type/${t}/${gi}${kq(k)}`;
const ext = 'target="_blank" rel="noopener nofollow"';
const PLAY = '<svg class="play" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="22" fill="#16213F"/><path d="M19 15l12 8-12 8z" fill="#fff"/></svg>';
const IMG = (src, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()">`;

function page({ title, desc, canonical, body, jsonld, home }) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;900&display=swap">
<link rel="icon" href="/favicon.svg?v=${LOGO_V}" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:image" content="${SITE}/icon-512.png">
<link rel="stylesheet" href="/hub.css?v=${CSS_V}">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<div class="strip"><div class="wrap">
<a class="logo" href="/" aria-label="wayexam 홈"><img src="/logo-wayexam.svg?v=${LOGO_V}" alt="wayexam" width="179" height="35"></a><span class="muted tag hide-m">자격증 허브</span>
<div class="mini">
<form class="search hide-m" role="search" action="/search" method="get"><label for="q" style="position:absolute;left:-9999px">자격증 검색</label><input id="q" name="q" type="search" placeholder="자격증 검색"><button type="submit">검색</button></form>
<a href="/soon">로그인</a><a href="/soon">회원가입</a>
</div>
</div></div>
<div class="msearch show-m"><div class="wrap"><form class="search" role="search" action="/search" method="get"><label for="q2" style="position:absolute;left:-9999px">자격증 검색</label><input id="q2" name="q" type="search" placeholder="자격증 검색"><button type="submit">검색</button></form></div></div>
${body}
<footer class="foot"><div class="wrap">
<span>wayexam · 운영 ProLab</span>
<span>'ProLab' 표시는 운영자가 직접 판매·제작한 자료입니다.</span>
<span>외부 자료·게시글은 요약과 원문 링크로 소개합니다.</span>
<a href="/about">소개</a><a href="/contact">문의</a><a href="/privacy">개인정보</a><a href="/terms">이용약관</a>
</div></footer>
</body>
</html>`;
}

// 큰 탭(1단계)은 홈에만 둔다. 다른 페이지는 로고만 있는 얇은 머리글에 그 단계의 선택만 보여 준다.
function header(withTabs) {
  const tabs = withTabs
    ? `<nav class="tabs g6" aria-label="카테고리">${KINDS.map((k) => `<a class="tab" href="${typesHref(k.id)}">${svg(k.icon)}<span>${k.name}</span></a>`).join('')}</nav>`
    : '';
  return tabs ? `<header class="head"><div class="wrap">${tabs}</div></header>` : '';
}

// 평점·리뷰 수: 원문에서 확인된 것만 보여 준다
function rate(i, long) {
  const hasR = typeof i.rating === 'number';
  const hasN = typeof i.reviews === 'number' && i.reviews > 0;
  if (!hasR && !hasN) return '';
  const r = hasR ? `${i.rating.toFixed(1)}${i.ratingScale && i.ratingScale !== 5 ? '/' + i.ratingScale : ''}` : '';
  if (!long) return `<span class="rate"><span aria-hidden="true">★</span> ${r}${hasN ? ` <span class="n">(${i.reviews})</span>` : ''}</span>`;
  return `<span class="rate"><span aria-hidden="true">★</span> ${hasR ? '평점 ' + r : ''}${hasR && hasN ? ' · ' : ''}${hasN ? '리뷰 ' + i.reviews + '건' : ''}${i.ratingAt ? ` <span class="n">(${esc(String(i.ratingAt).slice(2).replace(/-/g, '.'))} 기준)</span>` : ''}</span>`;
}

// 썸네일: 원문 대표 이미지가 있으면 그 이미지, 없거나 깨지면 종목 도해
function thumb(item, shape) {
  const ic = svg(iconName(item.cert || item.title, shape === 'wide' ? 'screen' : 'book'));
  const badge = item.own ? '<span class="badge">ProLab</span>' : '';
  const img = okImg(item.thumb) ? IMG(item.thumb) : '';
  const own = item.own ? ' own' : '';
  if (shape === 'wide') return `<span class="thumb wide${own}">${ic}${img}${badge}${item.kind === 'video' ? PLAY : ''}</span>`;
  return `<span class="thumb ${shape}${own}"><span class="k">${esc(KIND[item.kind].name)}</span><span class="t">${esc(item.cert || '')}</span>${ic}${img}${badge}</span>`;
}

function card(item) {
  const shape = KIND[item.kind].shape;
  const meta = [item.own ? 'ProLab' : item.seller || item.source, item.price].filter(Boolean).join(' · ');
  const href = item.cert ? certHref(item.cert, item.kind) : item.url;
  return `<a class="card" href="${esc(href)}"${item.cert ? '' : ' ' + ext}>${thumb(item, shape)}<b>${esc(item.title)}</b>${rate(item)}<span class="meta">${esc(meta)}</span></a>`;
}

function rowSection(kind) {
  const k = KIND[kind];
  const items = byKind(kind).slice(0, 12);
  const inner = items.length
    ? `<div class="row">${items.map(card).join('')}</div>`
    : `<p class="empty">${k.name} 자료를 수집하고 있습니다.</p>`;
  return `<section class="wrap sec" id="row-${kind}">
<div class="sec-h"><h2>추천 ${k.name}</h2><span class="sub">${k.sub}</span><a class="more" href="/list/${kind}">전체 보기 ›</a></div>
${inner}</section>`;
}

// 게시글 한 줄: 썸네일 + 제목 + 요약 + 출처. 누르면 원문으로 간다.
function postRow(p) {
  const meta = [p.source, p.postedAt, p.cert, p.answers ? `답변 ${p.answers}` : ''].filter(Boolean).join(' · ');
  return `<a class="post" href="${esc(p.url)}" ${ext}>
<span class="pthumb">${svg(iconName(p.cert || '', p.type === 'news' ? 'screen' : p.type === 'free' ? 'note' : 'cert'))}${okImg(p.thumb) ? IMG(p.thumb) : ''}</span>
<span class="pbody"><span class="ptype">${POST_TYPES[p.type]}</span><b>${esc(p.title)}</b>${p.summary ? `<span class="psum">${esc(p.summary)}</span>` : ''}<span class="meta">${esc(meta)} ↗</span></span></a>`;
}

// 홈 게시판: 제목만 한 줄씩. 자세한 내용은 /board 와 원문에서 본다.
function boardSection(posts, title, more) {
  return `<section class="wrap sec" id="board">
<div class="sec-h"><h2>${title}</h2>${more ? '<a class="more" href="/board">전체 보기 ›</a>' : ''}</div>
${posts.length ? `<ul class="titles">${posts.map((p) => `<li><a href="${esc(p.url)}" ${ext}>${esc(p.title)}</a></li>`).join('')}</ul>` : '<p class="empty">게시글을 수집하고 있습니다.</p>'}
</section>`;
}

// 공부 앱: 자체 앱(RAON)이 맨 앞
function appCard(a) {
  return `<a class="card" href="${esc(a.url)}" ${ext}><span class="thumb land${a.own ? ' own' : ''}"><span class="k">앱</span><span class="t">${esc(a.name)}</span>${svg(a.icon || 'screen')}${okImg(a.thumb) ? IMG(a.thumb, 'fit') : ''}${a.own ? '<span class="badge">ProLab</span>' : ''}</span><b>${esc(a.name)}</b><span class="meta">${esc(a.platform || '')}</span></a>`;
}
function appsSection() {
  if (!APPS.length) return '';
  return `<section class="wrap sec" id="row-apps">
<div class="sec-h"><h2>공부 앱</h2><span class="sub">노트 정리 · 기출문제 풀이</span><a class="more" href="/apps">전체 보기 ›</a></div>
<div class="row">${APPS.slice(0, 12).map(appCard).join('')}</div></section>`;
}

// 동그란 바로가기. 윗줄은 시험종류, 아랫줄은 자료 종류.
const TYPE_ORDER = ['gisulsa', 'jidosa', 'gisa', 'gineungjang', 'pro', 'intl'];
const QTYPES = TYPE_ORDER.map((id) => TAX.types.find((t) => t.id === id)).filter(Boolean).map((t) => [t.name, `/type/${t.id}`, t.icon || 'cert']);
const QKINDS = [['서브노트', '/types?k=note', 'note'], ['인강', '/types?k=lecture', 'cap'], ['동영상', '/types?k=video', 'screen'], ['교재', '/types?k=book', 'book'], ['게시판', '/board', 'clip'], ['무료 자료', '/types?k=free', 'down']];
const qItem = ([n, h, ic]) => `<a class="q" href="${h}"><span class="qi">${svg(ic)}</span><span>${esc(n)}</span></a>`;
const quickMenu = () => `<nav class="wrap qm" aria-label="시험종류">${QTYPES.map(qItem).join('')}</nav>
<nav class="wrap qm" aria-label="자료 종류">${QKINDS.map(qItem).join('')}</nav>`;

const certBox = (c, kind, fallbackIcon) => {
  const n = byCert(c).filter((i) => kind === 'all' || i.kind === kind).length;
  const label = n ? `자료 ${n}건` : (kind === 'all' ? '전체 자료 보기' : `${KIND[kind].name} 보기`);
  return `<a class="cert" href="${certHref(c, kind)}"><span><b>${esc(c)}</b><span>${label}</span></span>${svg(iconName(c, fallbackIcon))}</a>`;
};
const kindOf = (req) => (KIND[req.query.k] ? req.query.k : 'all');
const stepTitle = (kind, text) => (kind === 'all' ? text : `${KIND[kind].name} — ${text}`);

// 홈: 상단 탭(1단계) + 추천 썸네일 + 게시판. 탭을 누르면 /types 로 넘어간다.
function home(req, res) {
  const body = `${quickMenu()}
${HOME_ROWS.map(rowSection).join('\n')}
${appsSection()}
${boardSection(POSTS.slice(0, 8), '게시판', true)}
<div style="height:40px"></div>`;
  res.send(page({
    home: true,
    title: 'wayexam — 기술사·전문자격 자료 허브',
    desc: '기술사·기사·기능장·지도사 시험의 서브노트, 동영상, 인강, 교재, 합격수기를 시험별로 한곳에 모았습니다.',
    canonical: '/', body,
  }));
}

// 2단계: 시험종류 선택
function types(req, res) {
  const kind = kindOf(req);
  const boxes = TAX.types.map((t) => `<a class="type" href="${typeHref(t.id, kind)}"><b>${esc(t.name)}</b><span>${esc(t.desc)}</span>${svg(t.icon)}</a>`).join('');
  const body = `${header()}
<section class="wrap sec" style="padding-bottom:56px">
<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › ${KIND[kind].name}</nav>
<div class="sec-h"><h1>${stepTitle(kind, '시험종류를 선택하세요')}</h1></div>
<div class="g6">${boxes}</div>
</section>`;
  res.send(page({
    title: `${kind === 'all' ? '시험종류' : KIND[kind].name + ' — 시험종류'} 선택 | wayexam`,
    desc: '기술사·기사·기능장·지도사·전문자격·국제자격 가운데 시험종류를 고르세요.',
    canonical: '/types', body,
  }));
}

// 3단계: 분야 선택. 분야가 하나뿐인 시험종류는 바로 종목을 보여 준다.
function type(req, res, next) {
  const t = TAX.types.find((x) => x.id === req.params.id);
  if (!t) return next();
  const total = t.groups.reduce((n, g) => n + g.certs.length, 0);
  if (req.query.k === undefined) {
    const opts = [['서브노트', `/type/${t.id}?k=note`, 'note'], ['인강', `/type/${t.id}?k=lecture`, 'cap'], ['동영상', `/type/${t.id}?k=video`, 'screen'],
      ['교재', `/type/${t.id}?k=book`, 'book'], ['무료 자료', `/type/${t.id}?k=free`, 'down'], ['게시판', `/board?open=${t.id}`, 'clip'],
      ['출제기준', '/criteria', 'scale'], ['공부 앱', '/apps', 'gear'], ['기출후기', '/soon', 'cert']];
    const pick = `${header()}
<section class="wrap sec"><nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › ${esc(t.name)}</nav>
<div class="sec-h"><h1>${esc(t.name)}</h1><span class="muted" style="font-size:14px">${total}종목</span></div></section>
<nav class="wrap qm q3" aria-label="${esc(t.name)}에서 볼 것" style="padding-bottom:56px">${opts.map(qItem).join('')}</nav>`;
    return res.send(page({ title: `${t.name} 서브노트·인강·교재·게시판 | wayexam`, desc: `${t.name} ${total}개 종목의 서브노트, 인강, 동영상, 교재, 게시판을 골라 볼 수 있습니다.`, canonical: `/type/${t.id}`, body: pick }));
  }
  const kind = kindOf(req);
  const single = t.groups.length === 1;
  const boxes = single
    ? `<div class="g4">${t.groups[0].certs.map((c) => certBox(c, kind, t.icon)).join('')}</div>`
    : `<div class="g4">${t.groups.map((g, i) => `<a class="type" href="${groupHref(t.id, i, kind)}"><b>${esc(g.name)}</b><span>${g.certs.length}종목</span>${svg(iconName(g.certs[0], t.icon))}</a>`).join('')}</div>`;
  const body = `${header()}
<section class="wrap sec" style="padding-bottom:56px">
<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="${typesHref(kind)}">${KIND[kind].name}</a> › ${esc(t.name)}</nav>
<div class="sec-h"><h1>${stepTitle(kind, single ? `${t.name} 종목을 선택하세요` : `${t.name} 분야를 선택하세요`)}</h1><span class="muted" style="font-size:14px">${total}종목</span></div>
${boxes}
</section>`;
  res.send(page({
    title: `${t.name} 분야별 서브노트·인강·교재 | wayexam`,
    desc: `${t.name} ${total}개 종목의 서브노트, 동영상, 인강, 교재, 무료 자료를 분야별로 찾아볼 수 있습니다.`,
    canonical: `/type/${t.id}`, body,
  }));
}

// 4단계: 종목 선택
function group(req, res, next) {
  const t = TAX.types.find((x) => x.id === req.params.id);
  const gi = /^\d+$/.test(req.params.gi) ? Number(req.params.gi) : -1;
  const g = t && t.groups[gi];
  if (!g) return next();
  const kind = kindOf(req);
  const body = `${header()}
<section class="wrap sec" style="padding-bottom:56px">
<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="${typesHref(kind)}">${KIND[kind].name}</a> › <a href="${typeHref(t.id, kind)}">${esc(t.name)}</a> › ${esc(g.name)}</nav>
<div class="sec-h"><h1>${stepTitle(kind, `${g.name} 종목을 선택하세요`)}</h1><span class="muted" style="font-size:14px">${g.certs.length}종목</span></div>
<div class="g4">${g.certs.map((c) => certBox(c, kind, t.icon)).join('')}</div>
</section>`;
  res.send(page({
    title: `${t.name} ${g.name} 종목 | wayexam`,
    desc: `${t.name} ${g.name} 분야 ${g.certs.length}개 종목의 서브노트, 동영상, 인강, 교재를 찾아볼 수 있습니다.`,
    canonical: `/type/${t.id}/${gi}`, body,
  }));
}

const SORTS = [['', '추천순'], ['price', '가격순'], ['reviews', '리뷰순'], ['rating', '평점순']];
const sortOf = (req) => (SORTS.some(([id]) => id && id === req.query.s) ? req.query.s : '');
// 가격이 없거나 원화가 아니면 맨 뒤로 보낸다
const priceNum = (i) => { const m = String(i.price || '').replace(/,/g, '').match(/(\d+)원/); return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER; };
function sortItems(list, s) {
  if (!s) return list;
  const key = { price: (i) => priceNum(i), reviews: (i) => -(i.reviews || 0), rating: (i) => -(typeof i.rating === 'number' ? i.rating / (i.ratingScale || 5) : -1) }[s];
  return [...list].sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || key(a) - key(b));
}
const sortBar = (base, s, hash) => `<nav class="sortbar" aria-label="정렬">${SORTS.map(([id, n]) => `<a class="${id === s ? 'on' : ''}" href="${base}${id ? '?s=' + id : ''}${hash || ''}"${id === s ? ' aria-current="true"' : ''}>${n}</a>`).join('')}</nav>`;

function itemRow(i, withCert) {
  const src = [i.own ? 'ProLab 자체 상품' : `출처 ${i.source || ''}`, i.seller && !i.own ? i.seller : '', i.checkedAt ? `${i.checkedAt} 확인` : ''].filter(Boolean).join(' · ');
  return `<article class="item${i.own ? ' own' : ''}"><div class="side"><span class="pframe">${svg(iconName(i.cert || '', (KIND[i.kind] || {}).icon || 'note'))}${okImg(i.thumb) ? IMG(i.thumb) : ''}</span>
<a class="go" href="${esc(i.url)}" ${ext}>${i.kind === 'video' ? '영상 보기' : i.own ? '구매하기' : '사이트 가기'} ↗</a></div><div class="body">
<span class="src">${i.own ? '<span class="badge">ProLab</span> ' : ''}${esc(src)}</span>
${withCert === true ? `<span class="icert">${CERT.has(i.cert) ? `<a href="${certHref(i.cert, i.kind)}">${esc(i.cert)}</a>` : COMMON}</span>` : ''}<h3>${esc(i.title)}</h3>${rate(i, true)}${i.summary ? `<p>${esc(i.summary)}</p>` : ''}
${i.price ? `<span class="price">${esc(i.price)}</span>` : ''}</div></article>`;
}

function cert(req, res, next) {
  const name = req.params.name;
  const info = CERT.get(name);
  if (!info) return next();
  const items = byCert(name);
  const posts = POSTS.filter((p) => p.cert === name);
  const kinds = KINDS.filter((k) => k.id !== 'all');
  const gi = info.type.groups.indexOf(info.group);
  const single = info.type.groups.length === 1;
  const srt = sortOf(req);
  const sections = kinds.map((k) => {
    const list = sortItems(items.filter((i) => i.kind === k.id), srt);
    return `<section class="list" id="${k.id}"><div class="lh"><h2>${k.name}</h2>${list.length > 1 ? sortBar(certHref(name), srt, '#' + k.id) : ''}</div>${list.length ? list.map((i) => itemRow(i)).join('') : `<p class="empty">등록된 ${k.name} 자료가 아직 없습니다.</p>`}</section>`;
  }).join('\n');
  const body = `${header()}
<section class="wrap sec">
<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="${typeHref(info.type.id)}">${esc(info.type.name)}</a>${single ? '' : ` › <a href="${groupHref(info.type.id, gi)}">${esc(info.group.name)}</a>`} › ${esc(name)}</nav>
<h1 class="title">${esc(name)}</h1>
<p class="muted">자료 ${items.length}건${posts.length ? ` · 게시글 ${posts.length}건` : ''}</p>
<nav class="types" aria-label="자료 종류">${kinds.map((k) => `<a class="pill" href="#${k.id}">${k.name}${items.some((i) => i.kind === k.id) ? ' ' + items.filter((i) => i.kind === k.id).length : ''}</a>`).join('')}<a class="pill" href="#board">게시판${posts.length ? ' ' + posts.length : ''}</a></nav>
</section>
<div class="wrap cols"><main>${sections}
${CRITERIA.filter((c) => c.cert === name).map((c) => `<section class="list" id="criteria"><h2>출제기준 변경</h2>${critRow(c, false)}</section>`).join('')}
<section class="list" id="board"><h2>게시판</h2>${posts.length ? posts.slice(0, 5).map(postRow).join('') : `<p class="empty">${esc(name)} 후기와 질문, 뉴스를 수집하고 있습니다.</p>`}
<a class="go" href="${boardHref(name)}" style="align-self:flex-start">${esc(name)} 게시판 전체 보기 ›</a></section>
</main>
<aside>
<div class="box"><h2>기출후기 쓰고 포인트 받기</h2><p>시험을 보고 오셨다면 기억나는 주제를 남겨 주세요. 검수 후 포인트가 적립됩니다.</p><a class="go" href="/soon" style="justify-content:center">준비 중</a></div>
<div class="box"><h2>자료 제보</h2><p>빠진 자료나 잘못된 정보가 있으면 알려 주세요.</p><a href="/contact">문의하기 ›</a></div>
</aside></div>`;
  res.send(page({
    title: `${name} 서브노트·인강·교재·동영상 모음 | wayexam`,
    desc: `${name} 시험 준비 자료 ${items.length}건: 서브노트, 동영상, 인강, 교재, 무료 자료를 출처 링크와 함께 정리했습니다.`,
    canonical: `/cert/${encodeURIComponent(name)}`,
    body,
    jsonld: items.length ? {
      '@context': 'https://schema.org', '@type': 'ItemList', name: `${name} 수험 자료`,
      itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.title, url: i.url })),
    } : null,
  }));
}

// 자료 목록: 먼저 LIST_N 건만 보여 주고, 나머지는 '더보기'에서 종목을 골라 본다
const LIST_N = 30;
function moreByCert(k, items, shown) {
  const cnt = new Map();
  items.forEach((i) => { if (CERT.has(i.cert)) cnt.set(i.cert, (cnt.get(i.cert) || 0) + 1); });
  const types = TAX.types.map((t) => {
    const certs = t.groups.flatMap((g) => g.certs).filter((c) => cnt.has(c)).sort((x, y) => x.localeCompare(y, 'ko'));
    return certs.length ? `<h3>${esc(t.name)}</h3><div class="cgrid">${certs.map((c) => `<a class="chip has" href="${certHref(c, k.id)}">${esc(c)}<i>${cnt.get(c)}</i></a>`).join('')}</div>` : '';
  }).join('');
  const common = items.slice(shown).filter((i) => !CERT.has(i.cert));
  return `<details class="morebox"><summary>종목별 더보기</summary><p class="muted">종목을 누르면 그 종목 페이지의 ${k.name} 목록으로 갑니다.</p>${types}${common.length ? `<h3>${COMMON}</h3><div class="list">${common.map((i) => itemRow(i)).join('')}</div>` : ''}</details>`;
}

function list(req, res, next) {
  const k = KIND[req.params.kind];
  if (!k || k.id === 'all') return next();
  const srt = sortOf(req);
  const items = sortItems(byKind(k.id), srt);
  const first = items.slice(0, LIST_N);
  const over = items.length > first.length;
  const body = `${header()}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › ${k.name}</nav><h1 class="title">${k.name}</h1><p class="muted">${k.sub} · ${items.length}건${over ? ` 중 ${first.length}건` : ''}</p>${sortBar('/list/' + k.id, srt, '')}</section>
<div class="wrap cols"><main>${items.length ? `<section class="list">${first.map((i) => itemRow(i, true)).join('')}</section>${over ? moreByCert(k, items, first.length) : ''}` : `<p class="empty">${k.name} 자료를 수집하고 있습니다.</p>`}</main></div>`;
  res.send(page({ title: `${k.name} 전체 목록 | wayexam`, desc: `기술사·전문자격 ${k.name} 자료를 시험별로 모았습니다.`, canonical: `/list/${k.id}`, body }));
}

// 게시판 목록: 글이 있는 게시판을 박스로, 그 아래 최근 글 제목
function board(req, res) {
  const cnt = (n) => boardPosts(n).length;
  // 종류 이름(기술사·기사 등)은 머리에만 두고 칸에서는 뺀다
  const short = (c, t) => (c.endsWith(t) ? c.slice(0, -t.length) : c.includes(t + '(') ? c.replace(t + '(', '(') : c) || c;
  const chip = (c, t) => `<a class="chip${cnt(c) ? ' has' : ''}" href="${boardHref(c)}" title="${esc(c)}">${esc(short(c, t))}${cnt(c) ? `<i>${cnt(c)}</i>` : ''}</a>`;
  const acc = TAX.types.map((t) => {
    const certs = t.groups.flatMap((g) => g.certs).sort((a, b) => a.localeCompare(b, 'ko')); const total = certs.reduce((a, c) => a + cnt(c), 0);
    const inner = `<div class="cgrid">${certs.map((c) => chip(c, t.name)).join('')}</div>`;
    return `<details class="acc"${req.query.open === t.id ? ' open' : ''}><summary>${svg(t.icon || 'cert')}<b>${esc(t.name)}</b><span>${certs.length}개 종목${total ? ` · 글 ${total}건` : ''}</span></summary><div class="acc-b">${inner}</div></details>`;
  }).join('');
  const body = `${header()}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › 게시판</nav><h1 class="title">게시판</h1>
<a class="acc-link" href="${boardHref(COMMON)}">${svg('tree')}<b>공통 (제도·기사)</b><span>글 ${cnt(COMMON)}건</span></a>
${acc}</section>
${boardSection(POSTS.slice(0, 20), '최근 글', false)}
<div style="height:48px"></div>`;
  res.send(page({ title: '종목별 게시판 — 기사·자유게시판·후기 | wayexam', desc: '기술사·전문자격 시험의 기사, 질문, 합격후기와 면접후기를 종목별 게시판으로 모았습니다.', canonical: '/board', body }));
}

// 종목 게시판: 탭으로 기사·정보 / 자유게시판 / 후기
function boardOne(req, res, next) {
  const name = req.params.name;
  if (name !== COMMON && !CERT.has(name)) return next();
  const all = boardPosts(name);
  const crit = CRITERIA.filter((c) => (name === COMMON ? !c.cert : c.cert === name));
  const n = (c) => all.filter((p) => c.types.includes(p.type)).length + (c.id === 'news' ? crit.length : 0);
  const cats = catsFor(name);
  const cat = cats.find((c) => c.id === req.query.t) || cats.find((c) => n(c)) || cats[0];
  const posts = all.filter((p) => cat.types.includes(p.type));
  const tabs = cats.map((c) => `<a class="btab${cat === c ? ' on' : ''}" href="${boardHref(name, c.id)}"${cat === c ? ' aria-current="page"' : ''}>${c.name}<i>${n(c)}</i></a>`).join('');
  const label = name === COMMON ? '공통 (제도·기사)' : name;
  // 우선 목록만: 제목 한 줄씩. 출제기준 변경은 정리 페이지로, 글은 원문으로 간다.
  const info = cat.id === 'news' ? crit.map((c) => `<li><a href="/criteria#${encodeURIComponent(c.cert || c.id)}"><span class="bt"><em>${esc(c.kind || '출제기준')}</em>${esc(c.title)}</span><span class="bm">${esc(c.effective || '')}</span></a></li>`).join('') : '';
  const list = posts.map((p) => `<li><a href="${esc(p.url)}" ${ext}><span class="bt">${cat.types.length > 1 ? `<em>${POST_TYPES[p.type]}</em>` : ''}${esc(p.title)}</span><span class="bm">${esc([p.source, p.postedAt].filter(Boolean).join(' · '))}</span></a></li>`).join('');
  const body = `${header()}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › <a href="/board">게시판</a> › ${esc(label)}</nav>
<h1 class="title">${esc(label)}</h1>
<nav class="btabs" aria-label="게시판 탭">${tabs}</nav></section>
<section class="wrap" style="padding-bottom:40px">${info || list ? `<ul class="blist">${info}${list}</ul>` : `<p class="muted" style="padding:18px 4px">아직 모은 ${cat.id === 'interview' ? '면접 후기가' : cat.name + ' 글이'} 없습니다.</p>`}</section>
${name !== COMMON ? `<section class="wrap" style="padding-bottom:56px"><a class="go" href="${certHref(name)}">${esc(name)} 자료 보기 ›</a></section>` : '<div style="height:16px"></div>'}`;
  res.send(page({ title: `${label} 게시판 — 기사·자유게시판·후기 | wayexam`, desc: `${label} 관련 기사와 정보, 질문, 합격후기와 면접후기를 요약과 원문 링크로 모았습니다.`, canonical: `/board/${encodeURIComponent(name)}`, body }));
}

// 출제기준·제도 변경
function critRow(c, withCert) {
  const stats = c.stats ? Object.entries(c.stats).map(([k, v]) => `${esc(k)} ${esc(v)}`).join(' · ') : '';
  return `<article class="item" id="${esc(c.cert || c.id)}"><div class="body">
<span class="src"><span class="badge">${esc(c.kind || '출제기준')}</span> ${esc(c.scope || '')}${c.effective ? ' · 적용 ' + esc(c.effective) : ''}</span>
<h3>${withCert && c.cert ? esc(c.cert) + ' — ' : ''}${esc(c.title)}</h3>${stats ? `<p><b>${stats}</b></p>` : ''}${c.summary ? `<p>${esc(c.summary)}</p>` : ''}
${Array.isArray(c.points) && c.points.length ? `<ul class="pts">${c.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<span class="src">출처 ${esc(c.source || '')}${c.checkedAt ? ' · ' + esc(c.checkedAt) + ' 확인' : ''}</span></div>
${okUrl(c.url) ? `<a class="go" href="${esc(c.url)}" ${ext}>원문 보기 ↗</a>` : withCert && c.cert && CERT.has(c.cert) ? `<a class="go" href="${certHref(c.cert)}">${esc(c.cert)} 자료 ›</a>` : ''}</article>`;
}
function criteria(req, res) {
  const certs = CRITERIA.filter((c) => c.cert);
  const pills = certs.map((c) => `<a class="pill" href="#${esc(c.cert)}">${esc(c.cert.replace(/기술사$/, ''))}</a>`).join('');
  const body = `${header()}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › 출제기준·제도 변경</nav><h1 class="title">출제기준·제도 변경</h1>
<p class="muted">2027년부터 바뀌는 기술사 출제기준 ${certs.length}개 종목과 응시자격 변경을 모았습니다. 시험 전에는 Q-net 공고를 함께 확인하세요.</p>
${pills ? `<nav class="types" aria-label="종목">${pills}</nav>` : ''}</section>
<div class="wrap cols"><main><section class="list">${CRITERIA.map((c) => critRow(c, true)).join('') || '<p class="empty">수집하고 있습니다.</p>'}</section></main></div>`;
  res.send(page({ title: '2027 기술사 출제기준 변경·응시자격 완화 모음 | wayexam', desc: '2027년부터 적용되는 기술사 종목별 출제기준 변경과 응시자격 완화를 정리했습니다.', canonical: '/criteria', body }));
}

// 공부 앱
function apps(req, res) {
  const rows = APPS.map((a) => `<article class="item${a.own ? ' own' : ''}">${okImg(a.thumb) ? IMG(a.thumb, 'pic fit') : ''}<div class="body">
<span class="src">${a.own ? '<span class="badge">ProLab</span> 자체 앱 · ' : ''}${esc(a.platform || '')}</span>
<h3>${esc(a.name)}</h3>${a.desc ? `<p>${esc(a.desc)}</p>` : ''}</div>
<a class="go" href="${esc(a.url)}" ${ext}>앱 보기 ↗</a></article>`).join('');
  const body = `${header()}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › 공부 앱</nav><h1 class="title">공부 앱</h1>
<p class="muted">노트 정리와 기출문제 풀이에 쓰는 앱 ${APPS.length}개</p></section>
<div class="wrap cols"><main><section class="list">${rows}</section></main></div>`;
  res.send(page({ title: '자격증 공부 앱 모음 | wayexam', desc: '기술사·기사·전문자격 공부에 쓰는 노트 앱과 기출문제 풀이 앱을 모았습니다.', canonical: '/apps', body }));
}

function search(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 40);
  const hits = q ? [...CERT.keys()].filter((c) => c.replace(/\s/g, '').includes(q.replace(/\s/g, ''))) : [];
  if (hits.length === 1) return res.redirect(certHref(hits[0]));
  const body = `${header()}
<section class="wrap sec" style="padding-bottom:56px"><h1 class="title">검색: ${esc(q)}</h1>
${hits.length ? `<div class="g4">${hits.map((c) => certBox(c, 'all', CERT.get(c).type.icon)).join('')}</div>` : '<p class="empty">일치하는 자격증이 없습니다. 위 탭에서 시험종류를 골라 찾아보세요.</p>'}
</section>`;
  res.send(page({ title: `검색: ${q} | wayexam`, desc: '자격증 검색 결과', canonical: '/search', body }));
}

function soon(req, res) {
  const body = `${header()}
<section class="wrap sec" style="padding-bottom:64px"><h1 class="title">준비 중입니다</h1>
<p class="muted">회원가입·로그인, CBT 기출후기 작성과 포인트 적립 기능을 만들고 있습니다.</p>
<p><a class="go" href="/">홈으로</a></p></section>`;
  res.send(page({ title: '준비 중 | wayexam', desc: '준비 중인 기능입니다.', canonical: '/soon', body }));
}

// sitemap에 넣을 경로
function sitemapPaths() {
  const certs = [...new Set(ITEMS.map((i) => i.cert).filter((c) => CERT.has(c)))];
  return [
    '/types',
    ...TAX.types.flatMap((t) => [`/type/${t.id}`, ...(t.groups.length > 1 ? t.groups.map((g, i) => `/type/${t.id}/${i}`) : [])]),
    ...certs.map((c) => `/cert/${encodeURIComponent(c)}`),
    ...KINDS.filter((k) => k.id !== 'all').map((k) => `/list/${k.id}`),
    '/board',
    ...[...new Set(POSTS.map(boardOf))].map((n) => `/board/${encodeURIComponent(n)}`),
    '/criteria',
    '/apps',
  ];
}

module.exports = { home, types, type, group, cert, list, board, boardOne, criteria, apps, search, soon, sitemapPaths };
