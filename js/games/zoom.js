/* ============================================================
   game: 🔍 초근접 사진 줌아웃 퀴즈 — 5%에서 시작
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'zoom');

  const STEPS = [
    { pct: 5, k: 2000 },
    { pct: 15, k: 667 },
    { pct: 35, k: 286 },
    { pct: 60, k: 167 },
    { pct: 100, k: 100 }
  ];
  const PTS = [100, 85, 65, 45, 25];

  function answeredCount(g) { return Object.keys(g.answers || {}).length; }
  function correctCount(g) {
    return Object.keys(g.answers || {}).filter(function (pid) { return g.answers[pid].okAt != null; }).length;
  }
  function check(g, v) {
    const list = (g.puzzle && g.puzzle.answers) || [];
    return U.match(v, list);
  }
  function ptsFor(g, pid) {
    const a = (g.answers || {})[pid];
    if (!a || a.okAt == null) return 0;
    return PTS[Math.min(PTS.length - 1, a.okAt)];
  }

  function newRound(H) {
    const g = H.g;
    g.round++;
    g.answers = {};
    g.step = 0;
    g.revealed = false;
    g.stage = 'play';
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    if (g.pending) {
      const p = g.pending;
      g.pending = null;
      g.used.push(p.id);
      g.puzzle = { id: p.id, name: p.name, answers: p.answers, src: p.src, focus: p.focus };
    } else {
      const pool = window.ZOOM_PUZZLES.filter(function (p) { return g.used.indexOf(p.id) < 0; });
      if (!pool.length) { g.stage = 'done'; H.bump(); return; }
      const p = U.pick(pool);
      g.used.push(p.id);
      g.puzzle = { id: p.id, name: p.name, answers: p.answers, src: p.src, focus: p.focus };
    }
    H.lastSig = '';
    H.bump();
  }

  function nextStep(H) {
    const g = H.g;
    if (g.step >= STEPS.length - 1) return;
    g.step++;
    U.sfx('pop');
    H.bump();
  }

  G.zoom = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        round: 0,
        total: 6,
        step: 0,
        puzzle: null,
        photoAnswer: '',
        answers: {},
        used: [],
        revealed: false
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
        step: g.step,
        pct: STEPS[Math.min(g.step, STEPS.length - 1)].pct,
        subs: Object.keys(g.answers || {}),
        correct: correctCount(g),
        revealed: rev,
        name: rev && g.puzzle ? g.puzzle.name : null,
        rows: rev ? H.s.players.map(function (p) {
          const a = (g.answers || {})[p.pid];
          return {
            pid: p.pid, name: p.name, avatar: p.avatar,
            v: a ? a.v : '', pts: ptsFor(g, p.pid), ok: !!(a && a.okAt != null)
          };
        }) : null
      };
    },

    tv: function (H, el) {
      const g = H.g;
      if (g.stage === 'setup' || g.stage === 'photoSetup') return tvSetup(H, el);
      if (g.stage === 'done') {
        el.innerHTML = '<div class="tv-huge">🖼️</div><div class="tv-title">초근접 사진 퀴즈 끝!</div>' +
          '<div class="tv-sub">점수는 점수판에 쌓였어요.</div>';
        return;
      }
      if (g.stage === 'reveal') return tvReveal(H, el);
      return tvPlay(H, el);
    },

    refresh: function (H) {
      const g = H.g;
      const live = document.getElementById('zoom-live');
      if (live) {
        const n = answeredCount(g), c = correctCount(g);
        live.innerHTML = '<span class="pill big-pill">답한 사람 ' + n + '</span>' +
          (c ? '<span class="pill ok big-pill">정답자 ' + c + '명!</span>' : '<span class="pill big-pill">아직 정답 없음</span>');
      }
    },

    controls: function (H, bar) {
      const g = H.g;
      if (g.stage === 'photoSetup') {
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-xl" data-ctl="startPhoto">이 사진으로 시작</button>';
        return;
      }
      if (g.stage === 'setup') {
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button>' +
          '<button class="btn btn-lg" data-ctl="photo">사진 올리기</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-xl" data-ctl="startMix">그림 퀴즈로 시작</button>';
        return;
      }
      if (g.stage === 'done') {
        bar.innerHTML = '<button class="btn btn-gold btn-xl" data-act="go-home">점수판으로</button>';
        return;
      }
      if (g.stage === 'reveal') {
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-xl" data-ctl="apply">점수 적용 → 다음 사진</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
        '<button class="btn btn-lg" data-ctl="step"' + (g.step >= STEPS.length - 1 ? ' disabled' : '') + '>조금 더 넓게 →</button>' +
        '<button class="btn btn-forest btn-xl" data-ctl="reveal">정답 공개</button>';
    },

    ctl: function (H, act, t, ev) {
      const g = H.g;
      if (act === 'startMix') {
        g.round = 0;
        g.used = [];
        newRound(H);
        return;
      }
      if (act === 'step') { nextStep(H); return; }
      if (act === 'reveal') { g.stage = 'reveal'; H.bump(); U.sfx('ding'); return; }
      if (act === 'apply') {
        let n = 0;
        Object.keys(g.answers || {}).forEach(function (pid) {
          const p = ptsFor(g, pid);
          if (p) { H.addScore(pid, p); n++; }
        });
        if (n) U.toast(n + '명에게 점수를 줬어요', 'ok');
        if (g.mode === 'photo') { g.stage = 'setup'; g.puzzle = null; H.bump(); return; }
        newRound(H);
        return;
      }
      if (act === 'photo') { pickPhoto(H); return; }
      if (act === 'focus') {
        if (!g.puzzle || !ev) return;
        const box = t.getBoundingClientRect();
        g.puzzle.focus = [
          Math.min(97, Math.max(3, Math.round((ev.clientX - box.left) / box.width * 100))),
          Math.min(97, Math.max(3, Math.round((ev.clientY - box.top) / box.height * 100)))
        ];
        H.bump();
        return;
      }
      if (act === 'startPhoto') {
        const ans = (document.querySelector('[data-ctl="photoAnswer"]') || {}).value || '';
        if (!g.puzzle) return;
        g.puzzle.answers = ans.split(/[,/]/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (!g.puzzle.answers.length) { U.toast('정답을 입력해 주세요'); return; }
        g.puzzle.name = g.puzzle.answers[0];
        g.mode = 'photo';
        g.total = 1; g.round = 0;
        newRound(H);
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (msg.t === 'ans' && g.stage === 'play') {
        const v = String(msg.v || '').trim().slice(0, 50);
        if (!v) return;
        const prev = g.answers[pid];
        const ok = check(g, v);
        g.answers[pid] = {
          v: v,
          step: g.step,
          okAt: prev && prev.okAt != null ? prev.okAt : (ok ? g.step : null)
        };
        if (ok) U.sfx('correct'); else U.sfx('tick');
        H.bumpOnly();
      }
    }
  };

  /* ---------------- photo upload (진행자만) ---------------- */
  function pickPhoto(H) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      const f = inp.files && inp.files[0];
      if (!f) { inp.remove(); return; }
      const fr = new FileReader();
      fr.onload = function () {
        const img = new Image();
        img.onload = function () {
          const S = 1000;
          const cv = document.createElement('canvas');
          cv.width = S; cv.height = S;
          const ctx = cv.getContext('2d');
          const side = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
          H.g.puzzle = {
            id: 'photo',
            name: '사진',
            src: cv.toDataURL('image/jpeg', 0.86),
            answers: [],
            focus: [50, 50]
          };
          H.g.mode = 'photo';
          H.g.stage = 'photoSetup';
          H.bump();
        };
        img.onerror = function () { U.toast('사진을 읽지 못했어요'); };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
      inp.remove();
    });
    inp.click();
  }

  /* ---------------- TV views ---------------- */
  function zoomStyle(g) {
    const k = STEPS[Math.min(g.step, STEPS.length - 1)].k;
    const f = (g.puzzle && g.puzzle.focus) || [50, 50];
    return "background-image:url('" + g.puzzle.src + "');" +
      'background-size:' + k + '% ' + k + '%;' +
      'background-position:' + f[0] + '% ' + f[1] + '%;';
  }

  function tvSetup(H, el) {
    const g = H.g;
    if (g.puzzle && g.stage === 'photoSetup') {
      el.innerHTML =
        '<div class="tv-title">🖼️ 사진 퀴즈 준비</div>' +
        '<div class="tv-sub">사진을 클릭하면 그 지점을 중심으로 확대해요.</div>' +
        '<div class="zoom-vp" data-ctl="focus" style="background-image:url(\'' + g.puzzle.src +
        '\');background-size:cover;background-position:center;cursor:crosshair">' +
        '<div class="zoom-badge">여기를 눌러 확대 중심 정하기</div></div>' +
        '<div class="search-box" style="margin-top:.4em"><input class="text-input" data-ctl="photoAnswer" placeholder="정답 (여러 개는 콤마로)" value="' +
        U.esc((g.puzzle.answers || []).join(', ')) + '"></div>';
      return;
    }
    el.innerHTML =
      '<div class="tv-title">🔍 초근접 사진</div>' +
      '<div class="tv-sub">아주 작은 부분(<b>5%</b>)부터 시작해요. 넓힐수록 점수는 작아져요.</div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:.5em">' +
      STEPS.map(function (s, i) {
        return '<span class="pill big-pill' + (i === 0 ? ' gold' : '') + '">' + s.pct + '%' + (i === 0 ? ' · 100점' : '') + '</span>';
      }).join('') + '</div>' +
      '<div class="tv-sub" style="font-size:var(--t-small)">사진은 과일·음식·동물 같은 익숙한 것들이 무작위로 나와요</div>';
  }

  function tvPlay(H, el) {
    const g = H.g;
    const dots = STEPS.map(function (s, i) {
      return '<span class="stage-dot' + (i <= g.step ? ' on' : '') + '"></span>';
    }).join('');
    el.innerHTML =
      '<div class="row" style="gap:.6em;justify-content:center"><span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span class="pill big-pill">지금 ' + STEPS[g.step].pct + '%</span></div>' +
      '<div class="zoom-vp"><div class="zoomer" style="' + zoomStyle(g) + '"></div>' +
      '<div class="zoom-badge">' + STEPS[g.step].pct + '%</div></div>' +
      '<div class="stage-dots">' + dots + '</div>' +
      '<div id="zoom-live" class="stat-row"></div>';
    G.zoom.refresh(H);
  }

  function tvReveal(H, el) {
    const g = H.g;
    const cards = H.s.players.slice().sort(function (a, b) { return ptsFor(g, b.pid) - ptsFor(g, a.pid); })
      .map(function (p) {
        const a = (g.answers || {})[p.pid];
        const pts = ptsFor(g, p.pid);
        const av = U.avatar(p.avatar);
        return '<div class="ans-card ' + (pts > 0 ? 'ok' : 'no') + '">' +
          '<span style="font-size:1.2em">' + av.emoji + '</span>' +
          '<div style="flex:1"><div class="who">' + U.esc(p.name) + '</div>' +
          '<div class="val">' + (a ? U.esc(a.v) : '<span class="muted">(제출 없음)</span>') + '</div></div>' +
          '<div class="mark">' + (pts ? '✅' : (a ? '❌' : '·')) + '</div>' +
          '<div class="edithint">' + (pts ? '+' + pts : '') + '</div></div>';
      }).join('');
    el.innerHTML =
      '<div class="row" style="justify-content:center;gap:1em;align-items:center;flex-wrap:wrap">' +
      '<div class="zoom-vp" style="width:min(34vh,320px)"><div class="zoomer" style="background-image:url(\'' +
      g.puzzle.src + '\');background-size:cover;background-position:center"></div></div>' +
      '<div><div class="small" style="letter-spacing:.2em;color:var(--ink-soft);font-weight:900">정답</div>' +
      '<div class="tv-answer">' + U.esc(g.puzzle ? g.puzzle.name : '') + '</div></div></div>' +
      '<div class="ans-grid">' + cards + '</div>';
  }
})();
