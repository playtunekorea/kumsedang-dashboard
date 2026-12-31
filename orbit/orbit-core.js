/*!
 * Orbit Note Core — 인도점성술 빔쇼타리 다샤 계산 엔진 (브라우저 순수 JS)
 * 의존: astronomy-engine (window.Astronomy)
 * - 달 황경: Astronomy.EclipticGeoMoon(date).lon  (지심 황도, 당일 진분점 기준)
 * - 아야남샤: Lahiri (Chitrapaksha) — 1956-03-21 0h TT 기준 23°15′00.658″(평균 23.245524743°)
 *             IAU 1976 Lieske 로 J2000 까지, J2000 이후는 IAU 2006 일반세차 p_A
 *             (Swiss Ephemeris SE_SIDM_LAHIRI 와 같은 정의)
 */
(function (global) {
  'use strict';

  var D2R = Math.PI / 180;
  var YEAR_DAYS = 365.25;
  var MS_DAY = 86400000;
  var MS_YEAR = YEAR_DAYS * MS_DAY;
  var NAK_COUNT = 27;
  var NAK_SPAN = 360 / NAK_COUNT;      // 13.3333...
  var PADA_SPAN = NAK_SPAN / 4;        // 3.3333...

  // ── 9행성 (빔쇼타리 순서) ──────────────────────────────────────────────
  var PLANETS = [
    {
      id: 'ketu', ko: '케투', sa: '케투', en: 'Ketu', sym: '☋', years: 7,
      color: '#a6abc4', flow: 44, signal: 'rest',
      keywords: ['해방', '내면', '영성', '정리'],
      gate: '집착을 내려놓고 안쪽을 들여다보는 문이 열리는 시기',
      stages: {
        early: '익숙함을 벗어나 자기만의 길을 탐색하는 방향 전환',
        mid: '쌓아 온 것을 정리하고 본질로 돌아가는 내면 성장',
        late: '초월과 내려놓음, 영적 성숙과 삶의 정리'
      }
    },
    {
      id: 'venus', ko: '금성', sa: '슈크라', en: 'Venus', sym: '♀', years: 20,
      color: '#f08fb4', flow: 84, signal: 'growth',
      keywords: ['조화', '풍요', '사랑', '예술'],
      gate: '관계와 풍요, 아름다움의 문이 열리는 시기',
      stages: {
        early: '관계와 감각이 열리는 시기, 첫사랑·재능 발현·미적 감수성의 성장',
        mid: '풍요와 안정, 가정과 관계의 결실, 삶의 질을 끌어올리는 시기',
        late: '여유와 향유, 예술과 취미, 원만한 인간관계의 결실'
      }
    },
    {
      id: 'sun', ko: '태양', sa: '수리야', en: 'Sun', sym: '☉', years: 6,
      color: '#f5a44a', flow: 68, signal: 'change',
      keywords: ['주체성', '인정', '리더십', '아버지'],
      gate: '자신의 빛을 세상에 드러내는 시기',
      stages: {
        early: '자신감과 존재감이 커지는 시기, 리더 역할과 자아 형성',
        mid: '직위와 명예, 주체성 확립, 조직에서의 인정',
        late: '존경과 권위, 후배 양성, 가족의 중심'
      }
    },
    {
      id: 'moon', ko: '달', sa: '찬드라', en: 'Moon', sym: '☽', years: 10,
      color: '#cfe3f5', flow: 72, signal: 'growth',
      keywords: ['감정', '가족', '직관', '돌봄'],
      gate: '마음과 삶의 터전이 흔들리고 새로워지는 시기',
      stages: {
        early: '감수성과 정서가 자라는 시기, 가족·모성과의 연결',
        mid: '마음의 안정과 돌봄, 이사·가족 변화, 대중과의 인연',
        late: '정서적 성숙, 가족의 중심, 기억과 치유'
      }
    },
    {
      id: 'mars', ko: '화성', sa: '망갈라', en: 'Mars', sym: '♂', years: 7,
      color: '#e8604c', flow: 52, signal: 'change',
      keywords: ['추진', '용기', '경쟁', '결단'],
      gate: '밀고 나가는 힘과 결단의 문이 열리는 시기',
      stages: {
        early: '의욕과 경쟁심이 솟는 시기, 도전과 첫 성취',
        mid: '과감한 결단, 사업·이직·이전, 에너지가 집중되는 시기',
        late: '안정 속의 추진력, 건강 관리와 생활의 활력'
      }
    },
    {
      id: 'rahu', ko: '라후', sa: '라후', en: 'Rahu', sym: '☊', years: 18,
      color: '#8e7be0', flow: 50, signal: 'change',
      keywords: ['확장', '야망', '변화', '혁신'],
      gate: '익숙한 틀을 깨고 크게 도약하는 문이 열리는 시기',
      stages: {
        early: '낯선 세계로의 도전, 급격한 성장과 방향 실험',
        mid: '큰 변화와 도약, 해외·새 분야, 야망이 분출하는 시기',
        late: '관점의 전환, 새로운 가치관과 삶의 재편'
      }
    },
    {
      id: 'jupiter', ko: '목성', sa: '구루', en: 'Jupiter', sym: '♃', years: 16,
      color: '#f2c14e', flow: 96, signal: 'growth',
      keywords: ['확장', '지혜', '스승', '결실'],
      gate: '인생 최고의 확장과 결실, 황금기의 문이 열리는 시기',
      stages: {
        early: '배움과 성장, 스승과의 인연, 가능성이 넓어지는 시기',
        mid: '사회적 확장과 결실, 지위·재물·가족의 풍요',
        late: '지혜와 존경, 후학 양성, 삶의 결실을 나누는 시기'
      }
    },
    {
      id: 'saturn', ko: '토성', sa: '샤니', en: 'Saturn', sym: '♄', years: 19,
      color: '#7f93b8', flow: 56, signal: 'rest',
      keywords: ['책임', '훈련', '성숙', '내구력'],
      gate: '책임의 무게만큼 단단해지는 성숙의 문이 열리는 시기',
      stages: {
        early: '책임과 시련을 통해 단단해지는 시기, 느리지만 깊은 성장',
        mid: '성숙과 재건, 책임의 무게, 오래 남을 기반을 다지는 시기',
        late: '완성과 정리, 지혜의 열매, 내면의 원숙'
      }
    },
    {
      id: 'mercury', ko: '수성', sa: '부다', en: 'Mercury', sym: '☿', years: 17,
      color: '#58c98f', flow: 80, signal: 'growth',
      keywords: ['지성', '소통', '거래', '적응'],
      gate: '지성과 소통, 기회와 거래의 문이 열리는 시기',
      stages: {
        early: '호기심과 학습, 또래·형제와의 인연, 재능의 발견',
        mid: '지성과 사업의 전성기, 소통·거래·계약, 전환의 기회',
        late: '통찰과 전수, 글과 가르침, 유연한 적응'
      }
    }
  ];

  var SIGNALS = {
    growth: { key: 'growth', ko: '성장', en: 'GROW', color: '#46c98b', desc: '열림과 확장의 흐름' },
    change: { key: 'change', ko: '전환', en: 'SHIFT', color: '#f2b84b', desc: '방향이 바뀌는 변화의 흐름' },
    rest:   { key: 'rest',   ko: '정비', en: 'CARE',  color: '#e2697c', desc: '거두고 다지는 정비의 흐름' }
  };

  var NAKSHATRAS = [
    ['아슈위니', 'Ashwini'], ['바라니', 'Bharani'], ['크리티카', 'Krittika'],
    ['로히니', 'Rohini'], ['므리가시라', 'Mrigashira'], ['아르드라', 'Ardra'],
    ['푸나르바수', 'Punarvasu'], ['푸샤', 'Pushya'], ['아슐레샤', 'Ashlesha'],
    ['마가', 'Magha'], ['푸르바 팔구니', 'Purva Phalguni'], ['우타라 팔구니', 'Uttara Phalguni'],
    ['하스타', 'Hasta'], ['치트라', 'Chitra'], ['스와티', 'Swati'],
    ['비샤카', 'Vishakha'], ['아누라다', 'Anuradha'], ['지예슈타', 'Jyeshtha'],
    ['물라', 'Mula'], ['푸르바 아샤다', 'Purva Ashadha'], ['우타라 아샤다', 'Uttara Ashadha'],
    ['슈라바나', 'Shravana'], ['다니슈타', 'Dhanishta'], ['샤타비샤', 'Shatabhisha'],
    ['푸르바 바드라파다', 'Purva Bhadrapada'], ['우타라 바드라파다', 'Uttara Bhadrapada'], ['레바티', 'Revati']
  ];

  var RASHIS = [
    ['양자리', 'Aries'], ['황소자리', 'Taurus'], ['쌍둥이자리', 'Gemini'], ['게자리', 'Cancer'],
    ['사자자리', 'Leo'], ['처녀자리', 'Virgo'], ['천칭자리', 'Libra'], ['전갈자리', 'Scorpio'],
    ['사수자리', 'Sagittarius'], ['염소자리', 'Capricorn'], ['물병자리', 'Aquarius'], ['물고기자리', 'Pisces']
  ];

  var PLACES = [
    { id: 'seoul',   ko: '서울',   lat: 37.5665, lon: 126.9780 },
    { id: 'busan',   ko: '부산',   lat: 35.1796, lon: 129.0756 },
    { id: 'daegu',   ko: '대구',   lat: 35.8714, lon: 128.6014 },
    { id: 'gwangju', ko: '광주',   lat: 35.1595, lon: 126.8526 },
    { id: 'jeju',    ko: '제주',   lat: 33.4996, lon: 126.5312 },
    { id: 'custom',  ko: '직접 입력', lat: null, lon: null }
  ];

  var TIMEZONES = [
    { v: 9,    label: 'UTC+9 · 한국(KST)' },
    { v: 8,    label: 'UTC+8 · 중국·홍콩·대만' },
    { v: 7,    label: 'UTC+7 · 베트남·태국' },
    { v: 6.5,  label: 'UTC+6:30 · 미얀마' },
    { v: 5.5,  label: 'UTC+5:30 · 인도(IST)' },
    { v: 4,    label: 'UTC+4 · 두바이' },
    { v: 1,    label: 'UTC+1 · 중부유럽' },
    { v: 0,    label: 'UTC+0 · 런던' },
    { v: -5,   label: 'UTC-5 · 뉴욕' },
    { v: -8,   label: 'UTC-8 · 로스앤젤레스' },
    { v: 10,   label: 'UTC+10 · 시드니' }
  ];

  function planetByIndex(i) { return PLANETS[((i % 9) + 9) % 9]; }
  function planetById(id) { for (var i = 0; i < PLANETS.length; i++) if (PLANETS[i].id === id) return PLANETS[i]; return null; }
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }

  // ── Lahiri 아야남샤 (평균) ─────────────────────────────────────────────
  // JD(TT) → 도(deg)
  function lahiriAyanamsaMean(jdTT) {
    var T0 = (2435553.5 - 2451545.0) / 36525;      // 1956-03-21 0h TT
    var lieskeT0toJ2000 = -((-0.000006 * T0 + 1.11113) * T0 + 5029.0966) * T0 / 3600;
    var T = (jdTT - 2451545.0) / 36525;
    var pA = (5028.796195 * T + 1.1054348 * T * T + 0.00007964 * T * T * T
      - 0.000023857 * T * T * T * T - 0.0000000383 * T * T * T * T * T) / 3600;
    return 23.245524743 + lieskeT0toJ2000 + pA;
  }

  // ── 입력 → UTC 밀리초 ─────────────────────────────────────────────────
  // dateStr 'YYYY-MM-DD', timeStr 'HH:MM' (현지 시각), tzOffset 시간(동쪽 +)
  function toUtcMs(dateStr, timeStr, tzOffset) {
    var dp = dateStr.split('-').map(Number);
    var tp = (timeStr || '12:00').split(':').map(Number);
    var hh = tp[0] || 0, mm = tp[1] || 0;
    return Date.UTC(dp[0], dp[1] - 1, dp[2], hh, mm, 0, 0) - tzOffset * 3600000;
  }

  // ── 천체 계산 ─────────────────────────────────────────────────────────
  function moonTropicalLongitude(dateObj) {
    var sp = global.Astronomy.EclipticGeoMoon(dateObj);
    return norm360(sp.lon);
  }

  function ayanamsaForDate(dateObj) {
    var t = global.Astronomy.MakeTime(dateObj);
    var jdTT = 2451545.0 + t.tt;
    var mean = lahiriAyanamsaMean(jdTT);
    var tilt = global.Astronomy.e_tilt(t);
    var dpsiDeg = tilt.dpsi / 3600;   // 호도 진동(동분점 기준) 보정 → 진 아야남샤
    return { mean: mean, trueValue: mean + dpsiDeg, nutation: dpsiDeg };
  }

  // ── 상승궁(Lagna) ─────────────────────────────────────────────────────
  function ascendantTropical(dateObj, latDeg, lonDeg) {
    var A = global.Astronomy;
    var t = A.MakeTime(dateObj);
    var gastHours = A.SiderealTime(t);                // 그리니치 겉보기 항성시 (시)
    var lstDeg = norm360(gastHours * 15 + lonDeg);    // 지방 항성시 (도)
    var eps = A.e_tilt(t).tobl * D2R;                 // 진 황경사
    var phi = latDeg * D2R;
    var ramc = lstDeg * D2R;
    var y = Math.cos(ramc);
    var x = -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
    var asc = norm360(Math.atan2(y, x) * 180 / Math.PI);
    return asc;
  }

  // ── 메인 계산 ─────────────────────────────────────────────────────────
  function computeChart(opts) {
    var A = global.Astronomy;
    var dateStr = opts.date;
    var timeStr = opts.time || '12:00';
    var tz = (opts.tz === undefined || opts.tz === null) ? 9 : opts.tz;
    var timeUnknown = !!opts.timeUnknown;
    var birthMs = toUtcMs(dateStr, timeStr, tz);
    var birthDate = new Date(birthMs);

    var tropLon = moonTropicalLongitude(birthDate);
    var aya = ayanamsaForDate(birthDate);
    var sidLon = norm360(tropLon - aya.trueValue);

    var nakIdx = Math.floor(sidLon / NAK_SPAN);
    if (nakIdx > 26) nakIdx = 26;
    var nakStart = nakIdx * NAK_SPAN;
    var elapsed = sidLon - nakStart;
    var frac = Math.max(0, Math.min(0.9999999, elapsed / NAK_SPAN));
    var pada = Math.min(4, Math.floor(elapsed / PADA_SPAN) + 1);
    var lordIdx = nakIdx % 9;
    var lord = PLANETS[lordIdx];
    var balance = (1 - frac) * lord.years;

    // 대운 목록 (0세 ~ 100세 클리핑)
    var dashas = [];
    var age = 0;
    var idx = lordIdx;
    var first = true;
    while (age < 100 && dashas.length < 20) {
      var p = PLANETS[idx];
      var span = first ? balance : p.years;
      var startAge = age;
      var endAge = age + span;
      // 이 대운의 시작은 출생 이전일 수 있다 (첫 대운)
      var mahaStartAge = first ? -(p.years - balance) : startAge;
      dashas.push({
        n: dashas.length,
        planet: p,
        planetIdx: idx,
        startAge: startAge,
        endAge: Math.min(endAge, 100),
        fullEndAge: endAge,
        startMs: birthMs + startAge * MS_YEAR,
        endMs: birthMs + Math.min(endAge, 100) * MS_YEAR,
        isFirst: first,
        balanceYears: first ? balance : p.years,
        mahaStartAge: mahaStartAge,
        antardashas: buildAntardashas(birthMs, idx, p.years, mahaStartAge, first)
      });
      age = endAge;
      idx = (idx + 1) % 9;
      first = false;
    }

    // 표시용 라벨(출생지 시간대 기준)
    for (var di = 0; di < dashas.length; di++) {
      var dd = dashas[di];
      dd.startLabel = fmtYears(dd.startMs, tz);
      dd.endLabel = fmtYears(dd.endMs, tz);
      dd.startDateLabel = fmtDate(dd.startMs, tz);
      dd.endDateLabel = fmtDate(dd.endMs, tz);
      dd.startYear = dateYear(dd.startMs, tz);
      dd.endYear = dateYear(dd.endMs, tz);
      dd.transition = transitionOf(dd);
      for (var ai = 0; ai < dd.antardashas.length; ai++) {
        var aa = dd.antardashas[ai];
        aa.startLabel = fmtDate(aa.startMs, tz);
        aa.endLabel = fmtDate(aa.endMs, tz);
        aa.startYear = dateYear(aa.startMs, tz);
        aa.endYear = dateYear(aa.endMs, tz);
        aa.signal = SIGNALS[aa.planet.signal];
      }
    }

    // 상승궁: 시각을 알고 좌표가 있을 때만
    var lagna = null;
    if (!timeUnknown && opts.lat != null && opts.lon != null && isFinite(opts.lat) && isFinite(opts.lon)) {
      var ascTrop = ascendantTropical(birthDate, opts.lat, opts.lon);
      var ascSid = norm360(ascTrop - aya.trueValue);
      var signIdx = Math.floor(ascSid / 30);
      lagna = {
        tropical: ascTrop,
        sidereal: ascSid,
        signIdx: signIdx,
        signKo: RASHIS[signIdx][0],
        signEn: RASHIS[signIdx][1],
        degInSign: ascSid - signIdx * 30,
        rashiIdx: Math.floor(sidLon / 30),
        rashiKo: RASHIS[Math.floor(sidLon / 30)][0],
        rashiEn: RASHIS[Math.floor(sidLon / 30)][1]
      };
    }

    return {
      opts: opts,
      timeUnknown: timeUnknown,
      birthMs: birthMs,
      birthDate: birthDate,
      tropicalLon: tropLon,
      ayanamsa: aya,
      siderealLon: sidLon,
      nakshatra: {
        index: nakIdx,
        name: NAKSHATRAS[nakIdx][0],
        nameEn: NAKSHATRAS[nakIdx][1],
        lord: lord,
        lordIdx: lordIdx,
        pada: pada,
        fraction: frac,
        startDeg: nakStart,
        endDeg: nakStart + NAK_SPAN,
        balanceYears: balance
      },
      moonSign: (function () {
        var si = Math.floor(sidLon / 30);
        return { index: si, ko: RASHIS[si][0], en: RASHIS[si][1], degInSign: sidLon - si * 30 };
      })(),
      lagna: lagna,
      dashas: dashas
    };
  }

  function buildAntardashas(birthMs, mahaIdx, mahaYears, mahaStartAge, first) {
    var out = [];
    var acc = mahaStartAge;
    for (var j = 0; j < 9; j++) {
      var subIdx = (mahaIdx + j) % 9;
      var sub = PLANETS[subIdx];
      var dur = mahaYears * sub.years / 120;
      var s = acc, e = acc + dur;
      acc = e;
      if (e <= 0.0001) continue; // 출생 전에 끝난 소운은 제외
      var cs = Math.max(s, 0);
      var ce = Math.min(e, 100);
      if (ce <= cs) continue;
      out.push({
        planet: sub,
        planetIdx: subIdx,
        startAge: cs,
        endAge: ce,
        startMs: birthMs + cs * MS_YEAR,
        endMs: birthMs + ce * MS_YEAR,
        partial: cs !== s || ce !== e,
        isFirstPartial: first && s < 0
      });
    }
    return out;
  }

  function findCurrent(dashas, ageYears) {
    var maha = null, antar = null;
    for (var i = 0; i < dashas.length; i++) {
      var d = dashas[i];
      if (ageYears >= d.startAge - 1e-9 && ageYears < d.fullEndAge) maha = d;
    }
    if (!maha) maha = dashas[dashas.length - 1];
    if (maha) {
      for (var j = 0; j < maha.antardashas.length; j++) {
        var a = maha.antardashas[j];
        if (ageYears >= a.startAge - 1e-9 && ageYears < a.endAge) antar = a;
      }
      if (!antar) antar = maha.antardashas[maha.antardashas.length - 1];
    }
    return { maha: maha, antar: antar };
  }

  // 대운별 '주요 전환점' 한 줄 (생애 단계별 문구)
  function transitionOf(dasha) {
    var p = dasha.planet;
    var midAge = (dasha.startAge + Math.min(dasha.endAge, dasha.fullEndAge)) / 2;
    var stage = midAge < 30 ? 'early' : (midAge < 55 ? 'mid' : 'late');
    return p.stages[stage];
  }

  // 주요 생애 전환점 (20~60대 대운 전환 중 3~4개)
  function majorTurningPoints(dashas, tz) {
    var cand = [];
    for (var i = 0; i < dashas.length; i++) {
      var d = dashas[i];
      if (d.isFirst) continue;
      if (d.startAge >= 20 && d.startAge <= 65) {
        cand.push({ age: d.startAge, year: dateYear(d.startMs, tz), planet: d.planet, dasha: d });
      }
    }
    // 3~4개가 안 되면 범위를 넓힌다
    if (cand.length < 3) {
      cand = [];
      for (var k = 0; k < dashas.length; k++) {
        var dd = dashas[k];
        if (dd.isFirst) continue;
        if (dd.startAge >= 12 && dd.startAge <= 80) {
          cand.push({ age: dd.startAge, year: dateYear(dd.startMs, tz), planet: dd.planet, dasha: dd });
        }
      }
    }
    var weight = { jupiter: 100, saturn: 88, rahu: 84, venus: 74, moon: 68, mercury: 64, sun: 60, mars: 58, ketu: 52 };
    cand.sort(function (a, b) { return (weight[b.planet.id] || 50) - (weight[a.planet.id] || 50); });
    var picked = cand.slice(0, 4);
    picked.sort(function (a, b) { return a.age - b.age; });
    // 같은 해에 몰린 항목 정리(연속 12년 이내 중복은 점수 높은 쪽만)
    return picked.map(function (c) {
      return {
        ageInt: Math.floor(c.age),
        age: c.age,
        year: c.year,
        planet: c.planet,
        text: c.planet.gate,
        isPeak: c.planet.flow >= 96
      };
    });
  }

  // ms 를 특정 시간대(동쪽 + 시간)의 달력 날짜로 본다
  function shifted(ms, tz) { return new Date(ms + (tz === undefined ? 9 : tz) * 3600000); }

  function dateYear(ms, tz) { return shifted(ms, tz).getUTCFullYear(); }

  function fmtYears(ms, tz) {
    var d = shifted(ms, tz);
    return d.getUTCFullYear() + '.' + pad2(d.getUTCMonth() + 1);
  }

  function fmtDate(ms, tz) {
    var d = shifted(ms, tz);
    return d.getUTCFullYear() + '.' + pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate());
  }

  function fmtDateKo(ms, tz) {
    var d = shifted(ms, tz);
    return d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function fmtDegMin(deg) {
    var d = Math.floor(deg);
    var mFull = (deg - d) * 60;
    var m = Math.floor(mFull);
    var s = Math.round((mFull - m) * 60);
    if (s === 60) { s = 0; m++; }
    if (m === 60) { m = 0; d++; }
    return d + '°' + pad2(m) + '′' + pad2(s) + '″';
  }

  global.OrbitCore = {
    D2R: D2R, YEAR_DAYS: YEAR_DAYS, MS_YEAR: MS_YEAR, NAK_SPAN: NAK_SPAN, PADA_SPAN: PADA_SPAN,
    PLANETS: PLANETS, SIGNALS: SIGNALS, NAKSHATRAS: NAKSHATRAS, RASHIS: RASHIS,
    PLACES: PLACES, TIMEZONES: TIMEZONES,
    lahiriAyanamsaMean: lahiriAyanamsaMean,
    ayanamsaForDate: ayanamsaForDate,
    moonTropicalLongitude: moonTropicalLongitude,
    ascendantTropical: ascendantTropical,
    computeChart: computeChart,
    findCurrent: findCurrent,
    transitionOf: transitionOf,
    majorTurningPoints: majorTurningPoints,
    fmtYears: fmtYears, fmtDate: fmtDate, fmtDateKo: fmtDateKo, fmtDegMin: fmtDegMin,
    pad2: pad2, norm360: norm360, planetById: planetById, planetByIndex: planetByIndex
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.OrbitCore;
})(typeof globalThis !== 'undefined' ? globalThis : this);
