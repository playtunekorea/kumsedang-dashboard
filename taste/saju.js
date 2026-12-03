/* 금세당 · 2027 무료 맛보기 — 만세력 계산 엔진
 * 양력/음력 → 사주 원국(년·월·일·시주)을 실제 천문 계산(태양 황경)과
 * 한국천문연구원 기준 음력 표(1900~2050)로 산출합니다.
 * 라이브러리 없이 동작하며, 입력값을 외부로 보내지 않습니다.
 */
(function (global) {
  'use strict';

  var STEM_H = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEM_K = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCH_H = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCH_K = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ANIMAL = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var ELEM = ['목', '화', '토', '금', '수'];
  var ELEM_H = ['木', '火', '土', '金', '水'];
  var STEM_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  var BRANCH_ELEM = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var SEASON_OF_MONTH = ['한겨울', '늦겨울', '이른 봄', '봄', '늦봄', '초여름', '한여름', '늦여름', '초가을', '가을', '늦가을', '초겨울'];

  // 태어난 시각(12지시). branch = 지지 index
  var HOUR_OPTIONS = [
    { label: '자시', range: '23:00~01:00', branch: 0 },
    { label: '축시', range: '01:00~03:00', branch: 1 },
    { label: '인시', range: '03:00~05:00', branch: 2 },
    { label: '묘시', range: '05:00~07:00', branch: 3 },
    { label: '진시', range: '07:00~09:00', branch: 4 },
    { label: '사시', range: '09:00~11:00', branch: 5 },
    { label: '오시', range: '11:00~13:00', branch: 6 },
    { label: '미시', range: '13:00~15:00', branch: 7 },
    { label: '신시', range: '15:00~17:00', branch: 8 },
    { label: '유시', range: '17:00~19:00', branch: 9 },
    { label: '술시', range: '19:00~21:00', branch: 10 },
    { label: '해시', range: '21:00~23:00', branch: 11 }
  ];

  /* ---------- 한국 음력 표 (1900~2050, 한국천문연구원 기준) ----------
   * 한국음력 달력 라이브러리(usingsky/KoreanLunarCalendar, MIT)의 표를 그대로 옮겼습니다.
   * 각 값: [30]태양윤년 | [16]윤달 큰달 | [12~15]윤달 월 | [4~15]월별 큰달(1~12월) | [0~3] 그 해 일수 */
  var LUNAR_BASE_YEAR = 1900;
  var LUNAR_DATA = [
0x830084bd, 0x82c404ae, 0x82c60a57, 0x82fe554d, 0xc2c40d26, 0x82c60d95, 0x83014655, 0x82c4056a,
  0xc2c609ad, 0x8300255d, 0x82c404ae, 0x83006a5b, 0xc2c40a4d, 0x82c40d25, 0x83005da9, 0x82c60b55,
  0xc2c4056a, 0x83002ada, 0x82c6095d, 0x830074bb, 0xc2c4049b, 0x82c40a4b, 0x83005b4b, 0x82c406a9,
  0xc2c40ad4, 0x83024bb5, 0x82c402b6, 0x82c6095b, 0xc3002537, 0x82c40497, 0x82fe6656, 0x82c40e4a,
  0xc2c60ea5, 0x830156a9, 0x82c605b5, 0x82c402b6, 0xc30138ae, 0x82c4092e, 0x83017c8d, 0x82c40c95,
  0xc2c40d4a, 0x83016d8a, 0x82c60b69, 0x82c6056d, 0xc301425b, 0x82c4025d, 0x82c4092d, 0x83002d2b,
  0xc2c40a95, 0x83007d55, 0x82c40b4a, 0x82c60b55, 0xc3015555, 0x82c604db, 0x82c4025b, 0x83013857,
  0xc2c4052b, 0x83008a9b, 0x82c40695, 0x82c406aa, 0xc3006aea, 0x82c60ab5, 0x82c404b6, 0x83004aae,
  0xc2c60a57, 0x82c40527, 0x82fe3726, 0x82c60d95, 0xc30076b5, 0x82c4056a, 0x82c609ad, 0x830054dd,
  0xc2c404ae, 0x82c40a4e, 0x83004d4d, 0x82c40d25, 0xc3008d59, 0x82c40b54, 0x82c60d6a, 0x8301695a,
  0xc2c6095b, 0x82c4049b, 0x83004a9b, 0x82c40a4b, 0xc300ab27, 0x82c406a5, 0x82c406d4, 0x83026b75,
  0xc2c402b6, 0x82c6095b, 0x830054b7, 0x82c40497, 0xc2c4064b, 0x82fe374a, 0x82c60ea5, 0x830086d9,
  0xc2c605ad, 0x82c402b6, 0x8300596e, 0x82c4092e, 0xc2c40c96, 0x83004e95, 0x82c40d4a, 0x82c60da5,
  0xc3002755, 0x82c4056c, 0x83027abb, 0x82c4025d, 0xc2c4092d, 0x83005cab, 0x82c40a95, 0x82c40b4a,
  0xc3013b4a, 0x82c60b55, 0x8300955d, 0x82c404ba, 0xc2c60a5b, 0x83005557, 0x82c4052b, 0x82c40a95,
  0xc3004b95, 0x82c406aa, 0x82c60ad5, 0x830026b5, 0xc2c404b6, 0x83006a6e, 0x82c60a57, 0x82c40527,
  0xc2fe56a6, 0x82c60d93, 0x82c405aa, 0x83003b6a, 0xc2c6096d, 0x8300b4af, 0x82c404ae, 0x82c40a4d,
  0xc3016d0d, 0x82c40d25, 0x82c40d52, 0x83005dd4, 0xc2c60b6a, 0x82c6096d, 0x8300255b, 0x82c4049b,
  0xc3007a57, 0x82c40a4b, 0x82c40b25, 0x83015b25, 0xc2c406d4, 0x82c60ada, 0x830138b6,
  ];

  var LUNAR_ANCHOR = Date.UTC(1900, 0, 31); // 음력 1900-01-01 = 양력 1900-01-31

  function lunarMonths(ly) {
    var v = LUNAR_DATA[ly - LUNAR_BASE_YEAR];
    if (typeof v !== 'number') return null;
    var leap = (v >> 12) & 0xf;
    var months = [];
    for (var m = 1; m <= 12; m++) {
      months.push({ m: m, leap: false, days: ((v >> (12 - m)) & 1) ? 30 : 29 });
      if (leap === m) months.push({ m: m, leap: true, days: ((v >> 16) & 1) ? 30 : 29 });
    }
    return months;
  }

  // 1900년부터 각 음력 연도가 시작하는 날까지의 누적 일수
  var LUNAR_YEAR_OFFSET = (function () {
    var off = {}, acc = 0;
    for (var y = LUNAR_BASE_YEAR; y <= 2050; y++) {
      var ms = lunarMonths(y);
      if (!ms) break;
      off[y] = acc;
      for (var i = 0; i < ms.length; i++) acc += ms[i].days;
    }
    return off;
  })();

  function fromUTCms(ms) {
    var d = new Date(ms);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }

  // 음력 → 양력. 실패하면 null
  function lunarToSolar(ly, lm, ld, isLeap) {
    var months = lunarMonths(ly);
    if (!months || typeof LUNAR_YEAR_OFFSET[ly] !== 'number') return null;
    var offset = LUNAR_YEAR_OFFSET[ly], found = false;
    for (var i = 0; i < months.length; i++) {
      var mo = months[i];
      if (mo.m === lm && mo.leap === !!isLeap) {
        if (ld < 1 || ld > mo.days) return null;
        offset += ld - 1;
        found = true;
        break;
      }
      offset += mo.days;
    }
    if (!found) return null;
    return fromUTCms(LUNAR_ANCHOR + offset * 86400000);
  }

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  /* ---------- 율리우스일 · 태양 황경 ---------- */
  var RAD = Math.PI / 180;
  function toJD(y, m, d, hoursUT) {
    var yy = y, mm = m;
    if (mm <= 2) { yy -= 1; mm += 12; }
    var A = Math.floor(yy / 100);
    var B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + B - 1524.5 + (hoursUT || 0) / 24;
  }

  // 태양의 겉보기 황경(도). Meeus 저정밀식, 오차 약 0.01°(≈15분)
  function sunLongitude(jd) {
    var T = (jd - 2451545.0) / 36525;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * RAD;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
            (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
            0.000289 * Math.sin(3 * M);
    var omega = (125.04 - 1934.136 * T) * RAD;
    var app = L0 + C - 0.00569 - 0.00478 * Math.sin(omega);
    app = ((app % 360) + 360) % 360;
    return app;
  }

  function norm180(x) {
    x = ((x % 360) + 360) % 360;
    return x > 180 ? x - 360 : x;
  }

  // target 황경이 되는 시각(JD, UT). jdStart~jdEnd 사이에서 한 번만 지난다고 가정
  function findLongitudeJD(target, jdStart, jdEnd) {
    var lo = jdStart, hi = jdEnd;
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2;
      var f = norm180(sunLongitude(mid) - target);
      if (f < 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* ---------- 사주 산출 ---------- */
  function jdnFloor(jd) { return Math.floor(jd + 0.5); }

  function dayGanzhi(y, m, d) {
    var jdn = jdnFloor(toJD(y, m, d, 12));
    return ((jdn + 49) % 60 + 60) % 60;
  }

  function sexagenary(year) {
    return ((year - 4) % 60 + 60) % 60;
  }

  function computePillars(y, m, d, hourBranch) {
    // 생시를 모르면 정오 기준으로 절기를 판정합니다.
    var hoursKST = hourBranch === null || hourBranch === undefined ? 12 : (hourBranch * 2 + 11) % 24;
    var jdLocal = toJD(y, m, d, hoursKST);
    var jdUT = jdLocal - 9 / 24;
    var lon = sunLongitude(jdUT);

    // 년주: 입춘(황경 315°)에서 해가 바뀝니다.
    var ipchunJD = findLongitudeJD(315, toJD(y, 1, 20, 0), toJD(y, 2, 20, 0));
    var sajuYear = (jdUT < ipchunJD) ? y - 1 : y;
    var yIdx = sexagenary(sajuYear);

    // 월주: 절기(황경 315° + 30°k)마다 달이 바뀝니다.
    var monthFromIn = Math.floor((((lon - 315) % 360) + 360) % 360 / 30); // 0=寅
    var mBranch = (2 + monthFromIn) % 12;
    var yStem = yIdx % 10;
    var mStem = (yStem * 2 + 2 + monthFromIn) % 10;

    // 일주: 자정 기준 60일 주기
    var dStem, dBranch, dIdx = dayGanzhi(y, m, d);
    dStem = dIdx % 10; dBranch = dIdx % 12;

    // 시주
    var hStem = null;
    if (hourBranch !== null && hourBranch !== undefined) {
      hStem = (dStem * 2 + hourBranch) % 10;
    }

    return {
      year: { s: yStem, b: yIdx % 12 },
      month: { s: mStem, b: mBranch },
      day: { s: dStem, b: dBranch },
      hour: hStem === null ? null : { s: hStem, b: hourBranch },
      meta: {
        sajuYear: sajuYear,
        sunLongitude: Math.round(lon * 100) / 100,
        jdUT: jdUT,
        hoursKST: hoursKST
      }
    };
  }

  /* ---------- 오행 · 십신 ---------- */
  function isYangStem(s) { return s % 2 === 0; }
  function isYangBranch(b) { return b % 2 === 0; }

  function sipsin(dayStem, otherStem) {
    var me = STEM_ELEM[dayStem], you = STEM_ELEM[otherStem];
    var samePolarity = isYangStem(dayStem) === isYangStem(otherStem);
    var rel = (you - me + 5) % 5;
    if (rel === 0) return samePolarity ? '비견' : '겁재';
    if (rel === 1) return samePolarity ? '식신' : '상관';   // 내가 생하는 기운
    if (rel === 2) return samePolarity ? '편재' : '정재';   // 내가 극하는 기운
    if (rel === 4) return samePolarity ? '편인' : '정인';   // 나를 생하는 기운
    return samePolarity ? '편관' : '정관';                 // 나를 극하는 기운
  }

  function sipsinBranch(dayStem, branch) {
    var me = STEM_ELEM[dayStem], you = BRANCH_ELEM[branch];
    var samePolarity = isYangStem(dayStem) === isYangBranch(branch);
    var rel = (you - me + 5) % 5;
    if (rel === 0) return samePolarity ? '비견' : '겁재';
    if (rel === 1) return samePolarity ? '식신' : '상관';
    if (rel === 2) return samePolarity ? '편재' : '정재';
    if (rel === 4) return samePolarity ? '편인' : '정인';
    return samePolarity ? '편관' : '정관';
  }

  function countElements(p) {
    var c = [0, 0, 0, 0, 0];
    c[STEM_ELEM[p.year.s]]++; c[BRANCH_ELEM[p.year.b]]++;
    c[STEM_ELEM[p.month.s]]++; c[BRANCH_ELEM[p.month.b]]++;
    c[STEM_ELEM[p.day.s]]++; c[BRANCH_ELEM[p.day.b]]++;
    if (p.hour) { c[STEM_ELEM[p.hour.s]]++; c[BRANCH_ELEM[p.hour.b]]++; }
    return c;
  }

  function pillarName(p) {
    return STEM_K[p.s] + BRANCH_K[p.b];
  }
  function pillarHanja(p) {
    return STEM_H[p.s] + BRANCH_H[p.b];
  }

  /* ---------- 해설 문구 ---------- */
  var DAY_MASTER = [
    { title: '큰 나무', essence: '곧게 뻗는 추진력과 앞장서는 책임감',
      text: '한번 세운 뜻은 계절이 바뀌어도 쉽게 꺾이지 않아요. 다만 혼자 다 짊어지려는 버릇이 있어, 기대는 연습이 필요해요.' },
    { title: '담쟁이와 화초', essence: '부드럽게 휘어지며 끝까지 살아남는 유연함',
      text: '사람 사이의 온도를 잘 읽고 어디에나 뿌리를 내려요. 속으로 참는 시간이 길어지면 병이 되니, 먼저 말해 주세요.' },
    { title: '한낮의 태양', essence: '숨기지 않고 비추는 밝음과 존재감',
      text: '기분이 얼굴과 말에 그대로 나와 주변을 밝혀요. 그만큼 지치면 텅 비니, 혼자 쉬는 시간이 약이에요.' },
    { title: '등불과 촛불', essence: '은은하게 오래 타는 섬세함과 직관',
      text: '한 사람에게 깊게 마음을 쓰고, 말하지 않아도 분위기를 읽어요. 그 마음이 다 타 버리기 전에 나를 먼저 챙기세요.' },
    { title: '큰 산', essence: '쉽게 흔들리지 않는 중심과 포용',
      text: '무게가 있어 사람들이 기대고, 결정은 늦지만 한번 정하면 잘 바뀌지 않아요. 속마음을 늦게 꺼내 오해를 사기도 해요.' },
    { title: '논밭과 정원', essence: '기르고 가꾸는 실속과 돌봄',
      text: '현실 감각이 좋고 주변을 챙기느라 늘 바빠요. 남의 밭까지 돌보다 내 몫을 놓치지 않도록 경계를 그어 두세요.' },
    { title: '큰 쇠와 칼', essence: '옳고 그름을 가르는 결단과 실행',
      text: '결정이 빠르고 실행이 단단해요. 다만 말이 칼처럼 날카로워질 때가 있어, 한 번 더 부드럽게 꺼내면 좋아요.' },
    { title: '보석과 바늘', essence: '정교하게 다듬는 미감과 예민함',
      text: '디테일을 보는 눈이 밝고 기준이 높아요. 스스로에게 너무 까다로우면 작은 흠에도 오래 마음이 상해요.' },
    { title: '큰 강과 바다', essence: '멀리 보는 지혜와 흐름을 타는 힘',
      text: '계획이 크고 판을 넓게 봐요. 생각이 많아 밤을 새우기 쉬우니, 몸의 리듬부터 챙기세요.' },
    { title: '이슬과 시냇물', essence: '조용히 스며들어 사람을 움직이는 감수성',
      text: '말보다 분위기로 통하고, 마음이 여려 상처를 오래 담아둬요. 작은 위로를 자주 건네는 사람과 함께할 때 빛나요.' }
  ];

  var SEASON_RELATION = {
    '인성': '태어난 달이 나를 감싸 주는 자리라, 뿌리가 깊고 회복이 빠른 편이에요.',
    '비겁': '태어난 달이 나와 같은 기운이라, 자기 색이 또렷하고 밀어붙이는 힘이 있어요.',
    '식상': '태어난 달로 기운이 뻗어 나가는 자리라, 표현과 활동이 활발한 대신 쉽게 지쳐요.',
    '재성': '태어난 달이 재물의 자리라, 현실 감각이 좋고 손으로 만들어 내는 힘이 있어요.',
    '관성': '태어난 달이 나를 다스리는 자리라, 책임감이 강하고 스스로를 조이는 편이에요.'
  };

  function relationGroup(name) {
    if (name === '비견' || name === '겁재') return '비겁';
    if (name === '식신' || name === '상관') return '식상';
    if (name === '편재' || name === '정재') return '재성';
    if (name === '편관' || name === '정관') return '관성';
    return '인성';
  }

  var YEAR_2027 = {
    0: ['당신의 말과 솜씨가 밖으로 나가는 해예요.',
        '丁의 등불이 나무를 태워 빛이 되듯, 오래 품어 온 생각을 꺼내 놓으면 사람들이 알아봅니다.',
        '未의 흙은 그 결과를 차곡차곡 쌓아 두는 곳간이 되어 주니, 벌어들인 것은 그 자리에서 정리해 두세요.'],
    1: ['먹고사는 일과 좋아하는 일이 가까워지는 해예요.',
        '丁의 등불이 화초를 따뜻하게 비추니, 조용히 준비한 것이 자연스럽게 드러납니다.',
        '未의 흙은 넓은 밭이 되어, 새로 벌인 자리에서 실속을 챙기게 해요.'],
    2: ['사람과 사람 사이에서 판이 커지는 해예요.',
        '같은 불끼리 만나 열기가 오르고, 그 열이 말과 행동으로 터져 나옵니다.',
        '未의 흙이 그 불을 받아 내주니 크게 번지지는 않지만, 나눌 몫과 지킬 선은 미리 정해 두세요.'],
    3: ['내 불을 함께 나눌 사람이 나타나는 해예요.',
        '丁이 丁을 만나니 내 편이 늘고, 가진 것을 표현할 자리가 열립니다.',
        '未의 흙이 재를 받아 주듯, 올해 남긴 것들이 다음 해의 밑거름이 돼요.'],
    4: ['나를 덮어 주는 기운이 들어오는 해예요.',
        '丁의 등불이 산을 비추니, 오래 미뤄 둔 공부나 문서·자격에 손을 대기 좋습니다.',
        '未의 흙이 산과 같은 흙으로 만나, 내 자리가 더 단단해져요.'],
    5: ['생각이 깊어지고 사람 사이가 조금 복잡해지는 해예요.',
        '丁의 등불이 논밭을 비추니 남다른 눈이 생기지만, 혼자만의 생각에 오래 머물기 쉬워요.',
        '未의 흙은 이웃이 되어 주니, 함께하는 사람을 가려 사귀면 오히려 힘이 됩니다.'],
    6: ['자리와 이름이 정리되는 해예요.',
        '丁의 등불이 쇠를 벼리니, 맡은 일에서 실력이 공식으로 인정받습니다.',
        '未의 흙이 쇠를 낳아 주니, 배운 것과 자격이 곧 내 편이 돼요.'],
    7: ['책임이 늘고 기준이 높아지는 해예요.',
        '丁의 등불이 보석을 비추니 빛은 나지만, 스스로를 몰아붙이기 쉬워요.',
        '未의 흙이 나를 낳아 주니, 배움과 후원이 그 압박을 견디는 힘이 됩니다.'],
    8: ['물이 흙을 만나 길이 정해지는 해예요.',
        '丁의 등불이 강물에 비치니, 멀리 보던 계획이 눈앞의 성과로 바뀝니다.',
        '未의 흙은 둑이 되어, 흐르던 일에 질서와 직함이 붙어요.'],
    9: ['작은 물이 넓은 들을 만나는 해예요.',
        '丁의 등불이 이슬을 비추니, 틈새에서 기회를 찾는 감각이 살아납니다.',
        '未의 흙이 물길을 잡아 주니, 벌인 일에는 책임과 마감이 따르니 미리 정해 두세요.']
  };

  var LAMP_MESSAGE = [
    '등불은 나무를 태워 빛이 됩니다. 올해 당신이 나눈 것이 곧 당신의 빛이에요.',
    '화초는 겨울에도 뿌리로 계절을 셉니다. 서두르지 않아도 봄은 옵니다.',
    '해는 지지 않습니다, 자리만 옮길 뿐. 올해는 비추는 일을 줄이고 채우는 일을 늘리세요.',
    '작은 등불 하나가 긴 밤을 견딥니다. 당신의 불은 오래 타도록 만들어졌어요.',
    '산은 서두르지 않지만 아무도 산을 지나치지 못합니다. 지금 자리를 지키세요.',
    '밭은 거름을 준 만큼만 웃자랍니다. 올해 뿌린 씨앗에 물을 주세요.',
    '칼은 벼릴수록 쓰임이 분명해집니다. 겨눌 곳 하나만 정하세요.',
    '보석은 깎아야 빛이 납니다. 스스로를 깎는 대신 닦아 주세요.',
    '강은 돌을 밀어내지 않고 돌아갑니다. 돌아가는 길이 더 멀리 갑니다.',
    '이슬은 소리 없이 아침을 만듭니다. 작은 마음이 큰 일을 바꿔요.'
  ];

  var LUCKY = [
    { color: '청록·연두', hex: '#5f8f6a', dir: '동쪽', advice: '아침에 창을 열고 바깥 공기를 10분만 쐬어 보세요. 몸을 펴는 스트레칭이 특히 잘 맞아요.' },
    { color: '붉은 주황', hex: '#c9613f', dir: '남쪽', advice: '햇볕을 쬐는 낮 산책과 따뜻한 차 한 잔. 사람을 만나는 약속은 오전에 잡으세요.' },
    { color: '황토·베이지', hex: '#c8a86a', dir: '남서쪽', advice: '식사 시간을 규칙적으로 지키고 발을 따뜻하게. 살림을 정리하면 운이 따라와요.' },
    { color: '흰색·은빛', hex: '#d9dbe0', dir: '서쪽', advice: '하루 10분 정리정돈과 긴 호흡. 결정을 미루지 말고 작은 것부터 끝내세요.' },
    { color: '짙은 남색', hex: '#2f4a6b', dir: '북쪽', advice: '잠자는 시간을 30분 앞당기고 물을 자주 마시세요. 혼자 있는 시간이 충전이 돼요.' }
  ];

  var TAROT = [
    { name: '등불', hanja: '燈', title: '먼저 밝히는 쪽',
      body: '오래 미뤄 둔 일에 작은 불을 붙이면 다음 결정이 저절로 따라옵니다. 완벽한 때를 기다리지 마세요.' },
    { name: '달', hanja: '月', title: '보이지 않게 익는 시간',
      body: '지금은 결과가 아니라 속이 차는 중입니다. 남과 견주지 말고 열흘만 조용히 채워 보세요.' },
    { name: '씨앗', hanja: '種', title: '작게 시작한 일',
      body: '작은 씨앗 하나가 봄을 만듭니다. 올해는 크게 벌이기보다 하나를 깊게 파 보세요.' },
    { name: '매화', hanja: '梅', title: '추위 끝에 피는 것',
      body: '가장 추운 때 피는 꽃이 가장 오래 기억됩니다. 지금의 고비는 끝이 아니라 순서예요.' },
    { name: '물레', hanja: '輪', title: '돌고 도는 자리',
      body: '놓쳤다고 생각한 것이 다른 모양으로 돌아옵니다. 인연은 붙잡기보다 자리를 비워 두세요.' },
    { name: '종', hanja: '鐘', title: '소리를 내는 때',
      body: '오래 참은 말은 때가 되면 스스로 울립니다. 올해는 한 번 크게 말해 보세요.' }
  ];

  /* ---------- 종합 ---------- */
  function buildReading(input) {
    var y = input.y, m = input.m, d = input.d;
    var solar = { y: y, m: m, d: d };
    var lunarNote = '';

    if (input.calendar === 'lunar') {
      var conv = lunarToSolar(y, m, d, false);
      if (!conv) {
        return { error: '음력 ' + y + '년 ' + m + '월 ' + d + '일은 달력에 없는 날짜예요. 다시 확인해 주세요.' };
      }
      solar = conv;
      lunarNote = '음력 ' + y + '.' + m + '.' + d + ' → 양력 ' + conv.y + '.' + conv.m + '.' + conv.d + '로 환산했어요.' +
        (lunarMonths(y) && lunarMonths(y).length === 13 ? ' 그해는 윤달이 있는 해라, 윤달 출생이라면 정식 풀이에서 확인이 필요해요.' : '');
    } else if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) {
      return { error: '달력에 없는 날짜예요. 다시 확인해 주세요.' };
    }

    var hourBranch = (input.hour === null || input.hour === undefined) ? null : input.hour;
    var p = computePillars(solar.y, solar.m, solar.d, hourBranch);
    var dayStem = p.day.s;
    var dm = DAY_MASTER[dayStem];
    var counts = countElements(p);
    var total = p.hour ? 8 : 6;

    // 가장 적은 오행 (보완의 열쇠)
    var min = counts[0], minIdx = 0;
    for (var i = 1; i < 5; i++) if (counts[i] < min) { min = counts[i]; minIdx = i; }
    var allBalanced = (Math.max.apply(null, counts) - min) <= 1;

    var seasonRel = sipsinBranch(dayStem, p.month.b);
    var seasonGroup = relationGroup(seasonRel);

    var lucky = LUCKY[minIdx];
    var luckyLine = allBalanced
      ? '다섯 기운이 고르게 갖춰진 사주예요. 굳이 하나를 채우기보다 ' + ELEM[minIdx] + ' 기운을 조금 더하면 흐름이 부드러워집니다.'
      : (total === 8 ? '여덟 글자' : '여섯 글자') + ' 중 ' + ELEM[minIdx] + '(' + ELEM_H[minIdx] + ') 기운이 ' + min + '개로 가장 적어요. 이 기운을 채우는 것이 올해의 열쇠입니다.';

    return {
      solar: solar,
      lunarInput: input.calendar === 'lunar' ? (y + '.' + m + '.' + d) : '',
      lunarNote: lunarNote,
      hourKnown: !!p.hour,
      pillars: p,
      dayMaster: {
        hanja: STEM_H[dayStem],
        ko: STEM_K[dayStem],
        elem: ELEM[STEM_ELEM[dayStem]],
        elemHanja: ELEM_H[STEM_ELEM[dayStem]],
        yin: isYangStem(dayStem) ? '양' : '음',
        title: dm.title,
        essence: dm.essence,
        text: dm.text,
        iljuHanja: pillarHanja(p.day),
        iljuKo: pillarName(p.day)
      },
      season: {
        monthHanja: BRANCH_H[p.month.b],
        monthKo: BRANCH_K[p.month.b],
        name: SEASON_OF_MONTH[p.month.b],
        relation: seasonRel,
        line: SEASON_RELATION[seasonGroup]
      },
      counts: counts,
      total: total,
      lacking: { elem: ELEM[minIdx], hanja: ELEM_H[minIdx], count: min, balanced: allBalanced, line: luckyLine },
      year2027: {
        yearHanja: '丁未',
        animal: '붉은 양',
        stemSipsin: sipsin(dayStem, 3),
        branchSipsin: sipsinBranch(dayStem, 7),
        lines: YEAR_2027[dayStem]
      },
      message: LAMP_MESSAGE[dayStem],
      lucky: lucky,
      pillarLabels: ['년주', '월주', '일주', '시주']
    };
  }

  function drawTarot() {
    var pool = TAROT.slice();
    var out = [];
    for (var i = 0; i < 3; i++) {
      var k = Math.floor(Math.random() * pool.length);
      out.push(pool.splice(k, 1)[0]);
    }
    return out;
  }

  global.Saju = {
    compute: buildReading,
    drawTarot: drawTarot,
    HOUR_OPTIONS: HOUR_OPTIONS,
    STEM_H: STEM_H, STEM_K: STEM_K, BRANCH_H: BRANCH_H, BRANCH_K: BRANCH_K,
    STEM_ELEM: STEM_ELEM, BRANCH_ELEM: BRANCH_ELEM,
    ANIMAL: ANIMAL, ELEM: ELEM, ELEM_H: ELEM_H,
    dayGanzhi: dayGanzhi,
    lunarToSolar: lunarToSolar,
    sunLongevity: sunLongitude,
    _toJD: toJD,
    _sunLongitude: sunLongitude
  };
})(window);
