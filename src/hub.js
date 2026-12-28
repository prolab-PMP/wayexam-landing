/**
 * wayexam 자격증 허브 — 서버 렌더링
 *
 *   /                 홈: 카테고리 탭 → 시험종류 박스, 아래로 썸네일 줄
 *   /type/:id         시험종류 페이지: 분야별 종목 박스
 *   /cert/:name       자격증 상세: 서브노트·동영상·인강·교재·무료 자료 모음
 *   /list/:kind       종류별 전체 목록
 *   /soon             준비 중 안내(로그인·게시판·CBT 기출후기)
 *
 * 데이터: data/taxonomy.json(시험 트리), data/items.json(자료). 자료는 배포할 때 읽는다.
 */
const fs = require('fs');
const path = require('path');
const { iconName, svg } = require('./icons');

const DATA = path.join(__dirname, '..', 'data');
const TAX = JSON.parse(fs.readFileSync(path.join(DATA, 'taxonomy.json'), 'utf8'));
const RAW = JSON.parse(fs.readFileSync(path.join(DATA, 'items.json'), 'utf8'));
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
const HOME_ROWS = ['video', 'note', 'lecture', 'book'];

// 종목 → { type, group }
const CERT = new Map();
TAX.types.forEach((t) => t.groups.forEach((g) => g.certs.forEach((c) => CERT.set(c, { type: t, group: g }))));

const okUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
const okImg = (u) => typeof u === 'string' && /^https:\/\//i.test(u);
// 자체 상품이 먼저, 그다음 최근 확인한 자료
const ITEMS = (RAW.items || [])
  .filter((i) => i && i.title && KIND[i.kind] && i.kind !== 'all' && okUrl(i.url))
  .sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || String(b.checkedAt || '').localeCompare(String(a.checkedAt || '')));
const byKind = (k) => ITEMS.filter((i) => i.kind === k);
const byCert = (c) => ITEMS.filter((i) => i.cert === c);

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const certHref = (c, kind) => `/cert/${encodeURIComponent(c)}${kind && kind !== 'all' ? '#' + kind : ''}`;
const kq = (k) => (k && k !== 'all' ? '?k=' + k : '');
const homeHref = (k) => '/' + kq(k);
const typeHref = (t, k, gi) => `/type/${t}${kq(k)}${gi != null ? '#g-' + gi : ''}`;
const ext = 'target="_blank" rel="noopener nofollow"';
const PLAY = '<svg class="play" viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="22" fill="#16213F"/><path d="M19 15l12 8-12 8z" fill="#fff"/></svg>';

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
<b>기술사 · 기사 · 기능장 · 지도사</b>
<span class="muted hide-m">서브노트·동영상·인강·교재를 시험별로 한곳에 모았습니다.</span>
<a class="cta" href="/soon">CBT 기출후기 쓰고 포인트 받기</a>
</div></div>
${body}
<footer class="foot"><div class="wrap">
<span>wayexam · 운영 ProLab</span>
<span>'ProLab' 표시는 운영자가 직접 판매·제작한 자료입니다.</span>
<span>외부 자료는 출처와 원문 링크를 함께 표시합니다.</span>
<a href="/about">소개</a><a href="/contact">문의</a><a href="/privacy">개인정보</a><a href="/terms">이용약관</a>
</div></footer>
</body>
</html>`;
}

const SEARCH = '<form class="search" role="search" action="/search" method="get"><label for="q" style="position:absolute;left:-9999px">자격증 검색</label><input id="q" name="q" type="search" placeholder="자격증 이름 검색 (예: 토목시공기술사)"><button type="submit">검색</button></form>';

// 탭은 지금 보는 페이지에서 종류만 바꾼다. 자격증 상세에서는 그 페이지의 해당 구역으로 내려간다.
function header(kind, typeId, anchors) {
  const href = (k) => {
    if (anchors) return k === 'all' ? typeHref(typeId) : '#' + k;
    return typeId ? typeHref(typeId, k) : homeHref(k);
  };
  const tabs = KINDS.map((k) => `<a class="tab${k.id === kind ? ' on' : ''}" href="${href(k.id)}"${k.id === kind ? ' aria-current="page"' : ''}>${svg(k.icon)}<span>${k.name}</span></a>`).join('');
  return `<header class="head"><div class="wrap">
<a class="logo" href="/">wayexam</a><span class="muted tag">자격증 허브</span>
${SEARCH}
<div class="acct"><a class="pill" href="/soon">로그인</a><a class="pill dark" href="/soon">회원가입</a></div>
<nav class="tabs g6" aria-label="카테고리">${tabs}</nav>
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
  const img = okImg(item.thumb) ? `<img src="${esc(item.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()">` : '';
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
<div class="sec-h"><h2>${k.name}</h2><span class="muted" style="font-size:14px">${k.sub}</span><a class="more" href="/list/${kind}">전체 보기 ›</a></div>
${inner}</section>`;
}

function freeSection() {
  const items = byKind('free');
  if (!items.length) return '';
  return `<section class="wrap sec" id="row-free">
