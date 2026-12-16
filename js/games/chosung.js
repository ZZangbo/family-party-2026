/* ============================================================
   game: 🔤 초성·연상 퀴즈
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'chosung');
  const PTS = [100, 70, 50, 30];

  function filtered(tier) {
    return window.CHOSUNG.filter(function (q) {
      if (tier === 'all') return true;
      if (tier === 'kid') return q.tier === 'kid';
      if (tier === 'adult') return q.tier === 'adult' || q.tier === 'all';
      return true;
    });
  }

  function newRound(H) {
    const g = H.g;
    g.round++;
    g.answers = {};
    g.hintStage = 0;
    g.stage = 'play';
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    if (!g.queue.length) {
      const list = filtered(g.tier);
      g.queue = U.shuffle(list.map(function (q) { return window.CHOSUNG.indexOf(q); }));
    }
    g.q = window.CHOSUNG[g.queue.shift()];
    H.lastSig = '';
    H.bump();
  }

  function ptsFor(g, pid) {
    const a = (g.answers || {})[pid];
    if (!a) return 0;
    return U.match(a.v, g.q.a) ? PTS[Math.min(3, a.hintStage)] : 0;
  }
  function isRight(g, pid) {
    const a = (g.answers || {})[pid];
    return !!(a && U.match(a.v, g.q.a));
  }

  G.chosung = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        round: 0,
        total: 8,
        tier: 'all',
        q: null,
        answers: {},
        hintStage: 0,
        queue: []
      };
    },
    leave: function () {},

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'reveal' || g.stage === 'done';
      return {
        stage: g.stage,
        round: g.round,
        total: g.total,
        tier: g.tier,
        choseong: g.q ? g.q.c : '',
        hints: g.q ? g.q.h.slice(0, g.hintStage) : [],
        hintStage: g.hintStage,
        hintTotal: g.q ? g.q.h.length : 0,
        subs: Object.keys(g.answers || {}),
        revealed: rev,
        answer: rev && g.q ? g.q.a[0] : null,
        rows: rev ? H.s.players.map(function (p) {
          const a = (g.answers || {})[p.pid];
          return {
            pid: p.pid, name: p.name, avatar: p.avatar, v: a ? a.v : '',
            ok: isRight(g, p.pid), pts: ptsFor(g, p.pid)
          };
        }) : null
      };
    },

    tv: function (H, el) {
      const g = H.g;
      if (g.stage === 'setup') return tvSetup(H, el);
      if (g.stage === 'done') {
        el.innerHTML = '<div class="tv-huge">🔤</div><div class="tv-title">초성 퀴즈 끝!</div>' +
          '<div class="tv-sub">점수는 홈 점수판에 모두 쌓였어요.</div>';
        return;
      }
      if (g.stage === 'reveal') return tvReveal(H, el);
      return tvPlay(H, el);
    },

    refresh: function (H) {
      const live = document.getElementById('cs-live');
      if (live) {
        const n = Object.keys(H.g.answers || {}).length;
        const total = H.active().length;
        live.innerHTML = '<span class="pill' + (n >= total && total ? ' ok' : '') + '">' + n + ' / ' + total + '명 제출</span>';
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
      if (g.stage === 'reveal') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="apply">점수 적용 → 다음 문제</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
        '<button class="btn btn-lg" data-ctl="hint">💡 힌트 한 개 더</button><span class="spacer"></span>' +
        '<button class="btn btn-forest btn-lg" data-ctl="reveal">정답 공개</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'begin') {
        const tier = document.querySelector('[data-ctl="csTier"]');
        if (tier) g.tier = tier.value;
        const tot = document.querySelector('[data-ctl="csTotal"]');
        if (tot) g.total = Number(tot.value);
        newRound(H);
        return;
      }
      if (act === 'hint') {
        if (g.hintStage < g.q.h.length) { g.hintStage++; U.sfx('pop'); H.bump(); }
        return;
      }
      if (act === 'reveal') { g.stage = 'reveal'; H.bump(); U.sfx('ding'); return; }
      if (act === 'apply') {
        let n = 0;
        Object.keys(g.answers || {}).forEach(function (pid) {
          const p = ptsFor(g, pid);
          if (p) { H.addScore(pid, p); n++; }
        });
        if (n) U.toast(n + '명 정답!', 'ok');
        newRound(H);
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (msg.t === 'ans' && g.stage === 'play') {
        const v = String(msg.v || '').trim().slice(0, 30);
        if (!v) return;
        g.answers[pid] = { v: v, hintStage: g.hintStage };
        if (U.match(v, g.q.a)) U.sfx('correct'); else U.sfx('tick');
        H.bumpOnly();
      }
    }
  };

  function tvSetup(H, el) {
    el.innerHTML =
      '<div class="tv-title">🔤 초성·연상 퀴즈</div>' +
      '<div class="tv-sub">초성만 보고 정답을 맞혀요. 막히면 힌트를 하나씩!<br>' +
      '힌트를 적게 들을수록 높은 점수 (<b>힌트 0개 100점</b> → 3개 30점)</div>' +
      '<div class="setup-grid" style="margin-top:6px">' +
      '<div class="setup-field"><label>난이도</label><select class="select" data-ctl="csTier">' +
      '<option value="all">전체 섞어서</option><option value="kid">아이들 위주</option><option value="adult">어른 위주</option></select></div>' +
      '<div class="setup-field"><label>문제 수</label><select class="select" data-ctl="csTotal">' +
      [5, 8, 10, 12].map(n => '<option value="' + n + '"' + (n === 8 ? ' selected' : '') + '>' + n + '문제</option>').join('') +
      '</select></div></div>';
  }

  function tvPlay(H, el) {
    const g = H.g;
    const hints = g.q.h.map(function (h, i) {
      return '<div class="ans-card ' + (i < g.hintStage ? 'ok' : 'no') + '" style="cursor:default">' +
        '<div class="mark">' + (i < g.hintStage ? '💡' : '❓') + '</div>' +
        '<div class="val" style="font-size:17px">' + (i < g.hintStage ? U.esc(h) : '힌트 ' + (i + 1)) + '</div></div>';
    }).join('');
    el.innerHTML =
      '<div class="row" style="gap:10px;justify-content:center">' +
      '<span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span class="pill">힌트 ' + g.hintStage + ' / ' + g.q.h.length + '</span></div>' +
      '<div class="tv-huge" style="letter-spacing:.12em;font-size:clamp(56px,9vw,150px);color:var(--burgundy)">' +
      U.esc(g.q.c) + '</div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:10px;max-width:1000px">' + hints + '</div>' +
      '<div class="stat-row" id="cs-live"></div>';
    G.chosung.refresh(H);
  }

  function tvReveal(H, el) {
    const g = H.g;
    const cards = H.s.players.slice().sort(function (a, b) { return ptsFor(g, b.pid) - ptsFor(g, a.pid); })
      .map(function (p) {
        const a = (g.answers || {})[p.pid];
        const pts = ptsFor(g, p.pid);
        const av = U.avatar(p.avatar);
        return '<div class="ans-card ' + (pts > 0 ? 'ok' : 'no') + '">' +
          '<span style="font-size:20px">' + av.emoji + '</span>' +
          '<div style="flex:1"><div class="who">' + U.esc(p.name) + '</div>' +
          '<div class="val">' + (a ? U.esc(a.v) : '<span class="muted">(제출 없음)</span>') + '</div></div>' +
          '<div class="mark">' + (pts ? '✅' : (a ? '❌' : '·')) + '</div>' +
          '<div class="edithint">' + (pts ? '+' + pts : '') + '</div></div>';
      }).join('');
    el.innerHTML =
      '<div class="small" style="letter-spacing:.3em;color:var(--ink-soft);font-weight:800">정답</div>' +
      '<div class="tv-answer">' + U.esc(g.q.a[0]) + '</div>' +
      '<div class="tv-sub">' + U.esc(g.q.c) + ' · ' + U.esc(g.q.h[0]) + '</div>' +
      '<div class="ans-grid">' + cards + '</div>';
  }
})();
