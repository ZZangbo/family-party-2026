/* ============================================================
   game: 🔤 성경 초성 퀴즈 — 7세도 아는 성경 단어부터 온 가족 문제까지
   · 문제가 열리자마자 큰 카테고리(인물·장소·사물·동물·사건·성경책)가 기본 힌트로 보인다
   · 설명 힌트 3개를 하나씩 더 열 수 있고, 힌트를 줘도 버저·입력·포커스가 유지된다
   진행 방식 두 가지
   · 🔔 스피드 버저 : 먼저 누른 1명이 도전 → TV에서 ⭕/❌ → 정답 시 지금 힌트 단계 점수
   · ⌨️ 선착순 입력 : 정답자 중 제출이 빠른 순으로 1등 100 · 2등 70 · 3등 50 · 나머지 30
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'chosung');
  const PTS = [100, 70, 50, 30];
  const ORDER_PTS = [100, 70, 50];
  const ORDER_REST = 30;

  function filtered(tier) {
    return window.CHOSUNG.filter(function (q) {
      if (tier === 'kid') return q.tier === 'kid';
      return true;
    });
  }

  function buzzPts(g) {
    const h = g.buzzHint != null ? g.buzzHint : g.hintStage;
    return PTS[Math.min(PTS.length - 1, h)];
  }
  function correctOrder(g) {
    return Object.keys(g.answers || {})
      .filter(function (pid) { return g.answers[pid].ok; })
      .map(function (pid) { return { pid: pid, at: g.answers[pid].correctAt || g.answers[pid].at || 0 }; })
      .sort(function (a, b) { return a.at - b.at || a.pid.localeCompare(b.pid); });
  }
  function orderPts(rank) {
    return rank >= 1 && rank <= 3 ? ORDER_PTS[rank - 1] : ORDER_REST;
  }
  function rankOf(g, pid) {
    const list = correctOrder(g);
    for (let i = 0; i < list.length; i++) if (list[i].pid === pid) return i + 1;
    return 0;
  }
  function ptsFor(g, pid) {
    if (g.mode === 'order') {
      const r = rankOf(g, pid);
      return r ? orderPts(r) : 0;
    }
    return g.winner && g.winner.pid === pid ? g.winner.pts : 0;
  }
  function isRight(g, pid) {
    if (g.mode === 'order') return rankOf(g, pid) > 0;
    return !!(g.winner && g.winner.pid === pid);
  }

  function newRound(H) {
    const g = H.g;
    g.round++;
    g.answers = {};
    g.hintStage = 0;
    g.stage = 'play';
    g.buzzPid = null;
    g.buzzHint = null;
    g.locked = {};
    g.wrongOrder = [];
    g.winner = null;
    g.applied = false;
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    if (!g.queue.length) {
      const list = filtered(g.tier);
      g.queue = U.shuffle(list.map(function (q) { return window.CHOSUNG.indexOf(q); }));
    }
    g.q = window.CHOSUNG[g.queue.shift()];
    H.lastSig = '';
    H.bump();
  }

  /* ---------------- 전원 아웃 → 기회 다시 열기 ---------------- */
  function allOutOf(H) {
    const g = H.g;
    const act = H.active();
    return act.length > 0 && act.every(function (p) { return !!(g.locked && g.locked[p.pid]); });
  }
  function reopenAll(H) {
    const g = H.g;
    g.locked = {};
    g.wrongOrder = [];
    g.buzzPid = null;
    g.buzzHint = null;
    U.sfx('pop');
    U.toast('🔄 기회를 다시 열었어요 — 전원 다시 도전!', 'ok', 2400);
    H.bump();
  }

  G.chosung = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        mode: 'buzz',
        round: 0,
        total: 8,
        tier: 'all',
        q: null,
        answers: {},
        hintStage: 0,
        queue: [],
        buzzPid: null,
        buzzHint: null,
        locked: {},
        wrongOrder: [],
        winner: null
      };
    },
    leave: function () {},

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'reveal' || g.stage === 'done';
      const rows = rev ? H.s.players.map(function (p) {
        const a = (g.answers || {})[p.pid];
        return {
          pid: p.pid, name: p.name, avatar: p.avatar, v: a ? a.v : '',
          ok: isRight(g, p.pid), pts: ptsFor(g, p.pid),
          rank: g.mode === 'order' ? rankOf(g, p.pid) : (g.winner && g.winner.pid === p.pid ? 1 : 0)
        };
      }) : null;
      if (rows) rows.sort(function (a, b) { return b.pts - a.pts || (a.rank || 99) - (b.rank || 99); });
      return {
        stage: g.stage,
        mode: g.mode || 'buzz',
        round: g.round,
        total: g.total,
        tier: g.tier,
        choseong: g.q ? g.q.c : '',
        category: g.q ? g.q.cat : '',
        hints: g.q ? g.q.h.slice(0, g.hintStage) : [],
        hintStage: g.hintStage,
        hintTotal: g.q ? g.q.h.length : 0,
        pts: buzzPts(g),
        subs: Object.keys(g.answers || {}),
        okPids: correctOrder(g).map(function (x) { return x.pid; }),
        correct: correctOrder(g).length,
        buzzPid: g.buzzPid || null,
        locked: Object.keys(g.locked || {}),
        winner: g.winner || null,
        allOut: allOutOf(H),
        revealed: rev,
        answer: rev && g.q ? g.q.a[0] : null,
        rows: rows
      };
    },

    mcSecret: function (H) {
      const g = H.g;
      const rows = Object.keys(g.answers || {}).map(function (pid) {
        const a = g.answers[pid];
        const p = H.player(pid) || {};
        return { pid: pid, name: p.name || '?', avatar: p.avatar || 'bear', v: a.v, ok: !!a.ok, hintStage: a.hintStage, at: a.at, correctAt: a.correctAt || 0 };
      }).sort(function (x, y) {
        return (x.ok ? 0 : 1) - (y.ok ? 0 : 1) || ((x.correctAt || 1e15) - (y.correctAt || 1e15)) || (x.at - y.at);
      });
      return {
        answer: g.q ? g.q.a[0] : null,
        answersAll: g.q ? g.q.a.slice() : [],
        category: g.q ? g.q.cat : '',
        hintsAll: g.q ? g.q.h.slice() : [],
        choseong: g.q ? g.q.c : '',
        answerRows: rows,
        wrong: (g.wrongOrder || []).slice(),
        allOut: allOutOf(H),
        applied: !!g.applied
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
      const g = H.g;
      const live = document.getElementById('cs-live');
      if (live) {
        const n = Object.keys(g.answers || {}).length;
        const total = H.active().length;
        if (g.mode === 'order') {
          live.innerHTML = '<span class="pill' + (n >= total && total ? ' ok' : '') + '">' + n + ' / ' + total + '명 제출</span>';
        } else {
          live.innerHTML = '<span class="pill">참가자 ' + total + '명</span>';
        }
      }
      const banner = document.getElementById('cs-buzz');
      if (banner) banner.innerHTML = buzzBanner(H);
      const rightBtn = document.querySelector('[data-ctl="right"]');
      if (rightBtn) {
        rightBtn.textContent = '⭕ 정답 (+' + buzzPts(g) + '점)';
        rightBtn.disabled = !g.buzzPid;
      }
      const wrongBtn = document.querySelector('[data-ctl="wrong"]');
      if (wrongBtn) wrongBtn.disabled = !g.buzzPid;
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
      if (g.mode === 'order') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
          '<button class="btn" data-ctl="hint">💡 힌트 한 개 더</button><span class="spacer"></span>' +
          '<button class="btn btn-forest btn-lg" data-ctl="reveal">정답 공개</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
        '<button class="btn" data-ctl="hint">💡 힌트 한 개 더</button><span class="spacer"></span>' +
        '<button class="btn btn-forest btn-lg" data-ctl="right"' + (g.buzzPid ? '' : ' disabled') + '>⭕ 정답 (+' + buzzPts(g) + '점)</button>' +
        '<button class="btn" data-ctl="wrong"' + (g.buzzPid ? '' : ' disabled') + '>❌ 오답 (다음 사람)</button>' +
        '<button class="btn btn-gold" data-ctl="reopen"' + ((g.wrongOrder || []).length ? '' : ' disabled') + '>🔄 전원 기회 다시 열기</button>' +
        '<button class="btn btn-ghost" data-ctl="reveal">정답 공개</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'mode') {
        g.mode = t.dataset.mode === 'order' ? 'order' : 'buzz';
        U.sfx('pop');
        H.bump();
        return;
      }
      if (act === 'begin') {
        const ds = (t && t.dataset) || {};
        if (ds.tier != null && ds.tier !== '') g.tier = ds.tier;
        else { const tier = document.querySelector('[data-ctl="csTier"]'); if (tier) g.tier = tier.value; }
        if (ds.total != null && ds.total !== '') g.total = Number(ds.total);
        else { const tot = document.querySelector('[data-ctl="csTotal"]'); if (tot) g.total = Number(tot.value); }
        newRound(H);
        return;
      }
      if (act === 'hint') {
        if (g.hintStage < g.q.h.length) { g.hintStage++; U.sfx('pop'); H.bump(); }
        return;
      }
      if (act === 'right') { judge(H, true); return; }
      if (act === 'wrong') { judge(H, false); return; }
      if (act === 'reopen') { reopenAll(H); return; }
      if (act === 'reveal') { g.stage = 'reveal'; H.bump(); U.sfx('ding'); return; }
      if (act === 'apply') {
        let n = 0;
        if (!g.applied) {
          H.s.players.forEach(function (p) {
            const pts = ptsFor(g, p.pid);
            if (pts) { H.addScore(p.pid, pts); n++; }
          });
        }
        g.applied = false;
        if (n) U.toast(n + '명 정답!', 'ok');
        newRound(H);
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (!H.player(pid)) return;
      if (msg.t === 'buzz' && g.stage === 'play' && g.mode !== 'order') {
        if (g.winner || g.buzzPid) return;
        if (g.locked && g.locked[pid]) return;
        g.buzzPid = pid;
        g.buzzHint = g.hintStage;
        U.sfx('buzz');
        H.bump();
        return;
      }
      if (msg.t === 'ans' && g.stage === 'play' && g.mode === 'order') {
        const v = String(msg.v || '').trim().slice(0, 30);
        if (!v) return;
        const prev = g.answers[pid];
        if (prev && prev.ok) return;      // 이미 정답 — 등수는 처음 맞힌 순간으로
        const ok = U.match(v, g.q.a);
        g.answers[pid] = {
          v: v,
          hintStage: g.hintStage,
          at: Date.now(),
          ok: ok,
          correctAt: ok ? Date.now() : null
        };
        if (ok) U.sfx('correct'); else U.sfx('tick');
        H.bumpOnly();
      }
    }
  };

  function judge(H, right) {
    const g = H.g;
    const pid = g.buzzPid;
    if (!pid) { U.toast('아직 버저를 누른 사람이 없어요', 'warn'); return; }
    if (right) {
      const pts = buzzPts(g);
      g.winner = { pid: pid, pts: pts };
      g.applied = true;          // 점수는 이미 줬다 — '점수 적용'에서 또 주지 않는다
      H.addScore(pid, pts);
      g.stage = 'reveal';
      H.lastSig = '';
      U.sfx('correct');
      const p = H.player(pid);
      if (p) U.toast(p.name + ' 정답! +' + pts + '점', 'ok', 2400);
      H.bump();
      return;
    }
    g.locked[pid] = true;
    g.wrongOrder = (g.wrongOrder || []).concat([pid]);
    g.buzzPid = null;
    g.buzzHint = null;
    const p = H.player(pid);
    U.sfx('wrong');
    if (p) U.toast(p.name + ' 오답! 다음 사람 도전~', 'warn', 2200);
    H.bump();
  }

  function buzzBanner(H) {
    const g = H.g;
    if (g.winner) {
      const p = H.player(g.winner.pid);
      const a = U.avatar(p && p.avatar);
      return '<div class="buzz-live won"><span class="bz-emoji">' + a.emoji + '</span>' +
        '<span class="bz-name">' + U.esc(p ? p.name : '') + ' 정답!</span>' +
        '<span class="bz-pts">+' + g.winner.pts + '점</span></div>';
    }
    if (g.buzzPid) {
      const p = H.player(g.buzzPid);
      const a = U.avatar(p && p.avatar);
      return '<div class="buzz-live"><span class="bz-emoji">🔔</span>' +
        '<span class="bz-avatar">' + a.emoji + '</span>' +
        '<span class="bz-name">' + U.esc(p ? p.name : '') + ' 도전!</span></div>';
    }
    const n = (g.wrongOrder || []).length;
    if (n && allOutOf(H)) {
      return '<div class="buzz-wait allout">😅 <b>전원 오답!</b>' +
        '<div class="allout-sub">🔄 <b>기회 다시 열기</b> 로 전원 재도전, 또는 <b>정답 공개</b></div>' +
        '<div class="allout-btns">' +
        '<button class="btn btn-gold btn-lg" data-ctl="reopen">🔄 기회 다시 열기</button>' +
        '<button class="btn btn-ghost btn-lg" data-ctl="reveal">⏭ 정답 공개</button></div></div>';
    }
    return '<div class="buzz-wait">🔔 폰의 버저를 누르세요' +
      (n ? '<div class="tv-sub">' + n + '명은 이번 문제에서 아웃</div>' : '') + '</div>';
  }

  function modeTabs(g) {
    const buzz = g.mode !== 'order';
    return '<div class="mode-field"><label>진행 방식</label><div class="mode-pick">' +
      '<button class="mode-opt' + (buzz ? ' sel' : '') + '" data-ctl="mode" data-mode="buzz">🔔 스피드 버저</button>' +
      '<button class="mode-opt' + (!buzz ? ' sel' : '') + '" data-ctl="mode" data-mode="order">⌨️ 선착순 입력</button>' +
      '</div></div>';
  }

  function tvSetup(H, el) {
    const g = H.g;
    el.innerHTML =
      '<div class="tv-title">🔤 초성·연상 퀴즈</div>' +
      '<div class="tv-sub">초성만 보고 정답을 맞혀요. 문제를 열면 <b>큰 카테고리</b>(인물·장소·사물·동물·사건·성경책)가 먼저 보이고, 막히면 설명 힌트를 하나씩!<br>' +
      '버저는 힌트를 적게 들을수록 높은 점수 (<b>힌트 0개 100점</b> → 3개 30점)</div>' +
      modeTabs(g) +
      '<div class="setup-grid" style="margin-top:6px">' +
      '<div class="setup-field"><label>단어</label><select class="select" data-ctl="csTier">' +
      '<option value="all">성경 전체</option><option value="kid">7세도 아는 쉬운 것만</option></select></div>' +
      '<div class="setup-field"><label>문제 수</label><select class="select" data-ctl="csTotal">' +
      [5, 8, 10, 12].map(n => '<option value="' + n + '"' + (n === 8 ? ' selected' : '') + '>' + n + '문제</option>').join('') +
      '</select></div></div>' +
      '<div class="tv-sub" style="font-size:var(--t-small)">' +
      (g.mode === 'order'
        ? '정답을 낸 사람 중 <b>빠른 순서</b>로 1등 100 · 2등 70 · 3등 50 · 나머지 30점'
        : '가장 먼저 버저를 누른 한 명이 도전해요') +
      '<br>성경에 나오는 인물·장소·사물·동물·사건·성경책 ' + (window.CHOSUNG || []).length + '문제! 카테고리가 첫 힌트예요</div>';
  }

  function tvPlay(H, el) {
    const g = H.g;
    /* 첫 힌트 = 큰 카테고리 (문제 출제 직후부터 항상 표시) */
    const catCard = '<div class="ans-card ok" style="cursor:default;border-color:rgba(201,162,39,.8)">' +
      '<div class="mark">📂</div>' +
      '<div class="val" style="font-size:var(--t-body)"><b>' + U.esc(g.q.cat) + '</b> · 큰 카테고리</div></div>';
    const hints = g.q.h.map(function (h, i) {
      return '<div class="ans-card ' + (i < g.hintStage ? 'ok' : 'no') + '" style="cursor:default">' +
        '<div class="mark">' + (i < g.hintStage ? '💡' : '❓') + '</div>' +
        '<div class="val" style="font-size:var(--t-body)">' + (i < g.hintStage ? U.esc(h) : '힌트 ' + (i + 1)) + '</div></div>';
    }).join('');
    el.innerHTML =
      '<div class="row" style="gap:10px;justify-content:center">' +
      '<span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span class="pill big-pill">힌트 ' + g.hintStage + ' / ' + g.q.h.length + '</span>' +
      '<span class="pill big-pill">' + (g.mode === 'order' ? '⌨️ 선착순 입력' : '🔔 스피드 버저') + '</span></div>' +
      '<div class="tv-sub" style="margin:0;font-size:var(--t-sub);color:var(--ink-soft)">📂 카테고리 <b style="color:var(--burgundy)">' + U.esc(g.q.cat) + '</b></div>' +
      '<div class="tv-huge" style="letter-spacing:.12em;font-size:clamp(56px,9vmin,150px);color:var(--burgundy)">' +
      U.esc(g.q.c) + '</div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:10px;max-width:1200px">' + catCard + hints + '</div>' +
      '<div id="cs-buzz"></div>' +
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
        const rank = g.mode === 'order' ? rankOf(g, p.pid) : (g.winner && g.winner.pid === p.pid ? 1 : 0);
        const badge = g.mode === 'order'
          ? (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '')
          : (rank === 1 ? '🔔' : '');
        const badgeText = g.mode === 'order' ? rank + '등' : '정답';
        const label = a && a.v ? U.esc(a.v)
          : (g.mode === 'order' ? '<span class="muted">(제출 없음)</span>'
            : (pts ? '<span class="muted">버저로 정답</span>' : '<span class="muted">—</span>'));
        return '<div class="ans-card ' + (pts > 0 ? 'ok' : 'no') + '">' +
          '<span style="font-size:20px">' + av.emoji + '</span>' +
          '<div style="flex:1"><div class="who">' + U.esc(p.name) + '</div>' +
          '<div class="val">' + label + '</div></div>' +
          (badge ? '<div class="rank-badge">' + badge + '<span>' + badgeText + '</span></div>' : '') +
          '<div class="mark">' + (pts ? '✅' : ((a && a.v) ? '❌' : '·')) + '</div>' +
          '<div class="edithint">' + (pts ? '+' + pts : '') + '</div></div>';
      }).join('');
    const winP = g.winner ? H.player(g.winner.pid) : null;
    const firstOrder = g.mode === 'order' ? correctOrder(g)[0] : null;
    const firstP = firstOrder ? H.player(firstOrder.pid) : null;
    el.innerHTML =
      '<div class="small" style="letter-spacing:.3em;color:var(--ink-soft);font-weight:800">정답</div>' +
      '<div class="tv-answer">' + U.esc(g.q.a[0]) + '</div>' +
      '<div class="tv-sub">📂 ' + U.esc(g.q.cat) + ' · ' + U.esc(g.q.c) + ' · ' + U.esc(g.q.h[0]) + '</div>' +
      (winP ? '<div class="tv-sub" style="margin-top:.2em">🔔 ' + U.esc(winP.name) + ' +' + g.winner.pts + '점 · 힌트 ' + g.hintStage + '개</div>' : '') +
      (firstP ? '<div class="tv-sub" style="margin-top:.2em">🥇 ' + U.esc(firstP.name) + ' +' + ptsFor(g, firstP.pid) + '점</div>' : '') +
      '<div class="ans-grid">' + cards + '</div>';
  }
})();
