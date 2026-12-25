/* ============================================================
   game: 🎨 15초 손가락 그림 퀴즈
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'drawing');
  const PTS_WIN = [200, 100];

  function newRound(H) {
    const g = H.g;
    g.round++;
    g.drawings = {};
    g.votes = {};
    g.stage = 'draw';
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    g.prompt = U.pick(window.DRAW_PROMPTS.filter(function (p) { return (g.used || []).indexOf(p) < 0; })) || '자유 주제';
    g.used = (g.used || []).concat([g.prompt]);
    g.endsAt = Date.now() + g.seconds * 1000;
    g.graceUntil = 0;
    H.lastSig = '';
    H.bump();
    countdown(H);
  }

  function countdown(H) {
    H.clearTimer();
    const tick = function () {
      const left = Math.max(0, H.g.endsAt - Date.now());
      const el = document.getElementById('draw-timer');
      if (el) {
        el.textContent = (left / 1000).toFixed(1);
        el.classList.toggle('warn', left < 5000);
      }
      const pr = document.getElementById('draw-progress');
      if (pr) pr.style.width = Math.max(0, 100 - left / (H.g.seconds * 1000) * 100) + '%';
      if (left <= 0) {
        const gg = H.g;
        if (gg.stage === 'draw') {
          // 마지막 순간에 누른 제출이 도착할 여유(1.5초)를 준 뒤 갤러리로 넘어간다
          if (!gg.graceUntil) gg.graceUntil = Date.now() + 1500;
          if (Date.now() < gg.graceUntil) return;
          H.clearTimer();
          gg.stage = 'gallery'; U.sfx('ding'); H.bump();
        } else H.clearTimer();
      }
    };
    tick();
    H.setTimer(tick, 100);
  }

  function voteResult(H) {
    const g = H.g;
    const rows = Object.keys(g.drawings || {}).map(function (pid) {
      const p = H.player(pid) || { name: '?', avatar: 'bear' };
      return { pid: pid, name: p.name, avatar: p.avatar, votes: 0, img: g.drawings[pid] };
    });
    Object.keys(g.votes).forEach(function (voter) {
      const r = rows.find(r => r.pid === g.votes[voter]);
      if (r) r.votes++;
    });
    rows.sort(function (a, b) { return b.votes - a.votes; });
    return rows;
  }

  function ptsFor(H, pid) {
    const rows = voteResult(H);
    let myRank = -1;
    rows.forEach(function (r, i) { if (r.pid === pid) myRank = i; });
    if (myRank < 0) return 0;
    let pts = 50;
    if (myRank < PTS_WIN.length && rows[myRank].votes > 0) pts += PTS_WIN[myRank];
    return pts;
  }

  G.drawing = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        round: 0,
        total: 3,
        seconds: 15,
        prompt: '',
        endsAt: 0,
        drawings: {},
        votes: {},
        used: []
      };
    },
    leave: function () { H.clearTimer(); },

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'result';
      const subs = Object.keys(g.drawings || {});
      return {
        stage: g.stage,
        round: g.round,
        total: g.total,
        seconds: g.seconds,
        prompt: g.stage === 'setup' ? '' : g.prompt,
        endsAt: g.endsAt,
        subs: subs,
        votedSubs: Object.keys(g.votes || {}),
        players: H.s.players.map(function (p) {
          return { pid: p.pid, name: p.name, avatar: p.avatar, team: p.team };
        }),
        revealed: rev,
        winners: rev ? voteResult(H).slice(0, 3).map(function (r) {
          return { pid: r.pid, name: r.name, votes: r.votes, pts: ptsFor(H, r.pid) };
        }) : null
      };
    },

    mcSecret: function (H) {
      const g = H.g;
      return {
        prompt: g.prompt || '',
        winners: g.stage === 'result' ? voteResult(H).slice(0, 3).map(function (r) {
          return { pid: r.pid, name: r.name, votes: r.votes, pts: ptsFor(H, r.pid) };
        }) : null,
        drawingsCount: Object.keys(g.drawings || {}).length
      };
    },

    tv: function (H, el) {
      const g = H.g;
      if (g.stage === 'setup') return tvSetup(H, el);
      if (g.stage === 'done') {
        el.innerHTML = '<div class="tv-huge">🎨</div><div class="tv-title">그림 퀴즈 끝!</div>' +
          '<div class="tv-sub">오늘의 명작들이 모두 점수가 되었어요.</div>';
        return;
      }
      if (g.stage === 'draw') {
        const n = Object.keys(g.drawings || {}).length;
        el.innerHTML =
          '<div class="row" style="gap:10px;justify-content:center">' +
          '<span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
          '<span class="pill">제출 ' + n + '명</span></div>' +
          '<div class="tv-title">이것을 그려주세요!</div>' +
          '<div class="tv-answer" style="font-size:clamp(34px,6vw,96px)">' + U.esc(g.prompt) + '</div>' +
          '<div class="timer-big" id="draw-timer">' + g.seconds.toFixed(1) + '</div>' +
          '<div class="progress"><i id="draw-progress" style="width:0%"></i></div>' +
          '<div class="tv-sub">폰 화면에 손가락으로 그려서 제출! 시간이 끝나면 자동으로 넘어가요.</div>';
        countdown(H);
        return;
      }
      if (g.stage === 'gallery' || g.stage === 'vote') {
        const subs = Object.keys(g.drawings || {});
        const cards = subs.map(function (pid) {
          const p = H.player(pid) || { name: '?', avatar: 'bear' };
          const a = U.avatar(p.avatar);
          return '<div class="draw-card"><img src="' + g.drawings[pid] + '" alt="">' +
            '<div class="cap"><span>' + a.emoji + ' ' + U.esc(p.name) + '</span>' +
            (g.stage === 'vote' ? '<span class="tiny muted">투표 중</span>' : '') + '</div></div>';
        }).join('');
        el.innerHTML =
          '<div class="tv-title">' + (g.stage === 'vote' ? '누구의 그림이 최고인가요?' : '작품이 도착했어요!') + '</div>' +
          '<div class="tv-answer" style="font-size:clamp(26px,3.4vw,52px);color:var(--burgundy)">' + U.esc(g.prompt) + '</div>' +
          '<div class="gallery">' + (cards || '<div class="lb-empty">아직 제출한 그림이 없어요</div>') + '</div>' +
          (g.stage === 'vote' ? '<div class="stat-row" id="draw-live"></div>' : '');
        G.drawing.refresh(H);
        return;
      }
      if (g.stage === 'result') return tvResult(H, el);
    },

    refresh: function (H) {
      const live = document.getElementById('draw-live');
      if (!live) return;
      const n = Object.keys(H.g.votes || {}).length;
      live.innerHTML = '<span class="pill">투표 ' + n + '명</span>';
    },

    controls: function (H, bar) {
      const g = H.g;
      if (g.stage === 'setup') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="begin">그리기 시작</button>';
        return;
      }
      if (g.stage === 'done') {
        bar.innerHTML = '<button class="btn btn-gold btn-lg" data-act="go-home">점수판 · 홈으로</button>';
        return;
      }
      if (g.stage === 'draw') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-forest btn-lg" data-ctl="toGallery">그만 받기 → 갤러리</button>';
        return;
      }
      if (g.stage === 'gallery') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="toVote">최고 작품 투표 시작</button>';
        return;
      }
      if (g.stage === 'vote') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-forest btn-lg" data-ctl="result">결과 공개 →</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
        '<button class="btn btn-primary btn-lg" data-ctl="apply">점수 적용 → 다음 그림</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'begin') {
        const ds = (t && t.dataset) || {};
        if (ds.drawSec != null && ds.drawSec !== '') g.seconds = Number(ds.drawSec);
        else { const s = document.querySelector('[data-ctl="drawSec"]'); if (s) g.seconds = Number(s.value); }
        if (ds.drawTotal != null && ds.drawTotal !== '') g.total = Number(ds.drawTotal);
        else { const tot = document.querySelector('[data-ctl="drawTotal"]'); if (tot) g.total = Number(tot.value); }
        g.round = 0; g.used = [];
        newRound(H);
        return;
      }
      if (act === 'toGallery') { H.clearTimer(); if (g.stage === 'draw') g.stage = 'gallery'; H.bump(); return; }
      if (act === 'toVote') { g.stage = 'vote'; H.bump(); return; }
      if (act === 'result') { g.stage = 'result'; H.bump(); U.sfx('win'); return; }
      if (act === 'apply') {
        const rows = voteResult(H);
        rows.forEach(function (r) {
          const p = ptsFor(H, r.pid);
          if (p) H.addScore(r.pid, p);
        });
        U.toast('모두에게 점수를 줬어요', 'ok');
        newRound(H);
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (msg.t === 'draw' && (g.stage === 'draw' || g.stage === 'gallery')) {
        const img = String(msg.img || '');
        if (img.indexOf('data:image/') !== 0) return;
        if (msg.round != null && Number(msg.round) !== Number(g.round)) return;   // 지난 라운드의 늦은 제출은 무시
        if (img.length > 600000) { U.toast('그림이 너무 커서 받지 못했어요 — 조금 작게 그려 주세요', 'warn'); return; }
        if (!g.drawings) g.drawings = {};
        g.drawings[pid] = img;
        U.sfx('pop');
        H.bump();
        return;
      }
      if (msg.t === 'vote' && g.stage === 'vote') {
        const target = String(msg.v || '');
        if (target === pid || !g.drawings[target]) return;
        g.votes[pid] = target;
        U.sfx('tick');
        H.bumpOnly();
      }
    }
  };

  function tvSetup(H, el) {
    el.innerHTML =
      '<div class="tv-title">🎨 15초 손가락 그림 퀴즈</div>' +
      '<div class="tv-sub">TV에 나온 주제를 <b>정해진 시간 안에</b> 폰에 그려서 제출!<br>' +
      '모두의 그림이 TV 갤러리에 한 번에 펼쳐지고, 최고 작품을 투표해요.</div>' +
      '<div class="setup-grid" style="margin-top:6px">' +
      '<div class="setup-field"><label>그리는 시간</label><select class="select" data-ctl="drawSec">' +
      [10, 15, 20, 30].map(s => '<option value="' + s + '"' + (s === 15 ? ' selected' : '') + '>' + s + '초</option>').join('') +
      '</select></div>' +
      '<div class="setup-field"><label>문제 수</label><select class="select" data-ctl="drawTotal">' +
      [1, 2, 3, 4].map(n => '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>' + n + '개</option>').join('') +
      '</select></div></div>' +
      '<div class="small muted" style="margin-top:10px">잘 그려야 하는 게 아니라 <b>웃긴 게 이기는</b> 게임이에요. 아이들이 특히 좋아해요.</div>';
  }

  function tvResult(H, el) {
    const g = H.g;
    const rows = voteResult(H);
    const cards = rows.map(function (r, i) {
      const a = U.avatar(r.avatar);
      return '<div class="draw-card' + (i === 0 && r.votes ? ' win' : '') + '">' +
        (i === 0 && r.votes ? '<div class="crown">👑</div>' : '') +
        '<img src="' + r.img + '" alt="">' +
        '<div class="cap"><span>' + a.emoji + ' ' + U.esc(r.name) + '</span>' +
        '<span class="votes">' + (r.votes ? '♥' + r.votes : '') + ' +' + ptsFor(H, r.pid) + '</span></div></div>';
    }).join('');
    el.innerHTML = '<div class="tv-title">🏆 오늘의 명작</div>' +
      '<div class="tv-answer" style="font-size:clamp(22px,3vw,44px);color:var(--burgundy)">' + U.esc(g.prompt) + '</div>' +
      '<div class="gallery">' + cards + '</div>' +
      '<div class="small muted">1등 +250 · 2등 +150 · 참가 +50</div>';
  }
})();
