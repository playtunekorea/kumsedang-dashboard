/* ══════════════════════════════════════════════════════════════
   ORBIT NOTE · 인도점성술 빔쇼타리 다샤 (0~100세) — 화면 렌더링
   의존: astronomy.browser.min.js (window.Astronomy), orbit-core.js (window.OrbitCore)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var C = window.OrbitCore;
  var $ = function (id) { return document.getElementById(id); };

  var SAMPLE = { name: '', date: '1980-05-15', time: '12:00', timeUnknown: true, tz: 9, place: 'seoul', lat: 37.5665, lon: 126.9780, gender: '' };

  var SVG_W = 1240, SVG_H = 506;
  var PAD_L = 66, PAD_R = 40;
  var BAND_TOP = 12, AXIS_Y = 446;
  var CURVE_TOP = 172, CURVE_BOTTOM = 388;
  var FLOW_MIN = 40, FLOW_MAX = 100;

  var state = { chart: null, cfg: null, current: null, peakIdx: 0, selected: 0, nowAge: null, ageInt: null, turningPoints: [] };

  // ── 작은 유틸 ───────────────────────────────────────────
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function f(n) { return (Math.round(n * 100) / 100).toString(); }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  // ── SVG 좌표 ────────────────────────────────────────────
  function X(age) { return PAD_L + (age / 100) * (SVG_W - PAD_L - PAD_R); }
  function Y(flow) { return CURVE_BOTTOM - ((flow - FLOW_MIN) / (FLOW_MAX - FLOW_MIN)) * (CURVE_BOTTOM - CURVE_TOP); }

  function dashaAgeLine(d) {
    if (d.isFirst) return '출생 시 잔여 ' + d.balanceYears.toFixed(1) + '년';
    return Math.floor(d.startAge) + '~' + Math.round(d.endAge) + '세';
  }

  function buildCurve(dashas) {
    var pts = [];
    function push(age, v) {
      age = Math.max(0, Math.min(100, age));
      if (pts.length && Math.abs(age - pts[pts.length - 1].age) < 0.05) return;
      pts.push({ age: age, v: v });
    }
    push(0, dashas[0].planet.flow);
    for (var i = 0; i < dashas.length; i++) {
      var d = dashas[i];
      var s = Math.max(d.startAge, 0), e = Math.min(d.endAge, 100);
      if (i > 0 && d.startAge < 100) push(d.startAge, (dashas[i - 1].planet.flow + d.planet.flow) / 2);
      if (e - s >= 1.0) push((s + e) / 2, d.planet.flow);
    }
    push(100, dashas[dashas.length - 1].planet.flow);
    pts.sort(function (a, b) { return a.age - b.age; });
    var out = [pts[0]];
    for (var k = 1; k < pts.length; k++) {
      if (pts[k].age - out[out.length - 1].age < 0.05) continue;
      out.push(pts[k]);
    }
    out[out.length - 1].age = 100;
    return out;
  }

  function curvePath(pts, mapX, mapY) {
    var n = pts.length;
    var px = pts.map(function (p) { return mapX(p.age); });
    var py = pts.map(function (p) { return mapY(p.v); });
    var d = 'M' + f(px[0]) + ' ' + f(py[0]);
    for (var i = 0; i < n - 1; i++) {
      var p0 = i > 0 ? i - 1 : i, p3 = i + 2 < n ? i + 2 : i + 1;
      var c1x = px[i] + (px[i + 1] - px[p0]) / 6, c1y = py[i] + (py[i + 1] - py[p0]) / 6;
      var c2x = px[i + 1] - (px[p3] - px[i]) / 6, c2y = py[i + 1] - (py[p3] - py[i]) / 6;
      d += ' C' + f(c1x) + ' ' + f(c1y) + ' ' + f(c2x) + ' ' + f(c2y) + ' ' + f(px[i + 1]) + ' ' + f(py[i + 1]);
    }
    return d;
  }

  // ══════════════════════════════════════════════════════════
  //  SVG 타임라인
  // ══════════════════════════════════════════════════════════
  function renderChartSvg() {
    var c = state.chart, dashas = c.dashas;
    var peak = state.peakIdx, cur = state.current, sel = state.selected;
    var tz = state.cfg.tz;
    var birthYear = C.fmtDate(c.birthMs, tz).slice(0, 4) * 1;

    var defs = '<defs>' +
      '<linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#f2c66d" stop-opacity="0.22"/>' +
        '<stop offset="0.65" stop-color="#f2c66d" stop-opacity="0.04"/>' +
        '<stop offset="1" stop-color="#f2c66d" stop-opacity="0"/>' +
      '</linearGradient>' +
      '<linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0" stop-color="#f3cf82"/><stop offset="0.5" stop-color="#ffe9b8"/><stop offset="1" stop-color="#eab75d"/>' +
      '</linearGradient>' +
      '<linearGradient id="peakTint" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#ffd98a" stop-opacity="0.10"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0.01"/>' +
      '</linearGradient>' +
      '<filter id="glow" x="-10%" y="-80%" width="120%" height="260%">' +
        '<feGaussianBlur stdDeviation="4.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '</filter>' +
      '<filter id="nodeGlow" x="-80%" y="-80%" width="260%" height="260%">' +
        '<feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '</filter>';
    var bandGrads = '';
    dashas.forEach(function (d, i) {
      var xa = X(d.startAge), xb = X(d.endAge);
      if (xb - xa < 0.8) return;
      var a1 = i === peak ? 0.30 : 0.20;
      bandGrads += '<linearGradient id="bg' + i + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + d.planet.color + '" stop-opacity="' + a1 + '"/>' +
        '<stop offset="0.55" stop-color="' + d.planet.color + '" stop-opacity="0.08"/>' +
        '<stop offset="1" stop-color="' + d.planet.color + '" stop-opacity="0.02"/></linearGradient>';
    });
    defs += bandGrads + '</defs>';

    // 1) 배경 아트(클릭 대상 아님)
    var art = '<g pointer-events="none">';
    for (var a = 10; a < 100; a += 10) {
      art += '<line x1="' + f(X(a)) + '" y1="' + BAND_TOP + '" x2="' + f(X(a)) + '" y2="' + AXIS_Y + '" stroke="rgba(255,255,255,.045)" stroke-width="1"/>';
    }
    dashas.forEach(function (d, i) {
      var xa = X(d.startAge), xb = X(d.endAge), w = xb - xa;
      if (w < 0.8) return;
      art += '<rect x="' + f(xa + 0.6) + '" y="' + BAND_TOP + '" width="' + f(w - 1.2) + '" height="' + (AXIS_Y - BAND_TOP) + '" fill="url(#bg' + i + ')"/>';
      if (i === peak) art += '<rect x="' + f(xa + 0.6) + '" y="' + BAND_TOP + '" width="' + f(w - 1.2) + '" height="' + (AXIS_Y - BAND_TOP) + '" fill="url(#peakTint)"/>';
      art += '<rect x="' + f(xa + 0.6) + '" y="' + BAND_TOP + '" width="' + f(w - 1.2) + '" height="2.4" fill="' + d.planet.color + '" opacity="0.95"/>';
    });
    dashas.forEach(function (d, i) {
      if (i === 0) return;
      art += '<line x1="' + f(X(d.startAge)) + '" y1="' + BAND_TOP + '" x2="' + f(X(d.startAge)) + '" y2="' + AXIS_Y + '" stroke="rgba(255,255,255,.075)" stroke-width="1"/>';
    });
    art += '</g>';

    // 2) 클릭 가능한 밴드 + 라벨
    var bands = '';
    dashas.forEach(function (d, i) {
      var xa = X(d.startAge), xb = X(d.endAge), w = xb - xa;
      if (w < 0.8) return;
      var cx = (xa + xb) / 2, col = d.planet.color;
      var cls = 'band' + (i === sel ? ' sel' : '') + (cur && cur.maha && cur.maha.n === i ? ' cur' : '');
      bands += '<g class="' + cls + '" data-i="' + i + '" role="button" tabindex="0" aria-label="' +
        esc(d.planet.ko + ' 대운 ' + dashaAgeLine(d) + ' ' + d.startLabel + '~' + d.endLabel + ' — 소운 보기') + '">';
      bands += '<rect class="band-rect" x="' + f(xa) + '" y="' + BAND_TOP + '" width="' + f(w) + '" height="' + (AXIS_Y - BAND_TOP) + '" fill="transparent"/>';
      bands += '<rect class="hover-fill" x="' + f(xa + 0.6) + '" y="' + BAND_TOP + '" width="' + f(w - 1.2) + '" height="' + (AXIS_Y - BAND_TOP) + '" fill="#ffffff" opacity="0"/>';
      bands += '<rect class="band-outline" x="' + f(xa + 1.4) + '" y="' + (BAND_TOP + 1.2) + '" width="' + f(w - 2.8) + '" height="' + (AXIS_Y - BAND_TOP - 2.4) + '" rx="4" fill="none" stroke="transparent" stroke-width="1.6"/>';
      if (w >= 90) {
        bands += '<text x="' + f(cx) + '" y="40" text-anchor="middle" font-size="15.5" font-weight="700" fill="' + col + '">' + esc(d.planet.ko + ' 대운') + '</text>';
        bands += '<text x="' + f(cx) + '" y="57" text-anchor="middle" font-size="11" font-weight="500" fill="#9aa5c4">' + esc(d.planet.sa + ' · ' + d.planet.years + '년') + '</text>';
        bands += '<text x="' + f(cx) + '" y="72" text-anchor="middle" font-size="10.5" font-weight="500" fill="#7f8bab">' + esc(dashaAgeLine(d)) + '</text>';
        if (i === peak) bands += '<text x="' + f(cx) + '" y="90" text-anchor="middle" font-size="11" font-weight="700" fill="#ffd98a">★ 인생 최대 전환기</text>';
      } else if (w >= 58) {
        bands += '<text x="' + f(cx) + '" y="40" text-anchor="middle" font-size="12.5" font-weight="700" fill="' + col + '">' + esc(d.planet.ko + ' 대운') + '</text>';
        bands += '<text x="' + f(cx) + '" y="56" text-anchor="middle" font-size="10" font-weight="500" fill="#7f8bab">' + esc(d.isFirst ? '잔여 ' + d.balanceYears.toFixed(1) + '년' : dashaAgeLine(d)) + '</text>';
        if (i === peak) bands += '<text x="' + f(cx) + '" y="72" text-anchor="middle" font-size="10" font-weight="700" fill="#ffd98a">★ 최대 전환기</text>';
      } else if (w >= 24) {
        bands += '<text x="' + f(cx) + '" y="40" text-anchor="middle" font-size="11" font-weight="700" fill="' + col + '">' + esc(d.planet.ko) + '</text>';
      }
      bands += '</g>';
    });

    // 3) 곡선 + 노드
    var pts = buildCurve(dashas);
    var lineD = curvePath(pts, X, Y);
    var areaD = lineD + ' L' + f(X(100)) + ' ' + AXIS_Y + ' L' + f(X(0)) + ' ' + AXIS_Y + ' Z';
    var curve = '<g pointer-events="none">';
    curve += '<path d="' + areaD + '" fill="url(#areaGrad)"/>';
    curve += '<path d="' + lineD + '" fill="none" stroke="url(#lineGrad)" stroke-width="2.7" stroke-linecap="round" filter="url(#glow)"/>';
    dashas.forEach(function (d, i) {
      var s = Math.max(d.startAge, 0), e = Math.min(d.endAge, 100);
      if (e - s < 1.0) return;
      var cx = X((s + e) / 2), cy = Y(d.planet.flow), col = d.planet.color;
      if (i === peak) {
        curve += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="26" fill="none" stroke="#ffd98a" stroke-width="1.3" opacity="0.6"/>';
        curve += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="20" fill="none" stroke="#ffd98a" stroke-width="6" opacity="0.12" filter="url(#nodeGlow)"/>';
      }
      curve += '<circle cx="' + f(cx) + '" cy="' + f(cy) + '" r="17" fill="#0a1230" stroke="' + col + '" stroke-width="2.3"/>';
      curve += '<text class="glyph" x="' + f(cx) + '" y="' + f(cy) + '" dy="0.36em" text-anchor="middle" font-size="18" fill="' + col + '">' + d.planet.sym + '</text>';
      if (i === peak) curve += '<text x="' + f(cx + 17) + '" y="' + f(cy - 13) + '" text-anchor="middle" font-size="15" fill="#ffd98a">★</text>';
    });
    curve += '</g>';

    // 4) 축 · 눈금
    var axis = '<g pointer-events="none">';
    axis += '<line x1="' + PAD_L + '" y1="' + AXIS_Y + '" x2="' + (SVG_W - PAD_R) + '" y2="' + AXIS_Y + '" stroke="rgba(200,215,250,.38)" stroke-width="1"/>';
    for (var t = 0; t <= 100; t += 10) {
      var tx = X(t);
      axis += '<line x1="' + f(tx) + '" y1="' + AXIS_Y + '" x2="' + f(tx) + '" y2="' + (AXIS_Y + 5) + '" stroke="rgba(200,215,250,.5)" stroke-width="1"/>';
      axis += '<text x="' + f(tx) + '" y="' + (AXIS_Y + 23) + '" text-anchor="middle" font-size="12.5" font-weight="700" fill="#e6ecfa">' + t + '세</text>';
      axis += '<text x="' + f(tx) + '" y="' + (AXIS_Y + 39) + '" text-anchor="middle" font-size="10.5" font-weight="500" fill="#7d89a9">(' + (birthYear + t) + ')</text>';
    }
    axis += '</g>';

    // 5) 현재 나이 세로 마커
    var marker = '';
    if (state.nowAge != null) {
      var nx = X(state.nowAge);
      marker += '<g pointer-events="none">';
      marker += '<line x1="' + f(nx) + '" y1="' + BAND_TOP + '" x2="' + f(nx) + '" y2="' + AXIS_Y + '" stroke="#ffd98a" stroke-width="1.4" stroke-dasharray="3 5" opacity="0.9"/>';
      var label = '현재 ' + state.ageInt + '세';
      var pw = 22 + label.length * 8.6;
      var px = Math.max(PAD_L + pw / 2, Math.min(SVG_W - PAD_R - pw / 2, nx));
      marker += '<rect x="' + f(px - pw / 2) + '" y="' + (AXIS_Y - 30) + '" width="' + f(pw) + '" height="21" rx="10.5" fill="#ffd98a"/>';
      marker += '<path d="M' + f(nx - 5) + ' ' + (AXIS_Y - 9) + ' L' + f(nx + 5) + ' ' + (AXIS_Y - 9) + ' L' + f(nx) + ' ' + (AXIS_Y - 2) + ' Z" fill="#ffd98a"/>';
      marker += '<text x="' + f(px) + '" y="' + (AXIS_Y - 15) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1b1405">' + esc(label) + '</text>';
      marker += '</g>';
    }

    var svgEl = $('chart');
    svgEl.innerHTML = defs + art + bands + curve + axis + marker;

    var groups = svgEl.querySelectorAll('.band');
    for (var gi = 0; gi < groups.length; gi++) {
      (function (g) {
        var idx = parseInt(g.getAttribute('data-i'), 10);
        g.addEventListener('click', function () { selectDasha(idx); });
        g.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectDasha(idx); }
        });
      })(groups[gi]);
    }
  }

  // ══════════════════════════════════════════════════════════
  //  팩트 · 신호등 · 카드 · 소운 · 전환점 · 각주
  // ══════════════════════════════════════════════════════════
  function renderFacts() {
    var c = state.chart, cfg = state.cfg;
    var tz = cfg.tz;
    var nak = c.nakshatra;
    var placeName = cfg.place === 'custom' ? ('위도 ' + cfg.lat.toFixed(2) + ', 경도 ' + cfg.lon.toFixed(2)) : (C.PLACES.filter(function (p) { return p.id === cfg.place; })[0] || {}).ko || '서울';
    var timeTxt = cfg.timeUnknown ? '시간 미상 (12:00 기준)' : cfg.time;
    var genderTxt = cfg.gender === 'f' ? ' · 여' : (cfg.gender === 'm' ? ' · 남' : '');
    var items = [
      { k: '출생', v: C.fmtDateKo(c.birthMs, tz), s: timeTxt + ' · ' + placeName + genderTxt },
      { k: '달의 나크샤트라', v: nak.name + ' ' + nak.pada + '파다', s: nak.nameEn + ' · 주인 ' + nak.lord.ko + ' · 잔여 ' + nak.balanceYears.toFixed(2) + '년' },
      { k: '항성 달황경', v: c.siderealLon.toFixed(3) + '°', s: c.moonSign.ko + ' ' + c.moonSign.degInSign.toFixed(2) + '°' },
      { k: '라히리 아야남샤', v: c.ayanamsa.trueValue.toFixed(3) + '°', s: '평균 ' + c.ayanamsa.mean.toFixed(3) + '° + 영점진동 ' + c.ayanamsa.nutation.toFixed(3) + '°' },
      { k: '상승궁 (라그나)', v: c.lagna ? (c.lagna.signKo + ' ' + c.lagna.degInSign.toFixed(1) + '°') : '판독 불가', s: c.lagna ? (c.lagna.signEn + ' · 달의 별자리 ' + c.lagna.rashiKo) : '시간 미상 — 상승궁 · 하우스 판독 불가' }
    ];
    $('facts').innerHTML = items.map(function (it) {
      return '<div class="fact"><div class="k">' + esc(it.k) + '</div><div class="v">' + esc(it.v) + '</div><div class="s">' + esc(it.s) + '</div></div>';
    }).join('');
  }

  function renderSignal() {
    var el = $('signal');
    var cur = state.current;
    var dots = el.querySelectorAll('.tl i');
    for (var i = 0; i < dots.length; i++) dots[i].className = dots[i].className.replace(' on', '');
    if (!cur || !cur.maha) {
      el.setAttribute('data-sig', 'rest');
      $('signalTitle').textContent = '현재 나이 ' + state.ageInt + '세 — 0~100세 타임라인 범위 밖';
      $('signalSub').textContent = state.ageInt < 0 ? '생년월일이 오늘 이후입니다. 날짜를 확인해 주세요.' : '100세 이후 구간은 이 노트에서 다루지 않습니다.';
      $('signalPills').innerHTML = '';
      return;
    }
    var A = cur.maha.planet, B = cur.antar ? cur.antar.planet : null;
    var sigA = C.SIGNALS[A.signal], sigB = B ? C.SIGNALS[B.signal] : null;
    el.setAttribute('data-sig', sigA.key);
    var dotMap = { growth: 0, change: 1, rest: 2 };
    dots[dotMap[sigA.key]].className = (sigA.key === 'growth' ? 'g' : (sigA.key === 'change' ? 'y' : 'r')) + ' on';

    $('signalTitle').innerHTML = '현재 ' + state.ageInt + '세 · <b>' + esc(A.ko) + ' 대운</b>' + (B ? ' · <b>' + esc(B.ko) + ' 소운</b>' : '');
    var subTxt;
    if (sigB && sigB.key !== sigA.key) {
      subTxt = '대운은 <b>' + sigA.ko + '</b>(' + sigA.desc + '), 소운은 <b>' + sigB.ko + '</b>(' + sigB.desc + ')';
    } else {
      subTxt = '<b>' + sigA.ko + ' 구간</b> — ' + sigA.desc;
    }
    $('signalSub').innerHTML = subTxt;

    var pills = '<span class="pill"><i style="background:' + sigA.color + '"></i>대운 <b>' + sigA.ko + '</b></span>';
    if (sigB) pills += '<span class="pill"><i style="background:' + sigB.color + '"></i>소운 <b>' + sigB.ko + '</b></span>';
    pills += '<span class="pill">' + esc(A.ko + ' ' + cur.maha.startLabel + ' ~ ' + cur.maha.endLabel) + '</span>';
    $('signalPills').innerHTML = pills;
  }

  function renderCards() {
    var box = $('cards');
    var dashas = state.chart.dashas;
    var cur = state.current;
    box.innerHTML = '';
    dashas.forEach(function (d, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'card' + (i === state.selected ? ' active' : '');
      b.style.setProperty('--c', d.planet.color);
      b.setAttribute('data-i', i);
      var badges = '';
      if (i === state.peakIdx) badges += '<span class="bd peak">★ 최대 전환기</span>';
      if (cur && cur.maha && cur.maha.n === i) badges += '<span class="bd now">현재 대운</span>';
      var ageTxt = d.isFirst
        ? '0~' + Math.round(d.endAge) + '세 · ' + d.startLabel + ' ~ ' + d.endLabel
        : Math.floor(d.startAge) + '~' + Math.round(d.endAge) + '세 · ' + d.startLabel + ' ~ ' + d.endLabel;
      b.innerHTML =
        '<span class="c-top"><span class="c-sym">' + d.planet.sym + '</span><span class="c-name">' + esc(d.planet.ko) + ' 대운</span><span class="c-yrs">' + d.planet.years + '년</span></span>' +
        '<span class="c-age">' + esc(ageTxt) + (d.isFirst ? ' · 출생 시 잔여 ' + d.balanceYears.toFixed(1) + '년' : '') + '</span>' +
        (badges ? '<span class="c-badges">' + badges + '</span>' : '') +
        '<span class="c-kw">' + d.planet.keywords.map(function (k) { return '<i>' + esc(k) + '</i>'; }).join('') + '</span>' +
        '<span class="c-turn"><b>주요 전환점</b>' + esc(d.transition) + '</span>' +
        '<span class="c-more">' + (i === state.selected ? '소운 펼쳐짐 ▾' : '소운 보기 ▸') + '</span>';
      b.addEventListener('click', function () { selectDasha(i, true); });
      box.appendChild(b);
    });
  }

  function renderAntar() {
    var panel = $('antarPanel');
    var d = state.chart.dashas[state.selected];
    if (!d) { panel.innerHTML = ''; return; }
    var cur = state.current;
    var curAntar = null;
    if (cur && cur.maha && cur.maha.n === state.selected) curAntar = cur.antar;
    var rows = d.antardashas.map(function (a) {
      var isCur = curAntar && curAntar.planet.id === a.planet.id && curAntar.startAge === a.startAge;
      return '<tr' + (isCur ? ' class="cur"' : '') + '>' +
        '<td><span class="a-sym" style="color:' + a.planet.color + '">' + a.planet.sym + '</span><b>' + esc(a.planet.ko) + ' 소운</b><small>' + esc(a.planet.en) + '</small></td>' +
        '<td class="num">' + esc(a.startLabel + ' ~ ' + a.endLabel) + (a.isFirstPartial ? '<em class="part">출생</em>' : (a.partial ? '<em class="part">100세까지</em>' : '')) + '</td>' +
        '<td class="num">' + Math.floor(a.startAge) + '~' + Math.ceil(a.endAge) + '세</td>' +
        '<td><span class="sig sig-' + a.signal.key + '">' + a.signal.ko + '</span>' + (isCur ? '<span class="nowmark">현재</span>' : '') + '</td>' +
        '</tr>';
    }).join('');

    var ageRange = d.isFirst ? ('0~' + Math.round(d.endAge) + '세') : (Math.floor(d.startAge) + '~' + Math.round(d.endAge) + '세');
    panel.innerHTML =
      '<div class="antar-head">' +
        '<div>' +
          '<div class="antar-eyebrow">ANTARDASHA · 소운</div>' +
          '<h3><span class="pdot" style="background:' + d.planet.color + '"></span>' + esc(d.planet.ko) + ' 대운 <small>' + esc(ageRange + ' · ' + d.startLabel + ' ~ ' + d.endLabel) + '</small></h3>' +
        '</div>' +
        '<div class="antar-note">' + d.planet.years + '년 대운을 9행성 년수 비율(행성 년수 ÷ 120)로 나눈 세부 구간입니다</div>' +
      '</div>' +
      '<div class="antar-wrap"><table class="antar">' +
        '<thead><tr><th>소운 행성</th><th>기간</th><th>나이</th><th>신호</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>';
  }

  function renderTurning() {
    var tps = state.turningPoints;
    $('turning').innerHTML = tps.map(function (t) {
      return '<div class="tp' + (t.isPeak ? ' peak' : '') + '">' +
        '<div class="tp-age">' + t.ageInt + '세<small>' + t.year + '년 · ' + esc(t.planet.ko) + ' 대운 시작</small></div>' +
        '<div class="tp-title">' + esc(t.planet.ko) + ' 대운 진입' + (t.isPeak ? ' · 인생 최대 전환기 ★' : '') + '</div>' +
        '<div class="tp-text">' + esc(t.text) + '</div>' +
      '</div>';
    }).join('');
    if (!tps.length) $('turning').innerHTML = '<div class="tp"><div class="tp-text">이 구간에 주요 대운 전환이 없습니다.</div></div>';
  }

  function renderFootnotes() {
    var c = state.chart, cfg = state.cfg;
    var items = [];
    items.push('<b>계산 방식</b> — 지심 황도 달 황경(Astronomy Engine 2.1.19)에서 <b>라히리(Lahiri) 아야남샤</b>를 빼 항성황도를 구했습니다. 아야남샤는 1956년 3월 21일 0시(TT) 기준값 23°15′00.658″를 IAU 세차 모델로 확장한 값으로 Swiss Ephemeris의 Lahiri 정의와 같습니다.');
    items.push('<b>다샤</b> — 달이 머문 나크샤트라(27수 · 13°20′ 간격)의 주인 행성에서 출발해 케투 7 → 금성 20 → 태양 6 → 달 10 → 화성 7 → 라후 18 → 목성 16 → 토성 19 → 수성 17년, 120년 주기로 이어집니다. 1다샤년은 365.25일(평균 태양년)이고 화면은 <b>0세~100세</b> 구간만 잘라 보여 줍니다.');
    if (cfg.timeUnknown) {
      items.push('<span class="warn"><b>시간 미상</b> — 출생 시각을 모르므로 낮 12:00 기준으로 계산했습니다. 실제 출생 시각에 따라 대운 전환점은 약 ±0.5~1년 어긋날 수 있고, 상승궁(Lagna)과 하우스(궁) 판독은 불가합니다.</span>');
    } else {
      items.push('<b>출생 시각</b> — 입력한 분 단위 시각과 출생지 좌표로 상승궁(Lagna)을 함께 계산했습니다. 시각이 몇 분 어긋나면 대운 전환점과 상승궁 도수도 그만큼 이동합니다.');
    }
    items.push('<b>흐름 곡선과 신호등</b> — 성장(목성·금성·수성·달), 전환(라후·태양·화성), 정비(토성·케투)는 행성의 전통적 성질을 바탕으로 한 참고 지표이며, 미래를 단정하지 않습니다.');
    items.push('<b>개인정보</b> — 입력한 내용은 이 브라우저 안에서만 계산되며 서버로 전송하거나 저장하지 않습니다.');
    $('footList').innerHTML = items.map(function (s) { return '<li>' + s + '</li>'; }).join('');
  }

  function renderAll() {
    renderFacts();
    renderSignal();
    renderChartSvg();
    renderCards();
    renderAntar();
    renderTurning();
    renderFootnotes();
    var nak = state.chart.nakshatra;
    $('chartNote').textContent = '달 항성황경 ' + state.chart.siderealLon.toFixed(3) + '° · ' + nak.name + ' ' + nak.pada + '파다 · 출생 시 잔여 ' + nak.balanceYears.toFixed(2) + '년';
  }

  function selectDasha(i, fromCard) {
    if (i === state.selected) {
      // 이미 선택된 카드를 다시 누르면 소운 패널로 스크롤
      if (fromCard) $('antarPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    state.selected = i;
    renderChartSvg();
    renderCards();
    renderAntar();
    if (fromCard) {
      var p = $('antarPanel').getBoundingClientRect();
      if (p.top > window.innerHeight - 80 || p.bottom < 0) {
        $('antarPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  // ══════════════════════════════════════════════════════════
  //  입력 · URL
  // ══════════════════════════════════════════════════════════
  function initSelects() {
    $('fPlace').innerHTML = C.PLACES.map(function (p) { return '<option value="' + p.id + '">' + esc(p.ko) + '</option>'; }).join('');
    $('fTz').innerHTML = C.TIMEZONES.map(function (t) { return '<option value="' + t.v + '">' + esc(t.label) + '</option>'; }).join('');
  }

  function syncCustomGeo() {
    var isCustom = $('fPlace').value === 'custom';
    $('customGeo').hidden = !isCustom;
  }

  function syncTimeUnknown() {
    var unk = $('fUnknown').checked;
    var inp = $('fTime');
    if (unk) {
      if (!inp.disabled) inp.dataset.prev = inp.value;
      inp.value = '12:00';
      inp.disabled = true;
    } else {
      inp.disabled = false;
      if (inp.dataset.prev && inp.value === '12:00') inp.value = inp.dataset.prev;
      if (!inp.value) inp.value = '12:00';
    }
  }

  function fillForm(cfg) {
    $('fName').value = cfg.name || '';
    $('fDate').value = cfg.date || '';
    $('fUnknown').checked = !!cfg.timeUnknown;
    $('fTime').value = cfg.time || '12:00';
    if (!cfg.timeUnknown && cfg.time) $('fTime').dataset.prev = cfg.time;
    $('fTz').value = String(cfg.tz);
    $('fPlace').value = cfg.place;
    $('fGender').value = cfg.gender || '';
    if (cfg.place === 'custom') {
      $('fLat').value = cfg.lat != null ? cfg.lat : 37.5665;
      $('fLon').value = cfg.lon != null ? cfg.lon : 126.978;
    }
    syncCustomGeo();
    syncTimeUnknown();
    $('fTz').value = String(cfg.tz);
  }

  function readForm() {
    var place = $('fPlace').value;
    var lat = null, lon = null;
    var tz = parseFloat($('fTz').value);
    if (place === 'custom') {
      lat = parseFloat($('fLat').value);
      lon = parseFloat($('fLon').value);
    } else {
      var p = C.PLACES.filter(function (x) { return x.id === place; })[0] || C.PLACES[0];
      lat = p.lat; lon = p.lon;
    }
    return {
      name: $('fName').value.trim(),
      date: $('fDate').value,
      time: $('fUnknown').checked ? '12:00' : ($('fTime').value || '12:00'),
      timeUnknown: $('fUnknown').checked,
      tz: isFinite(tz) ? tz : 9,
      place: place,
      lat: lat,
      lon: lon,
      gender: $('fGender').value
    };
  }

  function cfgFromURL() {
    var q = new URLSearchParams(location.search);
    var cfg = Object.assign({}, SAMPLE);
    if (q.has('name')) cfg.name = q.get('name').slice(0, 20);
    if (q.has('date')) cfg.date = q.get('date');
    if (q.has('tz')) { var tz = parseFloat(q.get('tz')); if (isFinite(tz)) cfg.tz = tz; }
    if (q.has('gender')) cfg.gender = (q.get('gender') === 'f' || q.get('gender') === 'm') ? q.get('gender') : '';
    if (q.get('unknown') === '1' || q.get('unknown') === 'true') {
      cfg.timeUnknown = true; cfg.time = '12:00';
    } else if (q.has('time')) {
      cfg.timeUnknown = false;
      var tm = q.get('time');
      if (/^\d{1,2}:\d{2}$/.test(tm)) cfg.time = (tm.length === 4 ? '0' + tm : tm);
    }
    if (q.has('place')) {
      var pl = q.get('place');
      if (pl === 'custom') {
        cfg.place = 'custom';
        cfg.lat = parseFloat(q.get('lat'));
        cfg.lon = parseFloat(q.get('lon'));
        if (!isFinite(cfg.lat) || !isFinite(cfg.lon)) { cfg.place = 'seoul'; cfg.lat = 37.5665; cfg.lon = 126.978; }
      } else if (C.PLACES.some(function (p) { return p.id === pl; })) {
        cfg.place = pl;
        var pp = C.PLACES.filter(function (p) { return p.id === pl; })[0];
        cfg.lat = pp.lat; cfg.lon = pp.lon;
      }
    } else {
      cfg.place = 'seoul'; cfg.lat = 37.5665; cfg.lon = 126.978;
    }
    return cfg;
  }

  function writeURL() {
    var cfg = state.cfg;
    var q = new URLSearchParams();
    if (cfg.name) q.set('name', cfg.name);
    q.set('date', cfg.date);
    if (cfg.timeUnknown) q.set('unknown', '1'); else q.set('time', cfg.time);
    q.set('tz', String(cfg.tz));
    q.set('place', cfg.place);
    if (cfg.place === 'custom') { q.set('lat', cfg.lat); q.set('lon', cfg.lon); }
    if (cfg.gender) q.set('gender', cfg.gender);
    try { history.replaceState(null, '', location.pathname + '?' + q.toString()); } catch (e) {}
  }

  function validDateStr(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }

  function calculate(cfg, opts) {
    if (!validDateStr(cfg.date)) { toast('생년월일을 입력해 주세요'); return; }
    if (cfg.place === 'custom' && (!isFinite(cfg.lat) || !isFinite(cfg.lon) || cfg.lat < -90 || cfg.lat > 90 || cfg.lon < -180 || cfg.lon > 180)) {
      toast('위도·경도를 올바르게 입력해 주세요'); return;
    }
    var chart;
    try {
      chart = C.computeChart({
        date: cfg.date,
        time: cfg.timeUnknown ? '12:00' : cfg.time,
        tz: cfg.tz,
        timeUnknown: cfg.timeUnknown,
        lat: cfg.lat,
        lon: cfg.lon
      });
    } catch (e) {
      console.error(e);
      toast('계산 중 문제가 생겼습니다 — ' + (e && e.message ? e.message : e));
      return;
    }
    state.chart = chart;
    state.cfg = cfg;
    var age = (Date.now() - chart.birthMs) / C.MS_YEAR;
    state.age = age;
    state.ageInt = Math.floor(age);
    if (age >= 0 && age < 100) {
      state.current = C.findCurrent(chart.dashas, age);
      state.nowAge = age;
    } else {
      state.current = null;
      state.nowAge = null;
    }
    var pk = 0;
    chart.dashas.forEach(function (d, i) { if (d.planet.flow > chart.dashas[pk].planet.flow) pk = i; });
    state.peakIdx = pk;
    state.turningPoints = C.majorTurningPoints(chart.dashas, cfg.tz);
    state.selected = state.current && state.current.maha ? state.current.maha.n : 0;
    renderAll();
    if (opts && opts.pushUrl) writeURL();
  }

  // ══════════════════════════════════════════════════════════
  //  PNG 내보내기 (Canvas 2D · 가로형 고화질 차트)
  // ══════════════════════════════════════════════════════════
  var FONT_STACK = '"Pretendard","Pretendard Variable","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  var GLYPH_STACK = '"Segoe UI Symbol","Apple Symbols","Noto Sans Symbols2","Noto Sans Symbols","DejaVu Sans",sans-serif';
  function font(weight, size) { return weight + ' ' + size + 'px ' + FONT_STACK; }
  function glyphFont(size) { return size + 'px ' + GLYPH_STACK; }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    var words = String(text).split(' ');
    var lines = [], line = '';
    for (var i = 0; i < words.length; i++) {
      var cand = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(cand).width <= maxWidth) { line = cand; continue; }
      if (line) { lines.push(line); line = ''; }
      var w = words[i];
      if (ctx.measureText(w).width <= maxWidth) { line = w; continue; }
      var cur = '';
      for (var k = 0; k < w.length; k++) {
        if (ctx.measureText(cur + w[k]).width > maxWidth && cur) { lines.push(cur); cur = w[k]; }
        else cur += w[k];
      }
      line = cur;
    }
    if (line) lines.push(line);
    return lines;
  }

  function seededRandom(seed) {
    var s = seed;
    return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  }

  function buildExportCanvas() {
    var c = state.chart, cfg = state.cfg, tz = cfg.tz;
    var dashas = c.dashas;
    var W = 1800, PX = 64, CW = W - PX * 2;
    var bandTop = 150, curveTop = 288, curveBottom = 452, axisY = 486;

    function EX(age) { return PX + (age / 100) * CW; }
    function EY(flow) { return curveBottom - ((flow - FLOW_MIN) / (FLOW_MAX - FLOW_MIN)) * (curveBottom - curveTop); }

    // ── 레이아웃 높이 미리 계산 ──
    var cardsTitleY = axisY + 76;            // 562
    var cardsTop = cardsTitleY + 16;
    var cols = 5, gap = 14;
    var cardW = (CW - gap * (cols - 1)) / cols, cardH = 150;
    var rows = Math.ceil(dashas.length / cols);
    var cardsBottom = cardsTop + rows * cardH + (rows - 1) * gap;
    var turningTitleY = cardsBottom + 52;
    var turningTop = turningTitleY + 16;
    var turningH = 118;
    var tCols = Math.max(3, Math.min(4, state.turningPoints.length || 1));
    var tRows = Math.ceil(state.turningPoints.length / 4) || 1;
    var turningBottom = turningTop + tRows * turningH + (tRows - 1) * gap;
    var footerTop = turningBottom + 34;
    var H = footerTop + 78;

    var scale = 2;
    var cv = document.createElement('canvas');
    cv.width = W * scale; cv.height = H * scale;
    var ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    ctx.textBaseline = 'alphabetic';

    // ── 배경 ──
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1330'); bg.addColorStop(0.45, '#0b1536'); bg.addColorStop(1, '#060b1c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var rg = ctx.createRadialGradient(W * 0.82, -60, 20, W * 0.82, -60, 900);
    rg.addColorStop(0, 'rgba(56,84,180,.42)'); rg.addColorStop(1, 'rgba(10,18,48,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    var rnd = seededRandom(20261231);
    for (var si = 0; si < 150; si++) {
      var sx = rnd() * W, sy = rnd() * H, sr = 0.5 + rnd() * 0.9;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.08 + rnd() * 0.32).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }

    // ── 헤더 ──
    ctx.fillStyle = '#f2c66d'; ctx.font = font(700, 13);
    try { ctx.letterSpacing = '3px'; } catch (e) {}
    ctx.fillText('ORBIT NOTE  ·  금세당', PX, 46);
    try { ctx.letterSpacing = '0px'; } catch (e) {}

    ctx.font = font(800, 40); ctx.fillStyle = '#eef2fb';
    var title = '인도점성술 빔쇼타리 다샤';
    ctx.fillText(title, PX, 96);
    var tw = ctx.measureText(title).width;
    ctx.fillStyle = '#f2c66d';
    ctx.fillText(' 0~100세', PX + tw, 96);

    // 오른쪽: 이름 · 나이
    if (cfg.name) {
      ctx.textAlign = 'right'; ctx.font = font(800, 26); ctx.fillStyle = '#ffe2a1';
      ctx.fillText(cfg.name, W - PX, 76);
      ctx.textAlign = 'left';
    }

    // 서브라인
    var placeName = cfg.place === 'custom' ? ('위도 ' + cfg.lat.toFixed(2) + '° · 경도 ' + cfg.lon.toFixed(2) + '°') : ((C.PLACES.filter(function (p) { return p.id === cfg.place; })[0] || {}).ko || '서울');
    var sub1 = C.fmtDateKo(c.birthMs, tz) + '  ·  ' + (cfg.timeUnknown ? '시간 미상 (12:00 기준)' : cfg.time) + '  ·  ' + placeName + (cfg.gender ? (cfg.gender === 'f' ? '  ·  여' : '  ·  남') : '');
    ctx.font = font(500, 15); ctx.fillStyle = '#a9b4d0';
    ctx.fillText(sub1, PX, 124);
    var nak = c.nakshatra;
    var sub2 = '달 ' + nak.name + ' ' + nak.pada + '파다 (주인 ' + nak.lord.ko + ')  ·  항성 달황경 ' + c.siderealLon.toFixed(3) + '°  ·  라히리 아야남샤 ' + c.ayanamsa.trueValue.toFixed(3) + '°  ·  ' + (c.lagna ? ('상승궁 ' + c.lagna.signKo + ' ' + c.lagna.degInSign.toFixed(1) + '°') : '상승궁 판독 불가 (시간 미상)');
    ctx.font = font(500, 13); ctx.fillStyle = '#7d89a9';
    ctx.fillText(sub2, PX, 146);

    // ── 차트 밴드 ──
    dashas.forEach(function (d, i) {
      var xa = EX(d.startAge), xb = EX(d.endAge), w = xb - xa;
      if (w < 1.2) return;
      var g = ctx.createLinearGradient(0, bandTop, 0, axisY);
      var a1 = i === state.peakIdx ? 0.30 : 0.20;
      g.addColorStop(0, hexA(d.planet.color, a1));
      g.addColorStop(0.55, hexA(d.planet.color, 0.08));
      g.addColorStop(1, hexA(d.planet.color, 0.02));
      ctx.fillStyle = g;
      ctx.fillRect(xa + 0.7, bandTop, w - 1.4, axisY - bandTop);
      ctx.fillStyle = d.planet.color;
      ctx.fillRect(xa + 0.7, bandTop, w - 1.4, 2.6);
      if (i === state.peakIdx) {
        var pg = ctx.createLinearGradient(0, bandTop, 0, axisY);
        pg.addColorStop(0, 'rgba(255,217,138,.10)'); pg.addColorStop(1, 'rgba(255,217,138,.01)');
        ctx.fillStyle = pg; ctx.fillRect(xa + 0.7, bandTop, w - 1.4, axisY - bandTop);
      }
    });
    // 10년 격자
    ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1;
    for (var aa = 10; aa < 100; aa += 10) {
      ctx.beginPath(); ctx.moveTo(EX(aa), bandTop); ctx.lineTo(EX(aa), axisY); ctx.stroke();
    }
    // 대운 경계
    dashas.forEach(function (d, i) {
      if (i === 0) return;
      ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(EX(d.startAge), bandTop); ctx.lineTo(EX(d.startAge), axisY); ctx.stroke();
    });
    // 선택 밴드 테두리
    dashas.forEach(function (d, i) {
      if (i !== state.selected) return;
      var xa = EX(d.startAge), xb = EX(d.endAge), w = xb - xa;
      ctx.strokeStyle = 'rgba(255,226,161,.85)'; ctx.lineWidth = 1.6;
      rr(ctx, xa + 1.8, bandTop + 1.4, w - 3.6, axisY - bandTop - 2.8, 5); ctx.stroke();
    });
    // 현재 밴드 점선
    if (state.current && state.current.maha) {
      var cd = state.current.maha;
      var cxa = EX(cd.startAge), cxb = EX(cd.endAge);
      if (cd.n !== state.selected) {
        ctx.save(); ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(255,217,138,.45)'; ctx.lineWidth = 1.4;
        rr(ctx, cxa + 1.8, bandTop + 1.4, cxb - cxa - 3.6, axisY - bandTop - 2.8, 5); ctx.stroke();
        ctx.restore();
      }
    }

    // 밴드 라벨
    ctx.textAlign = 'center';
    dashas.forEach(function (d, i) {
      var xa = EX(d.startAge), xb = EX(d.endAge), w = xb - xa;
      if (w < 1.2) return;
      var cx = (xa + xb) / 2, col = d.planet.color;
      if (w >= 128) {
        ctx.font = font(700, 17); ctx.fillStyle = col; ctx.fillText(d.planet.ko + ' 대운', cx, bandTop + 28);
        ctx.font = font(500, 12); ctx.fillStyle = '#9aa5c4'; ctx.fillText(d.planet.sa + ' · ' + d.planet.years + '년', cx, bandTop + 46);
        ctx.font = font(500, 11.5); ctx.fillStyle = '#7f8bab'; ctx.fillText(dashaAgeLine(d), cx, bandTop + 62);
        if (i === state.peakIdx) { ctx.font = font(700, 12); ctx.fillStyle = '#ffd98a'; ctx.fillText('★ 인생 최대 전환기', cx, bandTop + 80); }
      } else if (w >= 86) {
        ctx.font = font(700, 13.5); ctx.fillStyle = col; ctx.fillText(d.planet.ko + ' 대운', cx, bandTop + 28);
        ctx.font = font(500, 10.5); ctx.fillStyle = '#7f8bab'; ctx.fillText(d.isFirst ? ('잔여 ' + d.balanceYears.toFixed(1) + '년') : dashaAgeLine(d), cx, bandTop + 45);
        if (i === state.peakIdx) { ctx.font = font(700, 10.5); ctx.fillStyle = '#ffd98a'; ctx.fillText('★ 최대 전환기', cx, bandTop + 61); }
      } else if (w >= 44) {
        ctx.font = font(700, 11.5); ctx.fillStyle = col; ctx.fillText(d.planet.ko, cx, bandTop + 24);
      }
    });
    ctx.textAlign = 'left';

    // ── 곡선 ──
    var pts = buildCurve(dashas);
    ctx.save();
    // 영역 채움
    var areaG = ctx.createLinearGradient(0, curveTop, 0, axisY);
    areaG.addColorStop(0, 'rgba(242,198,109,.22)'); areaG.addColorStop(0.65, 'rgba(242,198,109,.04)'); areaG.addColorStop(1, 'rgba(242,198,109,0)');
    ctx.beginPath();
    ctx.moveTo(EX(pts[0].age), EY(pts[0].v));
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = i > 0 ? i - 1 : i, p3 = i + 2 < pts.length ? i + 2 : i + 1;
      var x0 = EX(pts[i].age), y0 = EY(pts[i].v), x1 = EX(pts[i + 1].age), y1 = EY(pts[i + 1].v);
      var c1x = x0 + (x1 - EX(pts[p0].age)) / 6, c1y = y0 + (y1 - EY(pts[p0].v)) / 6;
      var c2x = x1 - (EX(pts[p3].age) - x0) / 6, c2y = y1 - (EY(pts[p3].v) - y0) / 6;
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
    }
    ctx.lineTo(EX(100), axisY); ctx.lineTo(EX(0), axisY); ctx.closePath();
    ctx.fillStyle = areaG; ctx.fill();
    // 선
    var lineG = ctx.createLinearGradient(EX(0), 0, EX(100), 0);
    lineG.addColorStop(0, '#f3cf82'); lineG.addColorStop(0.5, '#ffe9b8'); lineG.addColorStop(1, '#eab75d');
    ctx.beginPath();
    ctx.moveTo(EX(pts[0].age), EY(pts[0].v));
    for (var j = 0; j < pts.length - 1; j++) {
      var q0 = j > 0 ? j - 1 : j, q3 = j + 2 < pts.length ? j + 2 : j + 1;
      var ux0 = EX(pts[j].age), uy0 = EY(pts[j].v), ux1 = EX(pts[j + 1].age), uy1 = EY(pts[j + 1].v);
      var d1x = ux0 + (ux1 - EX(pts[q0].age)) / 6, d1y = uy0 + (uy1 - EY(pts[q0].v)) / 6;
      var d2x = ux1 - (EX(pts[q3].age) - ux0) / 6, d2y = uy1 - (EY(pts[q3].v) - uy0) / 6;
      ctx.bezierCurveTo(d1x, d1y, d2x, d2y, ux1, uy1);
    }
    ctx.strokeStyle = lineG; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255,215,130,.6)'; ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();

    // ── 노드 ──
    dashas.forEach(function (d, i) {
      var s = Math.max(d.startAge, 0), e = Math.min(d.endAge, 100);
      if (e - s < 1.0) return;
      var cx = EX((s + e) / 2), cy = EY(d.planet.flow), col = d.planet.color;
      if (i === state.peakIdx) {
        ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,217,138,.55)'; ctx.lineWidth = 1.3; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#0a1230'; ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.font = glyphFont(21); ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.planet.sym, cx, cy + 1);
      ctx.textBaseline = 'alphabetic';
      if (i === state.peakIdx) {
        ctx.font = glyphFont(17); ctx.fillStyle = '#ffd98a';
        ctx.fillText('★', cx + 20, cy - 18);
      }
      ctx.textAlign = 'left';
    });

    // ── 축 ──
    ctx.strokeStyle = 'rgba(200,215,250,.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PX, axisY); ctx.lineTo(W - PX, axisY); ctx.stroke();
    var birthYear = parseInt(C.fmtDate(c.birthMs, tz).slice(0, 4), 10);
    ctx.textAlign = 'center';
    for (var t = 0; t <= 100; t += 10) {
      var tx = EX(t);
      ctx.strokeStyle = 'rgba(200,215,250,.5)';
      ctx.beginPath(); ctx.moveTo(tx, axisY); ctx.lineTo(tx, axisY + 6); ctx.stroke();
      ctx.font = font(700, 14); ctx.fillStyle = '#e6ecfa'; ctx.fillText(t + '세', tx, axisY + 26);
      ctx.font = font(500, 12); ctx.fillStyle = '#7d89a9'; ctx.fillText('(' + (birthYear + t) + ')', tx, axisY + 44);
    }
    ctx.textAlign = 'left';

    // ── 현재 나이 마커 ──
    if (state.nowAge != null) {
      var nx = EX(state.nowAge);
      ctx.save(); ctx.setLineDash([4, 6]); ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(nx, bandTop); ctx.lineTo(nx, axisY); ctx.stroke(); ctx.restore();
      var ml = '현재 ' + state.ageInt + '세';
      ctx.font = font(700, 13);
      var pw = ctx.measureText(ml).width + 24;
      var mpx = Math.max(PX + pw / 2, Math.min(W - PX - pw / 2, nx));
      ctx.fillStyle = '#ffd98a';
      rr(ctx, mpx - pw / 2, axisY - 34, pw, 24, 12); ctx.fill();
      ctx.beginPath(); ctx.moveTo(nx - 6, axisY - 10); ctx.lineTo(nx + 6, axisY - 10); ctx.lineTo(nx, axisY - 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1b1405'; ctx.textAlign = 'center';
      ctx.fillText(ml, mpx, axisY - 17);
      ctx.textAlign = 'left';
    }

    // ── 대운별 요약 카드 ──
    ctx.font = font(800, 21); ctx.fillStyle = '#eef2fb';
    ctx.fillText('대운별 요약', PX, cardsTitleY);
    var ctw = ctx.measureText('대운별 요약').width;
    ctx.font = font(600, 12); ctx.fillStyle = '#7581a3';
    ctx.fillText('M A H A D A S H A', PX + ctw + 14, cardsTitleY - 2);
    ctx.textAlign = 'right'; ctx.fillStyle = '#7581a3'; ctx.font = font(500, 12.5);
    ctx.fillText('나이 · 연도 · 행성 · 키워드 · 주요 전환점', W - PX, cardsTitleY - 1);
    ctx.textAlign = 'left';

    dashas.forEach(function (d, i) {
      var r = Math.floor(i / cols), colIdx = i % cols;
      var x = PX + colIdx * (cardW + gap), y = cardsTop + r * (cardH + gap);
      var isCur = state.current && state.current.maha && state.current.maha.n === i;
      var isSel = i === state.selected;
      // 카드 배경
      var cg = ctx.createLinearGradient(0, y, 0, y + cardH);
      if (isSel) { cg.addColorStop(0, 'rgba(38,52,102,.95)'); cg.addColorStop(1, 'rgba(15,24,54,.95)'); }
      else { cg.addColorStop(0, 'rgba(21,32,68,.82)'); cg.addColorStop(1, 'rgba(11,18,42,.86)'); }
      ctx.fillStyle = cg; rr(ctx, x, y, cardW, cardH, 16); ctx.fill();
      ctx.strokeStyle = isSel ? 'rgba(242,198,109,.85)' : 'rgba(150,170,228,.18)'; ctx.lineWidth = isSel ? 1.8 : 1.2;
      rr(ctx, x, y, cardW, cardH, 16); ctx.stroke();
      // 왼쪽 컬러 바
      ctx.save(); rr(ctx, x, y, 5, cardH, 2.5); ctx.fillStyle = d.planet.color; ctx.fill(); ctx.restore();
      // 기호 원
      ctx.beginPath(); ctx.arc(x + 30, y + 30, 15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.03)'; ctx.fill();
      ctx.strokeStyle = d.planet.color; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.font = glyphFont(16); ctx.fillStyle = d.planet.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.planet.sym, x + 30, y + 31);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      // 이름 · 년수
      ctx.font = font(700, 16.5); ctx.fillStyle = '#eef2fb';
      ctx.fillText(d.planet.ko + ' 대운', x + 52, y + 35);
      ctx.textAlign = 'right'; ctx.font = font(600, 12.5); ctx.fillStyle = '#7581a3';
      ctx.fillText(d.planet.years + '년', x + cardW - 14, y + 34);
      ctx.textAlign = 'left';
      // 배지
      var badgeX = x + 14;
      if (isCur) {
        ctx.font = font(700, 11);
        var bt = '현재 대운'; var bw = ctx.measureText(bt).width + 14;
        ctx.fillStyle = 'rgba(242,198,109,.95)'; rr(ctx, badgeX, y + 46, bw, 18, 5); ctx.fill();
        ctx.fillStyle = '#1c1505'; ctx.fillText(bt, badgeX + 7, y + 59);
        badgeX += bw + 6;
      }
      if (i === state.peakIdx) {
        ctx.font = font(700, 11);
        var pt = '★ 최대 전환기'; var pw2 = ctx.measureText(pt).width + 14;
        ctx.fillStyle = 'rgba(242,198,109,.16)'; rr(ctx, badgeX, y + 46, pw2, 18, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(242,198,109,.5)'; ctx.lineWidth = 1; rr(ctx, badgeX, y + 46, pw2, 18, 5); ctx.stroke();
        ctx.fillStyle = '#ffe2a1'; ctx.fillText(pt, badgeX + 7, y + 59);
      }
      // 나이 · 연도
      var ageLine = (d.isFirst ? ('0~' + Math.round(d.endAge) + '세') : (Math.floor(d.startAge) + '~' + Math.round(d.endAge) + '세')) + ' · ' + d.startLabel + ' ~ ' + d.endLabel;
      ctx.font = font(500, 12.5); ctx.fillStyle = '#a9b4d0';
      ctx.fillText(ageLine, x + 14, y + 84);
      // 키워드
      ctx.font = font(600, 12); ctx.fillStyle = '#cbd5ee';
      ctx.fillText(d.planet.keywords.join('  ·  '), x + 14, y + 104);
      // 주요 전환점
      ctx.font = font(700, 10.5); ctx.fillStyle = d.planet.color;
      ctx.fillText('주요 전환점', x + 14, y + 122);
      ctx.font = font(500, 11.5); ctx.fillStyle = '#b6c0da';
      var lines = wrapLines(ctx, d.transition, cardW - 28);
      ctx.fillText(lines[0] || '', x + 14, y + 137);
      if (lines[1]) {
        // 두 번째 줄은 공간이 없으면 생략 표시 없이 잘라 그린다
        var rest = lines.slice(1).join(' ');
        var cut = rest;
        while (cut.length > 1 && ctx.measureText(cut + '…').width > cardW - 28) cut = cut.slice(0, -1);
        if (cut !== rest) cut += '…';
        ctx.fillStyle = '#93a0c0'; ctx.font = font(500, 10.5);
        ctx.fillText(cut, x + 14, y + 149 + 0);
      }
    });

    // ── 주요 생애 전환점 ──
    ctx.font = font(800, 21); ctx.fillStyle = '#eef2fb';
    ctx.fillText('주요 생애 전환점', PX, turningTitleY);
    var ttw = ctx.measureText('주요 생애 전환점').width;
    ctx.font = font(600, 12); ctx.fillStyle = '#7581a3';
    ctx.fillText('M A J O R   T U R N I N G   P O I N T S', PX + ttw + 14, turningTitleY - 2);

    var tps = state.turningPoints;
    var tpW = (CW - gap * 3) / 4;
    tps.forEach(function (tp, i) {
      var r = Math.floor(i / 4), cIdx = i % 4;
      var x = PX + cIdx * (tpW + gap), y = turningTop + r * (turningH + gap);
      ctx.fillStyle = tp.isPeak ? 'rgba(242,198,109,.16)' : 'rgba(242,198,109,.075)';
      rr(ctx, x, y, tpW, turningH, 14); ctx.fill();
      ctx.strokeStyle = tp.isPeak ? 'rgba(242,198,109,.65)' : 'rgba(242,198,109,.2)'; ctx.lineWidth = tp.isPeak ? 1.6 : 1.2;
      rr(ctx, x, y, tpW, turningH, 14); ctx.stroke();
      ctx.font = font(800, 27); ctx.fillStyle = '#ffe2a1';
      ctx.fillText(tp.ageInt + '세', x + 16, y + 38);
      var aw = ctx.measureText(tp.ageInt + '세').width;
      ctx.font = font(500, 12.5); ctx.fillStyle = '#a9b4d0';
      ctx.fillText(tp.year + '년 · ' + tp.planet.ko + ' 대운 시작', x + 16 + aw + 10, y + 36);
      ctx.font = font(700, 13.5); ctx.fillStyle = tp.isPeak ? '#ffe2a1' : '#eef2fb';
      ctx.fillText(tp.planet.ko + ' 대운 진입' + (tp.isPeak ? ' · 인생 최대 전환기 ★' : ''), x + 16, y + 62);
      ctx.font = font(500, 12.5); ctx.fillStyle = '#bcc6df';
      var tl = wrapLines(ctx, tp.text, tpW - 32);
      ctx.fillText(tl[0] || '', x + 16, y + 84);
      if (tl[1]) ctx.fillText(tl[1], x + 16, y + 101);
    });

    // ── 하단 안내 ──
    ctx.fillStyle = 'rgba(150,170,228,.2)';
    ctx.fillRect(PX, footerTop - 16, CW, 1);
    ctx.font = font(500, 12); ctx.fillStyle = '#7e89a8';
    var f1 = '계산 기준 · 지심 황도 달 황경(Astronomy Engine 2.1.19) − 라히리(Lahiri) 아야남샤(1956-03-21 23°15′00.658″, IAU 세차 모델) = 항성황도 · 1다샤년 = 365.25일 · 0~100세 구간 클리핑';
    var f2 = cfg.timeUnknown
      ? '출생 시각 미상 — 12:00 기준 계산으로 대운 전환점 오차 약 ±0.5~1년, 상승궁(Lagna)·하우스 판독 불가'
      : '출생 시각·출생지 좌표로 상승궁(Lagna) 계산 — 분 단위 시각 오차만큼 전환점과 상승궁 도수가 이동';
    var f3 = '흐름 곡선과 신호등(성장·전환·정비)은 행성의 전통적 성질을 바탕으로 한 참고 지표이며 미래를 단정하지 않습니다 · 브라우저에서만 계산';
    ctx.fillText(f1, PX, footerTop + 8);
    ctx.fillText(f2, PX, footerTop + 28);
    ctx.fillText(f3, PX, footerTop + 48);

    return cv;
  }

  function exportFilename() {
    var cfg = state.cfg;
    var nm = cfg.name ? (cfg.name + '_') : '';
    return '오르빗노트_빔쇼타리_' + nm + cfg.date + '.png';
  }

  function exportPng() {
    if (!state.chart) { toast('먼저 다샤를 계산해 주세요'); return; }
    var go = function () {
      try {
        var cv = buildExportCanvas();
        cv.toBlob(function (blob) {
          if (!blob) { toast('PNG 저장에 실패했습니다'); return; }
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url; a.download = exportFilename();
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
          toast('PNG로 저장했습니다 — ' + a.download);
        }, 'image/png');
      } catch (e) {
        console.error(e);
        toast('PNG 저장 중 오류 — ' + (e && e.message ? e.message : e));
      }
    };
    if (document.fonts && document.fonts.ready) {
      Promise.all([document.fonts.ready, document.fonts.load(font(700, 16)), document.fonts.load(font(500, 12))]).then(go, go);
    } else go();
  }

  // ══════════════════════════════════════════════════════════
  //  초기화
  // ══════════════════════════════════════════════════════════
  function init() {
    if (!window.Astronomy || !window.OrbitCore) {
      document.getElementById('signalTitle').textContent = '계산 엔진을 불러오지 못했습니다';
      return;
    }
    initSelects();

    $('form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      calculate(readForm(), { pushUrl: true });
    });
    $('fPlace').addEventListener('change', syncCustomGeo);
    $('fUnknown').addEventListener('change', syncTimeUnknown);
    $('btnPng').addEventListener('click', exportPng);
    $('btnPrint').addEventListener('click', function () { window.print(); });

    var cfg = cfgFromURL();
    fillForm(cfg);
    calculate(cfg, { pushUrl: false });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