<div class="sec-h"><h2>무료 자료</h2><span class="muted" style="font-size:14px">${KIND.free.sub}</span><a class="more" href="/list/free">전체 보기 ›</a></div>
<div class="g6">${items.slice(0, 6).map((i) => `<a class="free" href="${esc(i.url)}" ${ext}><b>${esc(i.cert || i.title)}</b><span>${esc(i.cert ? i.title : i.source || '')}</span>${svg(iconName(i.cert || i.title, 'clip'))}</a>`).join('')}</div>
</section>`;
}

const certBox = (c, kind, fallbackIcon) => {
  const n = byCert(c).filter((i) => kind === 'all' || i.kind === kind).length;
  const label = n ? `자료 ${n}건` : (kind === 'all' ? '전체 자료 보기' : `${KIND[kind].name} 보기`);
  return `<a class="cert" href="${certHref(c, kind)}"><span><b>${esc(c)}</b><span>${label}</span></span>${svg(iconName(c, fallbackIcon))}</a>`;
};

function home(req, res) {
  const kind = KIND[req.query.k] ? req.query.k : 'all';
  const types = TAX.types.map((t) => `<a class="type" href="${typeHref(t.id, kind)}"><b>${esc(t.name)}</b><span>${esc(t.desc)}</span>${svg(t.icon)}</a>`).join('');
  const body = `${header(kind)}
<section class="wrap sec" id="tree">
<div class="sec-h"><h1>${kind === 'all' ? '시험종류를 선택하세요' : `${KIND[kind].name} — 시험종류를 선택하세요`}</h1></div>
<div class="g6">${types}</div>
</section>
${HOME_ROWS.map(rowSection).join('\n')}
${freeSection()}
<section class="wrap two" style="padding-top:24px">
<a class="big" href="/soon"><span><b>게시판 모음</b><span>카페·블로그·유튜브의 질문·고민·합격수기를 요약과 원문 링크로</span></span><span aria-hidden="true" style="font-size:24px">›</span></a>
<a class="big" href="/soon"><span><b>CBT 기출후기</b><span>기억나는 주제를 적으면 검수 후 포인트 적립</span></span><span class="pill dark" style="border-color:#0B7D42;background:#0B7D42">후기 쓰기</span></a>
</section>`;
  res.send(page({
    title: 'wayexam — 기술사·전문자격 자료 허브',
    desc: '기술사·기사·기능장·지도사 시험의 서브노트, 동영상, 인강, 교재, 무료 기출문제 풀이를 시험별로 한곳에 모았습니다.',
    canonical: '/', body,
  }));
}

// 시험종류 페이지: 분야별로 종목 박스를 모두 보여 준다
function type(req, res, next) {
  const t = TAX.types.find((x) => x.id === req.params.id);
  if (!t) return next();
  const kind = KIND[req.query.k] ? req.query.k : 'all';
  const total = t.groups.reduce((n, g) => n + g.certs.length, 0);
  const others = TAX.types.map((x) => `<a class="pill${x.id === t.id ? ' on' : ''}" href="${typeHref(x.id, kind)}">${esc(x.name)}</a>`).join('');
  const jump = t.groups.length > 1 ? `<nav class="groups" aria-label="분야"><span class="lbl">분야</span>${t.groups.map((g, i) => `<a class="pill" href="#g-${i}">${esc(g.name)}</a>`).join('')}</nav>` : '';
  const groups = t.groups.map((g, i) => `<section class="wrap sec grp" id="g-${i}">
<div class="sec-h"><h2>${esc(g.name)}</h2><span class="muted" style="font-size:14px">${g.certs.length}종목</span></div>
<div class="g4">${g.certs.map((c) => certBox(c, kind, t.icon)).join('')}</div></section>`).join('\n');
  const body = `${header(kind, t.id)}
