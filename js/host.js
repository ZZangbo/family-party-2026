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
    ready: false,
    mcOnline: false,
    mcKey: '__mc__'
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
    // 이어하기 카드를 띄워 두고 아직 선택 전이면 저장된 스냅샷을 덮어쓰지 않는다
    if (H.pendingRestore && H.s.screen === 'lobby') return;
    let snap = null;
    if (H.s.screen === 'game' && H.s.gameId && H.g) {
      try {
        snap = JSON.parse(JSON.stringify(H.g));
        // 파티 참석자 모드 사진은 TV 메모리에만 둔다 — 저장소에 넣지 않는다
        if (snap && snap.photos) snap.photos = [];
        if (snap && snap.puzzle && typeof snap.puzzle.src === 'string' && snap.puzzle.src.indexOf('data:') === 0) snap.puzzle.src = '';
        // 그림·업로드 사진 dataURL 이 너무 크면 저장하지 않는다 (용량 초과 방지)
        if (snap && JSON.stringify(snap).length > 1800000) {
          if (snap.drawings) snap.drawings = null;
        }
      } catch (e) { snap = null; }
    }
    U.save('host_state', {
      room: H.s.room,
      teams: H.s.teams,
      players: H.s.players.map(function (p) {
        return { pid: p.pid, name: p.name, avatar: p.avatar, team: p.team, score: p.score };
      }),
      screen: H.s.screen,
      gameId: H.s.gameId,
      g: snap,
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
    if (H.net) {
      const s = H.pub();
      H.net.broadcast({ t: 'state', s: s });
      H.sendMc(s);
    }
    if (!opts || opts.render !== false) H.render();
  };

  /* ------------------------------------------------ MC (진행자 폰) */
  /* MC 에게만 보내는 비밀 정보 — 참가자(pub)에는 절대 넣지 않는다 */
  H.secretOf = function () {
    const id = H.s.gameId;
    if (!id || !H.g) return null;
    const G = GAMES[id];
    if (!G) return null;
    if (G.mcSecret) { try { return G.mcSecret(H); } catch (e) { return {}; } }
    return {};
  };
  H.mcPub = function () {
    const s = H.pub();
    return Object.assign({}, s, { secret: H.secretOf(), mcOnline: true });
  };
  H.sendMc = function (s) {
    if (!H.net) return;
    H.net.send('__mc__', { t: 'mc_state', s: Object.assign({}, s || H.pub(), { secret: H.secretOf(), mcOnline: true }) });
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
  H.start = function (forceCode, opts) {
    document.body.classList.add('mode-host');
    if (H.net) H.net.destroy();
    H.s = H.newState('');
    H.codeTries = 0;
    // 네트워크를 열기 전에 저장된 점수·게임 스냅샷을 미리 잡아 둔다
    // (참가자가 먼저 다시 접속해 로비 상태가 저장되는 걸 막기 위해)
    if (!H.pendingRestore) H.pendingRestore = loadRestoreCandidate();
    H.net = new NET.HostNet({
      onReady: function (code) {
        H.s.room = code;
        H.ready = true;
        H.netFail = false;
        rememberRoom(code);
        H.renderLobby(true);
        offerRestore();
      },
      onCodeTaken: function (code) {
        // 같은 코드를 다시 잡아본다(이전 탭·새로고침 직전 소켓이 아직 반납 전인 경우가 대부분).
        H.codeTries = (H.codeTries || 0) + 1;
        if (H.codeTries <= 5) {
          U.toast('방 코드를 다시 준비하는 중… (' + H.codeTries + ')');
          (function (tryNo) {
            setTimeout(function () { if (H.net) H.net.start(code); }, 500 + 300 * tryNo);
          })(H.codeTries);
          return;
        }
        H.codeTries = 0;
        const next = freshCode();
        H.s.room = '';
        U.toast('이미 쓰는 코드라 새 코드로 시작해요');
        H.start(next);
      },
      onStatus: function (msg) { U.toast(msg); },
      onFail: function () { H.netFail = true; H.renderLobby(true); },
      onJoin: function (pid, msg, reply) { onJoin(pid, msg, reply); },
      onLeave: function (pid) {
        if (pid === '__mc__') { H.mcOnline = false; if (H.s && H.s.screen === 'lobby') H.renderLobby(); return; }
        const p = H.player(pid);
        if (p) { p.online = false; H.bump(); }
      },
      onData: function (pid, msg) { onPlayerData(pid, msg); }
    });
    H.net.start(forceCode || freshCode());
    H.render();
  };

  function freshCode() {
    return String(1000 + U.rand(9000));
  }

  function normName(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }

  /* 진행 중인 게임 상태(H.g) 안의 oldPid 를 newPid 로 옮긴다
     (answers/locked/subs/votes/winner/buzzPid/drawings/order … 키와 배열 값 모두) */
  function migratePid(obj, oldPid, newPid) {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        if (obj[i] === oldPid) obj[i] = newPid;
        else if (obj[i] && typeof obj[i] === 'object') migratePid(obj[i], oldPid, newPid);
      }
      return;
    }
    Object.keys(obj).forEach(function (k) {
      if (k === oldPid) {
        const v = obj[k];
        delete obj[k];
        obj[newPid] = v;
        if (v && typeof v === 'object') migratePid(v, oldPid, newPid);
        return;
      }
      const v = obj[k];
      if (v === oldPid) obj[k] = newPid;
      else if (v && typeof v === 'object') migratePid(v, oldPid, newPid);
    });
  }

  function onJoin(pid, msg, reply) {
    // 진행자(MC) 폰 — 참가자 명단·점수판에는 넣지 않는다
    if ((msg && msg.role === 'mc') || pid === '__mc__') {
      H.mcOnline = true;
      reply({ t: 'mc_hi', s: H.mcPub() });
      if (H.s && H.s.screen === 'lobby') H.renderLobby();
      return;
    }
    let p = H.player(pid);
    const name = String(msg.name || '').trim().slice(0, 12) || '이름없음';
    let inherited = false;
    if (!p) {
      /* 같은 이름으로 다시 들어왔는데 기존 참가자가 오프라인(튕긴 상태)이면
         새 pid 를 기존 참가자로 합친다 — 점수·팀·아바타 그대로 유지 */
      const key = normName(name);
      const same = H.s.players.find(function (x) { return x.pid !== pid && !x.online && normName(x.name) === key; });
      if (same) {
        const oldPid = same.pid;
        same.pid = pid;
        if (H.net && H.net.renamePid) H.net.renamePid(oldPid, pid);
        if (H.g) migratePid(H.g, oldPid, pid);
        p = same;
        inherited = true;
      }
    }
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
      U.toast(name + ' 입장!', 'ok', 1600);
    } else if (inherited) {
      // 기존 참가자의 점수·팀·아바타를 그대로 이어받는다
      p.online = true;
      U.sfx('pop');
      U.toast(name + '님 재입장 · 기존 점수 유지', 'ok', 2600);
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
    if (pid === '__mc__') { onMcAction(msg); return; }
    if (msg.t === 'reaction') { U.sfx('pop'); return; }
    if (msg.t === 'ping') { H.net.send(pid, { t: 'pong', at: msg.at, hostAt: Date.now() }); return; }
    if (msg.t === 'bye') {
      const p = H.player(pid);
      if (p) { p.online = false; H.bump(); }
      return;
    }
    const G = GAMES[H.s.gameId];
    if (G && G.onData) G.onData(H, pid, msg);
  }

  /* 진행자(MC) 폰에서 온 제어 */
  function onMcAction(msg) {
    if (!msg || msg.t !== 'mc_action' || !msg.act) return;
    const act = msg.act;
    const data = msg.data || {};
    if (act === 'select_game') {
      if (GAMES[data.gameId]) { U.sfx('pop'); H.playGame(data.gameId); }
      return;
    }
    if (act === 'go_home') { H.goHome(); return; }
    if (act === 'adjust_score') {
      const p = H.player(data.pid);
      const delta = Number(data.delta) || 0;
      if (p && delta) { H.addScore(data.pid, delta); U.sfx('tick'); H.bump(); }
      return;
    }
    if (act === 'rtarget' && H.s.gameId === 'roulette' && H.g) {
      const v = String(data.value || 'random');
      const g = H.g;
      if (v === 'random') g.targetKind = 'random';
      else if (v.indexOf('team:') === 0) { g.targetKind = 'team'; g.targetTeam = Number(v.split(':')[1]); }
      else if (v.indexOf('player:') === 0) { g.targetKind = 'player'; g.targetPid = v.split(':')[1]; }
      g.result = null; g.applied = false;
      H.bump();
      return;
    }
    const G = GAMES[H.s.gameId];
    if (G && G.ctl) {
      try { G.ctl(H, act, { dataset: data.dataset || data }, null); } catch (e) {}
    }
  }

  function loadRestoreCandidate() {
    const saved = U.load('host_state', null);
    if (!saved || !saved.players || !saved.players.length) return null;
    if (Date.now() - (saved.savedAt || 0) > 1000 * 60 * 60 * 12) return null;
    return saved;
  }

  function offerRestore() {
    const saved = H.pendingRestore;
    if (!saved) return;
    if (saved.room && H.s && H.s.room && saved.room !== H.s.room) { H.pendingRestore = null; return; }
    if (H.s && H.s.screen === 'lobby') H.renderLobby(true);
  }

  H.restoreSaved = function () {
    const saved = H.pendingRestore;
    if (!saved) return;
    H.pendingRestore = null;
    // 새로고침 후 다시 접속해 온 참가자는 온라인 상태를 유지한다
    const nowOnline = {};
    (H.s.players || []).forEach(function (p) { if (p.online) nowOnline[p.pid] = true; });
    if (saved.teams && saved.teams.length) H.s.teams = saved.teams.slice();
    H.s.players = saved.players.map(function (p) {
      return { pid: p.pid, name: p.name, avatar: p.avatar, team: p.team, score: p.score || 0, online: !!nowOnline[p.pid] };
    });
    H.lastSig = '';
    if (saved.screen === 'game' && saved.gameId && GAMES[saved.gameId] && saved.g) {
      H.s.screen = 'game';
      H.s.gameId = saved.gameId;
      H.g = saved.g;
      const G = GAMES[saved.gameId];
      if (G.restore) { try { G.restore(H); } catch (e) {} }
      H.bump();
      U.toast('하던 게임과 점수를 불러왔어요', 'ok', 2600);
      return;
    }
    H.s.screen = saved.screen === 'home' ? 'home' : 'lobby';
    H.s.gameId = null;
    H.g = null;
    H.bump();
    U.toast('이전 점수를 불러왔어요', 'ok', 2600);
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
      '|' + H.s.room + '|' + H.s.teams.join(',') + '|' + (H.pendingRestore ? 'r' : '') + '|' + (H.netFail ? 'f' : '') +
      '|' + (H.mcOnline ? 'mc' : '');
    if (!force && sig === H.lastLobbySig) return;
    H.lastLobbySig = sig;
    const app = document.getElementById('app');
    app.innerHTML = hostBar() + lobbyHtml();
    const url = joinUrl();
    if (H.s.room) U.qr(U.$('#lobby-qr'), url, 260);
    if (H.s.room) U.qr(U.$('#lobby-mcq'), mcUrl(), 120);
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
        }).join('') : '<span class="empty-hint">자리 비었음</span>') + '</div></div>';
    }
    const restore = H.pendingRestore
      ? '<div class="card" style="border-color:rgba(201,162,39,.6);background:#FFF7E4">' +
        '<div class="row wrap-row"><strong style="font-size:var(--t-sub)">이전에 하던 점수가 있어요</strong><span class="spacer"></span>' +
        '<button class="btn btn-gold btn-lg" data-act="restore">이어하기</button>' +
        '<button class="btn btn-ghost btn-lg" data-act="discard">새로 시작</button></div></div>' : '';

    const netBanner = H.netFail
      ? '<div class="card" style="border-color:#C0392B;background:#FDECEA">' +
        '<div class="row wrap-row"><strong style="font-size:var(--t-sub)">연결 서버에 접속하지 못했어요</strong>' +
        '<span class="spacer"></span><button class="btn btn-primary btn-lg" data-act="net-retry">다시 연결</button></div></div>' : '';

    return '<div class="wrap wrap-wide" style="display:flex;flex-direction:column;gap:var(--gap);flex:1">' + netBanner + restore +
      '<div class="lobby">' +
        '<div class="card code-card">' +
          '<div class="code-label">방 코드</div>' +
          '<div class="code-digits">' + (H.s.room || '····') + '</div>' +
          '<div class="qr-box" id="lobby-qr">' + (H.s.room ? '' : '<div style="padding:1em;font-size:var(--t-small);color:#6B565B">연결 중…</div>') + '</div>' +
          '<div class="join-url">' + U.esc(url) + '</div>' +
          '<button class="btn btn-sm btn-ghost' + (H.s.room ? '' : ' hidden') + '" data-act="copy-join" style="margin-top:6px">참가자 링크 복사</button>' +
          '<div class="mc-entry" id="mc-entry">' +
            '<div class="qr-box mc-qr" id="lobby-mcq">' + (H.s.room ? '' : '<div style="padding:.5em;font-size:var(--t-small);color:#6B565B">…</div>') + '</div>' +
            '<div class="mc-entry-txt">' +
              '<div class="mc-entry-title">🎤 진행자(MC) 전용</div>' +
              '<div class="mc-entry-note">사회 볼 사람 폰으로만 찍으세요 · 정답이 보여요' + (H.mcOnline ? ' · <b style="color:var(--forest)">연결됨 ✓</b>' : '') + '</div>' +
              '<div class="mc-entry-url">' + U.esc(mcUrl()) + '</div>' +
              '<button class="btn btn-sm btn-ghost mc-copy" data-act="copy-mc"' + (H.s.room ? '' : ' disabled') + '>🎤 진행자 링크 복사</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="card" style="display:flex;flex-direction:column;gap:var(--gap)">' +
          '<div class="row"><h2 style="font-size:var(--t-title);color:var(--burgundy)">가족 팀</h2><span class="spacer"></span>' +
          '<span class="online"><span class="led"></span>' + H.active().length + '명 접속</span></div>' +
          '<div class="team-grid">' + teamsHtml + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="row" style="gap:var(--gap);justify-content:flex-end;padding-bottom:var(--pad)">' +
        '<span class="small muted">참가자는 폰으로 QR을 찍거나 방 코드를 넣으면 돼요</span>' +
        '<span class="spacer"></span>' +
        '<button class="btn btn-gold btn-xl" data-act="go-home">게임 고르기 →</button>' +
      '</div>' +
      '</div>';
  }

  /* ---------------- home / scoreboard ---------------- */
  H.renderHome = function (app) {
    app.innerHTML = hostBar() + homeHtml();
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

    const lb = ranked.length ? ranked.map(function (p, i) {
      const a = U.avatar(p.avatar);
      const t = Number(p.team) || 1;
      const medal = p.score > 0 && i === 0 ? '🥇' : (p.score > 0 && i === 1 ? '🥈' : (p.score > 0 && i === 2 ? '🥉' : (i + 1)));
      return '<div class="lb-row' + (i === 0 && p.score > 0 ? ' top1' : '') + '">' +
        '<div class="rank">' + medal + '</div>' +
        '<div style="font-size:var(--t-body);text-align:center">' + a.emoji + '</div>' +
        '<div class="nm"><span class="nm-t">' + U.esc(p.name) + '</span><span class="team-tag" style="background:' + TEAM_COLORS[t - 1] + '">' + U.esc(H.s.teams[t - 1] || (t + '팀')) + '</span>' +
        (p.online ? '' : '<span class="tiny muted offmark">·오프라인</span>') + '</div>' +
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

    return '<div class="wrap wrap-wide" style="flex:1;display:flex;flex-direction:column;min-height:0">' +
      '<div class="home">' +
        '<div>' +
          '<div class="section-title"><h2>게임을 고르세요</h2><span class="line"></span>' +
          '<span class="pill big-pill">참가자 ' + H.active().length + '명</span></div>' +
          '<div class="game-grid">' + cards + '</div>' +
        '</div>' +
        '<div>' +
          '<div class="board board-split' + (ranked.length > 12 ? ' ind-wide' : '') + '">' +
            '<div class="board-col">' +
              '<div class="board-title">🏆 개인 순위</div>' +
              '<div class="lb lb-compact' + (ranked.length > 12 ? ' many' : '') + '">' + lb + '</div>' +
            '</div>' +
            '<div class="board-col">' +
              '<div class="board-title">🚩 가족팀 합산</div>' +
              '<div class="team-total">' + teamRows + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div></div>';
  }

  /* ---------------- game screen ---------------- */
  H.renderGame = function () {
    const G = GAMES[H.s.gameId];
    if (!G) { H.s.screen = 'home'; return H.renderHome(document.getElementById('app')); }
    const app = document.getElementById('app');
    app.innerHTML = hostBar() + '<div class="stage"><div class="tv" id="tv"></div><div class="controlbar" id="bar"></div></div>';
    H.lastSig = H.s.gameId + '|' + (H.g && H.g.stage) + '|' + (H.g && H.g.round) + '|' + (H.g && H.g.substage);
    G.tv(H, U.$('#tv'));
    G.controls(H, U.$('#bar'));
  };

  // cheap refresh during a stage (counters, judgement marks…)
  H.refresh = function () {
    const G = GAMES[H.s.gameId];
    if (!G || !H.g) return;
    if (G.refresh) { G.refresh(H); }
    H.sendMc();
  };

  H.bumpOnly = function () {
    H.save();
    if (H.net) H.net.broadcast({ t: 'state', s: H.pub() });
    H.refresh();   // G.refresh 후 MC 에게도 상태를 보낸다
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
      '<button class="btn btn-sm" data-act="mcqr">🎤 MC</button>' +
      (H.s.screen !== 'home' ? '<button class="btn btn-sm btn-gold" data-act="go-home">점수판</button>' : '') +
      '<button class="btn btn-sm btn-ghost" data-act="fs" title="전체화면">⛶</button>' +
      '</div>';
  }

  H.joinUrl = joinUrl;
  function joinUrl() {
    return location.origin + location.pathname + '?room=' + (H.s.room || '');
  }
  H.mcUrl = mcUrl;
  function mcUrl() {
    return location.origin + location.pathname + '?mc=1&room=' + (H.s.room || '');
  }

  /* 지금 쓰는 방 코드를 TV 주소(?host=1&room=코드)와 저장소에 남긴다.
     → 새로고침·재접속·QR 재생성 뒤에도 같은 코드·같은 링크가 유지된다. */
  function rememberRoom(code) {
    if (!/^\d{4}$/.test(String(code || ''))) return;
    try { localStorage.setItem('fpj_host_room', code); } catch (e) {}
    try {
      const params = new URLSearchParams(location.search);
      params.set('host', '1');
      params.set('room', code);
      const q = '?' + params.toString();
      if (location.search !== q) history.replaceState(null, '', location.pathname + q);
    } catch (e) {}
  }

  /* 진행자(MC) 폰 접속용 QR 모달 */
  H.showMcQr = function () {
    const url = mcUrl();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:rgba(43,27,31,.6);backdrop-filter:blur(3px);padding:20px';
    wrap.innerHTML = '<div class="card" style="text-align:center;max-width:620px;width:100%">' +
      '<h2 style="color:var(--burgundy)">🎤 진행자(MC) 전용</h2>' +
      '<div class="small muted" style="margin:.5em 0">사회 볼 분의 폰으로만 여세요.<br>정답·라이어 정보가 보이고, 참가자 점수판에는 들어가지 않아요.</div>' +
      '<div class="qr-box" id="mc-qr-big" style="margin:1em auto"></div>' +
      '<div style="font-family:var(--display);font-size:clamp(32px,6vmin,64px);letter-spacing:.1em;color:var(--burgundy);line-height:1.1">방 ' + U.esc(H.s.room) + '</div>' +
      '<div class="small muted" style="word-break:break-all;margin-top:.5em">' + U.esc(url) + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:1em;gap:.6em">' +
        '<button class="btn btn-lg btn-ghost" id="mcqr-copy">주소 복사</button>' +
        '<button class="btn btn-lg btn-ghost" id="mcqr-close">닫기</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    U.qr(U.$('#mc-qr-big', wrap), url, 300);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.id === 'mcqr-close') wrap.remove();
      else if (e.target.id === 'mcqr-copy') U.copy(url);
    });
  };

  /* ------------------------------------------------ modal */
  H.showQr = function () {
    const url = joinUrl();
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:rgba(43,27,31,.6);backdrop-filter:blur(3px);padding:20px';
    wrap.innerHTML = '<div class="card" style="text-align:center;max-width:640px;width:100%">' +
      '<h2 style="color:var(--burgundy)">폰으로 참가하기</h2>' +
      '<div class="qr-box" id="qr-big" style="margin:1em auto"></div>' +
      '<div style="font-family:var(--display);font-size:clamp(48px,9vmin,110px);letter-spacing:.1em;color:var(--burgundy);line-height:1">' + H.s.room + '</div>' +
      '<div class="small muted" style="word-break:break-all;margin-top:.5em">' + U.esc(url) + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:1em;gap:.6em"><button class="btn btn-lg btn-ghost" id="qr-copy">주소 복사</button><button class="btn btn-lg btn-ghost" id="qr-close">닫기</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    U.qr(U.$('#qr-big', wrap), url, 320);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.id === 'qr-close') wrap.remove();
      else if (e.target.id === 'qr-copy') U.copy(url);
    });
  };

  /* ------------------------------------------------ global actions */
  document.addEventListener('click', function (e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'play') { U.sfx('pop'); H.playGame(t.dataset.game); return; }
    if (act === 'go-home') { H.goHome(); return; }
    if (act === 'qr') { H.showQr(); return; }
    if (act === 'mcqr') { H.showMcQr(); return; }
    if (act === 'fs') { U.fullscreen(); return; }
    if (act === 'copy') {
      if (!H.s.room) { U.toast('방 코드를 만드는 중이에요'); return; }
      U.copy(joinUrl());
      return;
    }
    if (act === 'copy-join') {
      if (!H.s.room) { U.toast('방 코드를 만드는 중이에요'); return; }
      U.copy(joinUrl());
      return;
    }
    if (act === 'copy-mc') {
      if (!H.s.room) { U.toast('방 코드를 만드는 중이에요'); return; }
      U.copy(mcUrl());
      return;
    }
    if (act === 'restore') { H.restoreSaved(); return; }
    if (act === 'discard') { H.pendingRestore = null; H.save(); H.renderLobby(true); return; }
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
    // 페이지를 닫거나 새로고침할 때 방 코드를 서버에서 반납해, 다시 열 때 같은 코드를 바로 쓸 수 있게 한다
    const release = function () {
      try { if (H.net) H.net.destroy(); } catch (e) {}
      H.net = null;
    };
    window.addEventListener('pagehide', release);
    window.addEventListener('beforeunload', release);

    // 주소에 방 코드가 없으면 마지막으로 쓰던 코드를 그대로 이어 쓴다 (새 코드가 튀어나오지 않게)
    const params = new URLSearchParams(location.search);
    const fixed = (params.get('room') || params.get('r') || '').trim();
    let savedRoom = '';
    try { savedRoom = localStorage.getItem('fpj_host_room') || ''; } catch (e) { savedRoom = ''; }
    let code;
    if (/^\d{4}$/.test(fixed)) code = fixed;
    else if (/^\d{4}$/.test(savedRoom)) code = savedRoom;
    else code = freshCode();
    H.start(code, { fixed: true });
  };

  window.HostApp = H;
})();
