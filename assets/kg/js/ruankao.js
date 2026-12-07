/* Knowledge Garden · 软考模块：考试倒计时、官方动态、题库进度摘要 */
(function () {
  'use strict';

  var DAY = 86400000;
  var MATCH_WINDOW = 45 * DAY; // 通知日期距预估日期多近才视为同一场考试

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // 考试日期按北京时间计算，避免访客时区造成的偏差
  function cnTime(ymd, endOfDay) { return Date.parse(ymd + (endOfDay ? 'T23:59:59+08:00' : 'T00:00:00+08:00')); }
  function fmt(ts) { var d = new Date(ts + 8 * 3600000); return d.getUTCFullYear() + '.' + pad(d.getUTCMonth() + 1) + '.' + pad(d.getUTCDate()); }
  function fmtShort(ts) { var d = new Date(ts + 8 * 3600000); return pad(d.getUTCMonth() + 1) + '.' + pad(d.getUTCDate()); }
  function ymd(y, m, d) { return y + '-' + pad(+m) + '-' + pad(+d); }

  // "2027年5月22日" / "2027年5月22日至2027年5月25日" -> {start, end}
  function parseRange(s) {
    var m = /(\d{4})年(\d{1,2})月(\d{1,2})日(?:至(\d{4})年(\d{1,2})月(\d{1,2})日)?/.exec(s);
    if (!m) return null;
    var start = cnTime(ymd(m[1], m[2], m[3]));
    var end = m[4] ? cnTime(ymd(m[4], m[5], m[6]), true) : cnTime(ymd(m[1], m[2], m[3]), true);
    return end >= start ? { start: start, end: end } : null;
  }

  /* ------------------------------------------------------------ countdown */
  function initCountdown(KG) {
    var el = KG.$('[data-kg-countdown]');
    if (!el) return;
    var $ = function (s) { return KG.$(s, el); };
    var sessions, match;
    try { sessions = JSON.parse(el.getAttribute('data-sessions') || '[]'); } catch (e) { sessions = []; }
    try { match = JSON.parse(el.getAttribute('data-match') || '[]'); } catch (e) { match = []; }
    sessions = sessions.map(function (s) {
      return { title: s.title, start: cnTime(s.start), end: cnTime(s.end, true), estimated: !!s.estimated, src: null };
    });

    var cur = null, timer = 0;
    var rounds = KG.$$('[data-cd-round]');

    function pick() {
      var now = Date.now();
      cur = null;
      for (var i = 0; i < sessions.length; i++) if (sessions[i].end >= now) { cur = sessions[i]; break; }
      $('[data-cd-title]').textContent = cur ? cur.title : '下一次';
      $('[data-cd-date]').textContent = cur ? fmt(cur.start) + ' – ' + fmtShort(cur.end) : '待公布';
      var badge = $('[data-cd-badge]');
      badge.hidden = !cur;
      if (cur) {
        badge.textContent = cur.estimated ? '预计' : '官方';
        badge.classList.toggle('kg-pill--soft', cur.estimated);
        badge.title = cur.estimated ? '按往年惯例预估，以官方通知为准' : '来自官方通知';
      }
    }

    function phase(days, during) {
      if (during) return { r: 0, t: '考试进行中，祝一切顺利' };
      if (days >= 120) return { r: 1, t: '当前建议：第一轮 · 先立架构骨架' };
      if (days >= 60) return { r: 2, t: '当前建议：第二轮 · 攻计算与辨析' };
      if (days > 7) return { r: 3, t: '当前建议：第三轮 · 案例与论文' };
      return { r: 3, t: '考前冲刺：过一遍错题本与论文框架' };
    }

    function tick() {
      var now = Date.now();
      if (cur && now > cur.end) pick();
      var d = $('[data-cd-d]'), h = $('[data-cd-h]'), m = $('[data-cd-m]'), s = $('[data-cd-s]');
      var ph = $('[data-cd-phase]');
      if (!cur) {
        d.textContent = h.textContent = m.textContent = s.textContent = '--';
        ph.textContent = '关注官方通知，日期公布后会自动更新';
        return;
      }
      var during = now >= cur.start;
      var left = Math.max(0, cur.start - now);
      d.textContent = Math.floor(left / DAY);
      h.textContent = pad(Math.floor(left % DAY / 3600000));
      m.textContent = pad(Math.floor(left % 3600000 / 60000));
      s.textContent = pad(Math.floor(left % 60000 / 1000));
      var p = phase(Math.floor(left / DAY), during);
      if (ph.textContent !== p.t) {
        ph.textContent = p.t;
        rounds.forEach(function (r) { r.classList.toggle('is-current', +r.getAttribute('data-cd-round') === p.r); });
      }
    }

    function start() {
      clearInterval(timer);
      tick();
      timer = setInterval(tick, 1000);
    }

    pick();
    start();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) clearInterval(timer); else start();
    });

    /* -------- official notices (tools/fetch_ruankao.py -> notices.json) */
    var url = el.getAttribute('data-notices');
    var list = $('[data-cd-notices]');
    if (!url || !list) return;
    var show = +el.getAttribute('data-show') || 5;

    fetch(url, { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var notices = (data && data.notices) || [];
        notices.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

        // 用官方「考试安排」类通知中的日期替换预估日期
        var changed = false;
        notices.forEach(function (n) {
          var isExam = match.some(function (k) { return n.title.indexOf(k) > -1; });
          if (!isExam) return;
          (n.dates || []).forEach(function (str) {
            var r = parseRange(str);
            if (!r) return;
            sessions.forEach(function (s) {
              if (s.estimated && Math.abs(r.start - s.start) <= MATCH_WINDOW && r.end >= Date.now()) {
                s.start = r.start; s.end = r.end; s.estimated = false; s.src = n.url; changed = true;
              }
            });
          });
          n._exam = true;
        });
        if (changed) { pick(); start(); }

        list.innerHTML = notices.slice(0, show).map(function (n) {
          return '<li><time>' + KG.esc(n.date) + '</time>' +
            '<a href="' + KG.esc(n.url) + '" target="_blank" rel="noopener">' + KG.esc(n.title) + '</a>' +
            (n._exam ? '<span class="kg-pill">考试安排</span>' : '') + '</li>';
        }).join('') || '<li class="kg-rk-notices__empty">暂无相关通知</li>';

        var fetched = $('[data-cd-fetched]');
        if (fetched && data.fetched_at) fetched.textContent = '抓取于 ' + String(data.fetched_at).slice(0, 10) + ' · ';
      })
      .catch(function () {
        list.innerHTML = '<li class="kg-rk-notices__empty">暂未获取到通知，请直接访问官网查看。</li>';
      });
  }

  /* ------------------------------------------------- quiz summary in tabs */
  function quizStat(KG) {
    var el = KG.$('[data-rk-quiz-stat]');
    if (!el) return;
    var total = +el.getAttribute('data-total') || 0;
    var rec = KG.store.get('quiz', {}) || {};
    var done = 0, wrong = 0;
    Object.keys(rec).forEach(function (id) {
      var r = rec[id];
      if (r && r.n) { done++; if (r.last === 0) wrong++; }
    });
    if (done) el.textContent = '已练 ' + Math.min(done, total) + ' / ' + total + ' · 错题 ' + wrong;
  }

  function start() {
    var KG = window.KG;
    initCountdown(KG);
    quizStat(KG);
    document.addEventListener('kg:quiz', function () { quizStat(KG); });
    window.addEventListener('storage', function (e) { if (e.key === 'kg:quiz') quizStat(KG); });
  }
  if (window.KG && window.KG.ready) start();
  else document.addEventListener('kg:ready', start);
})();