<section class="wrap sec">
<nav class="types" aria-label="시험종류">${others}</nav>
<div class="sec-h"><h1 class="title">${esc(t.name)}</h1><span class="muted" style="font-size:14px">${total}종목${kind === 'all' ? '' : ' · ' + KIND[kind].name}</span></div>
${jump}
</section>
${groups}
<div style="height:48px"></div>`;
  res.send(page({
    title: `${t.name} 종목별 서브노트·인강·교재 | wayexam`,
    desc: `${t.name} ${total}개 종목의 서브노트, 동영상, 인강, 교재, 무료 자료를 종목별로 찾아볼 수 있습니다.`,
    canonical: `/type/${t.id}`, body,
  }));
}

function itemRow(i) {
  const src = [i.own ? 'ProLab 자체 상품' : `출처 ${i.source || ''}`, i.seller && !i.own ? i.seller : '', i.checkedAt ? `${i.checkedAt} 확인` : ''].filter(Boolean).join(' · ');
  const pic = okImg(i.thumb) ? `<img class="pic" src="${esc(i.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.classList.add('ok')" onerror="this.remove()">` : '';
  return `<article class="item${i.own ? ' own' : ''}">${pic}<div class="body">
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
  const kinds = KINDS.filter((k) => k.id !== 'all');
  const gi = info.type.groups.indexOf(info.group);
  const sections = kinds.map((k) => {
    const list = items.filter((i) => i.kind === k.id);
    return `<section class="list" id="${k.id}"><h2>${k.name}</h2>${list.length ? list.map(itemRow).join('') : `<p class="empty">등록된 ${k.name} 자료가 아직 없습니다.</p>`}</section>`;
  }).join('\n');
  const body = `${header(null, info.type.id, true)}
<section class="wrap sec">
<nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> › <a href="${typeHref(info.type.id)}">${esc(info.type.name)}</a> › <a href="${typeHref(info.type.id, 'all', gi)}">${esc(info.group.name)}</a> › ${esc(name)}</nav>
<h1 class="title">${esc(name)}</h1>
<p class="muted">자료 ${items.length}건</p>
</section>
<div class="wrap cols"><main>${sections}</main>
<aside>
<div class="box"><h2>기출후기 쓰고 포인트 받기</h2><p>시험을 보고 오셨다면 기억나는 주제를 남겨 주세요. 검수 후 포인트가 적립됩니다.</p><a class="go" href="/soon" style="justify-content:center">준비 중</a></div>
<div class="box"><h2>질문 · 합격수기</h2><p>카페·블로그·유튜브에 올라온 ${esc(name)} 질문과 합격수기를 요약과 원문 링크로 모으고 있습니다.</p></div>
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
  const body = `${header(k.id)}
<section class="wrap sec"><nav class="crumb"><a href="/">홈</a> › ${k.name}</nav><h1 class="title">${k.name}</h1><p class="muted">${k.sub} · ${items.length}건</p></section>
<div class="wrap cols"><main>${items.length ? [...groups].map(([c, arr]) => `<section class="list"><h2>${CERT.has(c) ? `<a href="${certHref(c)}" style="color:inherit">${esc(c)}</a>` : esc(c)}</h2>${arr.map(itemRow).join('')}</section>`).join('\n') : `<p class="empty">${k.name} 자료를 수집하고 있습니다.</p>`}</main></div>`;
  res.send(page({ title: `${k.name} 전체 목록 | wayexam`, desc: `기술사·전문자격 ${k.name} 자료를 시험별로 모았습니다.`, canonical: `/list/${k.id}`, body }));
}

function search(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 40);
  const hits = q ? [...CERT.keys()].filter((c) => c.replace(/\s/g, '').includes(q.replace(/\s/g, ''))) : [];
  if (hits.length === 1) return res.redirect(certHref(hits[0]));
  const body = `${header('all')}
<section class="wrap sec"><h1 class="title">검색: ${esc(q)}</h1>
${hits.length ? `<div class="g4">${hits.map((c) => certBox(c, 'all', CERT.get(c).type.icon)).join('')}</div>` : '<p class="empty">일치하는 자격증이 없습니다. 위 시험종류에서 찾아보세요.</p>'}
</section><div style="height:48px"></div>`;
  res.send(page({ title: `검색: ${q} | wayexam`, desc: '자격증 검색 결과', canonical: '/search', body }));
}

function soon(req, res) {
  const body = `${header('all')}
<section class="wrap sec" style="padding-bottom:64px"><h1 class="title">준비 중입니다</h1>
<p class="muted">회원가입·로그인, 게시판 모음, CBT 기출후기 작성과 포인트 적립 기능을 만들고 있습니다.</p>
<p><a class="go" href="/">홈으로</a></p></section>`;
  res.send(page({ title: '준비 중 | wayexam', desc: '준비 중인 기능입니다.', canonical: '/soon', body }));
}

// sitemap에 넣을 경로: 자료가 있는 자격증과 종류별 목록
function sitemapPaths() {
  const certs = [...new Set(ITEMS.map((i) => i.cert).filter((c) => CERT.has(c)))];
  return [
    ...TAX.types.map((t) => `/type/${t.id}`),
    ...certs.map((c) => `/cert/${encodeURIComponent(c)}`),
    ...KINDS.filter((k) => k.id !== 'all').map((k) => `/list/${k.id}`),
  ];
}

module.exports = { home, type, cert, list, search, soon, sitemapPaths };
