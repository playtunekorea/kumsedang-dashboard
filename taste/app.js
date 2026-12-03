/* 금세당 · 2027 무료 맛보기 — 화면 조작 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var ELEM_COLORS = ['#6f9d76', '#cf6b4a', '#c8a86a', '#cfd4dc', '#5b86b8'];

  var state = { gender: null, calendar: 'solar', tarot: null, flipped: -1, reading: null };

  /* ---------- 폼 채우기 ---------- */
  function opt(value, label, extra) {
    var o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    if (extra) o.className = extra;
    return o;
  }

  function initForm() {
    var ySel = $('year'), mSel = $('month'), dSel = $('day'), hSel = $('hour');
    ySel.appendChild(opt('', '년'));
    for (var y = 2027; y >= 1930; y--) ySel.appendChild(opt(String(y), y + '년'));

    mSel.appendChild(opt('', '월'));
    for (var m = 1; m <= 12; m++) mSel.appendChild(opt(String(m), m + '월'));

    dSel.appendChild(opt('', '일'));
    for (var d = 1; d <= 31; d++) dSel.appendChild(opt(String(d), d + '일'));

    hSel.appendChild(opt('', '모름 · 시간을 모르겠어요'));
    Saju.HOUR_OPTIONS.forEach(function (h, i) {
      hSel.appendChild(opt(String(h.branch), h.label + ' (' + h.range + ')'));
    });

    ySel.addEventListener('change', function () { refreshDays(); markSelect(ySel); });
    mSel.addEventListener('change', function () { refreshDays(); markSelect(mSel); });
    dSel.addEventListener('change', function () { markSelect(dSel); });
    hSel.addEventListener('change', function () { markSelect(hSel); });
    updateEmptyStates();

    document.querySelectorAll('.chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var on = btn.getAttribute('aria-pressed') === 'true';
        document.querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
        if (!on) { btn.setAttribute('aria-pressed', 'true'); state.gender = btn.dataset.gender; }
        else state.gender = null;
      });
    });

    document.querySelectorAll('.segbtn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.segbtn').forEach(function (b) {
          b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-on'); btn.setAttribute('aria-pressed', 'true');
        state.calendar = btn.dataset.cal;
        $('calHint').textContent = state.calendar === 'lunar'
          ? '음력 생일이면 그대로 넣으세요. 한국천문연구원 기준 음력표로 양력 날짜를 찾아 계산해요.'
          : '음력을 고르면 한국천문연구원 기준으로 양력 날짜를 찾아 계산해요.';
      });
    });

    $('sajuForm').addEventListener('submit', onSubmit);
    $('shareBtn').addEventListener('click', share);
    $('againBtn').addEventListener('click', function () {
      $('result').hidden = true;
      $('formSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function markSelect(sel) { sel.classList.toggle('is-empty', !sel.value); }

  function updateEmptyStates() {
    ['year', 'month', 'day', 'hour'].forEach(function (id) {
      var el = $(id); if (el) el.classList.toggle('is-empty', !el.value);
    });
  }

  function refreshDays() {
    var y = parseInt($('year').value, 10), m = parseInt($('month').value, 10);
    var dSel = $('day'), cur = parseInt(dSel.value, 10);
    var max = 31;
    if (y && m) max = new Date(Date.UTC(y, m, 0)).getUTCDate();
    var keep = dSel.firstChild;
    dSel.innerHTML = '';
    dSel.appendChild(keep);
    for (var d = 1; d <= max; d++) dSel.appendChild(opt(String(d), d + '일'));
    if (cur && cur <= max) dSel.value = String(cur);
    markSelect(dSel);
  }

  /* ---------- 제출 ---------- */
  function onSubmit(e) {
    e.preventDefault();
    var errEl = $('formError'); errEl.hidden = true;

    var y = parseInt($('year').value, 10);
    var m = parseInt($('month').value, 10);
    var d = parseInt($('day').value, 10);
    if (!y || !m || !d) {
      showError('생년월일을 모두 골라 주세요.');
      return;
    }
    var hourVal = $('hour').value;
    var reading = Saju.compute({
      y: y, m: m, d: d,
      calendar: state.calendar,
      hour: hourVal === '' ? null : parseInt(hourVal, 10),
      name: $('name').value.trim()
    });
    if (reading.error) { showError(reading.error); return; }

    reading.name = $('name').value.trim();
    reading.gender = state.gender;
    state.reading = reading;
    render(reading);
    $('result').hidden = false;
    requestAnimationFrame(function () {
      $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function showError(msg) {
    var el = $('formError'); el.textContent = msg; el.hidden = false;
  }

  /* ---------- 그리기 ---------- */
  function el(text) { var d = document.createElement('div'); d.innerHTML = text; return d.firstElementChild; }

  function pillarCell(label, p, isDay, unknown) {
    var children = '<span class="plabel">' + label + '</span>';
    if (unknown) {
      children += '<span class="pchar">?</span><span class="pchar branch">?</span><span class="pread">모름</span>';
    } else {
      children += '<span class="pchar el-' + Saju.STEM_ELEM[p.s] + '">' + Saju.STEM_H[p.s] + '</span>' +
                  '<span class="pchar branch el-' + Saju.BRANCH_ELEM[p.b] + '">' + Saju.BRANCH_H[p.b] + '</span>' +
                  '<span class="pread">' + Saju.STEM_K[p.s] + Saju.BRANCH_K[p.b] + '</span>';
    }
    var cls = 'pillar' + (isDay ? ' is-day' : '') + (unknown ? ' is-unknown' : '');
    return el('<div class="' + cls + '">' + children + '</div>');
  }

  function render(r) {
    $('resultTitle').textContent = r.name ? r.name + '님의 사주' : '당신의 사주';

    var dateText = r.solar.y + '년 ' + r.solar.m + '월 ' + r.solar.d + '일';
    if (state.calendar === 'lunar') dateText += ' · 입력한 음력 ' + r.lunarInput;
    if (state.gender) dateText += ' · ' + (state.gender === 'male' ? '남' : '여');
    if (!r.hourKnown) dateText += ' · 태어난 시간 모름';
    $('dateInfo').textContent = dateText;

    var ln = $('lunarNote');
    if (r.lunarNote) { ln.textContent = r.lunarNote; ln.hidden = false; } else { ln.hidden = true; }

    // 원국
    var chart = $('chart'); chart.innerHTML = '';
    chart.appendChild(pillarCell('년주', r.pillars.year, false, false));
    chart.appendChild(pillarCell('월주', r.pillars.month, false, false));
    chart.appendChild(pillarCell('일주', r.pillars.day, true, false));
    chart.appendChild(pillarCell('시주', r.pillars.hour, false, !r.hourKnown));

    // 오행
    var max = Math.max(2, Math.max.apply(null, r.counts));
    var bars = $('bars'); bars.innerHTML = '';
    r.counts.forEach(function (c, i) {
      var row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = '<span class="bar-name">' + Saju.ELEM[i] + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + Math.round(c / max * 100) + '%;background:' +
        ELEM_COLORS[i] + ';animation-delay:' + (i * 60) + 'ms"></span></span>' +
        '<span class="bar-num">' + c + '</span>';
      bars.appendChild(row);
    });

    // ①
    var dm = r.dayMaster;
    $('dayMasterBadge').textContent = dm.hanja + dm.elemHanja + ' · ' + dm.yin + dm.elem;
    $('dayMasterTitle').textContent = dm.iljuHanja + '일주 · ' + dm.title;
    $('essence').textContent = dm.essence;
    $('dmText').textContent = dm.text;
    $('seasonText').textContent = r.season.name + '(' + r.season.monthHanja + '월)에 태어난 ' +
      dm.ko + dm.elem + ' — ' + r.season.line;

    // ②
    var y2 = r.year2027;
    $('yearLine').textContent = '2027년은 ' + y2.yearHanja + '년, ' + y2.animal + '의 해 — ' +
      '하늘의 丁은 등불 같은 음(陰)의 불, 땅의 未는 여름 끝의 마른 흙입니다.';
    $('y2027a').textContent = y2.lines[0];
    $('y2027b').textContent = y2.lines[1];
    $('y2027c').textContent = y2.lines[2];

    // ③
    $('lampMessage').textContent = '“' + r.message + '”';
    $('lackingLine').textContent = r.lacking.line;
    $('swatch').style.background = r.lucky.hex;
    $('luckyColor').textContent = r.lucky.color;
    $('luckyDir').textContent = r.lucky.dir;
    $('luckyAdvice').textContent = r.lucky.advice;

    // 타로
    state.tarot = Saju.drawTarot();
    state.flipped = -1;
    renderTarot();
  }

  function renderTarot() {
    var wrap = $('tarotCards');
    wrap.innerHTML = '';
    state.tarot.forEach(function (card, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tcard';
      b.setAttribute('aria-label', (i + 1) + '번째 등불 카드 뒤집기');
      b.innerHTML =
        '<span class="tcard-inner">' +
          '<span class="tface tback"><span class="mark"></span><span class="hint-txt">TAP</span></span>' +
          '<span class="tface tfront"><span class="hanja">' + card.hanja + '</span><span class="tname">' + card.name + '</span></span>' +
        '</span>';
      b.addEventListener('click', function () { flipTarot(i, b); });
      wrap.appendChild(b);
      if (i === state.flipped) b.classList.add('is-flipped');
    });
  }

  function flipTarot(i, btn) {
    var was = state.flipped === i;
    state.flipped = was ? -1 : i;
    document.querySelectorAll('.tcard').forEach(function (c, k) {
      c.classList.toggle('is-flipped', k === state.flipped);
      c.setAttribute('aria-pressed', k === state.flipped ? 'true' : 'false');
    });
    var body = $('tarotBody'), empty = $('tarotEmpty');
    if (state.flipped === -1) {
      body.hidden = true; empty.hidden = false; return;
    }
    var card = state.tarot[state.flipped];
    empty.hidden = true; body.hidden = false;
    $('tarotName').textContent = card.hanja + ' · ' + card.name + ' — ' + card.title;
    $('tarotText').textContent = card.body;
  }

  /* ---------- 공유 ---------- */
  function share() {
    var url = 'https://playtunekorea.github.io/kumsedang-dashboard/taste/';
    var text = '2027 정미년, 내 사주 등불을 밝혀 보세요. 금세당 무료 맛보기';
    if (navigator.share) {
      navigator.share({ title: '금세당 · 2027 내 사주 등불', text: text, url: url }).catch(function () {});
      return;
    }
    var done = function () { toast('링크를 복사했어요. 붙여 넣어 보내 주세요.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallbackCopy);
    } else { fallbackCopy(); }
    function fallbackCopy() {
      var ta = document.createElement('textarea');
      ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast(url); }
      document.body.removeChild(ta);
    }
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  }

  /* ---------- 진행 바 ---------- */
  function onScroll() {
    var h = document.documentElement;
    var p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
    $('progress').style.width = Math.min(100, Math.max(0, p * 100)) + '%';
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  initForm();
  onScroll();
})();
