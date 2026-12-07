/* Knowledge Garden · 软考题库：章节练习 / 随机组卷 / 错题本，记录保存在 localStorage(kg:quiz) */
(function () {
  'use strict';

  var LETTERS = 'ABCD';
  var LEVELS = { 1: '基础', 2: '进阶', 3: '综合' };

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function sameSet(a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) > -1; }); }
  function dur(ms) {
    var s = Math.round(ms / 1000), m = Math.floor(s / 60);
    return m ? m + ' 分 ' + (s % 60) + ' 秒' : s + ' 秒';
  }

  function start() {
    var KG = window.KG, $ = KG.$, $$ = KG.$$, esc = KG.esc;
    var root = $('[data-kg-quiz]');
    var dataEl = document.getElementById('kg-quiz-data');
    if (!root || !dataEl) return;

    var chapters;
    try { chapters = JSON.parse(dataEl.textContent).chapters || []; } catch (e) { chapters = []; }
    chapters.sort(function (a, b) { return a.n - b.n; });

    var all = [], byId = {};
    chapters.forEach(function (c) {
      c.qs.forEach(function (q) {
        q.ch = c;
        q.ans = (Array.isArray(q.a) ? q.a : [q.a]).map(function (l) { return LETTERS.indexOf(l); }).sort();
        q.multi = q.ans.length > 1;
        all.push(q); byId[q.id] = q;
      });
    });

    var views = {
      setup: $('[data-qz-view="setup"]', root),
      run: $('[data-qz-view="run"]', root),
      result: $('[data-qz-view="result"]', root)
    };

    if (!all.length) {
      views.setup.innerHTML = '<div class="kg-empty"><strong>题库暂时为空</strong><span>在 _data/ruankao_quiz/ 下添加章节 YAML 即可。</span></div>';
      return;
    }

    /* ------------------------------------------------------------ storage */
    function rec() { return KG.store.get('quiz', {}) || {}; }
    function save(q, ok) {
      var r = rec(), x = r[q.id] || { n: 0, ok: 0 };
      x.n++; if (ok) x.ok++;
      x.last = ok ? 1 : 0; x.t = Date.now();
      r[q.id] = x;
      KG.store.set('quiz', r);
      KG.emit('kg:quiz', { id: q.id, ok: ok });
    }
    var opts = KG.store.get('quiz-opts', null) || { sq: true, so: false };

    function show(name) {
      Object.keys(views).forEach(function (k) { views[k].hidden = k !== name; });
      if (name !== 'setup') root.scrollIntoView({ behavior: KG.reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
    function setUrl(ch) {
      var u = new URL(location.href);
      if (ch) u.searchParams.set('ch', ch); else u.searchParams.delete('ch');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    }

    /* -------------------------------------------------------------- setup */
    function renderSetup() {
      var r = rec(), done = 0, n = 0, ok = 0, wrong = [], fresh = [];
      all.forEach(function (q) {
        var x = r[q.id];
        if (x && x.n) { done++; n += x.n; ok += x.ok; if (x.last === 0) wrong.push(q); }
        else fresh.push(q);
      });
      var acc = n ? Math.round(ok / n * 100) + '%' : '—';

      var chHtml = chapters.map(function (c) {
        var d = 0, w = 0;
        c.qs.forEach(function (q) { var x = r[q.id]; if (x && x.n) { d++; if (x.last === 0) w++; } });
        var pct = Math.round(d / c.qs.length * 100);
        return '<button class="kg-quiz__ch kg-glass" type="button" data-qz-ch="' + c.n + '" style="--p:' + pct + '%">' +
          '<span class="kg-quiz__ch-n">' + (c.n < 10 ? '0' : '') + c.n + '</span>' +
          '<strong>' + esc(c.title) + '</strong>' +
          '<small>' + d + ' / ' + c.qs.length + ' 题' + (w ? ' · <em>错 ' + w + '</em>' : '') + '</small>' +
          '<i class="kg-quiz__bar" aria-hidden="true"></i></button>';
      }).join('');

      views.setup.innerHTML =
        '<div class="kg-quiz__stats">' +
          stat(all.length, '题目总数') + stat(done, '已练题目') + stat(acc, '累计正确率') + stat(wrong.length, '错题本', wrong.length ? 'is-bad' : '') +
        '</div>' +
        '<div class="kg-quiz__modes">' +
          '<div class="kg-quiz__mode kg-glass">' +
            '<p class="kg-kicker">随机组卷</p><strong>从全部章节随机抽题</strong>' +
            '<div class="kg-quiz__row">' + [10, 20, 30].map(function (k) {
              return '<button class="kg-btn kg-btn--sm' + (k === 10 ? ' kg-btn--primary' : ' kg-btn--ghost') + '" type="button" data-qz-rand="' + k + '"' + (k > all.length ? ' disabled' : '') + '>' + k + ' 题</button>';
            }).join('') + '</div></div>' +
          '<div class="kg-quiz__mode kg-glass">' +
            '<p class="kg-kicker">错题本</p><strong>' + (wrong.length ? '还有 ' + wrong.length + ' 道题待巩固' : '暂无错题') + '</strong>' +
            '<div class="kg-quiz__row"><button class="kg-btn kg-btn--sm kg-btn--primary" type="button" data-qz-wrong' + (wrong.length ? '' : ' disabled') + '>练错题</button>' +
            (wrong.length ? '<button class="kg-btn kg-btn--sm kg-btn--ghost" type="button" data-qz-clear>清空</button>' : '') + '</div></div>' +
          '<div class="kg-quiz__mode kg-glass">' +
            '<p class="kg-kicker">查漏补缺</p><strong>' + (fresh.length ? fresh.length + ' 道题还没做过' : '全部题目都练过了') + '</strong>' +
            '<div class="kg-quiz__row"><button class="kg-btn kg-btn--sm kg-btn--primary" type="button" data-qz-fresh' + (fresh.length ? '' : ' disabled') + '>练新题</button>' +
            (done ? '<button class="kg-btn kg-btn--sm kg-btn--ghost" type="button" data-qz-reset>重置记录</button>' : '') + '</div></div>' +
        '</div>' +
        '<div class="kg-quiz__head"><h2 class="kg-h2">章节练习</h2>' +
          '<div class="kg-quiz__toggles">' +
            toggle('sq', '打乱题目顺序') + toggle('so', '打乱选项顺序') +
          '</div></div>' +
        '<div class="kg-quiz__chs">' + chHtml + '</div>' +
        '<p class="kg-quiz__hint">快捷键：<kbd>A</kbd>–<kbd>D</kbd> 或 <kbd>1</kbd>–<kbd>4</kbd> 选择，<kbd>Enter</kbd> 提交 / 下一题，<kbd>←</kbd> <kbd>→</kbd> 切换题目。</p>';

      function stat(v, label, cls) { return '<div class="kg-quiz__stat kg-glass ' + (cls || '') + '"><strong>' + v + '</strong><span>' + label + '</span></div>'; }
      function toggle(k, label) { return '<label class="kg-quiz__toggle"><input type="checkbox" data-qz-opt="' + k + '"' + (opts[k] ? ' checked' : '') + '><span>' + label + '</span></label>'; }

      views.setup._wrong = wrong;
      views.setup._fresh = fresh;
    }

    views.setup.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.hasAttribute('data-qz-ch')) {
        var c = chapters.filter(function (x) { return x.n === +b.getAttribute('data-qz-ch'); })[0];
        if (c) begin(c.qs, '第 ' + c.n + ' 章 · ' + c.title, c.n);
      } else if (b.hasAttribute('data-qz-rand')) {
        begin(shuffle(all).slice(0, +b.getAttribute('data-qz-rand')), '随机组卷', 0, true);
      } else if (b.hasAttribute('data-qz-wrong')) {
        begin(views.setup._wrong, '错题本', 0);
      } else if (b.hasAttribute('data-qz-fresh')) {
        begin(views.setup._fresh.slice(0, 20), '查漏补缺', 0);
      } else if (b.hasAttribute('data-qz-clear')) {
        if (!confirm('清空错题本？做题次数与正确率会保留。')) return;
        var r = rec();
        Object.keys(r).forEach(function (id) { if (r[id].last === 0) r[id].last = null; });
        KG.store.set('quiz', r); KG.emit('kg:quiz', {}); renderSetup(); KG.toast('错题本已清空');
      } else if (b.hasAttribute('data-qz-reset')) {
        if (!confirm('重置全部做题记录？此操作不可恢复。')) return;
        KG.store.set('quiz', {}); KG.emit('kg:quiz', {}); renderSetup(); KG.toast('做题记录已重置');
      }
    });
    views.setup.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-qz-opt');
      if (!k) return;
      opts[k] = e.target.checked;
      KG.store.set('quiz-opts', opts);
    });

    /* ---------------------------------------------------------------- run */
    var S = null;

    function begin(qs, title, ch, shuffled) {
      if (!qs.length) return;
      var list = shuffled || !opts.sq ? qs.slice() : shuffle(qs);
      S = {
        title: title, ch: ch, t0: Date.now(), i: 0, source: qs,
        items: list.map(function (q) {
          return { q: q, order: opts.so ? shuffle(range(q.o.length)) : range(q.o.length), pick: [], done: false, ok: false };
        })
      };
      setUrl(ch);
      renderRun();
      show('run');
    }

    function fmtStem(s) {
      return esc(s)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>');
    }
    function lettersOf(it, idx) {
      return idx.map(function (o) { return LETTERS[it.order.indexOf(o)]; }).sort().join('');
    }

    function renderRun() {
      var it = S.items[S.i], q = it.q, n = S.items.length;
      var right = 0, bad = 0;
      S.items.forEach(function (x) { if (x.done) { if (x.ok) right++; else bad++; } });
      var last = S.i === n - 1;

      var dots = S.items.map(function (x, i) {
        return '<button type="button" class="kg-quiz__dot' + (x.done ? (x.ok ? ' is-ok' : ' is-bad') : '') + (i === S.i ? ' is-current' : '') +
          '" data-qz-go="' + i + '" aria-label="第 ' + (i + 1) + ' 题"' + (i === S.i ? ' aria-current="step"' : '') + '></button>';
      }).join('');

      var options = it.order.map(function (o, k) {
        var cls = '';
        if (it.done) {
          if (q.ans.indexOf(o) > -1) cls = ' is-correct';
          else if (it.pick.indexOf(o) > -1) cls = ' is-wrong';
        } else if (it.pick.indexOf(o) > -1) cls = ' is-picked';
        return '<button type="button" class="kg-quiz__opt' + cls + '" data-qz-opt-i="' + o + '"' +
          (it.done ? ' disabled' : '') + ' aria-pressed="' + (it.pick.indexOf(o) > -1) + '">' +
          '<span class="kg-quiz__letter">' + LETTERS[k] + '</span><span>' + fmtStem(q.o[o]) + '</span></button>';
      }).join('');

      var explain = '';
      if (it.done) {
        explain = '<div class="kg-quiz__explain ' + (it.ok ? 'is-ok' : 'is-bad') + '" role="status">' +
          '<p class="kg-quiz__verdict"><strong>' + (it.ok ? '回答正确' : '回答错误') + '</strong>' +
          '<span>正确答案 ' + lettersOf(it, q.ans) + (it.ok ? '' : ' · 你的答案 ' + (lettersOf(it, it.pick) || '未作答')) + '</span></p>' +
          '<p>' + fmtStem(q.e.replace(/^解析[:：]\s*/, '')) + '</p>' +
          (q.ch.url ? '<a class="kg-textbtn" href="' + esc(q.ch.url) + '">回看第 ' + q.ch.n + ' 章笔记 →</a>' : '') +
          '</div>';
      }

      var canSubmit = q.multi && !it.done;
      views.run.innerHTML =
        '<div class="kg-quiz__runbar">' +
          '<button class="kg-btn kg-btn--ghost kg-btn--sm" type="button" data-qz-exit>← 返回</button>' +
          '<strong class="kg-quiz__title">' + esc(S.title) + '</strong>' +
          '<span class="kg-quiz__pos">' + (S.i + 1) + ' / ' + n + '</span>' +
          '<span class="kg-quiz__score"><b class="is-ok">✓ ' + right + '</b><b class="is-bad">✗ ' + bad + '</b></span>' +
        '</div>' +
        '<div class="kg-quiz__dots">' + dots + '</div>' +
        '<article class="kg-quiz__card kg-glass">' +
          '<div class="kg-quiz__meta">' +
            '<span class="kg-pill kg-pill--soft">第 ' + q.ch.n + ' 章 · ' + esc(q.ch.title) + '</span>' +
            '<span class="kg-pill' + (q.lv === 3 ? ' kg-pill--hot' : ' kg-pill--soft') + '">' + (LEVELS[q.lv] || '基础') + '</span>' +
            (q.multi ? '<span class="kg-pill kg-pill--key">多选</span>' : '') +
            (q.tags || []).slice(0, 3).map(function (t) { return '<span class="kg-chip">' + esc(t) + '</span>'; }).join('') +
          '</div>' +
          '<p class="kg-quiz__q">' + fmtStem(q.q) + '</p>' +
          '<div class="kg-quiz__opts" role="group" aria-label="选项">' + options + '</div>' +
          explain +
        '</article>' +
        '<div class="kg-quiz__nav">' +
          '<button class="kg-btn kg-btn--ghost" type="button" data-qz-prev' + (S.i ? '' : ' disabled') + '>上一题</button>' +
          (canSubmit ? '<button class="kg-btn kg-btn--primary" type="button" data-qz-submit' + (it.pick.length ? '' : ' disabled') + '>提交答案</button>' : '') +
          (last
            ? '<button class="kg-btn' + (canSubmit ? ' kg-btn--ghost' : ' kg-btn--primary') + '" type="button" data-qz-finish>交卷看结果</button>'
            : '<button class="kg-btn' + (canSubmit ? ' kg-btn--ghost' : ' kg-btn--primary') + '" type="button" data-qz-next>' + (it.done ? '下一题' : '跳过') + '</button>') +
        '</div>';
    }

    function choose(o) {
      var it = S.items[S.i];
      if (it.done) return;
      if (it.q.multi) {
        var k = it.pick.indexOf(o);
        if (k > -1) it.pick.splice(k, 1); else it.pick.push(o);
        renderRun();
      } else {
        it.pick = [o];
        submit();
      }
    }
    function submit() {
      var it = S.items[S.i];
      if (it.done || !it.pick.length) return;
      it.done = true;
      it.ok = sameSet(it.pick, it.q.ans);
      save(it.q, it.ok);
      renderRun();
      var ex = $('.kg-quiz__explain', views.run);
      if (ex && ex.getBoundingClientRect().bottom > window.innerHeight) ex.scrollIntoView({ behavior: KG.reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
    function go(i) {
      if (i < 0 || i >= S.items.length) return;
      S.i = i;
      renderRun();
    }
    function next() {
      if (S.i < S.items.length - 1) go(S.i + 1);
      else finish();
    }
    function finish() {
      S.t1 = Date.now();
      renderResult();
      show('result');
    }
    function exit() {
      var answered = S && S.items.some(function (x) { return x.done; });
      var pending = S && S.items.some(function (x) { return !x.done; });
      if (answered && pending && !confirm('退出本次练习？已作答的题目会保存到记录中。')) return;
      S = null;
      setUrl(0);
      renderSetup();
      show('setup');
    }

    views.run.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || b.disabled || !S) return;
      if (b.hasAttribute('data-qz-opt-i')) choose(+b.getAttribute('data-qz-opt-i'));
      else if (b.hasAttribute('data-qz-submit')) submit();
      else if (b.hasAttribute('data-qz-next')) next();
      else if (b.hasAttribute('data-qz-prev')) go(S.i - 1);
      else if (b.hasAttribute('data-qz-go')) go(+b.getAttribute('data-qz-go'));
      else if (b.hasAttribute('data-qz-finish')) finish();
      else if (b.hasAttribute('data-qz-exit')) exit();
    });

    document.addEventListener('keydown', function (e) {
      if (!S || views.run.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if ($('[data-kg-search]:not([hidden])')) return;
      var it = S.items[S.i], k = e.key;
      var idx = 'abcd'.indexOf(k.toLowerCase());
      if (idx < 0 && /^[1-4]$/.test(k)) idx = +k - 1;
      if (idx > -1 && idx < it.order.length) { e.preventDefault(); choose(it.order[idx]); }
      else if (k === 'Enter') {
        if (t && t.tagName === 'BUTTON' && t.closest('[data-qz-view="run"]') && !t.hasAttribute('data-qz-opt-i')) return;
        e.preventDefault();
        if (it.q.multi && !it.done && it.pick.length) submit(); else next();
      }
      else if (k === 'ArrowRight') { e.preventDefault(); if (S.i < S.items.length - 1) go(S.i + 1); }
      else if (k === 'ArrowLeft') { e.preventDefault(); go(S.i - 1); }
    });

    /* ------------------------------------------------------------- result */
    function renderResult() {
      var n = S.items.length, ok = 0, bad = [], skip = 0;
      S.items.forEach(function (x) { if (!x.done) skip++; else if (x.ok) ok++; else bad.push(x); });
      var answered = n - skip;
      var pct = answered ? Math.round(ok / answered * 100) : 0;
      var tone = !answered ? '' : pct >= 80 ? 'is-ok' : pct >= 60 ? 'is-mid' : 'is-bad';
      var msg = !answered ? '本次没有作答任何题目' : pct >= 80 ? '掌握扎实，可以换下一章' : pct >= 60 ? '基本过线，错题再巩固一遍' : '建议先回看笔记再练一次';

      var review = bad.concat(S.items.filter(function (x) { return !x.done; })).map(function (x) {
        var i = S.items.indexOf(x);
        return '<li><button type="button" data-qz-review="' + i + '"><span class="kg-quiz__rv-n">' + (i + 1) + '</span>' +
          '<span class="kg-quiz__rv-q">' + esc(x.q.q.replace(/\s+/g, ' ').slice(0, 72)) + (x.q.q.length > 72 ? '…' : '') + '</span>' +
          '<span class="kg-quiz__rv-a">' + (x.done ? '你选 ' + lettersOf(x, x.pick) + ' · 答案 ' + lettersOf(x, x.q.ans) : '未作答') + '</span></button></li>';
      }).join('');

      views.result.innerHTML =
        '<div class="kg-quiz__result kg-glass ' + tone + '">' +
          '<div class="kg-quiz__ring" style="--p:' + pct + '%"><strong>' + (answered ? pct + '%' : '—') + '</strong><span>正确率</span></div>' +
          '<div class="kg-quiz__summary">' +
            '<p class="kg-kicker">' + esc(S.title) + '</p>' +
            '<h2 class="kg-h2">' + msg + '</h2>' +
            '<ul class="kg-quiz__facts">' +
              '<li><b>' + ok + '</b> 答对</li><li><b>' + bad.length + '</b> 答错</li>' + (skip ? '<li><b>' + skip + '</b> 未答</li>' : '') +
              '<li><b>' + dur(S.t1 - S.t0) + '</b> 用时</li>' +
            '</ul>' +
            '<div class="kg-quiz__row">' +
              '<button class="kg-btn kg-btn--primary" type="button" data-qz-again>再练一次</button>' +
              (bad.length ? '<button class="kg-btn kg-btn--ghost" type="button" data-qz-redo>只练本次错题</button>' : '') +
              '<button class="kg-btn kg-btn--ghost" type="button" data-qz-home>返回题库</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        (review ? '<h3 class="kg-quiz__rv-h">需要回顾的题目</h3><ol class="kg-quiz__review">' + review + '</ol>' : '');
    }

    views.result.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !S) return;
      if (b.hasAttribute('data-qz-again')) begin(S.items.map(function (x) { return x.q; }), S.title, S.ch);
      else if (b.hasAttribute('data-qz-redo')) begin(S.items.filter(function (x) { return x.done && !x.ok; }).map(function (x) { return x.q; }), S.title + ' · 错题', S.ch);
      else if (b.hasAttribute('data-qz-home')) { S = null; setUrl(0); renderSetup(); show('setup'); }
      else if (b.hasAttribute('data-qz-review')) { go(+b.getAttribute('data-qz-review')); show('run'); }
    });

    window.addEventListener('storage', function (e) {
      if (e.key === 'kg:quiz' && !views.setup.hidden) renderSetup();
    });

    /* --------------------------------------------------------------- boot */
    renderSetup();
    var want = +new URLSearchParams(location.search).get('ch');
    var wc = want && chapters.filter(function (c) { return c.n === want; })[0];
    if (wc) begin(wc.qs, '第 ' + wc.n + ' 章 · ' + wc.title, wc.n);
    else show('setup');
  }

  if (window.KG && window.KG.ready) start();
  else document.addEventListener('kg:ready', start);
})();
