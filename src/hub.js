/**
 * wayexam 자격증 허브 — 서버 렌더링
 *
 *   /                  홈: 1단계(상단 탭) 선택 + 추천 썸네일 + 게시판
 *   /types             2단계: 시험종류 선택 (기술사·기사·기능장 …)
 *   /type/:id          3단계: 분야 선택 (분야가 하나뿐이면 바로 종목)
 *   /type/:id/:gi      4단계: 종목 선택
 *   /cert/:name        자격증 상세: 서브노트·동영상·인강·교재·무료 자료·게시글
 *   /list/:kind        종류별 전체 목록
 *   /board             게시판 모음 (합격수기 · 질문·고민)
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
const RAW = readJson('items.json');
const RAW_POSTS = readJson('posts.json');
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
const POST_TYPES = { pass: '합격수기', qna: '질문·고민' };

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

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kq = (k) => (k && k !== 'all' ? '?k=' + k : '');
const certHref = (c, kind) => `/cert/${encodeURIComponent(c)}${kind && kind !== 'all' ? '#' + kind : ''}`;
const typesHref = (k) => `/types${kq(k)}`;
const typeHref = (t, k) => `/type/${t}${kq(k)}`;
const groupHref = (t, gi, k) => `/type/${t}/${gi}${kq(k)}`;
const ext = 'target="_blank" rel="noopener nofollow"';
const PLAY = '<svg class="play" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="22" fill="#16213F"/><path d="M19 15l12 8-12 8z" fill="#fff"/></svg>';
const IMG = (src, cls) => `<img${cls ? ` class="${cls}"` : ''} src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()">`;

function page({ title, desc, canonical, body, jsonld }) {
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
<link rel="stylesheet" href="/hub.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<div class="strip"><div class="wrap">
<span class="muted hide-m">기술사 · 기사 · 기능장 · 지도사 자료를 시험별로 한곳에</span>
<div class="mini">
<form class="search" role="search" action="/search" method="get"><label for="q" style="position:absolute;left:-9999px">자격증 검색</label><input id="q" name="q" type="search" placeholder="자격증 검색"><button type="submit">검색</button></form>
<a href="/soon">로그인</a><a href="/soon">회원가입</a>
</div>
</div></div>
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
  return `<header class="head"><div class="wrap">
<a class="logo" href="/">wayexam</a><span class="muted tag">자격증 허브</span>
${tabs}
</div></header>`;
}

// 평점·리뷰 수: 원문에서 확인된 것만 보여 준다
function rate(i, long) {
  const hasR = typeof i.rating === 'number';
  const hasN = typeof i.reviews === 'number' && i.reviews > 0;
  if (!hasR && !hasN) return '';
  const r = hasR ? `${i.rating.toFixed(1)}${i.ratingScale && i.ratingScale !== 5 ? '/' + i.ratingScale : ''}` : '';
  if (!long) return `<span class="rate"><span aria-hidden="true">★</span> ${r}${hasN ? ` <span class="n">(${i.reviews})</span>` : ''}</span>`;
  return `<span class="rate"><span aria-hidden="true">★</span> ${hasR ? '평점 ' + r : ''}${hasR && hasN ? ' · ' : ''}${hasN ? '리뷰 ' + i.reviews + '건' : ''}${i.ratingAt ? ` <span class="n">(${esc(i.ratingAt)} 기준)</span>` : ''}</span>`;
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
<span class="pthumb">${svg(iconName(p.cert || '', p.type === 'pass' ? 'cert' : 'note'))}${okImg(p.thumb) ? IMG(p.thumb) : ''}</span>
<span class="pbody"><span class="ptype">${POST_TYPES[p.type]}</span><b>${esc(p.title)}</b>${p.summary ? `<span class="psum">${esc(p.summary)}</span>` : ''}<span class="meta">${esc(meta)} ↗</span></span></a>`;
}

// 홈 게시판: 제목만 한 줄씩. 자세한 내용은 /board 와 원문에서 본다.
function boardSection(posts, title, more) {
  return `<section class="wrap sec" id="board">
<div class="sec-h"><h2>${title}</h2>${more ? '<a class="more" href="/board">전체 보기 ›</a>' : ''}</div>
${posts.length ? `<ul class="titles">${posts.map((p) => `<li><a href="${esc(p.url)}" ${ext}>${esc(p.title)}</a></li>`).join('')}</ul>` : '<p class="empty">게시글을 수집하고 있습니다.</p>'}
</section>`;
}

const certBox = (c, kind, fallbackIcon) => {
  const n = byCert(c).filter((i) => kind === 'all' || i.kind === kind).length;
  const label = n ? `자료 ${n}건` : (kind === 'all' ? '전체 자료 보기' : `${KIND[kind].name} 보기`);
  return `<a class="cert" href="${certHref(c, kind)}"><span><b>${esc(c)}</b><span>${label}</span></span>${svg(iconName(c, fallbackIcon))}</a>`;
};
const kindOf = (req) => (KIND[req.query.k] ? req.query.k : 'all');
const stepTitle = (kind, text) => (kind === 'all' ? text : `${KIND[kind].name} — ${text}`);

// 홈: 상단 탭(1단계) + 추천 썸네일 + 게시판. 탭을 누르면 /types 로 넘어간다.
function home(req, res) {
  const body = `${header(true)}
${HOME_ROWS.map(rowSection).join('\n')}
${boardSection(POSTS.slice(0, 6), '게시판', true)}
<section class="wrap" style="padding-top:16px;padding-bottom:48px">
<a class="big" href="/soon"><span><b>CBT 기출후기</b><span>기억나는 주제를 적으면 검수 후 포인트 적립</span></span><span class="pill dark" style="border-color:#0B7D42;background:#0B7D42">후기 쓰기</span></a>
</section>`;
  res.send(page({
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
  const kind = kindOf(req);
  const total = t.groups.reduce((n, g) => n + g.certs.length, 0);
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

function itemRow(i) {
  const src = [i.own ? 'ProLab 자체 상품' : `출처 ${i.source || ''}`, i.seller && !i.own ? i.seller : '', i.checkedAt ? `${i.checkedAt} 확인` : ''].filter(Boolean).join(' · ');
  return `<article class="item${i.own ? ' own' : ''}">${okImg(i.thumb) ? IMG(i.thumb, 'pic') : ''}<div class="body">
<span class="src">${i.own ? '<span class="badge">ProLab</span> ' : ''}${esc(src)}</span>
<h3>${esc(i.title)}</h3>${rate(i, true)}${i.summary ? `<p><b>요약</b> ${esc(i.summary)}</p>` : ''}</div>
${i.price ? `<span class="price">${esc(i.price)}</span>` : ''}
<a class="go" href="${esc(i.url)}" ${ext}>${i.own ? '구매하러 가기' : '원문 사이트에서 보기'} ↗</a></article>`;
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
  const sections = kinds.map((k) => {
    const list = items.filter((i) => i.kind === k.id);
    return `<section class="list" id="${k.id}"><h2>${k.name}</h2>${list.length ? list.map(itemRow).join('') : `<p class="empty">등록된 ${k.name} 자료가 아직 없습니다.</p>`}</section>`;
  }).join('\n');
  const body = `${header()}
<section class="wrap sec">
<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="${typeHref(info.type.id)}">${esc(info.type.name)}</a>${single ? '' : ` › <a href="${groupHref(info.type.id, gi)}">${esc(info.group.name)}</a>`} › ${esc(name)}</nav>
<h1 class="title">${esc(name)}</h1>
<p class="muted">자료 ${items.length}건${posts.length ? ` · 게시글 ${posts.length}건` : ''}</p>
<nav class="types" aria-label="자료 종류">${kinds.map((k) => `<a class="pill" href="#${k.id}">${k.name}${items.some((i) => i.kind === k.id) ? ' ' + items.filter((i) => i.kind === k.id).length : ''}</a>`).join('')}<a class="pill" href="#board">게시판${posts.length ? ' ' + posts.length : ''}</a></nav>
</section>
<div class="wrap cols"><main>${sections}
<section class="list" id="board"><h2>게시판</h2>${posts.length ? posts.map(postRow).join('') : `<p class="empty">${esc(name)} 합격수기와 질문을 수집하고 있습니다.</p>`}</section>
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

function list(req, res, next) {
  const k = KIND[req.params.kind];
  if (!k || k.id === 'all') return next();
  const items = byKind(k.id);
  const groups = new Map();
  items.forEach((i) => { const key = i.cert || '공통'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(i); });
  const body = `${header()}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › ${k.name}</nav><h1 class="title">${k.name}</h1><p class="muted">${k.sub} · ${items.length}건</p></section>
<div class="wrap cols"><main>${items.length ? [...groups].map(([c, arr]) => `<section class="list"><h2>${CERT.has(c) ? `<a href="${certHref(c)}" style="color:inherit">${esc(c)}</a>` : esc(c)}</h2>${arr.map(itemRow).join('')}</section>`).join('\n') : `<p class="empty">${k.name} 자료를 수집하고 있습니다.</p>`}</main></div>`;
  res.send(page({ title: `${k.name} 전체 목록 | wayexam`, desc: `기술사·전문자격 ${k.name} 자료를 시험별로 모았습니다.`, canonical: `/list/${k.id}`, body }));
}

function board(req, res) {
  const t = POST_TYPES[req.query.t] ? req.query.t : '';
  const posts = POSTS.filter((p) => !t || p.type === t);
  const pills = [['', '전체'], ...Object.entries(POST_TYPES)].map(([id, n]) => `<a class="pill${id === t ? ' on' : ''}" href="/board${id ? '?t=' + id : ''}">${n}</a>`).join('');
  const body = `${header()}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › 게시판</nav><h1 class="title">게시판</h1>
<p class="muted">카페·블로그·커뮤니티에 올라온 합격수기와 질문을 요약과 원문 링크로 모았습니다 · ${posts.length}건</p>
<nav class="types" aria-label="글 종류">${pills}</nav></section>
<section class="wrap" style="padding-bottom:56px">${posts.length ? `<div class="g2">${posts.map(postRow).join('')}</div>` : '<p class="empty">게시글을 수집하고 있습니다.</p>'}</section>`;
  res.send(page({ title: '기술사·전문자격 합격수기·질문 모음 | wayexam', desc: '기술사·전문자격 시험 합격수기와 질문을 요약과 원문 링크로 모았습니다.', canonical: '/board', body }));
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
  ];
}

module.exports = { home, types, type, group, cert, list, board, search, soon, sitemapPaths };
