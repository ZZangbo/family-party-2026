/* ============================================================
   host.js — TV / 진행자 쪽 앱
   ============================================================ */
(function () {
  'use strict';

  const H = {
    s: null,
    g: null,
    net: null,
    tick: 0,
    timer: null,
    audio: null,
    lastSig: '',
    lastLobbySig: '',
    ready: false
  };
  window.H = H;
  window.GAMES = window.GAMES || {};

  const MAX_TEAMS = 4;
  const DEFAULT_TEAMS = ['1팀', '2팀', '3팀', '4팀'];

  /* ------------------------------------------------ state */
  H.newState = function (room) {
    return {
      room: room,
      teams: DEFAULT_TEAMS.slice(),
      players: [],
      screen: 'lobby',
      gameId: null,
      startedAt: Date.now(),
      savedAt: Date.now()
    };
  };

  H.save = function () {
    if (!H.s) return;
    U.save('host_state', {
      teams: H.s.teams,
      players: H.s.players.map(function (p) {
        return { pid: p.pid, name: p.name, avatar: p.avatar, team: p.team, score: p.score };
      }),
      savedAt: Date.now()
    });
  };

  H.pubGame = function () {
    const id = H.s.gameId;
    if (!id || !H.g) return null;
    const G = GAMES[id];
    if (!G) return null;
    if (G.pub) return G.pub(H);
    const out = {};
    Object.keys(H.g).forEach(function (k) {
      const v = H.g[k];
      if (v === undefined || typeof v === 'function') return;
      if (k === 'answers' || k === 'judged' || k === 'drawings' || k === 'votes' || k === 'words') return;
      out[k] = v;
    });
    return out;
  };

  H.pub = function () {
    H.tick++;
    return {
      v: 1,
      room: H.s.room,
      teams: H.s.teams,
      players: H.s.players.map(function (p) {
        return { pid: p.pid, name: p.name, avatar: p.avatar, team: p.team, score: p.score, online: p.online };
      }),
      screen: H.s.screen,
      gameId: H.s.gameId,
      g: H.pubGame(),
      t: H.tick
    };
  };

  H.bump = function (opts) {
    H.save();
    if (H.net) H.net.broadcast({ t: 'state', s: H.pub() });
    if (!opts || opts.render !== false) H.render();
  };

  /* ------------------------------------------------ scores */
  H.player = function (pid) {
    return H.s.players.find(function (p) { return p.pid === pid; }) || null;
  };
  H.players = function () { return H.s.players.slice(); };
  H.active = function () {
    return H.s.players.filter(function (p) { return p.online; });
  };
  H.byTeam = function (t) {
    return H.s.players.filter(function (p) { return Number(p.team) === Number(t); });
  };
  H.teamScore = function (t) {
    return H.byTeam(t).reduce(function (a, p) { return a + (p.score || 0); }, 0);
  };
  H.addScore = function (pid, pts) {
    const p = H.player(pid);
    if (!p || !pts) return;
    p.score = Math.max(0, (p.score || 0) + pts);
  };
  H.setScore = function (pid, v) {
    const p = H.player(pid);
    if (!p) return;
    p.score = Math.max(0, Math.round(Number(v) || 0));
  };
  H.addTeamScore = function (t, pts) {
    H.byTeam(t).forEach(function (p) { p.score = Math.max(0, (p.score || 0) + pts); });
  };
  H.ranked = function () {
    return H.s.players.slice().sort(function (a, b) {
      return (b.score || 0) - (a.score || 0) || a.name.localeCompare(b.name, 'ko');
    });
  };

  /* ------------------------------------------------ timers */
  H.setTimer = function (fn, ms) {
    H.clearTimer();
    H.timer = setInterval(fn, ms);
  };
  H.clearTimer = function () {
    if (H.timer) { clearInterval(H.timer); H.timer = null; }
  };
  H.after = function (fn, ms) { return setTimeout(fn, ms); };

  /* ------------------------------------------------ boot */
  H.start = function (forceCode) {
    document.body.classList.add('mode-host');
    if (H.net) H.net.destroy();
    H.s = H.newState('');
    H.net = new NET.HostNet({
      onReady: function (code) {
        H.s.room = code;
        H.ready = true;
        H.renderLobby(true);
        offerRestore();
      },
      onCodeTaken: function () {
        H.s.room = '';
        H.start(freshCode());
      },
      onStatus: function (msg) { U.toast(msg); },
      onJoin: function (pid, msg, reply) { onJoin(pid, msg, reply); },
      onLeave: function (pid) {
        const p = H.player(pid);
        if (p) { p.online = false; H.bump(); }
      },
      onData: function (pid, msg) { onPlayerData(pid, msg); }
    });
    H.net.start(forceCode || freshCode());
    H.render();
  };

  function freshCode() {
    let c = String(1000 + U.rand(9000));
    return c;
  }

  function onJoin(pid, msg, reply) {
    let p = H.player(pid);
    const name = String(msg.name || '').trim().slice(0, 12) || '이름없음';
    if (!p) {
      const team = Math.min(MAX_TEAMS, Math.max(1, Number(msg.team) || 1));
      p = {
        pid: pid,
        name: name,
        avatar: msg.avatar || 'bear',
        team: team,
        score: 0,
        online: true,
        joinedAt: Date.now()
      };
      H.s.players.push(p);
      U.sfx('pop');
    } else {
      p.name = name;
      p.avatar = msg.avatar || p.avatar;
      p.team = Math.min(MAX_TEAMS, Math.max(1, Number(msg.team) || p.team));
      p.online = true;
    }
    reply({ t: 'hi', pid: pid, s: H.pub() });
    const G = GAMES[H.s.gameId];
    if (G && G.onJoin) { try { G.onJoin(H, pid); } catch (e) {} }
    H.bump();
  }

  function onPlayerData(pid, msg) {
    if (!msg || !msg.t) return;
    if (msg.t === 'reaction') { U.sfx('pop'); return; }
    if (msg.t === 'ping') { H.net.send(pid, { t: 'pong', at: msg.at }); return; }
    if (msg.t === 'bye') {
      const p = H.player(pid);
      if (p) { p.online = false; H.bump(); }
      return;
    }
    const G = GAMES[H.s.gameId];
    if (G && G.onData) G.onData(H, pid, msg);
  }

  function offerRestore() {
    const saved = U.load('host_state', null);
    if (!saved || !saved.players || !saved.players.length) return;
    if (Date.now() - (saved.savedAt || 0) > 1000 * 60 * 60 * 12) return;
    H.pendingRestore = saved;
  }

  H.restoreSaved = function () {
    const saved = H.pendingRestore;
    if (!saved) return;
    H.pendingRestore = null;
    if (saved.teams && saved.teams.length) H.s.teams = saved.teams.slice();
    H.s.players = saved.players.map(function (p) {
      return { pid: p.pid, name: p.name, avatar: p.avatar, team: p.team, score: p.score || 0, online: false };
    });
    H.bump();
    U.toast('이전 점수를 불러왔어요. 참가자는 다시 접속하면 이어집니다.', 'ok', 3200);
  };

  /* ------------------------------------------------ render */
  H.render = function () {
    if (!H.s) return;
    const app = document.getElementById('app');
    if (H.s.screen === 'lobby') return H.renderLobby();
    if (H.s.screen === 'game' && H.g) return H.renderGame();
    return H.renderHome(app);
  };

  H.renderLobby = function (force) {
    const sig = H.s.players.map(function (p) { return p.pid + p.team + p.online; }).join(',') +
      '|' + H.s.room + '|' + H.s.teams.join(',') + '|' + (H.pendingRestore ? 'r' : '');
    if (!force && sig === H.lastLobbySig) return;
    H.lastLobbySig = sig;
    const app = document.getElementById('app');
    app.innerHTML = hostBar() + lobbyHtml();
    bindHostBar(app);
    const url = joinUrl();
    if (H.s.room) U.qr(U.$('#lobby-qr'), url, 220);
    U.$$('.team-name-input', app).forEach(function (inp) {
      inp.addEventListener('change', function () {
        const i = Number(inp.dataset.team);
        H.s.teams[i] = (inp.value || '').trim().slice(0, 10) || (i + 1) + '팀';
        H.bump();
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') inp.blur(); });
    });
  };

  function lobbyHtml() {
    const s = H.s;
    const url = joinUrl();
    let teamsHtml = '';
    for (let i = 0; i < MAX_TEAMS; i++) {
      const members = H.byTeam(i + 1);
      teamsHtml += '<div class="team-col">' +
        '<div class="team-head"><span class="team-dot" style="background:' + TEAM_COLORS[i] + '"></span>' +
        '<input class="team-name-input" data-team="' + i + '" maxlength="10" value="' + U.esc(s.teams[i]) + '" aria-label="팀 이름" /></div>' +
        '<div class="chips">' + (members.length ? members.map(function (p) {
          const a = U.avatar(p.avatar);
          return '<span class="pchip' + (p.online ? '' : ' off') + '"><span class="av">' + a.emoji + '</span>' + U.esc(p.name) + '</span>';
        }).join('') : '<span class="empty-hint">아직 없음</span>') + '</div></div>';
    }
    const restore = H.pendingRestore
      ? '<div class="card" style="margin-bottom:14px;border-color:rgba(201,162,39,.5);background:#FFF8E6">' +
        '<div class="row wrap-row"><strong>이전에 하던 점수가 남아 있어요.</strong><span class="spacer"></span>' +
        '<button class="btn btn-sm btn-gold" data-act="restore">이어하기</button>' +
        '<button class="btn btn-sm btn-ghost" data-act="discard">새로 시작</button></div></div>' : '';

    const netBanner = H.netFail
      ? '<div class="card" style="margin-bottom:14px;border-color:#C0392B;background:#FDECEA">' +
        '<div class="row wrap-row"><strong>연결 서버에 접속하지 못했어요.</strong>' +
        '<span class="small muted">와이파이·방화벽을 확인한 뒤 다시 시도해 주세요.</span><span class="spacer"></span>' +
        '<button class="btn btn-sm btn-primary" data-act="net-retry">다시 연결</button></div></div>' : '';

    return '<div class="wrap wrap-wide">' + netBanner + restore +
      '<div class="lobby">' +
        '<div class="card code-card" style="flex-direction:column;align-items:stretch;gap:14px">' +
          '<div class="row"><div class="code-box"><div class="code-label">방 코드 · ROOM CODE</div>' +
            '<div class="code-digits">' + (H.s.room || '····') + '</div></div>' +
            '<div class="qr-box" id="lobby-qr">' + (H.s.room ? '' : '<div style="padding:26px 18px;font-size:13px;color:#6B565B">연결 중…</div>') + '</div></div>' +
          '<div class="join-url">' + U.esc(url) + '</div>' +
          '<div class="row wrap-row">' +
            '<button class="btn btn-sm" data-act="copy">링크 복사</button>' +
            '<button class="btn btn-sm" data-act="test-tab">테스트 참가자 열기</button>' +
            '<span class="spacer"></span><span class="online"><span class="led"></span>' + H.net.count() + '명 접속</span>' +
          '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="section-title"><h2>가족 팀 이름 정하기</h2><span class="line"></span></div>' +
          '<div class="team-grid">' + teamsHtml + '</div>' +
          '<div class="divider"></div>' +
          '<div class="row wrap-row">' +
            '<button class="btn btn-gold btn-lg" data-act="go-home">게임 고르기 →</button>' +
            '<span class="small muted">참가자는 폰에서 이름·캐릭터·팀을 고르고 들어옵니다.</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="footnote">TV 화면이 진행자 화면이에요. 노트북을 TV에 연결해 띄우면 가장 편해요. ' +
        '<span class="kbd">F</span> 전체화면</div>' +
    '</div>';
  }

  /* ---------------- home / scoreboard ---------------- */
  H.renderHome = function (app) {
    app.innerHTML = hostBar() + homeHtml();
    bindHostBar(app);
  };

  function homeHtml() {
    const ranked = H.ranked();
    const cards = GAMES_META.map(function (g, i) {
      return '<button class="game-card" data-act="play" data-game="' + g.id + '" style="--accent:' + g.color + '">' +
        '<span class="gc-idx">' + (i + 1) + '</span>' +
        '<span class="gc-emoji">' + g.emoji + '</span>' +
        '<span class="gc-name">' + g.name + '</span>' +
        '<span class="gc-desc">' + g.desc + '</span></button>';
    }).join('');

    const max = Math.max(1, ranked.length ? ranked[0].score : 1);
    const lb = ranked.length ? ranked.map(function (p, i) {
      const a = U.avatar(p.avatar);
      const t = Number(p.team) || 1;
      const medal = p.score > 0 && i === 0 ? '🥇' : (p.score > 0 && i === 1 ? '🥈' : (p.score > 0 && i === 2 ? '🥉' : (i + 1)));
      return '<div class="lb-row' + (i === 0 && p.score > 0 ? ' top1' : '') + '">' +
        '<div class="rank">' + medal + '</div>' +
        '<div style="font-size:18px;text-align:center">' + a.emoji + '</div>' +
        '<div class="nm">' + U.esc(p.name) + '<span class="team-tag" style="background:' + TEAM_COLORS[t - 1] + '">' + U.esc(H.s.teams[t - 1] || (t + '팀')) + '</span>' +
        (p.online ? '' : ' <span class="tiny muted">·오프라인</span>') + '</div>' +
        '<div class="sc">' + U.fmt(p.score) + '</div>' +
        '<div class="adjust"><button data-act="minus" data-pid="' + p.pid + '" title="10점 빼기">−</button>' +
        '<button data-act="plus" data-pid="' + p.pid + '" title="10점 더하기">+</button></div>' +
        '</div>';
    }).join('') : '<div class="lb-empty">아직 참가자가 없어요.<br>폰에서 방 코드 <b>' + H.s.room + '</b> 로 들어오세요.</div>';

    const teamMax = Math.max(1, ...[0, 1, 2, 3].map(function (i) { return H.teamScore(i + 1); }));
    const teamRows = [0, 1, 2, 3].map(function (i) {
      const sc = H.teamScore(i + 1);
      const n = H.byTeam(i + 1).length;
      return '<div class="tt-row"><div class="tt-name" style="color:' + TEAM_COLORS[i] + '">' + U.esc(H.s.teams[i]) + '</div>' +
        '<div class="tt-bar"><div class="tt-fill" style="width:' + Math.round(sc / teamMax * 100) + '%;background:' + TEAM_COLORS[i] + '"></div></div>' +
        '<div class="tt-score">' + U.fmt(sc) + '<span class="tiny muted"> ·' + n + '명</span></div></div>';
    }).join('');

    return '<div class="wrap wrap-wide">' +
      '<div class="home">' +
        '<div>' +
          '<div class="section-title"><h2>🎮 어떤 게임을 할까요?</h2><span class="line"></span>' +
          '<span class="pill">참가자 ' + H.active().length + '명</span></div>' +
          '<div class="game-grid">' + cards + '</div>' +
          '<div class="footnote" style="text-align:left;padding-top:12px">게임은 언제든 바꿀 수 있어요. 점수는 계속 쌓입니다.</div>' +
        '</div>' +
        '<div>' +
          '<div class="board">' +
            '<div class="board-title">🏆 개인 순위 <span class="tiny muted">(선물 순위)</span></div>' +
            '<div class="lb">' + lb + '</div>' +
            '<div class="divider"></div>' +
            '<div class="board-title">🚩 가족팀 합산</div>' +
            '<div class="team-total">' + teamRows + '</div>' +
          '</div>' +
        '</div>' +
      '</div></div>';
  }

  /* ---------------- game screen ---------------- */
  H.renderGame = function () {
    const G = GAMES[H.s.gameId];
    if (!G) { H.s.screen = 'home'; return H.renderHome(document.getElementById('app')); }
    const app = document.getElementById('app');
    const sig = H.s.gameId + '|' + (H.g && H.g.stage) + '|' + (H.g && H.g.round) + '|' + (H.g && H.g.substage);
    app.innerHTML = hostBar() + '<div class="stage"><div class="tv" id="tv"></div><div class="controlbar" id="bar"></div></div>';
    bindHostBar(app);
    H.lastSig = sig;
    G.tv(H, U.$('#tv'));
    G.controls(H, U.$('#bar'));
    document.body.classList.remove('no-scroll');
  };

  // cheap refresh during a stage (counters, judgement marks…)
  H.refresh = function () {
    const G = GAMES[H.s.gameId];
    if (!G || !H.g) return;
    if (G.refresh) { G.refresh(H); }
  };

  H.bumpOnly = function () {
    H.save();
    if (H.net) H.net.broadcast({ t: 'state', s: H.pub() });
    H.refresh();
  };

  H.setStage = function (stage, extra) {
    if (!H.g) return;
    H.g.stage = stage;
    if (extra) Object.assign(H.g, extra);
    H.lastSig = '';
    H.bump();
  };

  H.goHome = function () {
    const G = GAMES[H.s.gameId];
    if (G && G.leave) G.leave(H);
    H.clearTimer();
    if (H.audio) { try { H.audio.pause(); } catch (e) {} }
    H.s.screen = 'home';
    H.s.gameId = null;
    H.g = null;
    H.lastSig = '';
    H.bump();
  };

  H.playGame = function (id) {
    const G = GAMES[id];
    if (!G) return;
    if (H.g && GAMES[H.s.gameId] && GAMES[H.s.gameId].leave) GAMES[H.s.gameId].leave(H);
    H.clearTimer();
    H.s.screen = 'game';
    H.s.gameId = id;
    H.g = {};
    H.lastSig = '';
    G.start(H);
    H.bump();
  };

  /* ------------------------------------------------ chrome */
  function hostBar() {
    return '<div class="topbar">' +
      '<div class="brand"><span>🎄</span><span>연말 네 가족 게임쇼</span></div>' +
      '<span class="roompill">방 ' + (H.s.room || '····') + '</span>' +
      '<span class="spacer"></span>' +
      '<span class="online"><span class="led"></span>' + H.active().length + '명</span>' +
      '<button class="btn btn-sm" data-act="qr">참가 QR</button>' +
      (H.s.screen !== 'home' ? '<button class="btn btn-sm btn-gold" data-act="go-home">홈으로 (점수판)</button>' : '') +
      '<button class="btn btn-sm btn-ghost" data-act="fs" title="전체화면">⛶</button>' +
      '</div>';
  }

  function bindHostBar() {
    /* host bar uses global delegation — nothing to rebind */
  }

  H.joinUrl = joinUrl;
  function joinUrl() {
    return location.origin + location.pathname + '?room=' + (H.s.room || '');
  }

  /* ------------------------------------------------ modal */
  H.showQr = function () {
    const url = joinUrl();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:rgba(43,27,31,.55);backdrop-filter:blur(3px);padding:20px';
    wrap.innerHTML = '<div class="card" style="text-align:center;max-width:520px;width:100%">' +
      '<h2 style="color:var(--burgundy)">폰으로 참가하기</h2>' +
      '<div class="qr-box" id="qr-big" style="margin:14px auto;width:min(300px,66vw)"></div>' +
      '<div style="font-family:var(--display);font-size:44px;letter-spacing:.12em;color:var(--burgundy)">' + H.s.room + '</div>' +
      '<div class="small muted" style="word-break:break-all;margin-top:6px">' + U.esc(url) + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:14px"><button class="btn btn-ghost" id="qr-close">닫기</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    U.qr(U.$('#qr-big', wrap), url, 300);
    wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target.id === 'qr-close') wrap.remove(); });
  };

  /* ------------------------------------------------ global actions */
  document.addEventListener('click', function (e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'play') { U.sfx('pop'); H.playGame(t.dataset.game); return; }
    if (act === 'go-home') { H.goHome(); return; }
    if (act === 'qr') { H.showQr(); return; }
    if (act === 'fs') { U.fullscreen(); return; }
    if (act === 'copy') {
      if (!H.s.room) { U.toast('방 코드를 만드는 중이에요. 잠시 후 다시 눌러 주세요'); return; }
      U.copy(joinUrl());
      return;
    }
    if (act === 'test-tab') {
      if (!H.s.room) { U.toast('방 코드를 만드는 중이에요'); return; }
      window.open(joinUrl(), '_blank');
      return;
    }
    if (act === 'restore') { H.restoreSaved(); return; }
    if (act === 'discard') { H.pendingRestore = null; H.renderLobby(true); return; }
    if (act === 'net-retry') {
      H.netFail = false;
      H.net.bootTries = 0;
      H.net.start(H.s.room || freshCode());
      H.renderLobby(true);
      return;
    }
    if (act === 'plus' || act === 'minus') {
      const pid = t.dataset.pid;
      const p = H.player(pid);
      if (!p) return;
      H.addScore(pid, act === 'plus' ? 10 : -10);
      U.sfx('tick');
      H.bump();
      return;
    }
    if (act === 'set-score') {
      const pid = t.dataset.pid;
      const p = H.player(pid);
      if (!p) return;
      const v = window.prompt(p.name + ' 점수를 입력하세요', p.score);
      if (v === null) return;
      H.setScore(pid, v);
      H.bump();
      return;
    }
    const G = GAMES[H.s.gameId];
    if (G && G.ctl) G.ctl(H, act, t, e);
  });

  /* delegation for [data-ctl] used by games */
  document.addEventListener('click', function (e) {
    const t = e.target.closest('[data-ctl]');
    if (!t) return;
    const G = GAMES[H.s.gameId];
    if (G && G.ctl) G.ctl(H, t.dataset.ctl, t, e);
  });

  /* keyboard shortcuts on the host screen */
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'f' || e.key === 'F') { U.fullscreen(); return; }
    if (e.key === 'h' || e.key === 'H') { H.goHome(); return; }
    if (H.s && H.s.screen === 'home' && /^[1-8]$/.test(e.key)) {
      H.playGame(GAMES_META[Number(e.key) - 1].id);
    }
  });

  H.boot = function () {
    H.start();
  };

  window.HostApp = H;
})();
