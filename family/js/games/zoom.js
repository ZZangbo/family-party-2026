/* ============================================================
   game: 🔍 초근접 사진 줌아웃 퀴즈 — 10%에서 시작 (7세 아이도 첫 화면에서 좌절하지 않게)
   진행 방식 두 가지
   · 🔔 스피드 버저 : 먼저 누른 1명이 도전 → TV에서 ⭕/❌ → 정답 시 현재 단계 점수
   · ⌨️ 선착순 입력 : 정답자 중 제출이 빠른 순으로 1등 100 · 2등 70 · 3등 50 · 나머지 30
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'zoom');

  /* 확대 단계 — 3대 가족(7세부터) 눈높이: 10%에서 시작해 15 → 20 → 30 → 40 → 55 → 75 → 100%
     첫 단계부터 색·형태가 보이도록 사진마다 초점(focus)을 맞춰 두었다.
     (일상 사진 16종과 🎉 파티 참석자 모드 모두 같은 단계·점수를 쓴다)
     k = 배경 이미지 크기(%) = 100 / pct (클수록 더 확대) */
  const STEPS = [
    { pct: 10, k: 1000 },
    { pct: 15, k: 667 },
    { pct: 20, k: 500 },
    { pct: 30, k: 333 },
    { pct: 40, k: 250 },
    { pct: 55, k: 182 },
    { pct: 75, k: 133 },
    { pct: 100, k: 100 }
  ];
  const PTS = [100, 92, 84, 76, 64, 52, 38, 20];
  const ORDER_PTS = [100, 70, 50];
  const ORDER_REST = 30;

  /* 파일 이름 → 정답 이름
     · 확장자 제거
     · 뒤에 붙은 해시(예: 1a50f97f…, 32자리) 제거 — '장이은1-1a50f97…' → '장이은1'
     · 카카오톡 사진 이름(KakaoTalk_Photo_2026-12-25-18-06-26 001-해시) 정리
     · 앞 번호 접두사(01_ / 01- / 01.) 제거
     · 뒤에 붙은 구분용 숫자 제거 — '김하영1' → '김하영', '장이준1' → '장이준'
     같은 사람 사진을 여러 장 올려도 이름이 같을 뿐 각 사진은 고유 id 로 따로 출제된다 */
  function nameFromFile(fn) {
    let s = String(fn || '').replace(/\.[^.]+$/, '');
    s = s.replace(/[-_][0-9a-f]{8,}$/i, '');                                // -1a50f97… 같은 해시 접미사 (짧은 해시도 포함)
    s = s.replace(/^KakaoTalk[_ ]Photo[_ ]\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}[_ ]?/i, '');
    s = s.replace(/^\s*\d{1,3}\s*[_\-.)\]]\s*/, '');                        // 01_ / 01- / 01. 접두사
    s = s.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/[\s\-_]*\d+\s*$/, '');                                  // 뒤에 붙은 구분용 숫자: 김하영1 → 김하영
    s = s.replace(/[\s\-_]+$/, '').trim();
    return s.slice(0, 20);
  }
  /* 정답 이름 하나로 허용답 목록 만들기 (여러 개는 콤마·슬래시로) */
  function answersOf(name) {
    return String(name || '').split(/[,/]/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  /* 파티 참석자 모드: 이번 라운드에 낼 수 있는 사진 (아직 안 쓴 것)
     선착순 입력 모드는 정답 이름이 있는 사진만 자동 판정이 된다 */
  function partyPool(g) {
    const used = g.used || [];
    return (g.photos || []).filter(function (p) {
      if (!p || !p.src || used.indexOf(p.id) >= 0) return false;
      if (g.mode === 'order' && !(p.answers && p.answers.length)) return false;
      return true;
    });
  }

  function check(g, v) {
    const list = (g.puzzle && g.puzzle.answers) || [];
    return U.match(v, list);
  }
  /* 버저 도전자는 '누른 순간'의 확대 단계로 점수를 정한다 (그 사이 넓혀도 손해 없음) */
  function buzzPts(g) {
    const step = g.buzzStep != null ? g.buzzStep : g.step;
    return PTS[Math.min(PTS.length - 1, step)];
  }
  /* 선착순 입력: 정답을 낸 순서(도착 시각)대로 등수 */
  function correctOrder(g) {
    return Object.keys(g.answers || {})
      .filter(function (pid) { return g.answers[pid].okAt != null; })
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
  function isCorrect(g, pid) {
    if (g.mode === 'order') return rankOf(g, pid) > 0;
    return !!(g.winner && g.winner.pid === pid);
  }
  function submitted(g, pid) {
    const a = (g.answers || {})[pid];
    return !!(a && a.v);
  }

  function newRound(H) {
    const g = H.g;
    g.round++;
    g.answers = {};
    g.step = 0;
    g.revealed = false;
    g.stage = 'play';
    g.buzzPid = null;
    g.buzzStep = null;
    g.locked = {};
    g.wrongOrder = [];
    g.winner = null;
    g.applied = false;
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    if (g.pending) {
      const p = g.pending;
      g.pending = null;
      g.used.push(p.id);
      g.puzzle = { id: p.id, name: p.name, answers: p.answers, src: p.src, focus: p.focus };
    } else if (g.photoSet === 'party') {
      const pp = partyPool(g);
      if (!pp.length) { g.stage = 'done'; H.bump(); return; }
      const ph = U.pick(pp);
      g.used.push(ph.id);
      g.puzzle = {
        id: ph.id,
        name: ph.name || '',
        answers: (ph.answers || []).slice(),
        src: ph.src,
        focus: (ph.focus || [50, 40]).slice()
      };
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
    g.buzzStep = null;
    U.sfx('pop');
    U.toast('🔄 기회를 다시 열었어요 — 전원 다시 도전!', 'ok', 2400);
    H.bump();
  }

  G.zoom = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        mode: 'buzz',
        round: 0,
        total: 6,
        step: 0,
        puzzle: null,
        photoAnswer: '',
        answers: {},
        used: [],
        revealed: false,
        photoMode: false,
        entry: '',           // '' = 진입(두 카드) / 'daily' / 'party'
        photoSet: 'daily',   // daily: 기본 16장 / party: 🎉 파티 참석자 모드(직접 올린 사진)
        photos: [],          // 파티 사진 목록 { id, name, answers, src, focus } — TV 메모리에만 있음
        buzzPid: null,
        buzzStep: null,
        locked: {},
        wrongOrder: [],
        winner: null
      };
    },

    leave: function () {},

    /* TV 새로고침 후 이어하기: 파티 사진은 메모리에만 있어서 사라진다 → 준비 화면으로 */
    restore: function (H) {
      const g = H.g;
      if (g && (g.stage === 'play' || g.stage === 'reveal') && g.photoSet === 'party' && (!g.puzzle || !g.puzzle.src)) {
        g.stage = 'setup';
        g.puzzle = null;
        g.entry = '';
        g.photos = [];
      }
    },

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'reveal' || g.stage === 'done';
      const rows = rev ? H.s.players.map(function (p) {
        const a = (g.answers || {})[p.pid];
        return {
          pid: p.pid, name: p.name, avatar: p.avatar,
          v: a ? a.v : '', pts: ptsFor(g, p.pid), ok: isCorrect(g, p.pid),
          rank: g.mode === 'order' ? rankOf(g, p.pid) : (g.winner && g.winner.pid === p.pid ? 1 : 0)
        };
      }) : null;
      if (rows) rows.sort(function (a, b) { return b.pts - a.pts || (a.rank || 99) - (b.rank || 99); });
      return {
        stage: g.stage,
        mode: g.mode || 'buzz',
        round: g.round,
        total: g.total,
        step: g.step,
        pct: STEPS[Math.min(g.step, STEPS.length - 1)].pct,
        pts: buzzPts(g),
        subs: Object.keys(g.answers || {}),
        okPids: correctOrder(g).map(function (x) { return x.pid; }),
        correct: correctOrder(g).length,
        buzzPid: g.buzzPid || null,
        locked: Object.keys(g.locked || {}),
        winner: g.winner || null,
        allOut: allOutOf(H),
        revealed: rev,
        name: rev && g.puzzle ? g.puzzle.name : null,
        rows: rows
      };
    },

    mcSecret: function (H) {
      const g = H.g;
      const rows = Object.keys(g.answers || {}).map(function (pid) {
        const a = g.answers[pid];
        const p = H.player(pid) || {};
        return {
          pid: pid, name: p.name || '?', avatar: p.avatar || 'bear',
          v: a.v, ok: a.okAt != null, step: a.step, at: a.at, correctAt: a.correctAt || 0
        };
      }).sort(function (x, y) {
        return (x.ok ? 0 : 1) - (y.ok ? 0 : 1) || ((x.correctAt || 1e15) - (y.correctAt || 1e15)) || (x.at - y.at);
      });
      return {
        name: g.puzzle ? g.puzzle.name : null,
        answers: g.puzzle ? (g.puzzle.answers || []) : [],
        answerRows: rows,
        wrong: (g.wrongOrder || []).slice(),
        allOut: allOutOf(H),
        applied: !!g.applied,
        photoMode: !!g.photoMode,
        photoSet: g.photoSet || 'daily',
        totalSteps: STEPS.length,
        nextPct: g.step < STEPS.length - 1 ? STEPS[g.step + 1].pct : null,
        nextPts: g.step < STEPS.length - 1 ? PTS[g.step + 1] : null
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
        const n = Object.keys(g.answers || {}).length;
        const total = H.active().length || H.s.players.length;
        if (g.mode === 'order') {
          live.innerHTML = '<span class="pill big-pill' + (n >= total && total ? ' ok' : '') + '">제출 ' + n + ' / ' + total + '명</span>';
        } else {
          live.innerHTML = '<span class="pill big-pill">참가자 ' + total + '명</span>';
        }
      }
      const banner = document.getElementById('zoom-buzz');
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
      if (g.stage === 'photoSetup') {
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-xl" data-ctl="startPhoto">이 사진으로 시작</button>';
        return;
      }
      if (g.stage === 'setup') {
        if (!g.entry) {
          bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
            '<span class="small muted">위의 두 카드 중 하나를 눌러 주세요</span>';
          return;
        }
        if (g.entry === 'party') {
          const pool = partyPool(g).length;
          bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button>' +
            '<button class="btn btn-lg btn-ghost" data-ctl="photoSet" data-set="">← 처음으로</button><span class="spacer"></span>' +
            '<button class="btn btn-primary btn-xl" data-ctl="startParty"' + (pool ? '' : ' disabled') + '>' + (pool ? '이 사진들로 시작 →' : '사진을 먼저 올려 주세요') + '</button>';
          return;
        }
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button>' +
          '<button class="btn btn-lg" data-ctl="photo">사진 한 장 올리기</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-xl" data-ctl="startMix">초근접 사진 시작</button>';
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
      if (g.mode === 'order') {
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-lg" data-ctl="step"' + (g.step >= STEPS.length - 1 ? ' disabled' : '') + '>조금 더 넓게 →</button>' +
          '<button class="btn btn-forest btn-xl" data-ctl="reveal">정답 공개</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
        '<button class="btn btn-lg" data-ctl="step"' + (g.step >= STEPS.length - 1 ? ' disabled' : '') + '>조금 더 넓게 →</button>' +
        '<button class="btn btn-forest btn-xl" data-ctl="right"' + (g.buzzPid ? '' : ' disabled') + '>⭕ 정답 (+' + buzzPts(g) + '점)</button>' +
        '<button class="btn btn-xl" data-ctl="wrong"' + (g.buzzPid ? '' : ' disabled') + '>❌ 오답 (다음 사람)</button>' +
        '<button class="btn btn-gold" data-ctl="reopen"' + ((g.wrongOrder || []).length ? '' : ' disabled') + '>🔄 전원 기회 다시 열기</button>' +
        '<button class="btn btn-lg btn-ghost" data-ctl="reveal">정답 공개</button>';
    },

    ctl: function (H, act, t, ev) {
      const g = H.g;
      if (act === 'mode') {
        g.mode = t.dataset.mode === 'order' ? 'order' : 'buzz';
        U.sfx('pop');
        H.bump();
        return;
      }
      if (act === 'startMix') {
        g.photoSet = 'daily';
        g.round = 0;
        g.used = [];
        g.total = 6;
        newRound(H);
        return;
      }
      if (act === 'photoSet') {
        const set = t && t.dataset ? t.dataset.set : '';
        if (set === 'party') { g.photoSet = 'party'; g.entry = 'party'; }
        else if (set === 'daily') { g.photoSet = 'daily'; g.entry = 'daily'; }
        else { g.photoSet = 'daily'; g.entry = ''; }
        U.sfx('pop');
        H.bump();
        return;
      }
      if (act === 'photoAdd') { addPartyPhotos(H, false); return; }
      if (act === 'photoFolder') { addPartyPhotos(H, true); return; }
      if (act === 'pname') { return; }
      if (act === 'pdel') {
        const id = t && t.dataset ? t.dataset.id : '';
        g.photos = (g.photos || []).filter(function (p) { return p.id !== id; });
        if (g.puzzle && g.puzzle.id === id) g.puzzle = null;
        U.sfx('tick');
        H.bump();
        return;
      }
      if (act === 'pfocus') {
        const id = t && t.dataset ? t.dataset.id : '';
        const ph = (g.photos || []).find(function (p) { return p.id === id; });
        if (!ph || !ev) return;
        const box = t.getBoundingClientRect();
        if (!box.width || !box.height) return;
        ph.focus = [
          Math.min(97, Math.max(3, Math.round((ev.clientX - box.left) / box.width * 100))),
          Math.min(97, Math.max(3, Math.round((ev.clientY - box.top) / box.height * 100)))
        ];
        H.bump();
        return;
      }
      if (act === 'startParty') { startParty(H); return; }
      if (act === 'step') { nextStep(H); return; }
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
        if (n) U.toast(n + '명에게 점수를 줬어요', 'ok');
        if (g.photoMode) { g.photoMode = false; g.stage = 'setup'; g.puzzle = null; g.entry = ''; H.bump(); return; }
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
        g.photoMode = true;
        g.photoSet = 'daily';
        g.mode = 'buzz';
        g.total = 1; g.round = 0; g.used = [];
        // newRound 가 방금 고른 사진을 그대로 쓰도록 pending 으로 넘긴다
        g.pending = {
          id: g.puzzle.id || 'photo',
          name: g.puzzle.name,
          answers: g.puzzle.answers.slice(),
          src: g.puzzle.src,
          focus: (g.puzzle.focus || [50, 50]).slice()
        };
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
        g.buzzStep = g.step;
        U.sfx('buzz');
        H.bump();
        return;
      }
      if (msg.t === 'ans' && g.stage === 'play' && g.mode === 'order') {
        const v = String(msg.v || '').trim().slice(0, 50);
        if (!v) return;
        const prev = g.answers[pid];
        if (prev && prev.okAt != null) return;   // 이미 정답 — 등수는 처음 맞힌 순간으로 정해진다
        const ok = check(g, v);
        g.answers[pid] = {
          v: v,
          step: g.step,
          at: Date.now(),
          okAt: ok ? g.step : null,
          correctAt: ok ? Date.now() : null
        };
        if (ok) U.sfx('correct'); else U.sfx('tick');
        H.bumpOnly();
      }
    }
  };

  /* 버저: 정답이면 현재 단계 점수 → 바로 정답 공개 / 오답이면 다음 사람에게 */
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
    g.buzzStep = null;
    const p = H.player(pid);
    U.sfx('wrong');
    if (p) U.toast(p.name + ' 오답! 다음 사람 도전~', 'warn', 2200);
    H.bump();
  }

  /* ---------------- photo upload (진행자만) ----------------
     · 사진 파일은 TV(이 장치) 브라우저 메모리에만 머문다 — 서버·참가자·MC 폰으로 보내지 않는다.
     · MC 폰에는 정답 이름(텍스트)과 현재 배율만 간다. */
  function photoId() { return 'party-' + U.uid(6); }

  function readPartyFile(file, cb) {
    const fr = new FileReader();
    fr.onerror = function () { cb(null); };
    fr.onload = function () {
      const img = new Image();
      img.onerror = function () { cb(null); };
      img.onload = function () {
        const S = 1000;
        const cv = document.createElement('canvas');
        cv.width = S; cv.height = S;
        const ctx = cv.getContext('2d');
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
        const nm = nameFromFile(file.name);
        cb({
          id: photoId(),
          file: file.name,
          name: nm,
          answers: answersOf(nm),
          src: cv.toDataURL('image/jpeg', 0.82),
          focus: [50, 40]      // 얼굴은 보통 위쪽~중앙 → 기본 확대 중심
        });
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  /* 사진 추가 — folder=true 면 폴더 자체를 고른다(<input webkitdirectory multiple>)
     사진 파일은 TV(이 브라우저) 메모리에만 둔다 — 서버·인터넷·폰으로 보내지 않는다 */
  function addPartyPhotos(H, folder) {
    const g = H.g;
    if (!g.photos) g.photos = [];
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.multiple = true;
    if (folder) { inp.setAttribute('webkitdirectory', ''); inp.setAttribute('directory', ''); }
    inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      const all = Array.from(inp.files || []);
      inp.remove();
      const files = all.filter(function (f) {
        if (f.type && f.type.indexOf('image/') === 0) return true;
        return /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(f.name || '');
      }).slice(0, 80);
      if (!files.length) {
        U.toast(folder ? '폴더에서 사진을 찾지 못했어요' : '사진을 고르지 않았어요', 'warn', 2400);
        return;
      }
      let left = files.length;
      let added = 0, failed = 0;
      const doneOne = function (rec) {
        if (rec) { H.g.photos.push(rec); added++; } else failed++;
        left--;
        if (left === 0) {
          H.lastSig = '';
          if (added) U.toast(added + '장을 추가했어요' + (failed ? ' · ' + failed + '장은 읽지 못함' : '') + ' — 이름·확대 중심을 확인하세요', 'ok', 2800);
          else U.toast('사진을 읽지 못했어요 (HEIC 사진은 브라우저에 따라 열리지 않을 수 있어요)', 'warn', 2800);
          H.bump();
        }
      };
      files.forEach(function (f) { readPartyFile(f, doneOne); });
    });
    inp.click();
  }

  function startParty(H) {
    const g = H.g;
    g.photos = (g.photos || []).filter(function (p) { return p && p.src; });
    const pool = partyPool(g);
    if (!pool.length) {
      U.toast(g.mode === 'order'
        ? '선착순 입력은 정답 이름이 있는 사진이 필요해요 — 이름을 채우거나 버저 모드로 바꿔 주세요'
        : '사진을 먼저 올려 주세요', 'warn', 2800);
      return;
    }
    g.round = 0;
    g.used = [];
    g.total = pool.length;
    newRound(H);
  }

  /* 파티 사진 목록에서 이름 입력을 고쳤을 때 */
  document.addEventListener('change', function (e) {
    const inp = e.target && e.target.closest ? e.target.closest('[data-ctl="pname"]') : null;
    if (!inp) return;
    const H = window.H;
    if (!H || !H.g || !H.s || H.s.gameId !== 'zoom' || !H.g.photos) return;
    const ph = H.g.photos.find(function (p) { return p.id === inp.dataset.id; });
    if (!ph) return;
    ph.name = String(inp.value || '').trim().slice(0, 20);
    ph.answers = answersOf(ph.name);
    H.bump();
  });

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
          H.g.mode = 'buzz';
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
      (n ? '<div class="tv-sub">' + n + '명은 이번 사진에서 아웃</div>' : '') + '</div>';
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
    const entry = g.entry || '';
    if (!entry) {
      /* 진입 화면: 큰 카드 두 개로 명확히 분리
         ① 기본 사진 ② 우리 가족/참석자 사진(내 노트북 폴더 연결) */
      el.innerHTML =
        '<div class="tv-title">🔍 초근접 사진</div>' +
        '<div class="tv-sub">어떤 사진으로 할까요? 하나를 골라 주세요.</div>' +
        '<div class="zoom-entry">' +
          '<button class="zoom-entry-card daily" data-ctl="photoSet" data-set="daily">' +
            '<span class="ze-emoji">🎁</span>' +
            '<span class="ze-t">기본 사진으로 하기</span>' +
            '<span class="ze-d">' + '7세도 아는 사진 16종' + '<br>바로 시작할 수 있어요</span></button>' +
          '<button class="zoom-entry-card party" data-ctl="photoSet" data-set="party">' +
            '<span class="ze-emoji">👨‍👩‍👧‍👦</span>' +
            '<span class="ze-t">우리 가족/참석자 사진</span>' +
            '<span class="ze-d">내 노트북 폴더 연결<br>얼굴 사진으로 하기</span></button>' +
        '</div>' +
        '<div class="tv-sub" style="font-size:var(--t-small)">🔒 우리 가족 사진은 이 TV(브라우저) 메모리에만 머물러요 — 서버·인터넷·참가자 폰·진행자 폰으로 보내지 않아요.</div>';
      return;
    }
    if (entry === 'party') {
      el.innerHTML =
        '<div class="tv-title">🔍 초근접 사진 · 👨‍👩‍👧‍👦 우리 가족/참석자 사진</div>' +
        modeTabs(g) +
        partySetupHtml(H);
      return;
    }
    /* entry === 'daily' */
    el.innerHTML =
      '<div class="tv-title">🔍 초근접 사진</div>' +
      '<div class="tv-sub">' + '아주 작은 부분(<b>10%</b>)부터 조금씩 넓혀요. 7세도 알아볼 수 있는 사진 16종! 넓힐수록 점수는 작아져요.' + '</div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:.35em">' +
      STEPS.map(function (s, i) {
        return '<span class="pill big-pill' + (i === 0 ? ' gold' : '') + '">' + s.pct + '%' + (i === 0 ? ' · ' + PTS[0] + '점' : '') + '</span>';
      }).join('') + '</div>' +
      modeTabs(g) +
      '<div class="row wrap-row" style="justify-content:center;gap:.5em">' +
        '<button class="btn btn-lg btn-ghost" data-ctl="photoSet" data-set="">← 다른 사진으로 바꾸기</button>' +
      '</div>' +
      '<div class="tv-sub" style="font-size:var(--t-small)">' +
      (g.mode === 'order'
        ? '정답을 낸 사람 중 <b>빠른 순서</b>로 1등 100 · 2등 70 · 3등 50 · 나머지 30점'
        : '가장 먼저 버저를 누른 한 명이 도전해요') +
      '<br>' + '사진은 과일·음식·동물·탈것 같은 7세도 아는 것들이 무작위로 나와요' + '</div>';
  }

  /* 🎉 파티 참석자 모드 — TV에서 사진 여러 장 올리고 이름·확대 중심을 정한다 */
  function partySetupHtml(H) {
    const g = H.g;
    const photos = g.photos || [];
    const cards = photos.map(function (p) {
      const f = p.focus || [50, 40];
      return '<div class="party-card" data-pid="' + U.esc(p.id) + '">' +
        '<div class="party-thumb" data-ctl="pfocus" data-id="' + U.esc(p.id) + '" title="누르면 그 지점을 확대 중심으로 삼아요" ' +
          'style="background-image:url(\'' + p.src + '\');background-position:' + f[0] + '% ' + f[1] + '%;background-size:cover">' +
          '<span class="party-cross" style="left:' + f[0] + '%;top:' + f[1] + '%"></span>' +
          '<span class="zoom-badge">중심 ' + Math.round(f[0]) + '%, ' + Math.round(f[1]) + '%</span>' +
        '</div>' +
        '<div class="party-row">' +
          '<input class="party-name" data-ctl="pname" data-id="' + U.esc(p.id) + '" maxlength="20" placeholder="정답 이름 (없어도 돼요)" value="' + U.esc(p.name || '') + '">' +
          '<button class="btn btn-sm btn-ghost" data-ctl="pdel" data-id="' + U.esc(p.id) + '" title="이 사진 빼기">✕</button>' +
        '</div></div>';
    }).join('');
    return '<div class="party-wrap">' +
      '<div class="party-bar" id="party-bar">' +
        '<button class="btn btn-primary btn-xl" data-ctl="photoFolder">📁 내 노트북 폴더 연결하기</button>' +
        '<button class="btn btn-gold btn-xl" data-ctl="photoAdd">📷 사진 여러 장 선택</button>' +
        '<span class="pill big-pill">' + photos.length + '장</span>' +
        (photos.length ? '<button class="btn btn-forest btn-xl" data-ctl="startParty">이 사진들로 시작 →</button>' : '') +
      '</div>' +
      '<div class="party-note">파일을 고르면 <b>파일 이름이 정답 이름으로 자동으로</b> 들어가요 (목록에서 고칠 수 있어요). ' +
        '예: <b>김하영1.jpeg → 김하영</b>, <b>장이은1-1a50f97….jpeg → 장이은</b>처럼 뒤에 붙은 번호·해시는 자동으로 떼어요. ' +
        '같은 이름 사진 여러 장을 올려도 각각 따로 출제돼요. ' +
        '썸네일을 누르면 그 지점이 확대 중심이 돼요 · 기본 중심은 얼굴이 있는 위쪽(<b>50%, 40%</b>). ' +
        '확대 단계는 일상 사진과 똑같이 <b>10%</b>부터 시작해요.' +
        (g.mode === 'order' ? '<br>⌨️ 선착순 입력 모드는 정답 이름이 있는 사진만 출제돼요.' : '') +
        '<br>🔒 사진은 이 TV(노트북) 브라우저 메모리에만 머물러요 — 서버·인터넷·참가자 폰·진행자 폰으로 보내지 않아요. ' +
        '새로고침하면 올린 사진은 사라져요.</div>' +
      (photos.length
        ? '<div class="party-grid">' + cards + '</div>'
        : '<div class="party-empty">아직 올린 사진이 없어요.<br>파티 참석자 얼굴 사진을 여러 장 선택해 주세요.</div>') +
      '</div>';
  }

  function tvPlay(H, el) {
    const g = H.g;
    const dots = STEPS.map(function (s, i) {
      return '<span class="stage-dot' + (i <= g.step ? ' on' : '') + '"></span>';
    }).join('');
    el.innerHTML =
      '<div class="row" style="gap:.6em;justify-content:center"><span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span class="pill big-pill">지금 ' + STEPS[g.step].pct + '%</span>' +
      '<span class="pill big-pill">' + (g.mode === 'order' ? '⌨️ 선착순 입력' : '🔔 스피드 버저') + '</span></div>' +
      '<div class="zoom-vp"><div class="zoomer" style="' + zoomStyle(g) + '"></div>' +
      '<div class="zoom-badge">' + STEPS[g.step].pct + '%</div></div>' +
      '<div id="zoom-buzz"></div>' +
      '<div class="stage-dots">' + dots + '</div>' +
      '<div id="zoom-live" class="stat-row"></div>';
    G.zoom.refresh(H);
  }

  function tvReveal(H, el) {
    const g = H.g;
    const rows = H.s.players.slice().sort(function (a, b) {
      const pa = ptsFor(g, a.pid), pb = ptsFor(g, b.pid);
      return pb - pa;
    });
    const cards = rows.map(function (p) {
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
        '<span style="font-size:1.2em">' + av.emoji + '</span>' +
        '<div style="flex:1"><div class="who">' + U.esc(p.name) + '</div>' +
        '<div class="val">' + label + '</div></div>' +
        (badge ? '<div class="rank-badge">' + badge + '<span>' + badgeText + '</span></div>' : '') +
        '<div class="mark">' + (pts ? '✅' : ((a && a.v) ? '❌' : '·')) + '</div>' +
        '<div class="edithint">' + (pts ? '+' + pts : '') + '</div></div>';
    }).join('');
    const winner = g.mode === 'order' ? correctOrder(g)[0] : null;
    const winP = winner ? H.player(winner.pid) : null;
    el.innerHTML =
      '<div class="row" style="justify-content:center;gap:1em;align-items:center;flex-wrap:wrap">' +
      '<div class="zoom-vp" style="width:min(30vh,280px)"><div class="zoomer" style="background-image:url(\'' +
      g.puzzle.src + '\');background-size:cover;background-position:center"></div></div>' +
      '<div><div class="small" style="letter-spacing:.2em;color:var(--ink-soft);font-weight:900">정답</div>' +
      '<div class="tv-answer">' + U.esc((g.puzzle && g.puzzle.name) || '(이름 없는 사진)') + '</div>' +
      (winP ? '<div class="tv-sub" style="margin-top:.2em">🥇 ' + U.esc(winP.name) + ' +' + ptsFor(g, winP.pid) + '점</div>' : '') +
      (g.winner ? '<div class="tv-sub" style="margin-top:.2em">🔔 ' + U.esc((H.player(g.winner.pid) || {}).name || '') + ' +' + g.winner.pts + '점</div>' : '') +
      '</div></div>' +
      '<div class="ans-grid">' + cards + '</div>';
  }
})();
