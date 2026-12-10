/* 동탄픽 앱 */
(function () {
  'use strict';
  const D = window.DT;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';
  const cnt = n => (n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR'));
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
      if (off) return;
      hit(name + '-' + kst());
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
  const views = ['home', 'commute', 'food', 'deals', 'outing', 'life'];
  let commuteSub = 'commute';

  function setCommuteSub(mode, opts) {
    commuteSub = mode === 'gas' ? 'gas' : 'commute';
    $$('#commuteSubs .subtab').forEach(b => {
      const on = b.dataset.sub === commuteSub;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const c = $('#commutePaneCommute');
    const g = $('#commutePaneGas');
    if (c) c.hidden = commuteSub !== 'commute';
    if (g) g.hidden = commuteSub !== 'gas';
    if (commuteSub === 'gas') ensureEv();
    const jump = opts && opts.scrollTo ? document.getElementById(opts.scrollTo) : null;
    if (jump) setTimeout(() => { try { jump.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) { jump.scrollIntoView(); } }, 60);
  }

  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const qi = raw.indexOf('?');
    const v = qi >= 0 ? raw.slice(0, qi) : raw;
    const q = qi >= 0 ? raw.slice(qi + 1) : '';
    const m = /(?:^|&)sub=([a-z]+)/.exec(q);
    return { view: v === 'gas' ? 'commute' : v, sub: v === 'gas' ? 'gas' : (m ? m[1] : null) };
  }

  function go(name, opts) {
    if (!views.includes(name)) name = 'home';
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.view === name));
    if (!opts || !opts.keepScroll) window.scrollTo(0, 0);
    if (name === 'commute') setCommuteSub((opts && opts.sub) || commuteSub, opts);
    if (name === 'outing') setOutingSub((opts && opts.sub) || outingSub, opts);
    const hash = name === 'commute' && commuteSub === 'gas' ? '#commute?sub=gas'
      : (name === 'outing' && outingSub === 'fest' ? '#outing?sub=fest' : '#' + name);
    try { history.replaceState(null, '', hash); } catch (_) {}
    if (name === 'commute') ensureEv();
    if (name === 'deals') Track.event('deals-tab');
  }
  document.addEventListener('click', e => {
    const tab = e.target.closest('.tab[data-view]');
    if (tab) { go(tab.dataset.view); return; }
    const sub = e.target.closest('[data-sub]');
    if (sub && !sub.hasAttribute('data-go')) {
      setCommuteSub(sub.dataset.sub);
      try { history.replaceState(null, '', commuteSub === 'gas' ? '#commute?sub=gas' : '#commute'); } catch (_) {}
      return;
    }
    const jump = e.target.closest('[data-go]');
    if (jump) {
      const inner = e.target.closest('button, a');
      if (inner && inner !== jump && !inner.hasAttribute('data-go')) return;
      go(jump.dataset.go, { sub: jump.dataset.sub, scrollTo: jump.dataset.scroll });
    }
  });
  window.addEventListener('hashchange', () => {
    const r = parseHash();
    if (r.view && views.includes(r.view)) go(r.view, { keepScroll: true, sub: r.sub });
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

  /* ─────────── 버스 ─────────── */
  const DIR_LABEL = { gangnam: '강남·양재', seoul: '서울역·명동', pangyo: '판교', jamsil: '잠실', seocho: '교대·서초', city: '시내·마을' };
  const DIR_CLASS = { gangnam: 'gangnam', seoul: 'seoul', pangyo: 'pangyo', jamsil: 'jamsil', seocho: 'seocho', city: 'city' };
  let busFilter = 'all';
  let busQuery = '';

  function allBuses() {
    const g = D.routes.map(r => Object.assign({ kind: 'wide' }, r));
    const c = D.cityRoutes.map(r => ({
      num: r.num, type: (r.num === '8202' || r.num === 'G6010') ? '직행좌석' : '시내·마을',
      dirs: ['city'], operator: '', from: r.from, to: r.to,
      stops: r.stops || [], stopTotal: r.stopTotal, days: r.days || [], link: r.link, kind: 'city'
    }));
    return g.concat(c);
  }

  function busHay(r) {
    return [r.num, r.from, r.to, r.operator, r.note, DIR_LABEL[(r.dirs || [])[0]]].concat(r.stops || []).join(' ').replace(/\s/g, '').toLowerCase();
  }

  function busMatches(r) {
    if (busFilter === 'sadang') return false;
    if (busFilter !== 'all' && !(r.dirs || []).includes(busFilter)) return false;
    if (!busQuery) return true;
    return busHay(r).includes(busQuery.replace(/\s/g, '').toLowerCase());
  }

  function timeChips(list) {
    if (!list.length) return '';
    if (list.length <= 2) return list.map(d => '<span>' + esc(d.d) + ' <b>' + d.f + '~' + d.l + '</b> ' + esc(d.h) + '</span>').join('');
    return '<span>평일 <b>' + list[0].f + '~' + list[0].l + '</b> ' + esc(list[0].h) + '</span>' +
      (list[1] ? '<span>주말 <b>' + list[1].f + '~' + list[1].l + '</b> ' + esc(list[1].h) + '</span>' : '');
  }

  function busCard(r) {
    const dir = (r.dirs || ['city'])[0];
    if (r.kind === 'city') {
      const all = r.stops || [];
      const stops = all.slice(0, 5);
      const rest = Math.max(0, (r.stopTotal || all.length) - stops.length);
      const head = stops.length ? stops.map(esc).join(' <i>·</i> ') + (rest ? ' <i>… 외 ' + cnt(rest) + '곳</i>' : '') : '';
      const typeBadge = r.type && r.type !== DIR_LABEL[dir] ? '<span class="badge type">' + esc(r.type) + '</span>' : '';
      return '<article class="card bus-card">' +
        '<div class="bus-top"><span class="bus-num">' + esc(r.num) + '</span>' +
        '<span class="badge ' + DIR_CLASS[dir] + '">' + DIR_LABEL[dir] + '</span>' + typeBadge + '</div>' +
        '<div class="bus-route">' + esc(r.from) + '<span class="arrow">→</span>' + esc(r.to) + '</div>' +
        (head ? '<div class="bus-stops">' + head + '</div>' : '') +
        (r.days && r.days.length ? '<div class="bus-time">' + timeChips(r.days) + '</div>' : '') +
        '<p class="bus-note">정류장 ' + cnt(r.stopTotal || (r.stops || []).length) + '곳' + (r.days && r.days.length ? '' : ' · 배차 정보는 경기버스정보 앱에서 확인') + '. 계획 배차는 도로 사정에 따라 달라집니다.</p>' +
        '</article>';
    }
    const timeChips2 = [];
    if (r.first || r.last) timeChips2.push('<span>기점 <b>' + (r.first || '–') + '~' + (r.last || '–') + '</b></span>');
    if (r.backFirst || r.backLast) timeChips2.push('<span>회차지 <b>' + (r.backFirst || '–') + '~' + (r.backLast || '–') + '</b></span>');
    if (r.headway) timeChips2.push('<span>' + esc(r.headway) + '</span>');
    return '<article class="card bus-card">' +
      '<div class="bus-top"><span class="bus-num">' + esc(r.num) + '</span>' +
      '<span class="badge ' + DIR_CLASS[dir] + '">' + DIR_LABEL[dir] + '</span>' +
      '<span class="badge type">' + esc(r.type) + '</span>' +
      '<span class="right">' + esc(r.operator) + '</span></div>' +
      '<div class="bus-route">' + esc(r.from) + '<span class="arrow">→</span>' + esc(r.to) + '</div>' +
      '<div class="bus-stops">' + (r.stops || []).map(x => '<span class="st">' + esc(x) + '</span>').join('<i>,</i> ') + '</div>' +
      '<div class="bus-time">' + timeChips2.join('') + '</div>' +
      '<p class="bus-note">' + esc(r.note) + '</p>' +
      '</article>';
  }

  function renderBus() {
    const list0 = allBuses();
    const chips = [['all', '전체'], ['gangnam', '강남·양재'], ['seoul', '서울역·명동'], ['pangyo', '판교'],
      ['jamsil', '잠실'], ['seocho', '교대·서초'], ['city', '시내·마을'], ['sadang', '사당(환승)']];
    const counts = {};
    list0.forEach(r => (r.dirs || []).forEach(d => { counts[d] = (counts[d] || 0) + 1; }));
    $('#busChips').innerHTML = chips.map(([k, label]) => {
      const n = k === 'all' ? list0.length : (k === 'sadang' ? 0 : (counts[k] || 0));
      return '<button type="button" class="chip' + (busFilter === k ? ' on' : '') + '" data-bus="' + k + '">' + label + '<span class="n">' + n + '</span></button>';
    }).join('');

    const list = list0.filter(busMatches);
    $('#busCount').textContent = list.length + '개 노선';
    $('#busList').innerHTML = list.map(busCard).join('');
    const empty = $('#busEmpty');
    if (!list.length) {
      empty.style.display = '';
      empty.innerHTML = busFilter === 'sadang'
        ? '<div class="card no-result"><div class="big">사당역 직행 노선은 없습니다</div><p>동탄2에서 사당역으로 바로 가는 광역버스는 없습니다. GTX-A로 수서역까지 21분 간 뒤 3호선으로 갈아타거나, 6008번으로 교대역에서 2호선 3정거장을 가는 편이 빠릅니다.</p></div>'
        : '<div class="card no-result"><div class="big">‘' + esc(busQuery) + '’ 검색 결과가 없습니다</div><p>노선번호(6001, H102)나 방면(강남·판교), 정류장 이름(현대트랜시스)으로 다시 찾아보세요.</p></div>';
    } else empty.style.display = 'none';

    $('#extraRoutes').innerHTML = D.extraRoutes.map(r => '<div class="extra-row"><b>' + esc(r.num) + '</b><span>' + esc(r.line) + '</span><span style="color:var(--muted);white-space:nowrap">' + esc(r.operator) + '</span></div>').join('');
    $('#busTips').innerHTML = D.busTips.map(t => '<div class="tip-row"><span class="ti">✓</span><div><p>' + esc(t) + '</p></div></div>').join('');
  }

  /* ─────────── 공통: fetch ─────────── */
  function loadJSON(path, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 12000);
    return fetch(path + '?v=' + Date.now(), { cache: 'no-store', signal: ctrl.signal })
      .then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(d => { clearTimeout(timer); return d; })
      .catch(e => { clearTimeout(timer); throw e; });
  }

  /* ─────────── 홈 요약 ─────────── */
  const summary = { places: null, spots: D.spots.length, gas: null, ev: null, fests: null };
  function paintSummary() {
    const box = $('#homeCounts');
    if (!box) return;
    const p = summary.places;
    const gasLow = summary.gas && summary.gas.lowest ? summary.gas.lowest.gasoline : null;
    const gasDiesel = summary.gas && summary.gas.lowest ? summary.gas.lowest.diesel : null;
    const ev = summary.ev;
    box.innerHTML =
      '<button type="button" class="sum-card" data-go="food"><span class="si">🍽️</span><b>' + (p ? p.counts.total + '곳' : '—') + '</b><em>맛집·카페' + (p && p.counts.group ? ' · 10인+ ' + p.counts.group : '') + '</em><span class="sum-go" aria-hidden="true">→</span></button>' +
      '<button type="button" class="sum-card" data-go="outing"><span class="si">🎡</span><b>' + summary.spots + '곳</b><em>나들이·키즈' + (summary.fests ? ' · 축제 ' + summary.fests.items.length : '') + '</em><span class="sum-go" aria-hidden="true">→</span></button>' +
      '<button type="button" class="sum-card gas-card" data-go="commute" data-sub="gas"><span class="si">⛽</span>' +
      (gasLow || gasDiesel
        ? '<b class="sum-fuel">' +
          (gasLow ? '<span><i>휘발유</i>' + gasLow.price.toLocaleString('ko-KR') + '원</span>' : '') +
          (gasDiesel ? '<span><i>경유</i>' + gasDiesel.price.toLocaleString('ko-KR') + '원</span>' : '') +
          '</b><em>화성 최저가</em>'
        : '<b>—</b><em>주유소 최저가</em>') +
      '<span class="sum-go" aria-hidden="true">→</span></button>' +
      '<button type="button" class="sum-card" data-go="commute" data-sub="gas" data-scroll="evSec"><span class="si">🔌</span><b>' + (ev ? cnt(ev.counts.total) + '곳' : '—') + '</b><em>' + (ev ? '동탄권 ' + cnt(ev.counts.dongtan) + '곳' : '전기차 충전소') + '</em><span class="sum-go" aria-hidden="true">→</span></button>';
    const at = $('#homeCountsAt');
    if (at) at.textContent = (gasLow ? summary.gas.updatedLabel : '불러오는 중');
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

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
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
    loadJSON(DEALS_URL, 9000)
      .then(data => {
        const items = Array.isArray(data) ? data : (data.items || []);
        deals = enrich(items);
        const label = data.updatedLabel || (data.updated ? data.updated + ' 기준' : '');
        $('#dealsDate').textContent = label;
        $('#homeDealsDate').textContent = label;
        $('#dealDisclosure').textContent = (data.disclosure || '이 페이지의 쿠팡 링크는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.') + ' ' + (data.priceNote || '');
        renderDeals();
      })
      .catch(() => {
        $('#dealList').innerHTML = '<div class="empty-state" style="grid-column:1/-1">핫딜을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.<br><button type="button" class="btn-ghost" id="dealRetry" style="margin-top:9px">다시 불러오기</button></div>';
        $('#homeTop3').innerHTML = '<div class="empty-state">오늘 핫딜을 불러오지 못했어요.</div>';
        const retry = $('#dealRetry');
        if (retry) retry.addEventListener('click', loadDeals);
      });
  }

  /* ─────────── 별점 아이콘 ─────────── */
  const EMBLEM = {
    kakao: '<svg class="rt-ico" viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="4" fill="#FEE500"/><path d="M8 3.6c-2.6 0-4.7 1.6-4.7 3.6 0 1.3.8 2.4 2.1 3l-.4 1.9c-.1.2.1.3.3.2l2.1-1.4h.6c2.6 0 4.7-1.6 4.7-3.6S10.6 3.6 8 3.6z" fill="#3C1E1E"/></svg>',
    naver: '<svg class="rt-ico" viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="4" fill="#03C75A"/><path d="M9.6 8.3L6.3 3.6H4v8.8h2.4V7.7l3.3 4.7H12V3.6H9.6z" fill="#fff"/></svg>',
    google: '<svg class="rt-ico" viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="4" fill="#fff" stroke="#E2E8F0" stroke-width="1"/><path d="M12.6 8.1c0-.3 0-.7-.1-1H8v1.9h2.6c-.1.6-.4 1.1-.9 1.4v1.2h1.5c.9-.8 1.4-2 1.4-3.5z" fill="#4285F4"/><path d="M8 12.8c1.3 0 2.4-.4 3.2-1.2l-1.5-1.2c-.4.3-1 .5-1.7.5-1.3 0-2.4-.9-2.8-2.1H3.6v1.2c.8 1.6 2.5 2.8 4.4 2.8z" fill="#34A853"/><path d="M5.2 8.8c-.1-.3-.2-.6-.2-.9s.1-.6.2-.9V5.8H3.6c-.3.6-.5 1.4-.5 2.1s.2 1.5.5 2.1l1.6-1.2z" fill="#FBBC05"/><path d="M8 5c.7 0 1.3.2 1.8.7l1.4-1.4C10.4 3.5 9.3 3.1 8 3.1 6.1 3.1 4.4 4.2 3.6 5.8l1.6 1.2C5.6 5.9 6.7 5 8 5z" fill="#EA4335"/></svg>'
  };
  function ratingsInline(p) {
    const items = [];
    if (p.naverRating != null) items.push({ k: 'naver', label: '네이버', v: p.naverRating, c: p.naverRatingCount });
    if (p.rating != null) items.push({ k: 'kakao', label: '카카오', v: p.rating, c: p.ratingCount });
    if (p.googleRating != null) items.push({ k: 'google', label: '구글', v: p.googleRating, c: p.googleRatingCount });
    if (!items.length) return '<span class="ratings"><span class="rt-none">별점 정보 없음</span></span>';
    return '<span class="ratings">' + items.map(it =>
      '<span class="rt rt-' + it.k + '" title="' + it.label + ' 별점 ' + it.v + (it.c ? ' · 후기 ' + cnt(it.c) + '건' : '') + '">' +
      EMBLEM[it.k] + '<b>' + it.v + '</b>' + (it.c ? '<i>(' + cnt(it.c) + ')</i>' : '') + '</span>'
    ).join('') + '</span>';
  }

  /* ─────────── 영업 중 판정 (한국 시간 기준) ─────────── */
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function hhmmMin(s) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim());
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  }
  function expandDays(txt) {
    const set = {};
    String(txt || '').split('·').forEach(raw => {
      const t = raw.trim();
      if (!t) return;
      if (t === '매일' || t === '연중무휴') { DOW.forEach((_, i) => { set[i] = 1; }); return; }
      if (t === '평일' || t === '주중') { [1, 2, 3, 4, 5].forEach(i => { set[i] = 1; }); return; }
      if (t === '주말') { [0, 6].forEach(i => { set[i] = 1; }); return; }
      const r = /^([일월화수목금토])\s*~\s*([일월화수목금토])$/.exec(t);
      if (r) {
        const a = DOW.indexOf(r[1]), b = DOW.indexOf(r[2]);
        for (let i = 0; i < 7; i++) { const d = (a + i) % 7; set[d] = 1; if (d === b) break; }
        return;
      }
      if (t.length === 1 && DOW.indexOf(t) >= 0) set[DOW.indexOf(t)] = 1;
    });
    return Object.keys(set).map(Number);
  }
  function parseHours(txt) {
    if (!txt) return null;
    const sched = {};
    let any = false;
    String(txt).split(/\s+·\s+/).forEach(segRaw => {
      const seg = segRaw.trim();
      if (!seg) return;
      const closedM = /^([^0-9(]+?)\s*휴무$/.exec(seg.replace(/…/g, ''));
      if (closedM) {
        expandDays(closedM[1]).forEach(d => { sched[d] = { closed: true }; any = true; });
        return;
      }
      const tm = /(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})/.exec(seg);
      const days = expandDays(tm ? seg.slice(0, tm.index) : seg);
      if (!days.length) return;
      if (!tm) return;
      // 시간 표기가 잘려 있으면(… 가 시간 뒤가 아닌 곳에 있다면) 그 요일은 판단하지 않는다
      const cut = seg.indexOf('…');
      if (cut >= 0 && cut < tm.index + tm[0].length - 1) return;
      let open = hhmmMin(tm[1]), close = hhmmMin(tm[2]);
      if (open == null || close == null) return;
      if (close === 0) close = 1440;
      if (close <= open) close += 1440;
      const br = [];
      const bm = /브레이크\s*(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})/.exec(seg);
      if (bm) {
        const a = hhmmMin(bm[1]), b = hhmmMin(bm[2]);
        if (a != null && b != null && b > a) br.push([a, b]);
      }
      days.forEach(d => { sched[d] = { open: open, close: close, br: br }; any = true; });
    });
    return any ? sched : null;
  }
  function hoursOf(p) {
    if (p._hours === undefined) p._hours = parseHours(p.hours);
    return p._hours;
  }
  function kstNowInfo() {
    const d = kstDate();
    return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
  }
  function openState(p, now) {
    const sched = hoursOf(p);
    if (!sched) return null;
    const t = now.min;
    const y = sched[(now.day + 6) % 7];
    if (y && !y.closed && y.close > 1440 && t < y.close - 1440) return 'open';
    const s = sched[now.day];
    if (!s) return null;
    if (s.closed) return 'closed';
    if (t < s.open || t >= s.close) return 'closed';
    for (let i = 0; i < (s.br || []).length; i++) {
      if (t >= s.br[i][0] && t < s.br[i][1]) return 'break';
    }
    return 'open';
  }
  function statusBadge(p, now) {
    const st = openState(p, now || kstNowInfo());
    if (!st) return '';
    const meta = { open: ['영업 중', 'st-open'], break: ['브레이크', 'st-break'], closed: ['영업 종료', 'st-closed'] }[st];
    return '<span class="st ' + meta[1] + '">' + meta[0] + '</span>';
  }

  /* 나들이: hours 문구(24시간·상시 개방·휴관·평일/주말 등)를 맛집 파서에 맞게 다듬어 판정 */
  function spotSched(txt) {
    const norm = String(txt || '')
      .replace(/365일/g, '매일')
      .replace(/휴관/g, '휴무')
      .replace(/상가\s+/g, '매일 ')
      .split(/\s+·\s+/)
      .map(seg => (/^\d{1,2}:\d{2}/.test(seg.trim()) ? '매일 ' + seg.trim() : seg))
      .join(' · ');
    return parseHours(norm);
  }

  function spotState(s, now) {
    const txt = String((s && s.hours) || '');
    if (!txt) return null;
    if (!/\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}/.test(txt)) {
      return /(24시간|상시|연중무휴)/.test(txt) ? { key: 'always', label: '상시 개방' } : null;
    }
    const sched = spotSched(txt);
    if (!sched) return null;
    const n = now || kstNowInfo();
    const st = openState({ _hours: sched }, n);
    if (st == null) return null;
    if (st === 'closed') {
      const today = sched[n.day];
      return today && today.closed ? { key: 'dayoff', label: '휴관' } : { key: 'closed', label: '운영 종료' };
    }
    if (st === 'break') return { key: 'break', label: '브레이크' };
    return { key: 'open', label: '운영 중' };
  }

  function spotOpenNow(s, now) {
    const st = spotState(s, now);
    return !!st && (st.key === 'open' || st.key === 'always');
  }

  function spotBadge(s, now) {
    const st = spotState(s, now || kstNowInfo());
    if (!st) return '';
    const cls = st.key === 'break' ? 'st-break' : (st.key === 'open' || st.key === 'always' ? 'st-open' : 'st-closed');
    const label = st.label;
    return '<span class="st ' + cls + '">' + label + '</span>';
  }

  /* ─────────── 맛집·카페 ─────────── */
  const FOOD_CATS = (D && D.placesCats) || null;
  let places = null;
  let foodCat = 'all';
  let foodQuery = '';
  let foodShown = 24;
  let foodSort = 'recommend';

  function avgRating(p) {
    const v = [p.rating, p.naverRating, p.googleRating].filter(x => x != null && x > 0);
    if (!v.length) return null;
    return v.reduce((a, b) => a + b, 0) / v.length;
  }
  function reviewSum(p) {
    return (Number(p.ratingCount) || 0) + (Number(p.naverRatingCount) || 0) + (Number(p.googleRatingCount) || 0);
  }
  // 추천순 점수: 별점 × log10(리뷰수+10). 리뷰 몇 개짜리 5.0보다 검증된 4.5~4.8이 앞선다.
  function recommendScore(p) {
    const r = avgRating(p);
    if (r == null) return -1;
    return r * Math.log10(reviewSum(p) + 10);
  }
  function sortFood(list) {
    if (foodSort === 'rating') {
      return list.slice().sort((a, b) => {
        const ra = avgRating(a), rb = avgRating(b);
        if (ra == null && rb == null) return reviewSum(b) - reviewSum(a);
        if (ra == null) return 1;
        if (rb == null) return -1;
        return (rb - ra) || (reviewSum(b) - reviewSum(a));
      });
    }
    if (foodSort === 'reviews') {
      return list.slice().sort((a, b) =>
        (reviewSum(b) - reviewSum(a)) || ((avgRating(b) || 0) - (avgRating(a) || 0)));
    }
    return list.slice().sort((a, b) =>
      (recommendScore(b) - recommendScore(a)) || (reviewSum(b) - reviewSum(a)));
  }

  function catLabel(key) {
    if (!places) return key;
    const c = (places.cats || []).find(x => x.key === key);
    return c ? c.label : key;
  }

  function placeCard(p) {
    const tel = p.phone ? '<a href="tel:' + esc(p.phone.replace(/[^0-9+]/g, '')) + '">📞 전화</a>' : '';
    const bits = [];
    if (p.room) bits.push('<span class="mini-tag room">🚪 룸</span>');
    if (p.group) bits.push('<span class="mini-tag group">👥 10인+ 단체</span>');
    if (p.play) bits.push('<span class="mini-tag play">🧸 놀이방</span>');
    if (p.kids) bits.push('<span class="mini-tag baby">아이랑</span>');
    if (p.nokids) bits.push('<span class="mini-tag nokids">🤫 노키즈존</span>');
    return '<article class="card place-card">' +
      '<div class="place-top">' +
      '<div class="place-title"><span class="place-name">' + esc(p.name) + '</span>' +
      '<span class="place-sub">' + esc(p.sub || '') + (p.dong ? ' · ' + esc(p.dong) : '') + '</span></div>' +
      '<span class="badge type">' + esc(catLabel(p.cat)) + '</span>' +
      '</div>' +
      (bits.length ? '<div class="place-tags">' + bits.join('') + '</div>' : '') +
      '<div class="place-rate">' + ratingsInline(p) + '</div>' +
      (p.hours ? '<div class="place-hours"><span class="hd">영업시간</span>' + statusBadge(p) + esc(p.hours) + '</div>' : '') +
      '<div class="place-addr">' + esc(p.addr) + '</div>' +
      (p.tags && p.tags.length ? '<div class="place-tags">' + p.tags.map(t => '<span class="ptag">#' + esc(t) + '</span>').join('') + '</div>' : '') +
      '<div class="place-actions">' + tel +
      '<button type="button" data-map-place="' + esc(p.id) + '">📍 지도</button>' +
      '<a href="https://map.kakao.com/link/map/' + encodeURIComponent(p.name) + ',' + p.lat + ',' + p.lng + '" target="_blank" rel="noopener" data-map-link="1">카카오맵</a>' +
      '<a href="https://map.naver.com/p/search/' + encodeURIComponent(p.name) + '" target="_blank" rel="noopener" data-map-link="1">네이버</a>' +
      '</div></article>';
  }

  function foodList() {
    if (!places) return [];
    const q = foodQuery.replace(/\s/g, '').toLowerCase();
    return sortFood(places.items.filter(p => {
      if (foodCat === 'open') { if (openState(p, kstNowInfo()) !== 'open') return false; }
      else if (foodCat === 'room') { if (p.cat !== 'bar' && !p.room) return false; }
      else if (foodCat === 'kids') { if (p.cat !== 'kids' && !p.kids) return false; }
      else if (foodCat === 'play') { if (!p.play) return false; }
      else if (foodCat === 'group') { if (!p.group) return false; }
      else if (foodCat === 'nokids') { if (!p.nokids) return false; }
      else if (foodCat !== 'all' && p.cat !== foodCat) return false;
      if (!q) return true;
      const hay = [p.name, p.sub, p.dong, p.addr, (p.tags || []).join(' '), catLabel(p.cat)].join(' ').replace(/\s/g, '').toLowerCase();
      return hay.includes(q);
    }));
  }

  function renderFood() {
    if (!places) return;
    const chips = [['all', '전체']].concat((places.cats || []).filter(c => c.key !== 'kids' && c.key !== 'bar').map(c => [c.key, c.label]));
    const counts = { all: places.items.length };
    places.items.forEach(p => { counts[p.cat] = (counts[p.cat] || 0) + 1; });
    $('#foodChips').innerHTML = chips.map(([k, label]) =>
      '<button type="button" class="chip' + (foodCat === k ? ' on' : '') + '" data-food="' + k + '">' + label + '<span class="n">' + (counts[k] || 0) + '</span></button>').join('');
    const now = kstNowInfo();
    const openCount = places.items.filter(p => openState(p, now) === 'open').length;
    const kidsCount = places.items.filter(p => p.cat === 'kids' || p.kids).length;
    const roomCount = places.items.filter(p => p.room).length;
    const playCount = places.items.filter(p => p.play).length;
    const groupCount = places.items.filter(p => p.group).length;
    const nokidsCount = places.items.filter(p => p.nokids).length;
    $('#foodChips2').innerHTML = '<button type="button" class="chip room-chip' + (foodCat === 'room' ? ' on' : '') + '" data-food="room">🚪 룸' +
      '<span class="n">' + roomCount + '</span></button>' +
      '<button type="button" class="chip play-chip' + (foodCat === 'play' ? ' on' : '') + '" data-food="play">🧸 놀이방' +
      '<span class="n">' + playCount + '</span></button>' +
      '<button type="button" class="chip' + (foodCat === 'kids' ? ' on' : '') + '" data-food="kids">👶 아이랑' +
      '<span class="n">' + kidsCount + '</span></button>' +
      '<button type="button" class="chip group-chip' + (foodCat === 'group' ? ' on' : '') + '" data-food="group">👥 10인+' +
      '<span class="n">' + groupCount + '</span></button>' +
      '<button type="button" class="chip nokids-chip' + (foodCat === 'nokids' ? ' on' : '') + '" data-food="nokids">🤫 노키즈존' +
      '<span class="n">' + nokidsCount + '</span></button>' +
      '<button type="button" class="chip open-chip' + (foodCat === 'open' ? ' on' : '') + '" data-food="open">🟢 영업 중' +
      '<span class="n">' + openCount + '</span></button>';

    const SORTS = [['recommend', '추천순'], ['rating', '⭐ 별점순'], ['reviews', '💬 리뷰 많은순']];
    if ($('#foodSort')) {
      $('#foodSort').innerHTML = '<span class="sort-lb">정렬</span>' + SORTS.map(([k, label]) =>
        '<button type="button" class="chip sm' + (foodSort === k ? ' on' : '') + '" data-sort="' + k + '">' + label + '</button>').join('');
    }

    const list = foodList();
    const sortLabel = (SORTS.find(s => s[0] === foodSort) || SORTS[0])[1];
    $('#foodCount').textContent = list.length + '곳 · ' + sortLabel + ' · ' + (places.updatedLabel || '');
    const shown = list.slice(0, foodShown);
    $('#foodList').innerHTML = shown.length ? shown.map(placeCard).join('') : '<div class="empty-state">조건에 맞는 곳이 없어요. 다른 검색어로 찾아보세요.</div>';
    $('#foodMore').style.display = list.length > foodShown ? '' : 'none';
    $('#foodMore').textContent = '더 보기 (' + (list.length - foodShown) + '곳 남음)';
    $('#foodSrc').textContent = (places.source || '') + ' · ' + (places.note || '');
  }

  function loadPlaces() {
    loadJSON('data/places.json')
      .then(d => {
        places = d;
        summary.places = d;
        paintSummary();
        renderFood();
      })
      .catch(() => {
        $('#foodList').innerHTML = '<div class="empty-state">맛집 데이터를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</div>';
        $('#foodCount').textContent = '불러오기 실패';
        $('#foodMore').style.display = 'none';
      });
  }

  /* ─────────── 주유소 ─────────── */
  const PROD_LABEL = { gasoline: '휘발유', diesel: '경유', premium: '고급휘발유', lpg: 'LPG' };
  const GAS_HOME = { lat: 37.2003, lng: 127.0958, label: '동탄역' };
  const GAS_BRANDS = [
    ['all', '전체', null],
    ['sk', 'SK', ['sk']],
    ['gs', 'GS', ['gs']],
    ['soil', 'S-OIL', ['soil']],
    ['hd', 'HD현대', ['hd']],
    ['alt', '알뜰', ['alt']],
    ['etc', '기타', ['nh', 'e1', 'skgas', 'self']]
  ];
  const GAS_DISTS = [['all', '전체'], ['3', '3km 이내'], ['5', '5km 이내'], ['10', '10km 이내']];
  const GAS_SORTS = [['price', '가격 낮은순'], ['dist', '거리 가까운순']];
  let gas = null;
  let gasGu = 'all';
  let gasProd = 'gasoline';
  let gasShown = 20;
  let gasBrand = 'all';
  let gasDist = 'all';
  let gasSort = 'price';
  let gasBase = { lat: GAS_HOME.lat, lng: GAS_HOME.lng, mine: false };
  let gasGeo = 'idle';   /* idle | asking | on | fail */
  let gasGeoMsg = '';

  function havKm(lat1, lng1, lat2, lng2) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function kmText(km) {
    if (km == null) return '';
    if (km < 0.1) return '0.1km';
    if (km < 10) return km.toFixed(1) + 'km';
    return Math.round(km) + 'km';
  }

  function gasLocGo(mode) {
    if (mode === 'station') {
      gasBase = { lat: GAS_HOME.lat, lng: GAS_HOME.lng, mine: false };
      gasGeo = 'idle'; gasGeoMsg = ''; gasShown = 20;
      renderGas();
      toast('동탄역 기준으로 거리를 다시 계산했어요');
      return;
    }
    if (!navigator.geolocation) {
      gasGeo = 'fail'; gasGeoMsg = '위치 지원 안 됨';
      renderGas();
      toast('이 브라우저에서는 위치를 쓸 수 없어요. 동탄역 기준으로 보여드려요');
      return;
    }
    gasGeo = 'asking'; gasGeoMsg = '';
    renderGas();
    navigator.geolocation.getCurrentPosition(pos => {
      gasBase = { lat: pos.coords.latitude, lng: pos.coords.longitude, mine: true };
      gasGeo = 'on'; gasGeoMsg = ''; gasShown = 20;
      renderGas();
      toast('내 위치 기준으로 거리를 계산했어요');
    }, err => {
      gasGeo = 'fail';
      gasGeoMsg = (err && err.code === 1) ? '위치 권한 없음' : '위치 확인 실패';
      renderGas();
      toast(err && err.code === 1
        ? '위치 권한을 허용하지 않아 동탄역 기준으로 보여드려요'
        : '위치를 받지 못해 동탄역 기준으로 보여드려요');
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 300000 });
  }

  function renderGas() {
    if (!gas) return;
    $('#gasDate').textContent = gas.updatedLabel + ' 기준';
    const lowest = gas.lowest || {};
    const order = ['gasoline', 'diesel', 'premium', 'lpg'];
    $('#gasLowest').innerHTML = order.filter(k => lowest[k]).map(k => {
      const lo = lowest[k];
      return '<div class="low-card"><span class="lk">' + PROD_LABEL[k] + '</span>' +
        '<b>' + lo.price.toLocaleString('ko-KR') + '<small>원/L</small></b>' +
        '<span class="ln">' + esc(lo.name) + '</span>' +
        '<span class="ld">' + esc(lo.gu || '') + ' ' + esc(lo.dong || '') + (lo.date ? ' · ' + esc(lo.date) : '') + '</span></div>';
    }).join('');

    const gus = [{ key: 'all', label: '전체' }].concat((gas.gus || []).filter(g => (gas.counts.byGu[g.label] || 0) > 0));
    $('#gasGuChips').innerHTML = gus.map(g => {
      const n = g.key === 'all' ? gas.counts.total : (gas.counts.byGu[g.label] || 0);
      return '<button type="button" class="chip' + (gasGu === g.key ? ' on' : '') + '" data-gas-gu="' + g.key + '">' + esc(g.label) + '<span class="n">' + n + '</span></button>';
    }).join('');

    $('#gasProdChips').innerHTML = (gas.products || []).map(p =>
      '<button type="button" class="chip' + (gasProd === p.key ? ' on' : '') + '" data-gas-prod="' + p.key + '">' + p.emoji + ' ' + esc(p.label) +
      '<span class="n">' + (gas.counts.byProduct[p.key] || 0) + '</span></button>').join('');

    /* 유종·구로 한 번 거른 목록 — 브랜드 칩 숫자의 기준 */
    const priced = gas.items.filter(x => x.prices && x.prices[gasProd] != null);
    const inGu = gasGu === 'all' ? priced : priced.filter(x => x.guKey === gasGu);
    const brandKeys = (GAS_BRANDS.find(b => b[0] === gasBrand) || GAS_BRANDS[0])[2];

    $('#gasBrandChips').innerHTML = GAS_BRANDS.map(([k, label, keys]) => {
      const n = keys ? inGu.filter(x => keys.indexOf(x.brandKey) >= 0).length : inGu.length;
      return '<button type="button" class="chip' + (gasBrand === k ? ' on' : '') + '" data-gas-brand="' + k + '">' + label +
        '<span class="n">' + n + '</span></button>';
    }).join('');

    let list = brandKeys ? inGu.filter(x => brandKeys.indexOf(x.brandKey) >= 0) : inGu.slice();

    /* 기준 위치로부터의 거리 (한 번만 계산) */
    const KMS = {};
    list.forEach(x => { KMS[x.id] = (x.lat == null || x.lng == null) ? null : havKm(gasBase.lat, gasBase.lng, x.lat, x.lng); });
    const kmOf = x => (KMS[x.id] === undefined ? null : KMS[x.id]);

    $('#gasDistChips').innerHTML = '<span class="sort-lb">거리</span>' + GAS_DISTS.map(([k, label]) => {
      const n = k === 'all' ? list.length : list.filter(x => { const d = kmOf(x); return d != null && d <= Number(k); }).length;
      return '<button type="button" class="chip' + (gasDist === k ? ' on' : '') + '" data-gas-dist="' + k + '">' + label +
        '<span class="n">' + n + '</span></button>';
    }).join('');

    const baseLabel = gasBase.mine ? '내 위치' : GAS_HOME.label;
    let locChips = '<button type="button" class="chip' + (gasBase.mine ? '' : ' on') + '" data-gas-loc="station">🏙 ' + esc(GAS_HOME.label) + '</button>';
    if (gasGeo === 'asking') {
      locChips += '<button type="button" class="chip" disabled>📍 위치 확인 중…</button>';
    } else {
      locChips += '<button type="button" class="chip' + (gasBase.mine ? ' on' : '') + '" data-gas-loc="me">📍 내 위치</button>';
    }
    $('#gasNear').innerHTML = '<span class="sort-lb">기준</span>' + locChips;

    if (gasDist !== 'all') list = list.filter(x => { const d = kmOf(x); return d != null && d <= Number(gasDist); });

    if (gasSort === 'dist') {
      list = list.slice().sort((a, b) => {
        const da = kmOf(a), db = kmOf(b);
        return (da == null ? 1e9 : da) - (db == null ? 1e9 : db) || a.prices[gasProd] - b.prices[gasProd];
      });
    } else {
      list = list.slice().sort((a, b) => {
        const da = kmOf(a), db = kmOf(b);
        return a.prices[gasProd] - b.prices[gasProd] || (da == null ? 1e9 : da) - (db == null ? 1e9 : db);
      });
    }

    $('#gasSort').innerHTML = '<span class="sort-lb">정렬</span>' + GAS_SORTS.map(([k, label]) =>
      '<button type="button" class="chip sm' + (gasSort === k ? ' on' : '') + '" data-gas-sort="' + k + '">' + label + '</button>').join('');

    const sortLabel = (GAS_SORTS.find(s => s[0] === gasSort) || GAS_SORTS[0])[1];
    $('#gasSum').innerHTML = '📍 ' + esc(baseLabel) + ' 기준 · 조건에 맞는 <b>' + cnt(list.length) + '곳</b> · ' + esc(sortLabel) +
      (gasGeo === 'fail' && gasGeoMsg ? ' · ' + esc(gasGeoMsg) : '');

    const shown = list.slice(0, gasShown);
    $('#gasList').innerHTML = shown.length ? '<div class="price-list">' + shown.map((x, i) => {
      const price = x.prices[gasProd];
      const ds = kmText(kmOf(x));
      return '<div class="price-row">' +
        '<span class="rank">' + (i + 1) + '</span>' +
        '<div class="pn"><b>' + esc(x.name) + '</b><span>' + (ds ? '<i class="gdist">' + ds + '</i> · ' : '') +
        esc(x.brand) + (x.self ? ' · 셀프' : '') + ' · ' + esc(x.dong || x.gu) + '</span>' +
        '<span class="pa">' + esc(x.addr) + '</span></div>' +
        '<div class="pp"><b>' + price.toLocaleString('ko-KR') + '</b><small>원/L</small><em>' + esc((x.dates || {})[gasProd] || '') + '</em></div>' +
        '<button type="button" class="mapbtn" data-map-gas="' + esc(x.id) + '" aria-label="지도 보기">📍</button>' +
        '</div>';
    }).join('') + '</div>'
      : '<div class="empty-state">조건에 맞는 주유소가 없어요. 거리나 브랜드를 조금 넓혀 보세요.</div>';
    $('#gasMore').style.display = list.length > gasShown ? '' : 'none';
    $('#gasMore').textContent = '주유소 더 보기 (' + Math.max(0, list.length - gasShown) + '곳)';
    $('#gasSrc').textContent = (gas.source || '') + ' · ' + (gas.note || '');
  }

  function loadGas() {
    loadJSON('data/gas.json')
      .then(d => { gas = d; summary.gas = d; paintSummary(); renderGas(); })
      .catch(() => { $('#gasDate').textContent = '불러오기 실패'; });
  }

  /* ─────────── 전기차 ─────────── */
  let ev = null;
  let evFilter = 'dongtan';
  let evShown = 15;
  let evLoading = false;

  function evIsDongtan(x) {
    return (x.addr || '').includes('동탄') || (x.dong || '').length > 0 && /(반송|석우|능|기산|청계|영천|목|산척|오산|방교|송|신|여울|중|장지|홍도)동$/.test(x.dong || '');
  }

  function renderEV() {
    if (!ev) return;
    $('#evDate').textContent = ev.updatedLabel + ' 기준';
    const c = ev.counts;
    $('#evSummary').innerHTML =
      '<div class="low-card"><span class="lk">동탄·화성 충전소</span><b>' + cnt(c.total) + '<small>곳</small></b><span class="ln">동탄권 ' + cnt(c.dongtan) + '곳</span><span class="ld">충전기 ' + cnt(c.chargers) + '기</span></div>' +
      '<div class="low-card"><span class="lk">급속 충전기</span><b>' + cnt(c.fast) + '<small>기</small></b><span class="ln">급속 있는 곳 ' + cnt(c.fastStations) + '곳</span><span class="ld">완속 ' + cnt(c.slow) + '기</span></div>';
    const chips = [['dongtan', '동탄권'], ['fast', '급속만'], ['all', '화성 전체']];
    $('#evChips').innerHTML = chips.map(([k, label]) => {
      const n = k === 'dongtan' ? c.dongtan : (k === 'fast' ? c.fastStations : c.total);
      return '<button type="button" class="chip' + (evFilter === k ? ' on' : '') + '" data-ev="' + k + '">' + label + '<span class="n">' + n + '</span></button>';
    }).join('');

    let list = ev.items.slice();
    if (evFilter === 'dongtan') list = list.filter(evIsDongtan);
    if (evFilter === 'fast') list = list.filter(x => x.fast > 0);
    list.sort((a, b) => b.fast - a.fast || b.n - a.n);
    const shown = list.slice(0, evShown);
    $('#evList').innerHTML = '<div class="price-list">' + shown.map(x =>
      '<div class="price-row ev-row">' +
      '<div class="pn"><b>' + esc(x.name) + '</b><span>' + (x.fast ? '급속 ' + x.fast + '기' : '완속만') + (x.slow ? ' · 완속 ' + x.slow + '기' : '') + '</span>' +
      '<span class="pa">' + esc(x.addr) + '</span></div>' +
      '<div class="pp"><b>' + cnt(x.n) + '</b><small>기</small></div>' +
      '<button type="button" class="mapbtn" data-map-ev="' + esc(x.id) + '" aria-label="지도 보기">📍</button>' +
      '</div>').join('') + '</div>';
    $('#evMore').style.display = list.length > evShown ? '' : 'none';
    $('#evMore').textContent = '충전소 더 보기 (' + Math.max(0, list.length - evShown) + '곳)';
    $('#evSrc').textContent = (ev.source || '') + ' · ' + (ev.note || '');
  }

  function ensureEv() {
    if (ev || evLoading) { if (ev) renderEV(); return; }
    evLoading = true;
    loadJSON('data/ev.json', 15000)
      .then(d => { ev = d; summary.ev = d; evLoading = false; paintSummary(); renderEV(); })
      .catch(() => { evLoading = false; $('#evDate').textContent = '불러오기 실패'; $('#evMore').style.display = 'none'; });
  }

  /* ─────────── 나들이 ─────────── */
  let outingSub = 'spots';
  function setOutingSub(mode, opts) {
    outingSub = mode === 'fest' ? 'fest' : 'spots';
    $$('#outingSubs .subtab').forEach(b => {
      const on = b.dataset.osub === outingSub;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const sp = $('#outingPaneSpots');
    const fe = $('#outingPaneFest');
    if (sp) sp.hidden = outingSub !== 'spots';
    if (fe) fe.hidden = outingSub !== 'fest';
    if (outingSub === 'fest') loadFestivals();
    if (opts && opts.scrollTop) window.scrollTo(0, 0);
  }

  const SPOT_CHIPS = [['all', '전체'], ['indoor', '실내·비오는날'], ['baby', '유아·아기'], ['kid', '초등·체험'],
    ['park', '공원·산책'], ['nature', '바다·자연'], ['history', '역사·숲길'], ['kids', '놀이·동물']];
  let spotFilter = 'all';
  let spotOpen = false;

  function spotMatch(s, f) {
    if (f === 'all') return true;
    if (f === 'indoor') return s.cat === 'indoor';
    if (f === 'baby') return s.age === 'baby' || (s.tags || []).includes('유아');
    if (f === 'kid') return s.age === 'kid' || s.cat === 'kids';
    if (f === 'park') return s.cat === 'park';
    if (f === 'nature') return s.cat === 'nature';
    if (f === 'history') return s.cat === 'history';
    if (f === 'kids') return s.cat === 'kids';
    return true;
  }

  function spotCard(s) {
    const kq = encodeURIComponent(s.name);
    return '<article class="card spot">' +
      '<div class="spot-top"><span class="spot-emoji">' + s.emoji + '</span><div><div class="spot-name">' + esc(s.name) + '</div><div class="spot-addr">' + esc(s.addr) + '</div></div></div>' +
      '<p class="spot-desc">' + esc(s.desc) + '</p>' +
      '<div class="spot-when">' + spotBadge(s) + '<span class="spot-hours">' + esc(s.hours) + '</span></div>' +
      (s.info ? '<p class="spot-info">' + esc(s.info) + '</p>' : '') +
      '<div class="spot-tags">' + (s.tags || []).map(t => '<span>' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="spot-actions">' +
      '<button type="button" data-map-spot="' + esc(s.name) + '">📍 지도 보기</button>' +
      '<a href="https://map.kakao.com/link/map/' + kq + ',' + s.lat + ',' + s.lng + '" target="_blank" rel="noopener" data-map-link="1">카카오맵</a>' +
      '<a href="https://map.naver.com/p/search/' + kq + '" target="_blank" rel="noopener" data-map-link="1">네이버지도</a>' +
      '</div></article>';
  }

  function renderSpots() {
    D.spots.forEach(s => { if (!s.age) s.age = 'all'; });
    const now = kstNowInfo();
    $('#spotChips').innerHTML = SPOT_CHIPS.map(([k, label]) => {
      const n = k === 'all' ? D.spots.length : D.spots.filter(s => spotMatch(s, k)).length;
      return '<button type="button" class="chip' + (spotFilter === k ? ' on' : '') + '" data-spot-cat="' + k + '">' + label + '<span class="n">' + n + '</span></button>';
    }).join('');
    const inCat = D.spots.filter(s => spotMatch(s, spotFilter));
    const openN = inCat.filter(s => spotOpenNow(s, now)).length;
    if ($('#spotNow')) {
      $('#spotNow').innerHTML = '<button type="button" class="chip open-chip' + (spotOpen ? ' on' : '') + '" data-spot-open="1">🟢 지금 문 연 곳' +
        '<span class="n">' + openN + '</span></button>';
    }
    const list = spotOpen ? inCat.filter(s => spotOpenNow(s, now)) : inCat;
    $('#spotList').innerHTML = list.length ? list.map(spotCard).join('')
      : '<div class="empty-state">지금 문 연 곳이 없어요. 필터를 풀고 다른 곳을 찾아보세요.</div>';
    $('#spotCount').textContent = list.length + '곳 · ' + (spotOpen ? '지금 문 연 곳' : '동탄·화성·수원·용인');
  }

  function renderEvents() {
    $('#eventList').innerHTML = D.events.map(e =>
      '<div class="event"><div class="event-date"><b>' + esc(e.date) + '</b><span>' + esc(e.day) + '</span></div>' +
      '<div><div class="event-title">' + esc(e.title) + '</div>' +
      '<div class="event-place">' + esc(e.place) + '</div>' +
      '<div class="event-meta">' + [e.time ? '<b>' + esc(e.time) + '</b>' : '', e.fee ? esc(e.fee) : '', e.tags.join(' · ')].filter(Boolean).join(' · ') + '</div></div></div>'
    ).join('');
  }

  /* ─────────── 전국 축제 ─────────── */
  const FEST_GROUPS = [
    ['all', '전체', null],
    ['sudogwon', '서울·경기·인천', ['seoul', 'gyeonggi', 'incheon']],
    ['chungcheong', '충청', ['chungnam', 'chungbuk', 'daejeon', 'sejong']],
    ['gangwon', '강원', ['gangwon']],
    ['gyeongsang', '경상', ['busan', 'daegu', 'ulsan', 'gyeongnam', 'gyeongbuk']],
    ['jeolla', '전라·제주', ['gwangju', 'jeonnam', 'jeonbuk', 'jeju']]
  ];
  const FEST_STATUS = [['all', '전체'], ['ing', '진행 중'], ['soon', '예정']];
  let fests = null;
  let festRegion = 'all';
  let festStatus = 'all';
  let festQuery = '';
  let festShown = 20;
  let festLoading = false;

  function festToday() {
    const d = kstDate();
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function festStateOf(f, today) {
    if (f.start && f.start <= today && today <= f.end) return 'ing';
    return f.start > today ? 'soon' : 'end';
  }
  function festDay(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return '';
    return m[1] === festToday().slice(0, 4) ? (+m[2]) + '.' + (+m[3]) : m[1].slice(2) + '.' + (+m[2]) + '.' + (+m[3]);
  }
  function festPeriod(f) {
    const a = festDay(f.start), b = festDay(f.end);
    return !b || a === b ? a : a + '~' + b;
  }
  function festRegionOk(f) {
    if (festRegion === 'all') return true;
    const g = FEST_GROUPS.find(x => x[0] === festRegion);
    return !!(g && g[2] && g[2].includes(f.region));
  }
  function festMatch(f) {
    if (!festRegionOk(f)) return false;
    const st = festStateOf(f, festToday());
    if (festStatus === 'ing' && st !== 'ing') return false;
    if (festStatus === 'soon' && st !== 'soon') return false;
    if (!festQuery) return true;
    const q = festQuery.replace(/\s/g, '').toLowerCase();
    return [f.name, f.area, f.place, f.kind, f.desc, f.fee].join(' ').replace(/\s/g, '').toLowerCase().includes(q);
  }
  function festCard(f) {
    const st = festStateOf(f, festToday());
    const link = f.link
      ? '<a href="' + esc(f.link) + '" target="_blank" rel="noopener">' + esc(f.linkLabel || '안내') + ' →</a>'
      : '';
    const mapQ = f.mapQuery || f.place || f.area || f.name;
    return '<article class="card fest-card">' +
      '<div class="fest-top"><div class="fest-title"><span class="fest-name">' + esc(f.name) + '</span>' +
      '<span class="fest-area">' + esc(f.area || '') + (f.kind ? ' · ' + esc(f.kind) : '') + '</span></div>' +
      '<span class="badge fest-st ' + st + '">' + (st === 'ing' ? '진행 중' : '예정') + '</span></div>' +
      '<div class="fest-period">🗓 ' + esc(festPeriod(f)) + (f.time ? ' · ' + esc(f.time) : '') + '</div>' +
      '<div class="fest-place">📍 ' + esc([f.area, f.place].filter(Boolean).join(' ')) + '</div>' +
      (f.desc ? '<p class="fest-desc">' + esc(f.desc) + '</p>' : '') +
      ((f.fee || f.kind) ? '<div class="fest-chips">' + (f.fee ? '<span>' + esc(f.fee) + '</span>' : '') + (f.kind ? '<span>' + esc(f.kind) + '</span>' : '') + '</div>' : '') +
      '<div class="spot-actions">' + link +
      '<a href="https://map.kakao.com/link/search/' + encodeURIComponent(mapQ) + '" target="_blank" rel="noopener" data-map-link="1">📍 지도</a>' +
      '</div></article>';
  }
  function renderFest() {
    if (!fests) return;
    const today = festToday();
    $('#festRegionChips').innerHTML = FEST_GROUPS.map(([k, label, rs]) => {
      const n = rs ? fests.items.filter(f => rs.includes(f.region)).length : fests.items.length;
      return '<button type="button" class="chip' + (festRegion === k ? ' on' : '') + '" data-fest-region="' + k + '">' + label +
        '<span class="n">' + n + '</span></button>';
    }).join('');
    const inRegion = fests.items.filter(festRegionOk);
    const ingN = inRegion.filter(f => festStateOf(f, today) === 'ing').length;
    $('#festStatusChips').innerHTML = FEST_STATUS.map(([k, label]) => {
      const n = k === 'all' ? inRegion.length : (k === 'ing' ? ingN : inRegion.length - ingN);
      return '<button type="button" class="chip' + (festStatus === k ? ' on' : '') + '" data-fest-status="' + k + '">' + label +
        '<span class="n">' + n + '</span></button>';
    }).join('');
    const list = fests.items.filter(festMatch);
    const shown = list.slice(0, festShown);
    $('#festList').innerHTML = shown.length ? shown.map(festCard).join('')
      : '<div class="empty-state">조건에 맞는 축제가 없어요. 지역·상태 필터를 풀어 보세요.</div>';
    $('#festMore').style.display = list.length > festShown ? '' : 'none';
    $('#festMore').textContent = '더 보기 (' + (list.length - festShown) + '건 남음)';
    const listIng = list.filter(f => festStateOf(f, today) === 'ing').length;
    $('#festCount').textContent = list.length + '건 · 진행 중 ' + listIng + ' · ' + (fests.updatedLabel || '');
    $('#festSrc').textContent = (fests.source || '') + (fests.range ? ' 기준 ' + fests.range : '');
  }
  function loadFestivals() {
    if (fests || festLoading) return;
    festLoading = true;
    loadJSON('data/festivals.json')
      .then(d => {
        fests = d;
        summary.fests = d;
        festLoading = false;
        renderFest();
        paintSummary();
      })
      .catch(() => {
        festLoading = false;
        const box = $('#festList');
        if (box) box.innerHTML = '<div class="empty-state">축제 정보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</div>';
        const c = $('#festCount');
        if (c) c.textContent = '불러오기 실패';
      });
  }

  /* ─────────── 아이 아플 때 ─────────── */
  function clinicCard(c) {
    return '<article class="card clinic' + (c.kind === '응급실' ? ' emg' : '') + '">' +
      '<div class="clinic-top"><span class="clinic-emoji">' + c.emoji + '</span>' +
      '<div><div class="clinic-name">' + esc(c.name) + '</div>' +
      '<div class="clinic-hours">' + esc(c.hours) + '</div></div>' +
      '<span class="badge ' + (c.kind === '응급실' ? 'jamsil' : 'type') + '">' + esc(c.kind) + '</span></div>' +
      '<div class="clinic-addr">' + esc(c.addr) + '</div>' +
      '<p class="clinic-note">' + esc(c.note) + '</p>' +
      '<div class="spot-actions">' +
      '<a href="tel:' + esc(c.phone.replace(/[^0-9]/g, '')) + '">📞 ' + esc(c.phone) + '</a>' +
      '<button type="button" data-map-clinic="' + esc(c.name) + '">📍 지도</button>' +
      '</div></article>';
  }

  function renderClinics() {
    $('#clinicList').innerHTML = D.clinics.map(clinicCard).join('');
    const first = D.clinics.find(c => c.kind === '달빛어린이병원');
    if (first && $('#homeClinic')) {
      $('#homeClinic').innerHTML = '<div class="clinic-top"><span class="clinic-emoji">🌙</span>' +
        '<div><div class="clinic-name">' + esc(first.name) + ' · 달빛어린이병원</div>' +
        '<div class="clinic-hours">' + esc(first.hours) + '</div></div></div>' +
        '<p class="clinic-note">동탄에 달빛어린이병원 ' + D.clinics.filter(c => c.kind === '달빛어린이병원').length + '곳이 있습니다. 밤·주말 소아 진료는 여기로 가세요.</p>' +
        '<div class="spot-actions"><button type="button" class="btn-ghost" data-go="life">야간·휴일 소아진료 ' + D.clinics.length + '곳 보기 →</button></div>';
    }
  }

  /* ─────────── 혜택 ─────────── */
  const BEN_CHIPS = [['all', '전체'], ['hwaseong', '화성·동탄'], ['gyeonggi', '경기도'], ['nation', '정부·전국'],
    ['birth', '출산·육아'], ['move', '교통'], ['life', '생활·주거']];
  let benFilter = 'all';

  function benMatch(b, f) {
    if (f === 'all') return true;
    if (f === 'birth' || f === 'move' || f === 'life') return b.topic === f;
    return b.cat === f;
  }

  function benCard(b) {
    return '<article class="card benefit">' +
      '<div class="benefit-top"><span class="benefit-emoji">' + b.emoji + '</span><span class="badge type">' + esc(b.badge) + '</span></div>' +
      '<h3 class="benefit-headline">' + esc(b.headline) + '</h3>' +
      '<p class="card-sub">' + esc(b.title) + '</p>' +
      '<div class="benefit-rows">' + b.rows.map(([k, v]) => '<div><span class="k">' + esc(k) + '</span><span class="v">' + esc(v) + '</span></div>').join('') + '</div>' +
      '<p class="benefit-note">' + esc(b.note) + '</p>' +
      '</article>';
  }

  function renderBenefits() {
    $('#lifeChips').innerHTML = BEN_CHIPS.map(([k, label]) => {
      const n = D.benefits.filter(b => benMatch(b, k)).length;
      return '<button type="button" class="chip' + (benFilter === k ? ' on' : '') + '" data-ben="' + k + '">' + label + '<span class="n">' + n + '</span></button>';
    }).join('');
    const list = D.benefits.filter(b => benMatch(b, benFilter));
    $('#benefitList').innerHTML = list.map(benCard).join('');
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
    { name: '호수공원·호수자이/아원 기점', lat: 37.1700686, lng: 127.1047035, note: 'M4130·M4434·6001·6002·6003·6008·G6009 기점부' },
    { name: '메타폴리스 (동탄1)', lat: 37.2042026, lng: 127.0687795, note: '4108번 경유' },
    { name: '롯데백화점 동탄점', lat: 37.2004548, lng: 127.0974679, note: '동탄역 앞 · 지역화폐 사용 불가' }
  ];

  /* ─────────── 이벤트 연결 ─────────── */
  document.addEventListener('click', e => {
    const t = e.target;

    const busChip = t.closest('[data-bus]');
    if (busChip) { busFilter = busChip.dataset.bus; busQuery = ''; $('#busSearch').value = ''; renderBus(); return; }

    const outingBtn = t.closest('[data-osub]');
    if (outingBtn) {
      setOutingSub(outingBtn.dataset.osub);
      try { history.replaceState(null, '', outingSub === 'fest' ? '#outing?sub=fest' : '#outing'); } catch (_) {}
      return;
    }

    const festRegionBtn = t.closest('[data-fest-region]');
    if (festRegionBtn) { festRegion = festRegionBtn.dataset.festRegion; festShown = 20; renderFest(); return; }

    const festStatusBtn = t.closest('[data-fest-status]');
    if (festStatusBtn) { festStatus = festStatusBtn.dataset.festStatus; festShown = 20; renderFest(); return; }

    const spotChip = t.closest('[data-spot-cat]');
    if (spotChip) { spotFilter = spotChip.dataset.spotCat; renderSpots(); return; }

    const spotOpenBtn = t.closest('[data-spot-open]');
    if (spotOpenBtn) { spotOpen = !spotOpen; renderSpots(); return; }

    const dealChip = t.closest('[data-deal-cat]');
    if (dealChip) { dealCat = dealChip.dataset.dealCat; renderDeals(); return; }

    const foodBtn = t.closest('[data-food]');
    if (foodBtn) { foodCat = foodBtn.dataset.food; foodShown = 24; renderFood(); return; }

    const sortBtn = t.closest('[data-sort]');
    if (sortBtn) { foodSort = sortBtn.dataset.sort; foodShown = 24; renderFood(); return; }

    const benBtn = t.closest('[data-ben]');
    if (benBtn) { benFilter = benBtn.dataset.ben; renderBenefits(); return; }

    const guBtn = t.closest('[data-gas-gu]');
    if (guBtn) { gasGu = guBtn.dataset.gasGu; gasShown = 20; renderGas(); return; }

    const prodBtn = t.closest('[data-gas-prod]');
    if (prodBtn) { gasProd = prodBtn.dataset.gasProd; gasShown = 20; renderGas(); return; }

    const brandBtn = t.closest('[data-gas-brand]');
    if (brandBtn) { gasBrand = brandBtn.dataset.gasBrand; gasShown = 20; renderGas(); return; }

    const distBtn = t.closest('[data-gas-dist]');
    if (distBtn) { gasDist = distBtn.dataset.gasDist; gasShown = 20; renderGas(); return; }

    const gasSortBtn = t.closest('[data-gas-sort]');
    if (gasSortBtn) { gasSort = gasSortBtn.dataset.gasSort; gasShown = 20; renderGas(); return; }

    const gasLocBtn = t.closest('[data-gas-loc]');
    if (gasLocBtn) { if (!gasLocBtn.disabled) gasLocGo(gasLocBtn.dataset.gasLoc); return; }

    const evBtn = t.closest('[data-ev]');
    if (evBtn) { evFilter = evBtn.dataset.ev; evShown = 15; renderEV(); return; }

    const mapPlace = t.closest('[data-map-place]');
    if (mapPlace && places) {
      const p = places.items.find(x => x.id === mapPlace.dataset.mapPlace);
      if (p) openMap({ title: p.name, sub: (p.sub || '') + ' · ' + p.addr + (p.hours ? ' · ' + p.hours : ''), query: p.name + ' 화성시', points: [{ name: p.name, lat: p.lat, lng: p.lng, note: p.addr }] });
      return;
    }

    const mapGas = t.closest('[data-map-gas]');
    if (mapGas && gas) {
      const g = gas.items.find(x => x.id === mapGas.dataset.mapGas);
      if (g && g.lat) openMap({ title: g.name, sub: g.addr, query: g.name, points: [{ name: g.name, lat: g.lat, lng: g.lng, note: g.brand }] });
      return;
    }

    const mapEv = t.closest('[data-map-ev]');
    if (mapEv && ev) {
      const v = ev.items.find(x => x.id === mapEv.dataset.mapEv);
      if (v) openMap({ title: v.name, sub: v.addr, query: v.name, points: [{ name: v.name, lat: v.lat, lng: v.lng, note: (v.fast ? '급속 ' + v.fast + '기' : '완속') }] });
      return;
    }

    const mapClinic = t.closest('[data-map-clinic]');
    if (mapClinic) {
      const c = D.clinics.find(x => x.name === mapClinic.dataset.mapClinic);
      if (c) openMap({ title: c.name, sub: c.hours + ' · ' + c.addr, query: c.name, points: [{ name: c.name, lat: c.lat, lng: c.lng, note: c.kind }] });
      return;
    }

    const mapSpot = t.closest('[data-map-spot]');
    if (mapSpot) {
      const name = mapSpot.dataset.mapSpot;
      const s = D.spots.find(x => x.name === name);
      if (s) openMap({ title: s.name, sub: s.addr + ' · ' + s.hours, query: s.name, points: [{ name: s.name, lat: s.lat, lng: s.lng, note: s.addr }] });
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

  /* 축제 검색 */
  (function festSearch() {
    const input = $('#festSearch');
    if (!input) return;
    const submit = () => { festQuery = input.value.trim(); festShown = 20; renderFest(); };
    $('#festSearchBtn').addEventListener('click', submit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); input.blur(); } });
    input.addEventListener('input', () => { if (!input.value) { festQuery = ''; festShown = 20; renderFest(); } });
  })();

  /* 맛집 검색 */
  (function foodSearch() {
    const input = $('#foodSearch');
    const submit = () => { foodQuery = input.value.trim(); foodShown = 24; renderFood(); };
    $('#foodSearchBtn').addEventListener('click', submit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); input.blur(); } });
    input.addEventListener('input', () => { if (!input.value) { foodQuery = ''; foodShown = 24; renderFood(); } });
  })();

  /* 핫딜 쿠팡 검색바 */
  (function dealSearch() {
    const input = $('#dealSearch');
    const clearBtn = $('#dealSearchClear');
    const goBtn = $('#dealCoupangGo');
    input.addEventListener('input', () => {
      dealQuery = input.value;
      clearBtn.style.display = dealQuery.trim() ? 'block' : 'none';
      renderDeals();
    });
    clearBtn.addEventListener('click', () => {
      input.value = ''; dealQuery = ''; clearBtn.style.display = 'none'; renderDeals(); input.focus();
    });
    goBtn.addEventListener('click', () => {
      const q = dealQuery.trim();
      if (!q) return;
      copyText(q);
      toast('‘' + q + '’ 복사됨 — 쿠팡에서 붙여넣기!');
      Track.event('coupang-go');
    });
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const q = dealQuery.trim();
      if (!q) return;
      copyText(q);
      toast('‘' + q + '’ 복사됨 — 쿠팡에서 붙여넣기!');
      const hasMatch = deals.some(x => [x.name, (x.features || []).join(' '), x.oneline].join(' ').replace(/\s/g, '').toLowerCase().includes(q.replace(/\s/g, '').toLowerCase()));
      if (!hasMatch) {
        Track.event('coupang-go');
        window.open(PARTNER, '_blank', 'noopener');
      }
    });
  })();

  /* 더 보기 */
  document.addEventListener('click', e => {
    if (e.target.closest('#festMore')) { festShown += 20; renderFest(); }
    if (e.target.closest('#foodMore')) { foodShown += 24; renderFood(); }
    if (e.target.closest('#gasMore')) { gasShown += 20; renderGas(); }
    if (e.target.closest('#evMore')) { evShown += 15; renderEV(); }
  });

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
    renderClinics();
    renderBenefits();
    renderSources();
    paintSummary();
    paintNext();
    setInterval(paintNext, 20000);
    loadDeals();
    loadPlaces();
    loadGas();
    loadFestivals();
    setTimeout(ensureEv, 1200);
    const start = parseHash();
    if (start.view && views.includes(start.view)) go(start.view, { sub: start.sub });
    Track.boot();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initA2HS(); boot(); });
  else { initA2HS(); boot(); }
})();
