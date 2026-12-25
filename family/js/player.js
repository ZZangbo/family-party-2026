/* ============================================================
   player.js — 폰·패드 참가자 앱
   ============================================================ */
(function () {
  'use strict';

  const P = {
    s: null,
    me: null,
    pid: null,
    net: null,
    room: '',
    priv: null,          // liar 단어
    offset: 0,           // host - local (ms)
    state: 'entry',      // entry | connect | wait | play | error
    lastKey: '',
    editMode: false,
    joined: false,
    errorMsg: '',
    drawing: null
  };
  window.P = P;

  const LS_NAME = 'fpj3_name';
  const LS_AV = 'fpj3_avatar';
  const LS_TEAM = 'fpj3_team';
  const LS_PID = 'fpj3_pid';

  /* ------------------------------------------------ boot */
  P.boot = function (room) {
    document.body.classList.add('mode-player');
    window.addEventListener('pagehide', function () {
      if (P.net && P.net.localMode && P.net.bus) P.net.bus.post({ to: 'host', t: 'bye', pid: P.pid });
    });
    P.room = room || '';
    const params = new URLSearchParams(location.search);
    const qName = params.get('name') || '';
    P.s = null;
    P.state = P.room ? 'entry' : 'entry';
    renderJoin({ name: qName || U.load(LS_NAME, ''), avatar: U.load(LS_AV, 'bear'), team: U.load(LS_TEAM, 1) });
  };

  /* ------------------------------------------------ join screen */
  function renderJoin(form) {
    const avatars = window.AVATARS.map(function (a) {
      return '<button class="avatar-opt' + (a.id === form.avatar ? ' sel' : '') + '" data-av="' + a.id + '" ' +
        'style="' + (a.id === form.avatar ? 'border-color:' + a.color : '') + '" title="' + a.name + '">' + a.emoji + '</button>';
    }).join('');
    const teams = [1, 2, 3, 4].map(function (t) {
      return '<button class="team-opt' + (Number(form.team) === t ? ' sel' : '') + '" data-team="' + t + '" ' +
        'style="color:' + TEAM_COLORS[t - 1] + '"><span class="sw" style="background:' + TEAM_COLORS[t - 1] + '"></span>' + t + '팀</button>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<div class="join">' +
        '<div class="center" style="margin-top:8px"><div style="font-size:44px">🎄</div>' +
        '<h1>우리 가족 3대 게임쇼</h1></div>' +
        (P.room ? '' :
          '<div class="field"><label>방 코드 (TV 화면의 4자리)</label>' +
          '<input class="code-input" id="j-room" inputmode="numeric" maxlength="4" placeholder="0000" value=""></div>') +
        '<div class="field"><label>내 이름</label>' +
        '<input class="text-input" id="j-name" maxlength="10" placeholder="예: 이은, 아빠, 삼촌" value="' + U.esc(form.name || '') + '"></div>' +
        '<div class="field"><label>캐릭터 고르기</label><div class="avatar-grid">' + avatars + '</div></div>' +
        '<div class="field"><label>우리 가족 팀</label><div class="team-pick">' + teams + '</div></div>' +
        '<button class="btn btn-primary btn-xl btn-block" id="j-go">참가하기 →</button>' +
        (P.errorMsg ? '<div class="toast warn" style="position:static">' + U.esc(P.errorMsg) + '</div>' : '') +
        '<div class="footnote">별도 앱 설치 없이 이 페이지에서 바로 참여해요.</div>' +
      '</div>';

    const app = document.getElementById('app');
    if (!app._joinBound) {
      app._joinBound = true;
      app.addEventListener('click', function (e) {
        const av = e.target.closest('[data-av]');
        if (av && window.P) {
          window.P.joinForm.avatar = av.dataset.av;
          U.$$('.avatar-opt', app).forEach(function (b) { b.classList.toggle('sel', b.dataset.av === window.P.joinForm.avatar); });
          U.sfx('pop');
          return;
        }
        const tm = e.target.closest('[data-team]');
        if (tm && window.P) {
          window.P.joinForm.team = Number(tm.dataset.team);
          U.$$('.team-opt', app).forEach(function (b) { b.classList.toggle('sel', Number(b.dataset.team) === window.P.joinForm.team); });
          U.sfx('pop');
        }
      });
    }
    P.joinForm = form;

    const go = function () {
      const nameEl = document.getElementById('j-name');
      const roomEl = document.getElementById('j-room');
      const name = (nameEl ? nameEl.value : '').trim();
      const room = P.room || (roomEl ? roomEl.value.trim() : '');
      if (!/^\d{4}$/.test(room)) { U.toast('4자리 방 코드를 입력해 주세요', 'warn'); if (roomEl) roomEl.focus(); return; }
      if (!name) { U.toast('이름을 적어 주세요', 'warn'); if (nameEl) nameEl.focus(); return; }
      U.save(LS_NAME, name); U.save(LS_AV, form.avatar); U.save(LS_TEAM, form.team);
      P.room = room;
      connect(name, form.avatar, form.team);
    };
    const btn = document.getElementById('j-go');
    if (btn) btn.addEventListener('click', go);
    const ne = document.getElementById('j-name');
    if (ne) ne.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    const re = document.getElementById('j-room');
    if (re) {
      re.addEventListener('input', function () { re.value = re.value.replace(/\D/g, '').slice(0, 4); });
      re.addEventListener('keydown', function (e) { if (e.key === 'Enter' && re.value.length === 4) { const n = document.getElementById('j-name'); if (n) n.focus(); } });
    }
  }

  /* ------------------------------------------------ connect */
  /* 참가자 id
     · 같은 탭 새로고침 → sessionStorage 의 pid 그대로 (기존 점수 유지)
     · 새 탭·QR 다시 찍기·브라우저 재시작 → 같은 방·같은 이름으로 localStorage 에 기억해 둔 pid 로 되찾는다
       (TV 호스트도 같은 이름·오프라인이면 기존 점수를 이어받게 되어 있어 이중 안전장치)
     · ?pid=xxxx URL 로 특정 id 를 지정할 수 있고,
       ?same-device=1 이면 공유 저장소를 쓰지 않고 탭마다 새 id (같은 기기에서 여러 명 테스트용) */
  function pidFor(room, name) {
    const qs = new URLSearchParams(location.search);
    const force = (qs.get('pid') || '').trim();
    if (/^[A-Za-z0-9_-]{4,24}$/.test(force)) {
      try { sessionStorage.setItem(LS_PID, force); } catch (e) {}
      return force;
    }
    const sameDevice = qs.get('same-device') === '1' || qs.get('sameDevice') === '1';
    let sid = null;
    try { sid = sessionStorage.getItem(LS_PID); } catch (e) { sid = null; }
    if (sid) return sid;
    const norm = String(name || '').toLowerCase().replace(/\s+/g, '');
    const key = LS_PID + ':' + room + ':' + norm;
    if (!sameDevice) {
      try {
        const saved = localStorage.getItem(key);
        if (saved && /^[A-Za-z0-9_-]{4,24}$/.test(saved)) {
          sessionStorage.setItem(LS_PID, saved);
          return saved;
        }
      } catch (e) {}
    }
    sid = 'p' + U.uid(10);
    try { sessionStorage.setItem(LS_PID, sid); } catch (e) {}
    if (!sameDevice) { try { localStorage.setItem(key, sid); } catch (e) {} }
    return sid;
  }
  function rememberPid() {
    if (!P.pid || !P.room) return;
    try {
      if (sessionStorage.getItem(LS_PID) !== P.pid) sessionStorage.setItem(LS_PID, P.pid);
    } catch (e) {}
    const qs = new URLSearchParams(location.search);
    if (qs.get('same-device') === '1' || qs.get('sameDevice') === '1') return;
    const norm = String((P.joinInfo && P.joinInfo.name) || '').toLowerCase().replace(/\s+/g, '');
    try { localStorage.setItem(LS_PID + ':' + P.room + ':' + norm, P.pid); } catch (e) {}
  }

  function connect(name, avatar, team) {
    P.joinInfo = { name: name, avatar: avatar, team: team };
    P.pid = pidFor(P.room, name);
    P.state = 'connect';
    renderConnect(NET.stageText('signal', { room: P.room }));

    if (!P.net) {
      P.net = new NET.PlayerNet({
        joinInfo: function () { return P.joinInfo; },
        onOpen: function () {
          // join 은 net 이 'hi' 를 받을 때까지 계속 다시 보낸다 (P.net.joinedOk)
          P.net.send({ t: 'join', pid: P.pid, name: P.joinInfo.name, avatar: P.joinInfo.avatar, team: P.joinInfo.team });
          syncClock();
        },
        onData: onHostData,
        onStage: function (stage, info) {
          if (P.net && P.net.localMode) return;
          const msg = NET.stageText(stage, info);
          if (P.state === 'play') {
            // 게임 중 끊김 — 화면 위에 단계/재시도 안내 (포기하면 새로고침 버튼)
            renderOverlay(msg, stage === 'giveup');
          } else if (P.state === 'connect') {
            renderConnect(msg, stage === 'giveup');
          }
        },
        onUnavailable: function () {
          if (P.net && P.net.localMode) return;
          P.state = 'error';
          P.errorMsg = '방을 찾을 수 없어요. TV 화면의 4자리 코드를 확인해 주세요.';
          if (P.net) { P.net.destroy(); P.net = null; }
          renderJoin({ name: P.joinInfo.name, avatar: P.joinInfo.avatar, team: P.joinInfo.team });
        },
        onClose: function () {
          if (P.state === 'play') renderOverlay('다시 연결하는 중…');
        },
        onGiveUp: function () {
          if (P.state === 'play') renderOverlay('연결이 끊겼어요. 새로고침해 주세요.', true);
          else renderConnect('연결이 끊겼어요. 새로고침해 주세요.', true);
        }
      });
    }
    P.net.start(P.room, P.pid);
  }

  function syncClock() {
    for (let i = 0; i < 3; i++) {
      setTimeout(function () {
        if (P.net) P.net.send({ t: 'ping', at: Date.now(), i: i });
      }, i * 350);
    }
  }

  function renderConnect(msg, reload) {
    document.getElementById('app').innerHTML =
      '<div class="waiting"><div class="big-emoji">📡</div>' +
      '<div class="msg">' + U.esc(msg) + '</div>' +
      '<div class="small muted">방 코드 ' + U.esc(P.room) + '</div>' +
      (reload ? '<button class="btn btn-primary" id="p-reload" style="margin-top:16px" onclick="location.reload()">새로고침</button>' : '') +
      '</div>';
  }

  let overlay = null;
  function renderOverlay(msg, fatal) {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;inset:0;background:rgba(255,248,238,.94);z-index:60;display:grid;place-items:center;text-align:center;padding:30px';
      document.body.appendChild(overlay);
    }
    overlay.innerHTML = '<div><div style="font-size:48px">' + (fatal ? '😢' : '🔄') + '</div>' +
      '<div style="font-family:var(--display);font-size:22px;color:var(--burgundy);margin-top:8px">' + U.esc(msg) + '</div>' +
      (fatal ? '<button class="btn btn-primary" style="margin-top:14px" onclick="location.reload()">새로고침</button>' : '') + '</div>';
  }
  function clearOverlay() { if (overlay) { overlay.remove(); overlay = null; } }

  /* ------------------------------------------------ messages */
  function onHostData(msg) {
    if (msg.t === 'hi') {
      P.pid = msg.pid || P.pid;
      rememberPid();
      if (P.net && P.net.joinedOk) P.net.joinedOk();
      P.s = msg.s;
      P.me = pickMe();
      P.state = 'play';
      P.lastKey = '';
      clearOverlay();
      P.render(true);
      return;
    }
    if (msg.t === 'state') {
      const prev = P.s;
      P.s = msg.s;
      P.me = pickMe();
      if (P.state !== 'play') { P.state = 'play'; clearOverlay(); P.render(true); return; }
      if (prev && prev.gameId !== msg.s.gameId) { P.editMode = false; P.priv = null; }
      P.render();
      return;
    }
    if (msg.t === 'word') {
      P.priv = { word: msg.word, isLiar: msg.isLiar };
      P.lastKey = '';
      P.render(true);
      U.sfx('ding');
      return;
    }
    if (msg.t === 'pong') {
      const now = Date.now();
      const rtt = Math.max(0, now - msg.at);
      if (P.bestRtt == null || rtt < P.bestRtt) {
        P.bestRtt = rtt;
        P.offset = msg.hostAt + rtt / 2 - now;
      }
      return;
    }
  }

  function pickMe() {
    if (!P.s) return null;
    return P.s.players.find(function (p) { return p.pid === P.pid; }) || null;
  }

  /* ------------------------------------------------ render */
  P.render = function (force) {
    if (!P.s) return;
    const key = computeKey();
    const skey = computeSoftKey();
    if (!force && key === P.lastKey) {
      // 구조는 그대로인데 힌트·확대 배율만 바뀐 경우: 화면을 통째로 다시 그리지 않고
      // 그 부분만 바꾼다 (입력 중인 글자·누르고 있는 버저가 사라지지 않게)
      if (skey !== P.lastSKey) { P.lastSKey = skey; softPatch(); }
      liveTick(); return;
    }
    P.lastKey = key;
    P.lastSKey = skey;
    saveDrawDraft();          // 캔버스가 다시 그려져도 그린 그림이 사라지지 않게 초안 저장
    P.drawingBound = false;
    const app = document.getElementById('app');
    const me = P.me;
    if (!me) { renderConnect('참가 정보를 확인하는 중…'); return; }

    let body = '';
    const s = P.s;
    if (s.screen === 'lobby') body = VIEWS.waiting(P, me);
    else if (s.screen === 'home') body = VIEWS.home(P, me);
    else if (s.screen === 'game' && GAMES[s.gameId] && s.g && VIEWS[s.gameId]) body = VIEWS[s.gameId].ph(P, s.g, me);
    else if (s.screen === 'game') body = waitingCard('TV 화면을 봐 주세요');
    else body = VIEWS.waiting(P, me);

    app.innerHTML = head(P, me) + '<div class="player-body">' + body + '</div>';
    if (s.screen === 'game' && s.gameId === 'drawing' && s.g && s.g.stage === 'draw') {
      initCanvas(P);
    }
    liveTick();
  };

  function computeSoftKey() {
    const s = P.s;
    if (!s || !s.g || s.screen !== 'game') return '';
    const g = s.g;
    if (s.gameId === 'chosung') return (g.hints || []).join('|') + '#' + (g.pts || 0);
    if (s.gameId === 'zoom') return (g.pct || 0) + '#' + (g.pts || 0);
    return '';
  }
  function softPatch() {
    const s = P.s;
    if (!s || !s.g || s.screen !== 'game') return;
    const V = VIEWS[s.gameId];
    if (V && V.soft) { try { V.soft(P, s.g, P.me); } catch (e) {} }
  }

  function computeKey() {
    const s = P.s, me = P.me;
    if (!s) return 'none';
    let k = [s.screen, s.gameId || '-', me ? me.score : 0, me ? me.team : 0].join('|');
    const g = s.g;
    if (g) {
      k += '|' + (g.stage || '') + '|' + (g.round || 0);
      const V = VIEWS[s.gameId];
      if (V && V.pkey) k += '|' + V.pkey(P, g, me);
      k += '|' + (g.subs && g.subs.indexOf(P.pid) >= 0 ? '1' : '0');
    }
    k += '|' + (P.editMode ? 'e' : '') + '|' + (P.priv ? P.priv.word : '');
    return k;
  }

  function head(P, me) {
    const a = U.avatar(me.avatar);
    const t = Number(me.team) || 1;
    return '<div class="player-head">' +
      '<div class="av-badge">' + a.emoji + '</div>' +
      '<div><div class="nm">' + U.esc(me.name) + '</div>' +
      '<div class="meta" style="color:' + TEAM_COLORS[t - 1] + '">' + U.esc((P.s.teams && P.s.teams[t - 1]) || (t + '팀')) + ' · ' + U.fmt(me.score) + '점</div></div>' +
      '<span class="spacer"></span>' +
      '<span class="pill tiny">방 ' + U.esc(P.s.room) + '</span></div>';
  }

  /* ------------------------------------------------ live updates */
  let tickTimer = null;
  function liveTick() {
    if (tickTimer) return;
    tickTimer = setInterval(function () {
      if (!P.s || P.state !== 'play') return;
      U.$$('[data-live="subs"]').forEach(function (el) {
        const g = P.s.g;
        if (!g) return;
        const total = P.s.players.length;
        el.textContent = (g.subs ? g.subs.length : 0) + ' / ' + total + '명';
      });
      U.$$('[data-live="timer"]').forEach(function (el) {
        const g = P.s.g;
        if (!g || !g.endsAt) return;
        const left = Math.max(0, g.endsAt - Date.now());
        el.textContent = (left / 1000).toFixed(1) + '초';
        el.classList.toggle('warn', left < 5000);
      });
      U.$$('[data-live="clock"]').forEach(function (el) {
        const g = P.s.g;
        if (!g || !g.endsAt) return;
        const left = Math.max(0, g.endsAt - Date.now());
        const s = Math.ceil(left / 1000);
        el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      });
    }, 200);
  }

  /* ============================================================
     VIEWS
     ============================================================ */
  const VIEWS = {};

  /* ---------- 대기 / 홈 ---------- */
  VIEWS.waiting = function (P, me) {
    const s = P.s;
    const teams = [1, 2, 3, 4].map(function (t) {
      const n = s.players.filter(function (p) { return Number(p.team) === t && p.online; }).length;
      return '<div class="team-opt" style="cursor:default;color:' + TEAM_COLORS[t - 1] + '">' +
        '<span class="sw" style="background:' + TEAM_COLORS[t - 1] + '"></span>' + U.esc(s.teams[t - 1]) + ' · ' + n + '명</div>';
    }).join('');
    return '<div class="waiting" style="justify-content:flex-start;padding-top:10px">' +
      '<div class="big-emoji">🎄</div>' +
      '<div class="msg">TV 화면을 봐 주세요!</div>' +
      '<div class="small muted">진행자가 곧 게임을 시작해요.<br>가족끼리 같은 팀으로 모여 앉으면 더 재미있어요.</div>' +
      '<div class="team-pick" style="width:100%;margin-top:10px">' + teams + '</div>' +
      '<div class="footnote">내 캐릭터: ' + U.avatar(me.avatar).emoji + ' ' + U.esc(me.name) + '</div></div>';
  };

  VIEWS.home = function (P, me) {
    const s = P.s;
    const ranked = s.players.slice().sort(function (a, b) { return b.score - a.score; });
    const myRank = ranked.findIndex(function (p) { return p.pid === me.pid; }) + 1;
    const rows = ranked.slice(0, 8).map(function (p, i) {
      const a = U.avatar(p.avatar);
      const t = Number(p.team) || 1;
      return '<div class="lb-row' + (p.pid === me.pid ? ' top1' : '') + '" style="grid-template-columns:26px 24px 1fr auto">' +
        '<div class="rank">' + (i === 0 ? '🥇' : i + 1) + '</div>' +
        '<div style="font-size:16px;text-align:center">' + a.emoji + '</div>' +
        '<div class="nm" style="font-size:14px">' + U.esc(p.name) + '<span class="team-tag" style="background:' + TEAM_COLORS[t - 1] + '">' + U.esc(s.teams[t - 1]) + '</span></div>' +
        '<div class="sc" style="font-size:16px">' + U.fmt(p.score) + '</div></div>';
    }).join('');
    const tMax = Math.max(1, ...[0, 1, 2, 3].map(function (i) {
      return s.players.filter(p => Number(p.team) === i + 1).reduce((a, p) => a + p.score, 0);
    }));
    const teams = [0, 1, 2, 3].map(function (i) {
      const sc = s.players.filter(p => Number(p.team) === i + 1).reduce((a, p) => a + p.score, 0);
      return '<div class="tt-row" style="grid-template-columns:56px 1fr auto">' +
        '<div class="tt-name" style="color:' + TEAM_COLORS[i] + ';font-size:12px">' + U.esc(s.teams[i]) + '</div>' +
        '<div class="tt-bar" style="height:12px"><div class="tt-fill" style="width:' + Math.round(sc / tMax * 100) + '%;background:' + TEAM_COLORS[i] + '"></div></div>' +
        '<div class="tt-score" style="font-size:14px">' + U.fmt(sc) + '</div></div>';
    }).join('');
    return '<div class="player-card center">' +
        '<div class="small muted" style="font-weight:800;letter-spacing:.1em">내 순위</div>' +
        '<div style="font-family:var(--display);font-size:clamp(40px,12vw,56px);color:var(--burgundy);line-height:1.1">' + (me.score > 0 ? myRank + '위' : '—') + '</div>' +
        '<div class="small muted">' + U.fmt(me.score) + '점 · TV에 게임이 곧 시작돼요</div>' +
      '</div>' +
      '<div class="player-card"><div class="board-title" style="font-size:16px">🏆 개인 순위</div><div class="lb">' + rows + '</div></div>' +
      '<div class="player-card"><div class="board-title" style="font-size:16px">🚩 가족팀</div><div class="team-total">' + teams + '</div></div>';
  };

  /* ---------- 공통 조각 ---------- */
  function submittedCard(P, label, sub) {
    return '<div class="player-card submitted">' +
      '<div class="big">✅</div>' +
      '<div style="font-size:18px;font-weight:900">' + U.esc(label || '제출 완료!') + '</div>' +
      '<div class="small muted">' + U.esc(sub || 'TV 화면에서 결과를 기다려요') + '</div>' +
      (P.editMode ? '' : '<button class="btn btn-sm btn-ghost" data-pl="edit">다시 쓰기</button>') +
      '</div>';
  }
  function waitingCard(msg) {
    return '<div class="player-card center" style="padding:26px 18px">' +
      '<div style="font-size:40px">⏳</div>' +
      '<div style="font-weight:800;margin-top:6px">' + U.esc(msg || 'TV 화면을 봐 주세요') + '</div>' +
      '<div class="small muted" style="margin-top:4px">진행자가 다음 단계로 넘기면 여기에 나타나요</div></div>';
  }
  function inputAnswer(P, id, ph, btn, val) {
    return '<input class="answer-input" id="' + id + '" maxlength="40" placeholder="' + U.esc(ph) + '" value="' + U.esc(val || '') + '" ' +
      'autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '<button class="btn btn-primary btn-xl btn-block" data-pl="send" data-target="' + id + '">' + (btn || '제출') + '</button>';
  }
  function lastSent(P, game, round) {
    return (P.sent && P.sent.game === game && P.sent.round === round) ? P.sent.v : '';
  }

  /* ---------- 🔔 스피드 버저 (세 게임 공통) ---------- */
  function pidName(P, pid) {
    const p = (P.s.players || []).find(function (x) { return x.pid === pid; });
    return p ? p.name : '참가자';
  }
  function pidAv(P, pid) {
    const p = (P.s.players || []).find(function (x) { return x.pid === pid; });
    return U.avatar(p && p.avatar).emoji;
  }
  function buzzBody(P, g, me, cfg) {
    cfg = cfg || {};
    if (g.winner) {
      if (g.winner.pid === me.pid) {
        return '<div class="center"><div class="bz-big">🔔</div><div class="bz-title">정답!</div>' +
          '<div class="pill ok big-pill">+' + g.winner.pts + '점</div></div>';
      }
      return '<div class="center"><div class="bz-big">' + pidAv(P, g.winner.pid) + '</div>' +
        '<div class="bz-title">' + U.esc(pidName(P, g.winner.pid)) + ' 정답!</div>' +
        '<div class="small muted">다음 문제를 기다려요</div></div>';
    }
    if ((g.locked || []).indexOf(me.pid) >= 0) {
      return '<div class="center"><div class="bz-big">😅</div><div class="bz-title">이번엔 아웃</div>' +
        '<div class="small muted">' + U.esc(cfg.out || '다음 문제에서 다시 도전!') + '</div>' +
        (g.allOut ? '<div class="pill gold big-pill" style="margin-top:8px">😅 전원 오답! 진행자가 기회를 다시 열 수 있어요</div>' : '') +
        '</div>';
    }
    if (g.buzzPid) {
      if (g.buzzPid === me.pid) {
        return '<div class="center"><div class="bz-big">🔔</div>' +
          '<div class="bz-title">내가 도전!</div>' +
          '<div class="small muted">정답을 말해 보세요. 진행자가 판정해요</div>' +
          '<button class="buzz-btn lock" disabled><span>도전 중…</span></button></div>';
      }
      return '<div class="center"><div class="bz-big">' + pidAv(P, g.buzzPid) + '</div>' +
        '<div class="bz-title">' + U.esc(pidName(P, g.buzzPid)) + ' 도전!</div>' +
        '<div class="small muted">TV에서 정답을 판정해요</div>' +
        '<button class="buzz-btn lock" disabled><span>🔒 잠김</span></button></div>';
    }
    return '<div class="pq">' + U.esc(cfg.title || '정답을 아세요?') + '</div>' +
      '<div class="pq-sub">' + (cfg.sub || '먼저 누른 한 명만 도전해요') + '</div>' +
      '<button class="buzz-btn" data-pl="buzz"><span>🔔 정답!</span></button>' +
      '<div class="small muted center"' + (cfg.footId ? ' id="' + cfg.footId + '"' : '') + '>' + U.esc(cfg.foot || '버저가 울리면 TV 소리가 잠깐 멈춰요') + '</div>';
  }
  function rankPill(pts, rank) {
    if (!pts) return '<div class="pill hot big-pill">아쉬워요!</div>';
    const medal = rank === 1 ? '🥇 1등 · ' : rank === 2 ? '🥈 2등 · ' : rank === 3 ? '🥉 3등 · ' : '';
    return '<div class="pill ok big-pill">' + medal + '+' + pts + '점</div>';
  }

  // delegate player actions
  document.addEventListener('click', function (e) {
    const t = e.target.closest('[data-pl]');
    if (!t || !window.P) return;
    const act = t.dataset.pl;
    if (act === 'edit') { P.editMode = true; P.lastKey = ''; P.render(true); return; }
    if (act === 'send') {
      const inp = document.getElementById(t.dataset.target);
      const v = inp ? inp.value.trim() : '';
      if (!v) { U.toast('답을 적어 주세요'); if (inp) inp.focus(); return; }
      P.net.send({ t: 'ans', v: v });
      P.sent = { round: P.s.g ? P.s.g.round : 0, game: P.s.gameId, v: v };
      P.editMode = false;
      P.lastKey = '';
      U.sfx('ding');
      setTimeout(function () { P.render(true); }, 120);
      return;
    }
    if (act === 'pick') {
      P.net.send({ t: 'pick', v: Number(t.dataset.i) });
      P.myPick = { round: P.s.g ? P.s.g.round : 0, game: P.s.gameId, i: Number(t.dataset.i) };
      U.sfx('ding');
      P.lastKey = '';
      setTimeout(function () { P.render(true); }, 100);
      return;
    }
    if (act === 'buzz') {
      if (t.dataset.sent === '1') return;
      t.dataset.sent = '1';
      P.net.send({ t: 'buzz' });
      U.sfx('buzz');
      t.disabled = true;
      t.innerHTML = '눌렀어요!';
      return;
    }
    if (act === 'stop') {
      const g = P.s.g;
      const startHost = g.startAt || 0;
      const el = Date.now() - (startHost - P.offset);
      P.net.send({ t: 'tap', el: el });
      P.tapped = el;
      U.sfx('ding');
      P.lastKey = '';
      P.render(true);
      return;
    }
    if (act === 'vote') {
      P.net.send({ t: 'vote', v: t.dataset.pid });
      U.sfx('ding');
      t.classList.add('sel');
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    const t = e.target;
    if (!t || !t.id) return;
    if (t.tagName !== 'INPUT') return;
    const btn = document.querySelector('[data-pl="send"][data-target="' + t.id + '"]');
    if (btn) { e.preventDefault(); btn.click(); }
  });

  /* ============================================================
     🎵 노래
     ============================================================ */
  VIEWS.song = {
    pkey: function (P, g) {
      return [g.stage, g.buzzPid || '-', (g.locked || []).indexOf(P.pid) >= 0 ? 'L' : '-',
        g.winner ? (g.winner.pid === P.pid ? 'W' : 'w') : '-', g.allOut ? 'A' : '-'].join(':');
    },
    ph: function (P, g, me) {
      if (g.stage === 'setup') return waitingCard('진행자가 곡을 고르는 중…');
      if (g.stage === 'done') return '<div class="player-card center"><div style="font-size:44px">🎉</div><div style="font-weight:900;font-size:20px">노래 퀴즈 끝!</div></div>';

      if (g.stage === 'reveal') {
        const mine = (g.rows || []).find(r => r.pid === me.pid) || {};
        const won = g.winner && g.winner.pid === me.pid;
        return '<div class="player-card center">' +
          '<div class="small muted">정답</div>' +
          '<div class="pq" style="font-size:clamp(24px,7vw,34px)">' + U.esc(g.song ? g.song.t : '') + '</div>' +
          '<div class="small muted" style="margin-top:4px">' + U.esc(g.song ? g.song.a : '') + '</div>' +
          '<div class="divider"></div>' +
          (won ? '<div class="bz-title">🔔 내가 정답!</div><div class="pill ok big-pill" style="margin-top:6px">+' + g.winner.pts + '점</div>'
            : mine.wrong ? '<div class="pill hot big-pill">아쉬워요, 오답이었어요</div>'
              : g.winner ? '<div class="small muted">다른 사람이 먼저 맞혔어요</div>'
                : '<div class="small muted">이번 곡은 아무도 못 맞혔어요</div>') +
          '</div>';
      }

      return '<div class="player-card">' + buzzBody(P, g, me, {
        title: '이 노래는?',
        sub: '아는 노래면 바로 누르세요!<br>먼저 누른 한 명만 도전해요',
        foot: '버저가 울리면 TV 소리가 잠깐 멈춰요'
      }) + '</div>';
    }
  };

  /* ============================================================
     🔍 줌아웃
     ============================================================ */
  VIEWS.zoom = {
    soft: function (P, g) {
      U.$$('[data-zoom-pct]').forEach(function (el) { el.textContent = g.pct + '%'; });
    },
    pkey: function (P, g) {
      return [g.stage, g.mode || 'buzz', g.buzzPid || '-', (g.locked || []).indexOf(P.pid) >= 0 ? 'L' : '-',
        (g.okPids || []).indexOf(P.pid) >= 0 ? 'O' : '-',
        g.winner ? (g.winner.pid === P.pid ? 'W' : 'w') : '-',
        g.subs.indexOf(P.pid) >= 0 ? 'S' : '-', g.allOut ? 'A' : '-'].join(':');
    },
    ph: function (P, g, me) {
      if (g.stage === 'setup' || g.stage === 'photoSetup') return waitingCard('진행자가 사진을 고르는 중…');
      if (g.stage === 'done') return '<div class="player-card center"><div style="font-size:44px">🖼️</div><div style="font-weight:900;font-size:20px">끝!</div></div>';
      if (g.stage === 'reveal') {
        const mine = (g.rows || []).find(r => r.pid === me.pid) || {};
        return '<div class="player-card center">' +
          '<div class="small muted">정답</div>' +
          '<div class="pq">' + U.esc(g.name || '') + '</div><div class="divider"></div>' +
          '<div class="small muted">내 답</div>' +
          '<div style="font-size:20px;font-weight:900;margin:4px 0">' + (mine.v ? U.esc(mine.v) : '(없음)') + '</div>' +
          rankPill(mine.pts, mine.rank) + '</div>';
      }
      if (g.mode === 'order') {
        if ((g.okPids || []).indexOf(me.pid) >= 0) {
          return '<div class="player-card center"><div class="bz-big">✅</div>' +
            '<div class="bz-title">정답!</div><div class="small muted">제출이 빠를수록 높은 점수 · 등수를 기다려요</div></div>';
        }
        const done = g.subs.indexOf(me.pid) >= 0 && !P.editMode;
        if (done) {
          return submittedCard(P, '답을 냈어요', '진행자가 정답을 공개하면 등수가 나와요');
        }
        return '<div class="player-card">' +
          '<div class="pq">이 사진 속 물건은?</div>' +
          '<div class="pq-sub">지금 <span data-zoom-pct>' + g.pct + '%</span>만 보여요. 빨리 맞힐수록 높은 등수!<br>1등 100 · 2등 70 · 3등 50점</div>' +
          '<div class="divider"></div>' +
          inputAnswer(P, 'zoom-in', '정답을 적어 주세요', '제출하기', lastSent(P, 'zoom', g.round)) + '</div>';
      }
      return '<div class="player-card">' + buzzBody(P, g, me, {
        title: '이 사진 속 물건은?',
        sub: '지금 <span data-zoom-pct>' + g.pct + '%</span>만 보여요. 먼저 누른 한 명만 도전!',
        foot: '정답이면 지금 단계 점수 ' + (g.pts || 100) + '점'
      }) + '</div>';
    }
  };

  /* ============================================================
     🧠 텔레파시
     ============================================================ */
  VIEWS.telepathy = {
    pkey: function (P, g) { return g.stage + ':' + (g.answers ? 'a' : ''); },
    ph: function (P, g, me) {
      if (g.stage === 'setup') return waitingCard('진행자가 질문을 고르는 중…');
      if (g.stage === 'done') return '<div class="player-card center"><div style="font-size:44px">🧠</div><div style="font-weight:900;font-size:20px">끝!</div></div>';
      if (g.stage === 'reveal') {
        const mine = g.myAnswer;
        let extra = '';
        if (g.mode === 'team' && g.teamRes) {
          const tm = g.teamRes.teams.find(t => t.team === Number(me.team));
          if (tm) {
            extra = '<div class="divider"></div><div class="small muted">우리 팀 답</div><div style="margin-top:6px">' +
              tm.rows.map(function (r) {
                const a = U.avatar(r.avatar);
                return '<div class="row" style="justify-content:space-between;font-size:14px;padding:4px 0">' +
                  '<span>' + a.emoji + ' ' + U.esc(r.name) + '</span>' +
                  '<span style="font-weight:800">' + (r.v || '-') + (r.pts ? ' <b style="color:var(--forest)">+' + r.pts + '</b>' : '') + '</span></div>';
              }).join('') + '</div>';
          }
        } else if (g.majRes) {
          const myRow = (g.majRes.rows || []).find(r => r.pid === me.pid) || {};
          extra = '<div class="divider"></div><div class="small muted">가장 많은 답</div>' +
            '<div style="font-size:20px;font-weight:900;margin-top:4px">' + U.esc(g.choices[g.majRes.best]) + '</div>' +
            '<div class="pill ' + (myRow.win ? 'ok' : 'hot') + '" style="margin-top:8px">' +
            (myRow.win ? '적중! +100' : '아쉬워요') + '</div>';
        }
        return '<div class="player-card center"><div class="pq" style="font-size:20px">' + U.esc(g.q) + '</div>' + extra + '</div>';
      }
      const myIdxSaved = (P.myPick && P.myPick.game === 'telepathy' && P.myPick.round === g.round) ? P.myPick.i : null;
      let myIdx = myIdxSaved;
      if (g.answers && g.answers[me.pid] != null) myIdx = g.answers[me.pid];
      const picked = myIdx != null ? g.choices[myIdx] : null;
      return '<div class="player-card">' +
        '<div class="pq" style="font-size:clamp(20px,5.4vw,26px)">' + U.esc(g.q) + '</div>' +
        '<div class="pq-sub">' + (g.mode === 'team' ? '우리 가족이 고를 것 같은 답을 골라요' : '대부분이 고를 것 같은 답을 골라요') + '</div>' +
        '<div class="divider"></div>' +
        '<div class="choice-list">' + g.choices.map(function (c, i) {
          return '<button class="choice-btn' + (myIdx === i ? ' sel' : '') + '" data-pl="pick" data-i="' + i + '">' +
            '<span class="num">' + (i + 1) + '</span>' + U.esc(c) + '</button>';
        }).join('') + '</div>' +
        (picked ? '<div class="small muted center" style="margin-top:8px">‘' + U.esc(picked) + '’ 선택됨 · 다시 누르면 바뀌어요</div>' : '') +
        '</div>' +
        '<div class="pstatus"><span class="pill">답한 사람 <span data-live="subs">' + g.subs.length + ' / ' + P.s.players.length + '명</span></span></div>';
    }
  };

  /* ============================================================
     🔤 초성
     ============================================================ */
  function chosungHintsHtml(g) {
    return (g.hints || []).map(function (h) {
      return '<div class="pill" style="width:100%;justify-content:flex-start;margin-bottom:6px;white-space:normal;text-align:left">💡 ' + U.esc(h) + '</div>';
    }).join('');
  }
  VIEWS.chosung = {
    // 힌트가 추가돼도 화면 전체를 다시 그리지 않는다 — 입력 중인 답·버저 누른 상태 유지
    soft: function (P, g) {
      const hb = document.getElementById('cs-hints');
      if (hb) hb.innerHTML = chosungHintsHtml(g);
      const fb = document.getElementById('cs-foot');
      if (fb) fb.textContent = '버저 정답이면 지금 ' + (g.pts || 100) + '점 (힌트를 들을수록 점수가 줄어요)';
    },
    pkey: function (P, g) {
      return [g.stage, g.mode || 'buzz', g.buzzPid || '-',
        (g.locked || []).indexOf(P.pid) >= 0 ? 'L' : '-',
        (g.okPids || []).indexOf(P.pid) >= 0 ? 'O' : '-',
        g.winner ? (g.winner.pid === P.pid ? 'W' : 'w') : '-',
        g.subs.indexOf(P.pid) >= 0 ? 'S' : '-', g.allOut ? 'A' : '-'].join(':');
    },
    ph: function (P, g, me) {
      if (g.stage === 'setup') return waitingCard('진행자가 문제를 고르는 중…');
      if (g.stage === 'done') return '<div class="player-card center"><div style="font-size:44px">🔤</div><div style="font-weight:900;font-size:20px">끝!</div></div>';
      if (g.stage === 'reveal') {
        const mine = (g.rows || []).find(r => r.pid === me.pid) || {};
        return '<div class="player-card center"><div class="small muted">정답</div>' +
          '<div class="pq">' + U.esc(g.answer || '') + '</div><div class="divider"></div>' +
          '<div class="small muted">내 답</div>' +
          '<div style="font-size:20px;font-weight:900;margin:4px 0">' + (mine.v ? U.esc(mine.v) : '(없음)') + '</div>' +
          rankPill(mine.pts, mine.rank) + '</div>';
      }
      const hintBox = '<div id="cs-hints" style="margin-top:10px">' + chosungHintsHtml(g) + '</div>';
      /* 첫 힌트 = 큰 카테고리 (문제가 열리자마자 항상 보임) */
      const catBox = '<div class="center" style="margin-top:8px"><div class="small muted" style="font-weight:800">첫 힌트 · 큰 카테고리</div>' +
        '<span class="pill gold big-pill" id="cs-cat" style="margin-top:4px">📂 ' + U.esc(g.category || '') + '</span></div>';
      const choseongBox = catBox + '<div class="center" style="margin-top:6px;font-family:var(--display);font-size:clamp(38px,12vw,54px);color:var(--burgundy);letter-spacing:.14em">' + U.esc(g.choseong) + '</div>';

      if (g.mode === 'order') {
        if ((g.okPids || []).indexOf(me.pid) >= 0) {
          return '<div class="player-card center">' + choseongBox + hintBox +
            '<div class="divider"></div><div class="bz-big">✅</div><div class="bz-title">정답!</div>' +
            '<div class="small muted">제출이 빠를수록 높은 점수 · 등수를 기다려요</div></div>';
        }
        const done = g.subs.indexOf(me.pid) >= 0 && !P.editMode;
        if (done) {
          return '<div class="player-card center">' + choseongBox + hintBox +
            '<div class="divider"></div><div style="font-size:34px">✅</div><div style="font-weight:900">제출했어요</div>' +
            '<button class="btn btn-sm btn-ghost" style="margin-top:10px" data-pl="edit">다시 쓰기</button></div>';
        }
        return '<div class="player-card">' + choseongBox + hintBox +
          '<div class="divider"></div>' +
          inputAnswer(P, 'cs-in', '정답을 적어 주세요', '제출하기', lastSent(P, 'chosung', g.round)) +
          '<div class="small muted center" style="margin-top:8px">정답자 중 빨리 낸 순서로 1등 100 · 2등 70 · 3등 50점</div>' +
          '</div>';
      }
      return '<div class="player-card">' + choseongBox + hintBox +
        '<div class="divider"></div>' +
        buzzBody(P, g, me, {
          title: '정답을 아세요?',
          sub: '먼저 누른 한 명만 도전해요',
          footId: 'cs-foot',
          foot: '버저 정답이면 지금 ' + (g.pts || 100) + '점 (힌트를 들을수록 점수가 줄어요)'
        }) + '</div>';
    }
  };

  /* ============================================================
     ⏱️ 스톱워치
     ============================================================ */
  VIEWS.stopwatch = {
    pkey: function (P, g) { return g.stage + ':' + g.count + ':' + (g.subs.indexOf(P.pid) >= 0 ? 1 : 0); },
    ph: function (P, g, me) {
      if (g.stage !== 'run') P.tapped = null;
      if (g.stage === 'setup') return waitingCard('진행자가 준비 중이에요');
      if (g.stage === 'result') {
        const row = (g.rows || []).find(r => r.pid === me.pid);
        return '<div class="player-card center"><div style="font-size:40px">⏱️</div>' +
          (row ? '<div style="font-family:var(--display);font-size:52px;color:var(--burgundy);line-height:1.1">' + (row.ms / 1000).toFixed(2) + '초</div>' +
            '<div class="small muted">오차 ' + (Math.abs(row.ms - 10000) / 1000).toFixed(2) + '초</div>' +
            '<div class="pill gold big-pill" style="margin-top:8px">+' + row.pts + '점</div>'
            : '<div style="font-weight:800">기록이 없어요</div>') + '</div>';
      }
      if (g.stage === 'count') {
        return '<div class="player-card center" style="padding:34px 18px">' +
          '<div style="font-size:15px;font-weight:800;color:var(--ink-soft)">눈을 감아요</div>' +
          '<div style="font-family:var(--display);font-size:clamp(70px,22vw,110px);color:var(--burgundy);line-height:1">' + (g.count) + '</div>' +
          '<div class="small muted">사라지는 순간부터 10초를 세세요</div></div>';
      }
      if (g.stage === 'run') {
        if (g.subs.indexOf(me.pid) >= 0 || P.tapped) {
          return '<div class="player-card center"><div style="font-size:38px">👏</div>' +
            '<div style="font-weight:900;font-size:18px;margin-top:4px">멈췄어요!</div>' +
            '<div class="small muted">TV에서 결과를 확인해요</div></div>';
        }
        return '<div class="center" style="padding-top:6px">' +
          '<div class="small muted">10초라고 느껴질 때 누르세요</div>' +
          '<button class="buzz-btn" data-pl="stop">멈춤!</button>' +
          '<div class="small muted">숫자는 절대 보지 마세요 😄</div></div>';
      }
      return waitingCard('곧 시작해요! 눈 감을 준비~');
    }
  };

  /* ============================================================
     🕵️ 라이어
     ============================================================ */
  VIEWS.liar = {
    pkey: function (P, g) { return g.stage + ':' + (g.subs.indexOf(P.pid) >= 0 ? 1 : 0) + ':' + (P.priv ? P.priv.word : ''); },
    ph: function (P, g, me) {
      if (g.stage === 'setup') return waitingCard('진행자가 단어를 고르는 중…');
      const mine = (g.rows || []).find(r => r.pid === me.pid);
      if (g.stage === 'result') {
        const iAmLiar = !!(P.priv && P.priv.isLiar) || (mine && mine.isLiar);
        return '<div class="player-card center">' +
          '<div style="font-size:40px">' + (iAmLiar ? '😈' : '🙂') + '</div>' +
          '<div style="font-weight:900;font-size:20px">' + (iAmLiar ? '당신이 라이어였어요!' : '당신은 시민!') + '</div>' +
          '<div class="divider"></div>' +
          '<div class="small muted">시민 단어 <b>' + U.esc(g.civilWord) + '</b> · 라이어 단어 <b>' + U.esc(g.liarWord) + '</b></div>' +
          '<div class="pill gold big-pill" style="margin-top:10px">+' + ((mine && mine.pts) || 0) + '점</div></div>';
      }
      const wordBox = function () {
        if (!P.priv) return '<div class="small muted">단어를 받는 중…</div>';
        if (P.priv.word) {
          return '<div class="wordcard" style="min-width:0;width:100%;padding:22px 16px">' +
            '<div class="small muted" style="letter-spacing:.16em">내 단어</div>' +
            '<div class="w' + (P.priv.isLiar ? ' liar-word' : '') + '" style="font-size:clamp(28px,9vw,42px)">' + U.esc(P.priv.word) + '</div>' +
            (P.priv.isLiar ? '<div class="tiny" style="margin-top:6px;color:var(--ink-soft)">당신만 다른 단어예요. 들키지 마세요!</div>' : '') +
            '</div>';
        }
        return '<div class="wordcard" style="min-width:0;width:100%;padding:22px 16px">' +
          '<div class="small muted" style="letter-spacing:.16em">당신은</div>' +
          '<div class="w liar-word" style="font-size:clamp(26px,8vw,38px)">라이어!</div>' +
          '<div class="tiny" style="margin-top:6px">단어는 없어요. 다른 사람 설명을 듣고 눈치껏!</div></div>';
      };
      if (g.stage === 'assign') {
        return '<div class="player-card center">' + wordBox() +
          '<div class="small muted" style="margin-top:10px">옆 사람에게 보이지 않게 확인하세요</div></div>';
      }
      if (g.stage === 'talk') {
        const idx = (g.order || []).findIndex(o => o.pid === me.pid);
        return '<div class="player-card center">' + wordBox() +
          '<div class="divider"></div>' +
          '<div class="small muted">설명 순서</div>' +
          '<div style="font-family:var(--display);font-size:34px;color:var(--burgundy)">' + (idx >= 0 ? (idx + 1) + '번째' : '-') + '</div>' +
          '<div class="pill gold big-pill" style="margin-top:6px">남은 시간 <span data-live="clock">--</span></div>' +
          '<div class="small muted" style="margin-top:8px">한 문장으로 설명하세요. 너무 티나면 안 돼요!</div></div>';
      }
      if (g.stage === 'vote') {
        const voted = g.subs.indexOf(me.pid) >= 0;
        if (voted) {
          return '<div class="player-card center"><div style="font-size:38px">🗳️</div>' +
            '<div style="font-weight:900;font-size:18px">투표 완료!</div>' +
            '<div class="small muted">결과를 기다려요</div></div>';
        }
        return '<div class="player-card">' +
          '<div class="pq" style="font-size:24px">라이어는 누구?</div>' +
          '<div class="pq-sub">설명이 어색했던 사람을 지목하세요</div><div class="divider"></div>' +
          '<div class="choice-list">' + P.s.players.filter(p => p.pid !== me.pid).map(function (p) {
            const a = U.avatar(p.avatar);
            return '<button class="choice-btn" data-pl="vote" data-pid="' + p.pid + '"><span style="font-size:20px">' + a.emoji + '</span>' + U.esc(p.name) + '</button>';
          }).join('') + '</div></div>';
      }
      return waitingCard('TV 화면을 봐 주세요');
    }
  };

  /* ============================================================
     🎨 그림
     ============================================================ */
  VIEWS.drawing = {
    pkey: function (P, g) {
      return g.stage + ':' + (g.subs.indexOf(P.pid) >= 0 ? 1 : 0) +
        ':' + ((g.votedSubs || []).indexOf(P.pid) >= 0 ? 'V' : '-');
    },
    ph: function (P, g, me) {
      if (g.stage === 'setup') return waitingCard('진행자가 준비 중이에요');
      if (g.stage === 'done') return '<div class="player-card center"><div style="font-size:44px">🎨</div><div style="font-weight:900;font-size:20px">끝!</div></div>';
      if (g.stage === 'draw') {
        const done = g.subs.indexOf(me.pid) >= 0;
        if (done) {
          return '<div class="player-card center"><div style="font-size:38px">🖼️</div>' +
            '<div style="font-weight:900;font-size:18px">제출 완료!</div>' +
            '<div class="small muted">TV 갤러리에서 만나요</div></div>' +
            '<div class="pstatus"><span class="pill">제출 <span data-live="subs">' + g.subs.length + ' / ' + P.s.players.length + '명</span></span></div>';
        }
        return '<div class="player-card" style="padding:12px">' +
          '<div class="row" style="justify-content:space-between;margin-bottom:8px">' +
          '<div style="font-family:var(--display);font-size:18px;color:var(--burgundy)">' + U.esc(g.prompt) + '</div>' +
          '<span class="pill hot" data-live="timer">' + g.seconds + '초</span></div>' +
          '<canvas class="draw-canvas" id="draw-cv" width="480" height="480"></canvas>' +
          '<div class="draw-tools" style="margin-top:8px" id="draw-tools">' +
          ['#2B1B1F', '#B22C3B', '#1F4D3A', '#C9A227', '#3E6B8A', '#8A5A3B', '#E88AA0'].map(function (c, i) {
            return '<button class="swatch' + (i === 0 ? ' sel' : '') + '" data-color="' + c + '" style="background:' + c + '"></button>';
          }).join('') +
          '<button class="btn btn-sm" id="draw-undo">↶</button>' +
          '<button class="btn btn-sm" id="draw-clear">지우기</button></div>' +
          '<button class="btn btn-primary btn-block btn-lg" style="margin-top:8px" id="draw-send">제출하기</button>' +
          '<div class="small muted center" id="draw-state" style="margin-top:6px">다 그렸으면 제출하기! 시간 안에 내면 갤러리에 올라가요</div></div>';
      }
      if (g.stage === 'gallery' || g.stage === 'vote') {
        const voted = (g.stage === 'vote' ? (g.votedSubs || []) : g.subs).indexOf(me.pid) >= 0;
        const candidates = P.s.players.filter(function (p) { return g.subs.indexOf(p.pid) >= 0 && p.pid !== me.pid; });
        if (g.stage === 'vote' && !voted) {
          if (!candidates.length) {
            return '<div class="player-card center"><div style="font-size:36px">🖼️</div>' +
              '<div style="font-weight:900;font-size:17px">투표할 작품이 없어요</div>' +
              '<div class="small muted">다른 사람이 아직 안 냈어요. TV를 봐 주세요!</div></div>';
          }
          return '<div class="player-card">' +
            '<div class="pq" style="font-size:22px">최고의 그림은?</div>' +
            '<div class="pq-sub">‘' + U.esc(g.prompt) + '’ — 하나만 골라 주세요</div><div class="divider"></div>' +
            '<div class="choice-list">' + candidates.map(function (p) {
              const a = U.avatar(p.avatar);
              return '<button class="choice-btn" data-pl="vote" data-pid="' + p.pid + '"><span style="font-size:20px">' + a.emoji + '</span>' + U.esc(p.name) + '의 그림</button>';
            }).join('') + '</div></div>';
        }
        return '<div class="player-card center"><div style="font-size:38px">' +
          (g.stage === 'vote' ? '🗳️' : '🖼️') + '</div>' +
          '<div style="font-weight:900;font-size:18px">' + (g.stage === 'vote' ? '투표 완료!' : '갤러리를 TV에서 봐요') + '</div>' +
          '<div class="small muted">TV 갤러리에서 모두의 그림을 확인하세요</div></div>';
      }
      if (g.stage === 'result') {
        const w = (g.winners || []).find(x => x.pid === me.pid);
        return '<div class="player-card center"><div style="font-size:40px">🎨</div>' +
          '<div style="font-weight:900;font-size:18px">' + (w ? (w.votes ? w.votes + '표! 축하해요' : '참여 점수 획득') : '수고했어요!') + '</div>' +
          '<div class="small muted">참가 점수 +50은 모두에게!</div></div>';
      }
      return waitingCard();
    }
  };

  /* ============================================================
     🎁 룰렛
     ============================================================ */
  VIEWS.roulette = {
    pkey: function (P, g) { return g.stage + ':' + (g.result ? g.result.label : ''); },
    ph: function (P, g, me) {
      if (g.spinning) return '<div class="player-card center"><div style="font-size:44px;animation:spin 1.2s linear infinite;display:inline-block">🎡</div>' +
        '<div style="font-weight:900;font-size:18px;margin-top:6px">룰렛이 돌아가요!</div></div>';
      if (g.result) {
        return '<div class="player-card center"><div style="font-size:40px">🎁</div>' +
          '<div style="font-family:var(--display);font-size:34px;color:var(--burgundy)">' + U.esc(g.result.label) + '</div>' +
          '<div class="small muted">대상: ' + U.esc(g.result.targetLabel) + '</div>' +
          (g.applied ? '<div class="pill ok big-pill" style="margin-top:8px">점수에 반영됐어요</div>' : '') + '</div>';
      }
      return waitingCard('TV의 룰렛을 봐 주세요!');
    }
  };

  /* ============================================================
     그림판
     · touch-action:none + touchmove preventDefault → 그리다 화면이 스크롤·새로고침되지 않는다
     · 같은 라운드에서 화면이 다시 그려져도 초안(P.drawDraft)을 되살린다 — 캔버스가 하얗게 리셋되지 않음
     · 제출 버튼: 빈 캔버스는 거르고, 누르면 '제출 중…'으로 잠근다. 전송이 실패하거나 3초 안에
       호스트 확인(내가 subs 에 들어옴)이 없을 때만 다시 누를 수 있게 풀어 준다
     ============================================================ */
  function saveDrawDraft() {
    const g = P.s && P.s.g;
    if (!P.s || P.s.gameId !== 'drawing' || !g || g.stage !== 'draw') return;
    const cv = document.getElementById('draw-cv');
    if (!cv || !P.drawInk) return;
    try { P.drawDraft = { round: g.round, img: cv.toDataURL('image/png') }; } catch (e) {}
  }

  function initCanvas(P) {
    const cv = document.getElementById('draw-cv');
    if (!cv || P.drawingBound) return;
    P.drawingBound = true;
    const round = P.s.g.round;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2B1B1F';
    let drawing = false;
    let last = null;
    const stack = [];
    P.drawInk = (P.drawInkRound === round) && !!P.drawInk;
    // 같은 라운드에서 다시 그려진 캔버스 — 초안을 되살린다 (다시 세팅되는 것처럼 보이지 않게)
    if (P.drawDraft && P.drawDraft.round === round && P.drawDraft.img) {
      const im = new Image();
      im.onload = function () { try { ctx.drawImage(im, 0, 0, cv.width, cv.height); } catch (e) {} };
      im.src = P.drawDraft.img;
      P.drawInk = true;
      P.drawInkRound = round;
    }

    function pos(e) {
      const r = cv.getBoundingClientRect();
      const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
      return {
        x: (t.clientX - r.left) / r.width * cv.width,
        y: (t.clientY - r.top) / r.height * cv.height
      };
    }
    function start(e) {
      if (e.type === 'mousedown' && e.button !== 0) return;
      if (e.type === 'touchstart' && e.touches && e.touches.length > 1) return;   // 두 손가락은 무시
      e.preventDefault();
      drawing = true;
      last = pos(e);
      try { stack.push(ctx.getImageData(0, 0, cv.width, cv.height)); } catch (err) {}
      if (stack.length > 12) stack.shift();
    }
    function move(e) {
      if (!drawing) return;
      if (e.type === 'touchmove' && e.touches && e.touches.length > 1) return;
      e.preventDefault();
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
      P.drawInk = true;
      P.drawInkRound = round;
    }
    function end() {
      if (!drawing) return;
      drawing = false;
      if (P.drawInk) {
        try { P.drawDraft = { round: round, img: cv.toDataURL('image/png') }; } catch (err) {}
      }
    }

    cv.addEventListener('mousedown', start);
    cv.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    cv.addEventListener('touchstart', start, { passive: false });
    cv.addEventListener('touchmove', move, { passive: false });
    cv.addEventListener('touchend', end);
    cv.addEventListener('touchcancel', end);

    const tools = document.getElementById('draw-tools');
    if (tools) {
      tools.addEventListener('click', function (e) {
        const sw = e.target.closest('[data-color]');
        if (sw) {
          ctx.strokeStyle = sw.dataset.color;
          U.$$('.swatch', tools).forEach(function (b) { b.classList.toggle('sel', b === sw); });
          return;
        }
        if (e.target.id === 'draw-undo' && stack.length) {
          ctx.putImageData(stack.pop(), 0, 0);
          P.drawInk = true; P.drawInkRound = round;
          try { P.drawDraft = { round: round, img: cv.toDataURL('image/png') }; } catch (err) {}
          return;
        }
        if (e.target.id === 'draw-clear') {
          try { stack.push(ctx.getImageData(0, 0, cv.width, cv.height)); } catch (err) {}
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, cv.width, cv.height);
          P.drawInk = false; P.drawInkRound = 0; P.drawDraft = null;
          return;
        }
      });
    }

    const send = document.getElementById('draw-send');
    if (send) {
      send.addEventListener('click', function () {
        const g = P.s && P.s.g;
        if (!P.net || !g || g.stage !== 'draw') return;
        if (P.drawSending && P.drawSending.round === round) return;   // 이미 제출 중 — 중복 클릭 무시
        if (P.drawSending && P.drawSending.round === g.round) return;
        if (!P.drawInk) {
          U.toast('먼저 그림을 그려 주세요', 'warn');
          const st = document.getElementById('draw-state');
          if (st) st.textContent = '캔버스에 손가락으로 먼저 그려 주세요';
          return;
        }
        // 전송용 작은 그림: 최대 480px JPEG 0.65 (가볍고 빨리 도착)
        let url = '';
        try {
          const small = document.createElement('canvas');
          small.width = 480; small.height = 480;
          const sctx = small.getContext('2d');
          sctx.fillStyle = '#fff';
          sctx.fillRect(0, 0, 480, 480);
          sctx.drawImage(cv, 0, 0, 480, 480);
          url = small.toDataURL('image/jpeg', 0.65);
        } catch (err) { url = ''; }
        if (!url || url.indexOf('data:image/') !== 0) {
          U.toast('그림을 저장하지 못했어요. 다시 한 번 눌러 주세요', 'warn');
          return;
        }
        send.disabled = true;
        send.textContent = '제출 중…';
        const st = document.getElementById('draw-state');
        if (st) st.textContent = 'TV로 보내는 중…';
        const okSent = P.net.send({ t: 'draw', img: url, round: round });
        if (!okSent) {
          send.disabled = false;
          send.textContent = '제출하기';
          if (st) st.textContent = '연결을 다시 맞추는 중이에요. 잠시 뒤 한 번 더 눌러 주세요';
          return;
        }
        P.drawSending = { round: round, at: Date.now() };
        P.drawDraft = null;
        U.sfx('ding');
        // 3초 안에 호스트 확인(내가 subs 에 들어옴)이 없으면 다시 누를 수 있게 푼다
        setTimeout(function () {
          if (!P.drawSending || P.drawSending.round !== round) return;
          const gg = P.s && P.s.g;
          if (gg && gg.stage === 'draw' && (gg.subs || []).indexOf(P.pid) >= 0) return;   // 도착 확인
          if (!gg || gg.stage !== 'draw') return;
          P.drawSending = null;
          const b = document.getElementById('draw-send');
          if (b) { b.disabled = false; b.textContent = '다시 제출하기'; }
          const s2 = document.getElementById('draw-state');
          if (s2) s2.textContent = '아직 도착하지 않았어요 — 한 번 더 눌러 주세요';
        }, 3000);
      });
    }
    P.drawingBoundRef = cv;
  }

  P.initCanvasIfNeeded = function () { };

  window.PlayerApp = P;
})();
