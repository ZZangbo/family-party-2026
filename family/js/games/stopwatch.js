/* ============================================================
   game: ⏱️ 인간 스톱워치 (10.00초 맞추기)
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'stopwatch');
  const TARGET = 10000;
  const PTS = [100, 80, 60, 40, 20];

  function fmt(s) { return (s / 1000).toFixed(2); }

  function ranked(H) {
    const g = H.g;
    return Object.keys(g.taps || {})
      .map(function (pid) { return { pid: pid, ms: g.taps[pid] }; })
      .sort(function (a, b) { return Math.abs(a.ms - TARGET) - Math.abs(b.ms - TARGET); });
  }
  function ptsFor(H, pid) {
    const list = ranked(H);
    const i = list.findIndex(function (r) { return r.pid === pid; });
    if (i < 0) return 0;
    return PTS[Math.min(PTS.length - 1, i)];
  }

  G.stopwatch = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        round: 0,
        total: 3,
        count: 3,
        startAt: 0,
        taps: {},
        resultAt: 0
      };
    },
    leave: function () { H.clearTimer(); },

    restore: function (H) {
      const g = H.g;
      if (g && (g.stage === 'count' || g.stage === 'run')) g.stage = 'result';
    },

    pub: function (H) {
      const g = H.g;
      return {
        stage: g.stage,
        round: g.round,
        total: g.total,
        startAt: g.startAt,
        count: g.count,
        subs: Object.keys(g.taps || {}),
        revealed: g.stage === 'result' || g.stage === 'done',
        rows: (g.stage === 'result' || g.stage === 'done') ? ranked(H).map(function (r) {
          const p = H.player(r.pid) || { name: '?', avatar: 'bear' };
          return { pid: r.pid, name: p.name, avatar: p.avatar, ms: r.ms, pts: ptsFor(H, r.pid) };
        }) : null
      };
    },

    mcSecret: function (H) {
      const g = H.g;
      return {
        ranked: ranked(H).map(function (r) {
          const p = H.player(r.pid) || {};
          return { pid: r.pid, name: p.name || '?', avatar: p.avatar || 'bear', ms: r.ms, pts: ptsFor(H, r.pid) };
        }),
        taps: Object.assign({}, g.taps || {})
      };
    },

    tv: function (H, el) {
      const g = H.g;
      if (g.stage === 'setup') return tvSetup(H, el);
      if (g.stage === 'result' || g.stage === 'done') return tvResult(H, el);
      if (g.stage === 'count') {
        el.innerHTML = '<div class="tv-sub">눈을 감아요…</div>' +
          '<div class="timer-big" id="sw-count">' + g.count + '</div>' +
          '<div class="tv-sub">3초 뒤에 아무 신호 없이 사라져요. 그때부터 세기 시작!</div>';
        return;
      }
      if (g.stage === 'run') {
        el.innerHTML = '<div class="tv-title">지금부터 10초를 세어보세요!</div>' +
          '<div class="stat-row" style="margin:10px 0"><div class="stat"><div class="k">목표</div><div class="v">10.00</div></div></div>' +
          '<div style="font-size:clamp(50px,10vw,140px);animation:beat 1.4s infinite">🤫</div>' +
          '<div class="tv-sub">폰에서 <b>멈춤</b>을 누르면 기록돼요. 시간은 TV에 안 보여요!</div>' +
          '<div class="stat-row" id="sw-live"></div>';
        G.stopwatch.refresh(H);
        return;
      }
      el.innerHTML = '<div class="tv-huge">⏱️</div><div class="tv-title">인간 스톱워치</div>' +
        '<div class="tv-sub">모두 눈을 감고 10.00초를 세어요. 가장 가까운 사람이 이겨요!</div>' +
        '<div class="small muted">시작 버튼을 누르면 3초 카운트다운 후 사라집니다.</div>' +
        startBtn();
    },

    refresh: function (H) {
      const live = document.getElementById('sw-live');
      if (live) {
        const n = Object.keys(H.g.taps || {}).length;
        const total = H.active().length;
        live.innerHTML = '<span class="pill' + (n >= total && total ? ' ok' : '') + '">' + n + ' / ' + total + '명 멈춤</span>';
      }
    },

    controls: function (H, bar) {
      const g = H.g;
      if (g.stage === 'setup') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="begin">게임 시작</button>';
        return;
      }
      if (g.stage === 'done') {
        bar.innerHTML = '<button class="btn btn-gold btn-lg" data-act="go-home">점수판 · 홈으로</button>';
        return;
      }
      if (g.stage === 'result') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="apply">점수 적용 → 다음 판</button>';
        return;
      }
      if (g.stage === 'count' || g.stage === 'run') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-forest btn-lg" data-ctl="finish">결과 보기</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
        startBtn();
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'begin') {
        const ds = (t && t.dataset) || {};
        if (ds.total != null && ds.total !== '') g.total = Number(ds.total);
        else { const tot = document.querySelector('[data-ctl="swTotal"]'); if (tot) g.total = Number(tot.value); }
        g.round = 0;
        nextRound(H);
        return;
      }
      if (act === 'startNow') { nextRound(H); return; }
      if (act === 'finish') { showResult(H); return; }
      if (act === 'apply') {
        ranked(H).forEach(function (r) {
          const p = ptsFor(H, r.pid);
          if (p) H.addScore(r.pid, p);
        });
        U.toast('점수를 줬어요', 'ok');
        nextRound(H);
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (msg.t === 'tap' && g.stage === 'run') {
        let ms = Number(msg.el);
        if (!isFinite(ms) || ms < 200 || ms > 120000) ms = Date.now() - g.startAt;
        if (!g.taps[pid]) { g.taps[pid] = ms; U.sfx('pop'); }
        H.bumpOnly();
      }
    }
  };

  function startBtn() {
    return '<button class="btn btn-primary btn-xl" data-ctl="startNow">▶ 시작하기</button>';
  }

  function nextRound(H) {
    const g = H.g;
    H.clearTimer();
    g.round++;
    if (g.round > g.total) { g.stage = 'done'; H.bump(); U.toast('모든 판을 마쳤어요'); return; }
    g.taps = {};
    g.stage = 'count';
    g.count = 3;
    g.startAt = 0;
    H.lastSig = '';
    H.bump();
    U.sfx('tick');
    let n = 3;
    H.setTimer(function () {
      n--;
      if (n <= 0) {
        H.clearTimer();
        g.stage = 'run';
        g.startAt = Date.now();
        H.lastSig = '';
        H.bump();
        U.sfx('ding');
        return;
      }
      g.count = n;
      U.sfx('tick');
      refreshCount();
      H.bumpOnly();
    }, 1000);
  }

  function refreshCount() {
    const el = document.getElementById('sw-count');
    if (el) el.textContent = H.g.count;
  }
  G.stopwatch.refreshCount = refreshCount;

  function showResult(H) {
    H.clearTimer();
    H.g.stage = 'result';
    U.sfx('win');
    H.bump();
  }

  function tvSetup(H, el) {
    el.innerHTML =
      '<div class="tv-title">⏱️ 인간 스톱워치</div>' +
      '<div class="tv-sub">모두 눈을 감고 마음속으로 <b>10.00초</b>를 세요.<br>' +
      'TV의 시작 신호가 사라진 순간부터 세고, 정확히 10초라고 느껴질 때 폰을 눌러요.</div>' +
      '<div class="setup-grid" style="margin-top:8px"><div class="setup-field"><label>판 수</label>' +
      '<select class="select" data-ctl="swTotal">' +
      [1, 2, 3, 5].map(n => '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>' + n + '판</option>').join('') +
      '</select></div></div>' +
      '<div class="small muted" style="margin-top:10px">가장 가까운 사람 100점 · 2등 80점 · 3등 60점 · 그다음 40점 · 참가 20점 (아이들도 점수를 받아요)</div>';
  }

  function tvResult(H, el) {
    const list = ranked(H);
    const maxErr = Math.max(1, ...list.map(r => Math.abs(r.ms - TARGET)));
    const rows = list.map(function (r) {
      const p = H.player(r.pid) || { name: '?', avatar: 'bear' };
      const a = U.avatar(p.avatar);
      const err = Math.abs(r.ms - TARGET);
      const i = list.indexOf(r);
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '';
      return '<div class="lb-row' + (i === 0 ? ' top1' : '') + '" style="grid-template-columns:36px 26px 1fr 120px auto">' +
        '<div class="rank">' + (medal || (i + 1)) + '</div>' +
        '<div style="font-size:18px;text-align:center">' + a.emoji + '</div>' +
        '<div class="nm">' + U.esc(p.name) + '</div>' +
        '<div class="sc" style="min-width:74px">' + fmt(r.ms) + '초</div>' +
        '<div class="tiny muted">' + (err < 10 ? '완벽!' : (r.ms < TARGET ? '-' : '+') + (err / 1000).toFixed(2)) +
        ' · <b style="color:var(--burgundy)">+' + ptsFor(H, r.pid) + '</b></div></div>';
    }).join('');
    el.innerHTML = '<div class="tv-title">10.00초에 가장 가까운 사람은?</div>' +
      '<div class="lb" style="width:min(760px,100%);margin-top:8px">' + (rows || '<div class="lb-empty">기록이 없어요</div>') + '</div>';
  }
})();
