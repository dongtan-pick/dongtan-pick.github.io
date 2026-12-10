/* 동탄픽 앱 */
(function () {
  'use strict';
  const D = window.DT;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';
  const PARTNER = 'https://link.coupang.com/a/jlgCzcwn3Q';
  const LPTAG = 'AF6915822';
  const DEALS_URL = 'https://cheongju-pick.github.io/data/deals.json';

  /* ─────────── 집계 ─────────── */
  const Track = (function () {
    const ns = 'dongtan-pick.github.io';
    const host = location.hostname;
    const off = location.search.includes('notrack') ||
      host === 'localhost' || host === '127.0.0.1' || host === '' ||
      location.protocol === 'file:' ||
      /bot|crawl|spider|slurp|facebookexternalhit|kakaotalk-scrap|lighthouse/i.test(navigator.userAgent);
    const base = 'https://abacus.jasoncameron.dev/';
    const kst = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    function hit(key) {
      if (off) return Promise.resolve(null);
      return fetch(base + 'hit/' + ns + '/' + key, { cache: 'no-store' }).then(r => r.json()).catch(() => null);
    }
    function count(key) {
      if (off) return Promise.resolve(null);
      return fetch(base + 'get/' + ns + '/' + key, { cache: 'no-store' }).then(r => r.json()).catch(() => null);
    }
    function event(name) {
      const d = kst();
      hit(name + '-' + d);
    }
    function boot() {
      const d = kst();
      hit('total');
      hit('day-' + d);
      try {
        if (localStorage.getItem('dt_uv_date') !== d) {
          localStorage.setItem('dt_uv_date', d);
          hit('uv-' + d);
        }
      } catch (_) {}
      count('total').then(v => {
        const n = v && (v.value != null ? v.value : v);
        if (typeof n === 'number' && n > 0) {
          const el = $('#visitCount');
          if (el) el.textContent = ' · 지금까지 ' + n.toLocaleString('ko-KR') + '번 열렸어요';
        }
      });
    }
    return { boot, event, off: () => off };
  })();

  /* ─────────── 탭 ─────────── */
  const views = ['home', 'commute', 'deals', 'outing', 'life'];
  let dealsTabCounted = false;
  function go(name, opts) {
    if (!views.includes(name)) name = 'home';
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.view === name));
    if (!opts || !opts.keepScroll) window.scrollTo(0, 0);
    try { history.replaceState(null, '', '#' + name); } catch (_) {}
    if (name === 'deals') {
      if (!dealsTabCounted) { dealsTabCounted = true; }
      Track.event('deals-tab');
    }
  }
  document.addEventListener('click', e => {
    const tab = e.target.closest('.tab[data-view]');
    if (tab) { go(tab.dataset.view); return; }
    const jump = e.target.closest('[data-go]');
    if (jump) { go(jump.dataset.go); }
  });

  /* ─────────── 날짜 ─────────── */
  function kstDate() { return new Date(Date.now() + 9 * 3600 * 1000); }
  function nowMinutes() { const d = kstDate(); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
  function hhmmLabel(d) { return d.getUTCHours() + ':' + String(d.getUTCMinutes()).padStart(2, '0'); }
  (function today() {
    const d = kstDate();
    const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getUTCDay()];
    $('#todayChip').textContent = (d.getUTCMonth() + 1) + '.' + d.getUTCDate() + ' (' + wd + ')';
  })();

  /* ─────────── GTX-A 다음 열차 ─────────── */
  function slots(dir) {
    const t = D.gtx.timetable[dir];
    const out = [];
    Object.keys(t).forEach(h => {
      const base = h === '00' ? 1440 : parseInt(h, 10) * 60;
      t[h].forEach(m => out.push(base + m));
    });
    return out.sort((a, b) => a - b);
  }
  function nextTrains(dir, n) {
    const now = nowMinutes();
    const list = slots(dir).map(s => {
      let diff = s - now;
      if (diff < 0) diff += 1440;
      return { s, diff };
    }).sort((a, b) => a.diff - b.diff).slice(0, n);
    return list.map(x => {
      const total = x.s % 1440;
      const hh = String(Math.floor(total / 60)).padStart(2, '0');
      const mm = String(total % 60).padStart(2, '0');
      return { time: hh + ':' + mm, min: x.diff };
    });
  }
  function nextBoxHTML() {
    const a = nextTrains('toSuseo', 3);
    const b = nextTrains('toDongtan', 3);
    const pill = t => '<span class="next-pill' + (t.min <= 10 ? ' soon' : '') + '"><b>' + t.time + '</b><em>' + (t.min === 0 ? '곧' : t.min + '분') + '</em></span>';
    return '<div class="next-row"><div class="next-dir">동탄 → 수서<small>수서 방면</small></div><div class="next-times">' + a.map(pill).join('') + '</div></div>' +
      '<div class="next-row"><div class="next-dir">수서 → 동탄<small>동탄 방면</small></div><div class="next-times">' + b.map(pill).join('') + '</div></div>';
  }
  function paintNext() {
    const html = nextBoxHTML();
    ['#homeNext', '#commuteNext'].forEach(sel => { const el = $(sel); if (el) el.innerHTML = html; });
    const label = hhmmLabel(kstDate()) + ' 기준';
    ['#gtxClock', '#gtxClock2'].forEach(sel => { const el = $(sel); if (el) el.textContent = label; });
  }

  /* ─────────── 출퇴근 탭 ─────────── */
  function renderGTX() {
    const g = D.gtx;
    $('#gtxTiles').innerHTML = [
      ['첫차 · 동탄 출발', g.firstFromDongtan, '수서 방면'],
      ['막차 · 동탄 출발', g.lastFromDongtan, '다음 날 시각'],
      ['수서 출발 첫차', g.firstFromSuseo, '수서 → 동탄'],
      ['수서 출발 막차', g.lastFromSuseo, '다음 날 시각']
    ].map(([k, v, s]) => '<div class="tile"><div class="t-k">' + k + '</div><div class="t-v">' + v + '</div><div class="t-s">' + s + '</div></div>').join('');

    $('#gtxFareNote').textContent = g.fareNote;
    $('#gtxFareTable').innerHTML =
      '<div class="fare-head"><span>동탄 →</span><span>평일</span><span>휴일</span></div>' +
      g.fare.map(f => '<div class="fare-row"><span class="to">' + f.to + '</span><span class="w">' + f.weekday + '원</span><span class="h">' + f.holiday + '원</span></div>').join('') +
      '<p class="card-sub" style="margin-top:7px">' + esc(g.fareYouth) + '</p>';

    const rows = [];
    Object.keys(g.timetable.toSuseo).forEach(h => {
      rows.push('<div class="tt-row"><b>' + h + '시</b><span>' + g.timetable.toSuseo[h].map(m => String(m).padStart(2, '0')).join(' ') + '</span></div>');
    });
    $('#gtxTimetable').innerHTML = '<p class="card-sub" style="margin-bottom:6px">동탄역에서 수서 방면으로 떠나는 시각입니다 (분). 00시 칸은 자정을 넘긴 시각입니다.</p><div class="tt-grid-wrap">' + rows.join('') + '</div>';
  }

  function renderKTX() {
    $('#ktxNotice').textContent = D.ktx.notice;
    $('#ktxDests').innerHTML = D.ktx.dests.map(d => {
      const meta = [d.time, d.trips].filter(Boolean).join(' · ');
      return '<div class="dest-row"><span class="d">' + d.dest + '</span><span class="t">' + esc(meta) + (d.note ? ' <span style="color:var(--muted)">· ' + esc(d.note) + '</span>' : '') + '</span><span class="f">' + (d.fare || '') + '</span></div>';
    }).join('');
    $('#ktxDestNote').textContent = D.ktx.destNote;
    $('#ktxLines').innerHTML = D.ktx.lines.map(l => '<div class="line-row"><b>' + esc(l.name) + '</b>' + esc(l.path) + '</div>').join('');
  }

  function renderTransfer() {
    $('#transferList').innerHTML = D.transfer.map(t => '<div class="tip-row"><span class="ti">' + t.icon + '</span><div><b>' + esc(t.title) + '</b><p>' + esc(t.body) + '</p></div></div>').join('');
    $('#transferBuses').textContent = D.transferBuses;
  }

  /* ─────────── 광역버스 ─────────── */
  const DIR_LABEL = { gangnam: '강남·양재', seoul: '서울역·명동', pangyo: '판교', jamsil: '잠실', seocho: '교대·서초' };
  const DIR_CLASS = { gangnam: 'gangnam', seoul: 'seoul', pangyo: 'pangyo', jamsil: 'jamsil', seocho: 'seocho' };
  let busFilter = 'all';
  let busQuery = '';

  function busMatches(r) {
    if (busFilter === 'sadang') return false;
    if (busFilter !== 'all' && !(r.dirs || []).includes(busFilter)) return false;
    if (!busQuery) return true;
    const q = busQuery.replace(/\s/g, '').toLowerCase();
    const hay = [r.num, r.from, r.to, r.operator, r.note, DIR_LABEL[r.dirs[0]]].concat(r.stops).join(' ').replace(/\s/g, '').toLowerCase();
    return hay.includes(q);
  }

  function busCard(r) {
    const dir = r.dirs[0];
    const timeChips = [];
    if (r.first || r.last) timeChips.push('<span>기점 <b>' + (r.first || '–') + '~' + (r.last || '–') + '</b></span>');
    if (r.backFirst || r.backLast) timeChips.push('<span>회차지 <b>' + (r.backFirst || '–') + '~' + (r.backLast || '–') + '</b></span>');
    if (r.headway) timeChips.push('<span>' + esc(r.headway) + '</span>');
    return '<article class="card bus-card">' +
      '<div class="bus-top"><span class="bus-num">' + esc(r.num) + '</span>' +
      '<span class="badge ' + DIR_CLASS[dir] + '">' + DIR_LABEL[dir] + '</span>' +
      '<span class="badge type">' + esc(r.type) + '</span>' +
      '<span class="right">' + esc(r.operator) + '</span></div>' +
      '<div class="bus-route">' + esc(r.from) + '<span class="arrow">→</span>' + esc(r.to) + '</div>' +
      '<div class="bus-stops">' + r.stops.map(x => '<span class="st">' + esc(x) + '</span>').join('<i>,</i> ') + '</div>' +
      '<div class="bus-time">' + timeChips.join('') + '</div>' +
      '<p class="bus-note">' + esc(r.note) + '</p>' +
      '</article>';
  }

  function renderBus() {
    const chips = [['all', '전체'], ['gangnam', '강남·양재'], ['seoul', '서울역·명동'], ['pangyo', '판교'], ['jamsil', '잠실'], ['seocho', '교대·서초'], ['sadang', '사당(환승)']];
    const counts = {};
    D.routes.forEach(r => (r.dirs || []).forEach(d => { counts[d] = (counts[d] || 0) + 1; }));
    $('#busChips').innerHTML = chips.map(([k, label]) => {
      const n = k === 'all' ? D.routes.length : (k === 'sadang' ? 0 : (counts[k] || 0));
      return '<button type="button" class="chip' + (busFilter === k ? ' on' : '') + '" data-bus="' + k + '">' + label + '<span class="n">' + n + '</span></button>';
    }).join('');

    const list = D.routes.filter(busMatches);
    $('#busCount').textContent = list.length + '개 노선';
    $('#busList').innerHTML = list.map(busCard).join('');
    const empty = $('#busEmpty');
    if (!list.length) {
      empty.style.display = '';
      empty.innerHTML = busFilter === 'sadang'
        ? '<div class="card no-result"><div class="big">사당역 직행 노선은 없습니다</div><p>동탄2에서 사당역으로 바로 가는 광역버스는 없습니다. GTX-A로 수서역까지 21분 간 뒤 3호선으로 갈아타거나, 6008번으로 교대역에서 2호선 3정거장을 가는 편이 빠릅니다.</p></div>'
        : '<div class="card no-result"><div class="big">‘' + esc(busQuery) + '’ 검색 결과가 없습니다</div><p>노선번호(6001)나 방면(강남·판교), 정류장 이름(현대트랜시스)으로 다시 찾아보세요.</p></div>';
    } else empty.style.display = 'none';

    $('#extraRoutes').innerHTML = D.extraRoutes.map(r => '<div class="extra-row"><b>' + esc(r.num) + '</b><span>' + esc(r.line) + '</span><span style="color:var(--muted);white-space:nowrap">' + esc(r.operator) + '</span></div>').join('');
    $('#busTips').innerHTML = D.busTips.map(t => '<div class="tip-row"><span class="ti">✓</span><div><p>' + esc(t) + '</p></div></div>').join('');
  }

  /* ─────────── 핫딜 ─────────── */
  const TAGS = [
    { key: 'wipe', label: '물티슈·위생', w: 14, re: /(물티슈|티슈|키친타월|위생|마스크|칫솔|치약|샴푸|바디워시|비누|생리대|핸드워시|소독)/ },
    { key: 'clean', label: '세제·청소', w: 13, re: /(세제|섬유유연제|락스|표백|청소|걸레|밀대|세탁|크리너|곰팡이)/ },
    { key: 'baby', label: '육아', w: 12, re: /(유아|아기|베이비|분유|젖병|이유식|기저귀|키즈|어린이|유모차|아동)/ },
    { key: 'towel', label: '수건·침구', w: 10, re: /(수건|타월|이불|베개|패드|매트|커버|침구|요)/ },
    { key: 'food', label: '주방·간편식', w: 9, re: /(간편|즉석|밀키트|라면|김치|통조림|커피|생수|음료|햄|참치|소스|기름|쌀|주방|프라이팬|냄비|밀폐)/ },
    { key: 'appliance', label: '가전', w: 8, re: /(가전|공기청정|선풍기|제습|가습|청소기|전기|에어프라이|밥솥|믹서|다리미|무선)/ },
    { key: 'living', label: '생필품', w: 7, re: /(생필|수납|정리|행거|옷걸이|후크|비닐|봉투|건전지|전구|멀티탭|욕실)/ }
  ];
  const CAT_FALLBACK = { food: 'food', baby: 'baby', appliance: 'appliance', living: 'living' };

  let deals = [];
  let dealCat = 'all';
  let dealQuery = '';

  function tagOf(item) {
    const hay = [item.name, (item.features || []).join(' '), item.oneline].join(' ');
    for (const t of TAGS) if (t.re.test(hay)) return t;
    const fb = CAT_FALLBACK[item.cat] || 'living';
    return TAGS.find(t => t.key === fb) || TAGS[TAGS.length - 1];
  }
  function enrich(items) {
    return items.map(it => {
      const tag = tagOf(it);
      const score = (Number(it.discount) || 0) + tag.w;
      return Object.assign({}, it, { _tag: tag, _score: score });
    }).sort((a, b) => b._score - a._score || (b.discount - a.discount) || (b.ratingCount - a.ratingCount));
  }

  function dealCard(it) {
    const link = it.link || PARTNER;
    const hot = it.hot ? '<span style="color:var(--deal)">HOT</span>' : '';
    return '<a class="deal-card" href="' + esc(link) + '" target="_blank" rel="noopener nofollow sponsored" data-deal="1">' +
      '<div class="deal-emoji">' + esc(it.emoji || '🛒') + '</div>' +
      '<div class="deal-name">' + esc(it.name) + '</div>' +
      '<div class="deal-price"><span class="dc">' + (it.discount ? it.discount + '%' : '특가') + '</span><b>' + won(it.price) + '</b>' + (it.original ? '<s>' + won(it.original) + '</s>' : '') + '</div>' +
      '<div class="deal-meta">' + (it.ratingCount ? '상품평 ' + Number(it.ratingCount).toLocaleString('ko-KR') : '') + ' ' + hot + '</div>' +
      '<div class="deal-tags"><span>' + esc(it._tag.label) + '</span></div>' +
      '<div class="deal-cta">쿠팡에서 보기</div>' +
      '</a>';
  }

  function renderDeals() {
    const cats = [['all', '전체']].concat(TAGS.map(t => [t.key, t.label]));
    const counts = { all: deals.length };
    deals.forEach(d => { counts[d._tag.key] = (counts[d._tag.key] || 0) + 1; });
    $('#dealChips').innerHTML = cats
      .filter(([k]) => k === 'all' || k === dealCat || (counts[k] || 0) > 0)
      .map(([k, label]) =>
        '<button type="button" class="chip' + (dealCat === k ? ' on' : '') + '" data-deal-cat="' + k + '">' + label + '<span class="n">' + (counts[k] || 0) + '</span></button>'
      ).join('');

    let list = deals.filter(d => dealCat === 'all' || d._tag.key === dealCat);
    if (dealQuery) {
      const q = dealQuery.replace(/\s/g, '').toLowerCase();
      list = list.filter(d => [d.name, (d.features || []).join(' '), d.oneline].join(' ').replace(/\s/g, '').toLowerCase().includes(q));
    }
    $('#dealList').innerHTML = list.length ? list.map(dealCard).join('') : '<div class="empty-state" style="grid-column:1/-1">이 조건에 맞는 핫딜이 없어요.</div>';
    renderDealFallback(list.length);
    $('#homeTop3').innerHTML = homeTop3HTML();
  }

  function renderDealFallback(count) {
    const box = $('#dealFallback');
    if (dealQuery && count === 0) {
      box.innerHTML = '<div class="card no-result" style="margin-top:10px">' +
        '<div class="big">핫딜엔 ‘' + esc(dealQuery) + '’가 없어요</div>' +
        '<p>검색어를 복사해 뒀어요. 쿠팡에서 붙여넣어 찾으면 됩니다.</p>' +
        '<a class="btn-coupang" href="' + PARTNER + '" target="_blank" rel="noopener nofollow sponsored" id="coupangGo">쿠팡에서 ‘' + esc(dealQuery) + '’ 찾기 →</a>' +
        '</div>';
    } else {
      box.innerHTML = '<p class="search-hint" style="margin-top:9px">찾는 상품이 없으면 <a href="' + PARTNER + '" id="coupangGo" target="_blank" rel="noopener nofollow sponsored" style="color:var(--brand-text);font-weight:800;text-decoration:underline">쿠팡에서 직접 검색</a>할 수 있어요. (lptag ' + LPTAG + ')</p>';
    }
  }

  function homeTop3HTML() {
    const top = deals.slice(0, 3);
    if (!top.length) return '<div class="empty-state">핫딜을 불러오는 중이에요…</div>';
    return top.map((d, i) =>
      '<a class="deal-row" href="' + esc(d.link || PARTNER) + '" target="_blank" rel="noopener nofollow sponsored" data-deal="1" style="' + (i === 0 ? 'padding-top:0' : '') + '">' +
      '<span class="e">' + esc(d.emoji || '🛒') + '</span>' +
      '<div><div class="n">' + esc(d.name) + '</div><div class="deal-meta">' + esc(d._tag.label) + (d.ratingCount ? ' · 상품평 ' + Number(d.ratingCount).toLocaleString('ko-KR') : '') + '</div></div>' +
      '<div class="p">' + won(d.price) + '<em>' + (d.discount ? d.discount + '%' : '') + '</em></div>' +
      '</a>'
    ).join('');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => {});
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    } catch (_) {}
    return Promise.resolve();
  }

  function loadDeals() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    fetch(DEALS_URL + '?v=' + Date.now(), { cache: 'no-store', signal: ctrl.signal })
      .then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(data => {
        clearTimeout(timer);
        const items = Array.isArray(data) ? data : (data.items || []);
        deals = enrich(items);
        const label = data.updatedLabel || (data.updated ? data.updated + ' 기준' : '');
        $('#dealsDate').textContent = label;
        $('#homeDealsDate').textContent = label;
        $('#dealDisclosure').textContent = (data.disclosure || '이 페이지의 쿠팡 링크는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.') + ' ' + (data.priceNote || '');
        renderDeals();
      })
      .catch(() => {
        clearTimeout(timer);
        $('#dealList').innerHTML = '<div class="empty-state" style="grid-column:1/-1">핫딜을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.<br><button type="button" class="btn-ghost" id="dealRetry" style="margin-top:9px">다시 불러오기</button></div>';
        $('#homeTop3').innerHTML = '<div class="empty-state">오늘 핫딜을 불러오지 못했어요.</div>';
        const retry = $('#dealRetry');
        if (retry) retry.addEventListener('click', loadDeals);
      });
  }

  /* ─────────── 나들이 ─────────── */
  const SPOT_CATS = [['all', '전체'], ['park', '공원·산책'], ['kids', '아이·체험'], ['shopping', '실내·쇼핑'], ['history', '역사·숲길']];
  let spotCat = 'all';

  function spotCard(s) {
    const kq = encodeURIComponent(s.name + ' 화성시');
    return '<article class="card spot">' +
      '<div class="spot-top"><span class="spot-emoji">' + s.emoji + '</span><div><div class="spot-name">' + esc(s.name) + '</div><div class="spot-addr">' + esc(s.addr) + '</div></div></div>' +
      '<p class="spot-desc">' + esc(s.desc) + '</p>' +
      '<span class="spot-hours">' + esc(s.hours) + '</span>' +
      '<p class="spot-info">' + esc(s.info) + '</p>' +
      '<div class="spot-tags">' + s.tags.map(t => '<span>' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="spot-actions">' +
      '<button type="button" data-map-spot="' + esc(s.name) + '">📍 지도 보기</button>' +
      '<a href="https://map.kakao.com/link/map/' + encodeURIComponent(s.name) + ',' + s.lat + ',' + s.lng + '" target="_blank" rel="noopener" data-map-link="1">카카오맵</a>' +
      '<a href="https://map.naver.com/p/search/' + kq + '" target="_blank" rel="noopener" data-map-link="1">네이버지도</a>' +
      '</div></article>';
  }

  function renderSpots() {
    $('#spotChips').innerHTML = SPOT_CATS.map(([k, label]) => {
      const n = k === 'all' ? D.spots.length : D.spots.filter(s => s.cat === k).length;
      return '<button type="button" class="chip' + (spotCat === k ? ' on' : '') + '" data-spot-cat="' + k + '">' + label + '<span class="n">' + n + '</span></button>';
    }).join('');
    const list = D.spots.filter(s => spotCat === 'all' || s.cat === spotCat);
    $('#spotList').innerHTML = list.map(spotCard).join('');
  }

  function renderEvents() {
    $('#eventList').innerHTML = D.events.map(e =>
      '<div class="event"><div class="event-date"><b>' + esc(e.date) + '</b><span>' + esc(e.day) + '</span></div>' +
      '<div><div class="event-title">' + esc(e.title) + '</div>' +
      '<div class="event-place">' + esc(e.place) + '</div>' +
      '<div class="event-meta">' + [e.time ? '<b>' + esc(e.time) + '</b>' : '', e.fee ? esc(e.fee) : '', e.tags.join(' · ')].filter(Boolean).join(' · ') + '</div></div></div>'
    ).join('');
  }

  /* ─────────── 혜택 ─────────── */
  function renderBenefits() {
    $('#benefitList').innerHTML = D.benefits.map(b =>
      '<article class="card benefit">' +
      '<div class="benefit-top"><span class="benefit-emoji">' + b.emoji + '</span><span class="badge type">' + esc(b.badge) + '</span></div>' +
      '<h3 class="benefit-headline">' + esc(b.headline) + '</h3>' +
      '<p class="card-sub">' + esc(b.title) + '</p>' +
      '<div class="benefit-rows">' + b.rows.map(([k, v]) => '<div><span class="k">' + esc(k) + '</span><span class="v">' + esc(v) + '</span></div>').join('') + '</div>' +
      '<p class="benefit-note">' + esc(b.note) + '</p>' +
      '</article>'
    ).join('');
  }

  function renderSources() {
    $('#sourceList').innerHTML = D.sources.map(s => '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a></li>').join('');
  }

  /* ─────────── 지도 ─────────── */
  let leafletPromise = null, mapObj = null, markerGroup = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletPromise) return leafletPromise;
    leafletPromise = new Promise((resolve, reject) => {
      const js = document.createElement('script');
      js.src = 'assets/leaflet/leaflet.js';
      js.onload = () => resolve(window.L);
      js.onerror = () => { leafletPromise = null; reject(new Error('leaflet-load-failed')); };
      document.head.appendChild(js);
    });
    return leafletPromise;
  }

  function openMap(opts) {
    Track.event('map-click');
    $('#mapTitle').textContent = opts.title;
    $('#mapSub').textContent = opts.sub || '';
    const q = encodeURIComponent(opts.query || opts.title);
    $('#mapKakao').href = opts.points.length === 1
      ? 'https://map.kakao.com/link/map/' + encodeURIComponent(opts.points[0].name) + ',' + opts.points[0].lat + ',' + opts.points[0].lng
      : 'https://map.kakao.com/link/search/' + q;
    $('#mapNaver').href = 'https://map.naver.com/p/search/' + q;
    const modal = $('#mapModal');
    modal.classList.add('open');
    loadLeaflet().then(L => {
      if (!mapObj) {
        mapObj = L.map('mapEl', { scrollWheelZoom: false, attributionControl: true });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap'
        }).addTo(mapObj);
      }
      setTimeout(() => {
        mapObj.invalidateSize();
        if (markerGroup) markerGroup.clearLayers();
        else markerGroup = L.layerGroup().addTo(mapObj);
        const pts = opts.points;
        pts.forEach(p => {
          L.marker([p.lat, p.lng]).addTo(markerGroup)
            .bindPopup('<b>' + esc(p.name) + '</b>' + (p.note ? '<br>' + esc(p.note) : ''));
        });
        if (pts.length === 1) mapObj.setView([pts[0].lat, pts[0].lng], 15);
        else mapObj.fitBounds(pts.map(p => [p.lat, p.lng]), { padding: [28, 28] });
      }, 80);
    }).catch(() => {
      $('#mapEl').innerHTML = '<div class="empty-state">지도를 불러오지 못했어요.<br>아래 카카오맵·네이버지도로 열어 주세요.</div>';
    });
  }

  const BUS_MAP_POINTS = [
    { name: '동탄역 (동측·서측 정류장)', lat: 37.199327, lng: 127.0970177, note: 'SRT·GTX-A · 버스·택시 통합승강장' },
    { name: '호수공원·호수자이/아이원 기점', lat: 37.1700686, lng: 127.1047035, note: 'M4130·M4434·6001·6002·6003·6008·G6009 기점부' },
    { name: '메타폴리스 (동탄1)', lat: 37.2042026, lng: 127.0687795, note: '4108번 경유' },
    { name: '롯데백화점 동탄점', lat: 37.2004548, lng: 127.0974679, note: '동탄역 앞 · 지역화폐 사용 불가' }
  ];

  /* ─────────── 이벤트 연결 ─────────── */
  document.addEventListener('click', e => {
    const t = e.target;

    const busChip = t.closest('[data-bus]');
    if (busChip) { busFilter = busChip.dataset.bus; busQuery = ''; $('#busSearch').value = ''; renderBus(); return; }

    const spotChip = t.closest('[data-spot-cat]');
    if (spotChip) { spotCat = spotChip.dataset.spotCat; renderSpots(); return; }

    const dealChip = t.closest('[data-deal-cat]');
    if (dealChip) { dealCat = dealChip.dataset.dealCat; renderDeals(); return; }

    const mapSpot = t.closest('[data-map-spot]');
    if (mapSpot) {
      const name = mapSpot.dataset.mapSpot;
      const s = D.spots.find(x => x.name === name);
      if (s) openMap({ title: s.name, sub: s.addr + ' · ' + s.hours, query: s.name + ' 화성시', points: [{ name: s.name, lat: s.lat, lng: s.lng, note: s.addr }] });
      return;
    }

    if (t.closest('#busMapBtn')) {
      openMap({ title: '동탄 주요 정류장', sub: '광역버스 기점부와 동탄역 위치입니다. 정확한 정류장은 카카오맵에서 노선번호로 검색하세요.', query: '동탄역', points: BUS_MAP_POINTS });
      return;
    }

    if (t.closest('#coupangGo')) { Track.event('coupang-go'); return; }
    if (t.closest('[data-deal]')) { Track.event('deals-click'); return; }
    if (t.closest('[data-map-link]')) { Track.event('map-click'); return; }

    const close = t.closest('[data-close]');
    if (close) {
      const which = close.dataset.close;
      if (which === 'map') $('#mapModal').classList.remove('open');
      if (which === 'a2hs') $('#a2hsModal').classList.remove('open');
    }
  });

  /* 광역버스 검색 */
  (function busSearch() {
    const input = $('#busSearch');
    const submit = () => { busQuery = input.value.trim(); busFilter = 'all'; renderBus(); };
    $('#busSearchBtn').addEventListener('click', submit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); input.blur(); } });
    input.addEventListener('input', () => { if (!input.value) { busQuery = ''; renderBus(); } });
  })();

  /* 핫딜 검색 */
  (function dealSearch() {
    const input = $('#dealSearch');
    const submit = () => {
      dealQuery = input.value.trim();
      dealCat = 'all';
      renderDeals();
      if (dealQuery) copyText(dealQuery);
      const box = $('#dealFallback');
      if (box) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    $('#dealSearchBtn').addEventListener('click', submit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); input.blur(); } });
    input.addEventListener('input', () => { if (!input.value) { dealQuery = ''; renderDeals(); } });
  })();

  /* ─────────── 홈 화면 추가 ─────────── */
  function initA2HS() {
    const bar = $('#a2hsBar');
    const btn = $('#a2hsBtn');
    const closeBtn = $('#a2hsClose');
    const modal = $('#a2hsModal');
    const desc = $('#a2hsDesc');
    if (!bar || !btn) return;

    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    let hidden = false;
    try { hidden = localStorage.getItem('dt_a2hs_hide') === '1'; } catch (_) {}
    if (standalone || hidden) bar.classList.add('hidden');
    else bar.classList.remove('hidden');

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    let deferred = null;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', () => { bar.classList.add('hidden'); deferred = null; });

    closeBtn.addEventListener('click', () => {
      bar.classList.add('hidden');
      try { localStorage.setItem('dt_a2hs_hide', '1'); } catch (_) {}
    });

    btn.addEventListener('click', async () => {
      if (deferred) {
        deferred.prompt();
        try { await deferred.userChoice; } catch (_) {}
        deferred = null;
        return;
      }
      const ua = navigator.userAgent;
      const isIOS = /iPhone|iPad|iPod/i.test(ua);
      const isKakao = /KAKAOTALK/i.test(ua);
      if (isKakao) {
        desc.innerHTML = '카카오톡 안에서는 바로 추가가 안 될 수 있어요.<br>오른쪽 아래 <strong>⋮</strong> → <strong>다른 브라우저로 열기</strong>를 누른 뒤, 브라우저 메뉴에서 <strong>홈 화면에 추가</strong>를 선택해 주세요.';
      } else if (isIOS) {
        desc.innerHTML = '사파리 하단의 <strong>공유 버튼(□↑)</strong>을 누른 뒤 아래로 내려 <strong>홈 화면에 추가</strong>를 눌러 주세요.';
      } else {
        desc.innerHTML = '크롬·삼성 인터넷 오른쪽 위 <strong>⋮(또는 ☰)</strong> 메뉴에서 <strong>홈 화면에 추가</strong>(또는 <strong>앱 설치</strong>)를 누르면 됩니다.';
      }
      modal.classList.add('open');
    });
  }

  /* ─────────── 시작 ─────────── */
  function boot() {
    renderGTX();
    renderKTX();
    renderTransfer();
    renderBus();
    renderSpots();
    renderEvents();
    renderBenefits();
    renderSources();
    paintNext();
    setInterval(paintNext, 20000);
    loadDeals();
    const hash = (location.hash || '').replace('#', '');
    if (hash && views.includes(hash)) go(hash);
    Track.boot();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initA2HS(); boot(); });
  else { initA2HS(); boot(); }
})();
