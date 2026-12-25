/* ============================================================
   mc.js — 🎤 진행자(MC) 전용 폰 화면 (?mc=1&room=3579)
   · TV(호스트)에 'mc' 역할로 접속한다 (참가자 명단·점수판에는 안 들어감)
   · 호스트가 mc 에게만 보내는 비밀 정보(정답·라이어 등)를 받아 크게 표시
   · ⭕ 정답 / ❌ 오답 / 정답 공개 / 다음 곡 / 힌트 / 점수 조정 등을 폰에서 제어
   ============================================================ */
(function () {
  'use strict';

  const MC = {
    s: null,
    net: null,
    room: '',
    pid: '__mc__',
    connected: false,
    lastKey: '',
    sel: {},
    screen: 'connect'
  };
  window.MC = MC;

  function esc(s) { return U.esc(s); }
  function findPlayer(st, pid) {
    return (st.players || []).find(function (p) { return p.pid === pid; }) || null;
  }
  function avOf(p) { return U.avatar(p && p.avatar).emoji; }

  /* ------------------------------------------------ boot */
  MC.boot = function (room) {
    document.body.classList.add('mode-mc');
    MC.room = (room || '').trim();
    if (!/^\d{4}$/.test(MC.room)) { renderRoomEntry(); return; }
    connect();
  };

  function renderRoomEntry() {
    MC.screen = 'entry';
    document.getElementById('app').innerHTML =
      '<div class="mc-entry-page">' +
        '<div style="font-size:52px">🎤</div>' +
        '<h1>진행자(MC) 전용</h1>' +
        '<div class="mc-note">사회 볼 분만 여세요. 정답이 보이는 화면이에요.</div>' +
        '<label class="mc-field"><span>방 코드 (TV 화면의 4자리)</span>' +
        '<input class="code-input" id="mc-room" inputmode="numeric" maxlength="4" placeholder="0000"></label>' +
        '<button class="mc-btn mc-primary mc-big" id="mc-room-go">진행자로 접속 →</button>' +
      '</div>';
    const inp = document.getElementById('mc-room');
    const go = function () {
      const v = (inp.value || '').replace(/\D/g, '').slice(0, 4);
      if (!/^\d{4}$/.test(v)) { U.toast('4자리 방 코드를 입력해 주세요', 'warn'); inp.focus(); return; }
      MC.room = v;
      try { history.replaceState(null, '', location.pathname + '?mc=1&room=' + v); } catch (e) {}
      connect();
    };
    document.getElementById('mc-room-go').addEventListener('click', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }

  function renderConnect(msg, reload) {
    document.getElementById('app').innerHTML =
      '<div class="waiting"><div class="big-emoji">🎤</div>' +
        '<div class="msg">' + esc(msg || 'TV 방에 연결하는 중…') + '</div>' +
        '<div class="small muted">방 코드 ' + esc(MC.room) + ' · TV 화면이 켜져 있어야 해요</div>' +
        (reload ? '<button class="mc-btn mc-primary mc-big" id="mc-reload" style="margin-top:16px" onclick="location.reload()">새로고침</button>' : '') +
      '</div>';
  }

  function connect() {
    MC.screen = 'connect';
    MC.s = null;
    MC.lastKey = '';
    renderConnect(NET.stageText('signal', { room: MC.room }));
    if (!MC.net) {
      MC.net = new NET.PlayerNet({
        joinInfo: function () { return { name: '진행자', avatar: 'santa', team: 1, role: 'mc' }; },
        onOpen: function () {
          // 같은 브라우저(로컬)에서도 join 을 보낸다 — role:'mc' 로 등록된다
          MC.net.send({ t: 'join', pid: MC.pid, name: '진행자', avatar: 'santa', team: 1, role: 'mc' });
        },
        onData: onHostData,
        onClose: function () {
          MC.connected = false;
          if (MC.s) { MC.lastKey = ''; render(); }
          else renderConnect('다시 연결하는 중…');
        },
        onStage: function (stage, info) {
          if (MC.net && MC.net.localMode) return;
          const msg = NET.stageText(stage, info);
          if (stage === 'giveup') { MC.connected = false; renderConnect(msg, true); return; }
          if (!MC.s) renderConnect(msg);
        },
        onGiveUp: function () {
          MC.connected = false;
          renderConnect('연결이 끊겼어요. 새로고침해 주세요.', true);
        }
      });
    }
    MC.net.start(MC.room, MC.pid);
  }

  /* ------------------------------------------------ messages */
  function onHostData(msg) {
    if (!msg || !msg.t) return;
    if (msg.t === 'mc_hi' || msg.t === 'mc_state') {
      MC.s = msg.s;
      MC.connected = true;
      MC.screen = 'mc';
      if (MC.net && MC.net.joinedOk) MC.net.joinedOk();
      render();
      return;
    }
    // 참가자용 state 브로드캐스트는 무시 (mc_state 를 따로 받는다)
  }

  /* ------------------------------------------------ helpers */
  function send(act, data) {
    if (!MC.net) return;
    MC.net.send({ t: 'mc_action', act: act, data: data || {} });
    U.sfx('tick');
  }
  function valOf(id, def) {
    const el = document.getElementById(id);
    if (el && el.value) return el.value;
    if (MC.sel[id] != null) return MC.sel[id];
    return def != null ? String(def) : '';
  }

  function btn(label, act, opts) {
    opts = opts || {};
    let attrs = ' class="mc-btn ' + (opts.cls || '') + '" data-mc-act="' + esc(act) + '"';
    if (opts.ds) attrs += ' data-mc-ds="' + esc(JSON.stringify(opts.ds)) + '"';
    if (opts.disabled) attrs += ' disabled';
    if (opts.attrs) attrs += ' ' + opts.attrs;
    return '<button' + attrs + '>' + label + '</button>';
  }

  function sel(id, label, opts, defVal) {
    const cur = MC.sel[id] != null ? String(MC.sel[id]) : String(defVal);
    return '<label class="mc-field"><span>' + esc(label) + '</span>' +
      '<select class="mc-select" id="' + esc(id) + '" data-mc-sel="1">' +
      opts.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select></label>';
  }

  function answerCard(main, sub, label, meta) {
    if (!main) return '<div class="mc-card mc-answer empty"><div class="mc-answer-label">' + esc(label || '정답') + '</div><div class="mc-answer-sub">아직 정답 정보가 없어요</div></div>';
    return '<div class="mc-card mc-answer">' +
      '<div class="mc-answer-label">' + esc(label || '정답 · 참가자에게 숨김') + '</div>' +
      '<div class="mc-answer-main">' + esc(main) + '</div>' +
      (sub ? '<div class="mc-answer-sub">' + esc(sub) + '</div>' : '') +
      (meta ? '<div class="mc-answer-meta">' + esc(meta) + '</div>' : '') +
      '</div>';
  }

  function lockedNote(wrong, st) {
    if (!wrong || !wrong.length) return '';
    return '<div class="mc-note">이번 라운드 아웃: ' + wrong.map(function (pid) {
      const p = findPlayer(st, pid);
      return '😅 ' + esc(p ? p.name : '?');
    }).join(' ') + '</div>';
  }

  function allOutNote(sec) {
    if (!sec || !sec.allOut) return '';
    return '<div class="mc-allout">😅 <b>전원 오답!</b><br>🔄 <b>기회 다시 열기</b> 로 전원 재도전, 또는 ⏭ <b>정답 공개</b></div>';
  }
  function reopenBtn(sec) {
    if (!sec || !sec.wrong || !sec.wrong.length) return '';
    return btn('🔄 전원 기회 다시 열기', 'reopen', { cls: 'mc-gold mc-big' });
  }

  function challengerCard(st, pid, pts) {
    const p = findPlayer(st, pid);
    return '<div class="mc-buzz">' +
      '<div class="mc-buzz-emoji">🔔</div>' +
      '<div class="mc-buzz-name">' + avOf(p) + ' ' + esc(p ? p.name : '?') + ' 도전!</div>' +
      '<div class="mc-buzz-sub">정답이면 +' + pts + '점</div>' +
      '<div class="mc-judge">' +
        '<button class="mc-btn mc-ok mc-big" data-mc-act="right">⭕ 정답 (+' + pts + ')</button>' +
        '<button class="mc-btn mc-bad mc-big" data-mc-act="wrong">❌ 오답 (다음 사람)</button>' +
      '</div></div>';
  }

  function answerRowsHtml(rows, st, opts) {
    opts = opts || {};
    if (!rows || !rows.length) return '<div class="mc-note">아직 제출한 사람이 없어요.</div>';
    let okRank = 0;
    return '<div class="mc-list">' + rows.map(function (r) {
      const p = findPlayer(st, r.pid) || r;
      let badge = '';
      if (r.ok) { okRank++; badge = okRank <= 3 ? ['🥇', '🥈', '🥉'][okRank - 1] + okRank + '등' : '정답'; }
      return '<div class="mc-item ' + (r.ok ? 'ok' : 'no') + '">' +
        '<span class="mc-av">' + avOf(p) + '</span>' +
        '<span class="mc-item-name">' + esc(r.name || (p && p.name) || '?') + (badge ? ' <b class="mc-badge">' + badge + '</b>' : '') + '</span>' +
        '<span class="mc-item-val">' + esc(r.v || '') + '</span>' +
        '<span class="mc-item-mark">' + (r.ok ? '✅' : '❌') + '</span>' +
        '</div>';
    }).join('') + '</div>';
  }

  function scoreList(st) {
    const list = (st.players || []).slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
    if (!list.length) {
      return '<div class="mc-card center muted">아직 참가자가 없어요.<br>참가자 폰으로 방 코드 <b>' + esc(st.room) + '</b> 로 들어오세요.</div>';
    }
    return '<div class="mc-card">' +
      '<div class="mc-h2">🏆 점수판 · 수동 조정</div>' +
      '<div class="mc-list">' + list.map(function (p) {
        const tm = (st.teams || [])[(Number(p.team) || 1) - 1] || '';
        return '<div class="mc-score-row' + (p.online ? '' : ' off') + '">' +
          '<span class="mc-av">' + avOf(p) + '</span>' +
          '<span class="mc-name">' + esc(p.name) + '<span class="mc-team">' + esc(tm) + '</span></span>' +
          '<span class="mc-sc">' + U.fmt(p.score) + '</span>' +
          '<button class="mc-mini" data-mc-act="adjust_score" data-pid="' + esc(p.pid) + '" data-delta="-10">−10</button>' +
          '<button class="mc-mini" data-mc-act="adjust_score" data-pid="' + esc(p.pid) + '" data-delta="10">+10</button>' +
          '</div>';
      }).join('') + '</div></div>';
  }

  /* ------------------------------------------------ render */
  function render() {
    if (!MC.s) return;
    const st = MC.s;
    const key = JSON.stringify(st, function (k, v) { return k === 't' ? undefined : v; });
    if (key === MC.lastKey) return;
    MC.lastKey = key;
    const app = document.getElementById('app');
    app.innerHTML = topBar(st) + '<div class="mc-body">' + body(st) + '</div>';
  }

  function topBar(st) {
    const title = st.screen === 'lobby' ? '게임 고르기' : (st.screen === 'home' ? '홈' : '진행 중');
    return '<div class="mc-top">' +
      '<div class="mc-brand">🎤 <span>진행자(MC)</span></div>' +
      '<span class="mc-room">방 ' + esc(st.room) + '</span>' +
      '<span class="mc-conn ' + (MC.connected ? 'ok' : 'off') + '">' + (MC.connected ? '● 연결됨' : '○ 재연결 중…') + '</span>' +
      (st.screen !== 'lobby' ? '<button class="mc-topbtn" data-mc-act="go_home">홈</button>' : '') +
      '</div>' +
      '<div class="mc-titlebar">' + esc(title) + ' · 참가자 ' + (st.players || []).filter(function (p) { return p.online; }).length + '명</div>';
  }

  function body(st) {
    if (st.screen === 'lobby') return lobbyPanel(st);
    if (st.screen === 'home') return homePanel(st);
    if (st.screen === 'game' && st.gameId) return gamePanel(st);
    return '<div class="mc-card center muted">TV 화면을 확인해 주세요.</div>';
  }

  function lobbyPanel(st) {
    const online = (st.players || []).filter(function (p) { return p.online; }).length;
    return '<div class="mc-card mc-hero">' +
        '<div class="mc-hero-emoji">🎤</div>' +
        '<div class="mc-hero-title">진행자 모드</div>' +
        '<div class="mc-note">이 화면에만 정답이 보여요.<br>TV와 참가자 폰에는 정답이 숨겨져 있어요.</div>' +
        '<div class="mc-row center-row"><span class="pill gold">방 ' + esc(st.room) + '</span><span class="pill ok">' + online + '명 접속</span></div>' +
        '<button class="mc-btn mc-primary mc-big" data-mc-act="go_home">게임 고르기 →</button>' +
      '</div>' + scoreList(st);
  }

  function homePanel(st) {
    const games = window.GAMES_META.map(function (g) {
      return '<button class="mc-game" style="border-left-color:' + g.color + '" data-mc-act="select_game" data-game="' + esc(g.id) + '">' +
        '<span class="mc-game-emoji">' + g.emoji + '</span>' +
        '<span class="mc-game-t"><b>' + esc(g.name) + '</b><small>' + esc(g.desc) + '</small></span>' +
        '</button>';
    }).join('');
    return '<div class="mc-card"><div class="mc-h">게임을 고르세요</div><div class="mc-games">' + games + '</div></div>' + scoreList(st);
  }

  function gameHead(st, gmeta) {
    return '<div class="mc-gamehead"><span class="mc-gamehead-emoji">' + gmeta.emoji + '</span><span>' + esc(gmeta.name) + '</span></div>';
  }

  function gamePanel(st) {
    const g = st.g || {};
    const sec = st.secret || {};
    const meta = window.GAMES_META.find(function (x) { return x.id === st.gameId; }) || { emoji: '🎮', name: st.gameId };
    let inner = '';
    if (st.gameId === 'song') inner = songPanel(st, g, sec);
    else if (st.gameId === 'zoom') inner = zoomPanel(st, g, sec);
    else if (st.gameId === 'chosung') inner = chosungPanel(st, g, sec);
    else if (st.gameId === 'telepathy') inner = telepathyPanel(st, g, sec);
    else if (st.gameId === 'stopwatch') inner = stopwatchPanel(st, g, sec);
    else if (st.gameId === 'liar') inner = liarPanel(st, g, sec);
    else if (st.gameId === 'drawing') inner = drawingPanel(st, g, sec);
    else if (st.gameId === 'roulette') inner = roulettePanel(st, g, sec);
    return gameHead(st, meta) + inner;
  }

  /* ============================================================
     🎵 노래 맞추기
     ============================================================ */
  function songPanel(st, g, sec) {
    if (g.stage === 'setup') {
      const eras = window.SONG_ERAS || [{ id: 'all', label: '전체' }];
      const sel = Array.isArray(sec.eras) ? sec.eras : [];
      return '<div class="mc-card"><div class="mc-h2">노래 종류 선택 <small>· 여러 개 함께 고르기</small></div><div class="mc-chips">' +
        eras.map(function (e) {
          const on = e.id === 'all' ? !sel.length : sel.indexOf(e.id) >= 0;
          return '<button class="mc-chip' + (on ? ' on' : '') + '" data-mc-act="era" data-mc-ds="' + esc(JSON.stringify({ era: e.id })) + '">' + (on ? '✓ ' : '') + esc(e.label) + '</button>';
        }).join('') +
        '</div><div class="mc-note">여러 장르를 함께 켜 두면 그 장르들을 한데 섞어서 출제해요. <b>전체</b>를 누르면 모든 곡에서 섞어요.</div>' +
        btn('🎵 게임 시작', 'begin', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'done') {
      return '<div class="mc-card center"><div class="mc-hero-emoji">🎉</div><div class="mc-hero-title">노래 맞추기 끝!</div>' +
        btn('점수판으로', 'go_home', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    const ans = sec.song;
    const answer = answerCard(ans ? ans.t : null, ans ? ans.a : '', '🎵 정답 · 참가자에게 숨김', ans ? (sec.eraLabel || ans.era || '') : '');
    if (g.stage === 'reveal') {
      const w = g.winner ? findPlayer(st, g.winner.pid) : null;
      return answer +
        '<div class="mc-card">' +
        (w ? '<div class="mc-win">' + avOf(w) + ' ' + esc(w.name) + ' 정답! +' + g.winner.pts + '점</div>'
          : '<div class="mc-note">아무도 못 맞혔어요 · 정답은 위에 있어요</div>') +
        '<div class="mc-row">' +
          btn('🔁 다시 듣기', 'play-again', { cls: 'mc-ghost' }) +
          btn('다음 곡 →', 'apply', { cls: 'mc-primary mc-big' }) +
        '</div></div>';
    }
    // play
    const audioLbl = sec.audioState === 'playing' ? '♪ 재생 중' : sec.audioState === 'loading' ? '음원 준비 중…' : sec.audioState === 'error' ? '재생 오류 · 자동 넘김' : '음원 준비 완료';
    let h = answer;
    h += '<div class="mc-card">' +
      '<div class="mc-row"><span class="pill gold">' + g.round + ' / ' + g.total + ' 문제</span><span class="pill">' + esc(audioLbl) + '</span>' +
      '<span class="pill">' + (sec.played && sec.played.length ? '들은 길이 ' + Math.max.apply(null, sec.played) + '초' : '아직 안 들려줌') + '</span></div>' +
      '<div class="mc-note">지금 정답이면 <b>+' + (sec.pts || 0) + '점</b></div>';
    if (g.buzzPid) {
      h += challengerCard(st, g.buzzPid, sec.pts || 0);
    } else {
      h += '<div class="mc-wait">🔔 버저 기다리는 중…</div>' + lockedNote(sec.wrong, st) + allOutNote(sec);
    }
    h += '<div class="mc-h2">인트로 재생</div><div class="mc-chips">' +
      [1, 3, 5, 10, 30].map(function (s) {
        return '<button class="mc-snip" data-mc-act="snip" data-mc-ds="' + esc(JSON.stringify({ sec: String(s) })) + '">' + s + '초</button>';
      }).join('') + '</div>';
    h += '<div class="mc-chips" style="margin-top:8px">' +
      btn('▶ TV 소리 켜기', 'resume', { cls: 'mc-ghost' }) +
      btn('⏭ 다른 곡', 'skip', { cls: 'mc-ghost' }) +
      btn('⏭ 정답 공개·패스', 'reveal', { cls: 'mc-ghost' }) +
      '</div>' + reopenBtn(sec) + '</div>';
    return h;
  }

  /* ============================================================
     🔍 초근접 사진 줌아웃
     ============================================================ */
  function modeTabs(g) {
    const order = g.mode === 'order';
    return '<div class="mc-chips">' +
      '<button class="mc-chip' + (!order ? ' on' : '') + '" data-mc-act="mode" data-mc-ds="' + esc(JSON.stringify({ mode: 'buzz' })) + '">🔔 스피드 버저</button>' +
      '<button class="mc-chip' + (order ? ' on' : '') + '" data-mc-act="mode" data-mc-ds="' + esc(JSON.stringify({ mode: 'order' })) + '">⌨️ 선착순 입력</button>' +
      '</div>';
  }

  function zoomPanel(st, g, sec) {
    if (g.stage === 'setup') {
      return '<div class="mc-card"><div class="mc-h2">진행 방식</div>' + modeTabs(g) +
        '<div class="mc-note">사진 올리기·확대 중심 정하기는 TV 화면에서 해요.<br>🎉 파티 참석자 모드는 TV에서 얼굴 사진을 올리고 <b>이 사진들로 시작</b>을 누르면 돼요.</div>' +
        btn('🔍 초근접 사진 시작', 'startMix', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'photoSetup') {
      return '<div class="mc-card"><div class="mc-h2">🖼️ 사진 퀴즈 준비</div>' +
        '<div class="mc-note">TV 화면에서 사진을 고르고 확대 중심·정답을 입력한 뒤 <b>이 사진으로 시작</b>을 눌러 주세요. 사진 올리기는 TV에서만 돼요.</div></div>';
    }
    if (g.stage === 'done') {
      return '<div class="mc-card center"><div class="mc-hero-emoji">🖼️</div><div class="mc-hero-title">사진 퀴즈 끝!</div>' +
        btn('점수판으로', 'go_home', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    const answer = answerCard(sec.name || '(이름 없는 사진 — 얼굴을 보고 판정)', (sec.answers || []).filter(function (x, i) { return i > 0; }).join(', '), '🔍 정답 · 참가자에게 숨김', sec.photoSet === 'party' ? '🎉 파티 참석자 모드 · 10%부터' : '🖼️ 일상 사진 · 10%부터');
    if (g.stage === 'reveal') {
      return answer + '<div class="mc-card"><div class="mc-h2">결과</div>' +
        (sec.answerRows && sec.answerRows.length ? answerRowsHtml(sec.answerRows, st) : '<div class="mc-note">제출 답안이 없어요.</div>') +
        btn('점수 적용 → 다음 사진', 'apply', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    const isOrder = g.mode === 'order';
    let h = answer;
    h += '<div class="mc-card">' +
      '<div class="mc-row"><span class="pill gold">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span class="pill">지금 ' + g.pct + '%</span>' +
      '<span class="pill">' + (isOrder ? '⌨️ 선착순 입력' : '🔔 스피드 버저') + '</span></div>';
    if (isOrder) {
      h += '<div class="mc-h2">제출 답안 (' + (sec.answerRows ? sec.answerRows.length : 0) + '명)</div>' +
        answerRowsHtml(sec.answerRows, st);
    } else if (g.buzzPid) {
      h += challengerCard(st, g.buzzPid, g.pts || 0);
    } else {
      h += '<div class="mc-wait">🔔 버저 기다리는 중…</div>' + lockedNote(sec.wrong, st) + allOutNote(sec);
    }
    h += '<div class="mc-chips" style="margin-top:8px">' +
      btn('🔍 조금 더 넓게 → ' + (sec.nextPct ? sec.nextPct + '%' : '끝'), 'step', { cls: 'mc-ghost', disabled: sec.nextPct == null }) +
      btn('⏭ 정답 공개', 'reveal', { cls: 'mc-primary' }) +
      '</div>' + reopenBtn(sec) + '</div>';
    return h;
  }

  /* ============================================================
     🔤 초성 퀴즈
     ============================================================ */
  function chosungPanel(st, g, sec) {
    if (g.stage === 'setup') {
      return '<div class="mc-card"><div class="mc-h2">진행 방식</div>' + modeTabs(g) +
        '<div class="mc-setup-row">' +
        sel('mc-csTier', '단어', [['all', '성경 전체'], ['kid', '7세도 아는 것만']], g.tier || 'all') +
        sel('mc-csTotal', '문제 수', [[5, '5문제'], [8, '8문제'], [10, '10문제'], [12, '12문제']], g.total || 8) +
        '</div>' +
        btn('🔤 게임 시작', 'cho_begin', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'done') {
      return '<div class="mc-card center"><div class="mc-hero-emoji">🔤</div><div class="mc-hero-title">초성 퀴즈 끝!</div>' +
        btn('점수판으로', 'go_home', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    const answer = answerCard(sec.answer, (sec.answersAll || []).filter(function (x, i) { return i > 0; }).join(', '), '🔤 정답 · 참가자에게 숨김', (sec.category ? '📂 ' + sec.category + ' · ' : '') + (sec.choseong || ''));
    if (g.stage === 'reveal') {
      return answer + '<div class="mc-card"><div class="mc-h2">결과</div>' +
        (sec.answerRows && sec.answerRows.length ? answerRowsHtml(sec.answerRows, st) : '<div class="mc-note">제출 답안이 없어요.</div>') +
        btn('점수 적용 → 다음 문제', 'apply', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    const isOrder = g.mode === 'order';
    const hintsAll = sec.hintsAll || [];
    let h = answer;
    h += '<div class="mc-card">' +
      '<div class="mc-row"><span class="pill gold">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span class="pill gold">📂 ' + esc(sec.category || '') + '</span>' +
      '<span class="pill">힌트 ' + g.hintStage + ' / ' + g.hintTotal + '</span>' +
      '<span class="pill">' + (isOrder ? '⌨️ 선착순 입력' : '🔔 스피드 버저') + '</span></div>' +
      '<div class="mc-hints">' + hintsAll.map(function (hint, i) {
        const on = i < g.hintStage;
        return '<div class="mc-hint' + (on ? ' on' : '') + '">' + (on ? '💡 ' + esc(hint) : '❓ 힌트 ' + (i + 1) + ' (아직 숨김)') + '</div>';
      }).join('') + '</div>';
    if (isOrder) {
      h += '<div class="mc-h2">제출 답안 (' + (sec.answerRows ? sec.answerRows.length : 0) + '명)</div>' +
        answerRowsHtml(sec.answerRows, st);
    } else if (g.buzzPid) {
      h += challengerCard(st, g.buzzPid, g.pts || 0);
    } else {
      h += '<div class="mc-wait">🔔 버저 기다리는 중…</div>' + lockedNote(sec.wrong, st) + allOutNote(sec);
    }
    h += '<div class="mc-chips" style="margin-top:8px">' +
      btn('💡 힌트 한 개 더', 'hint', { cls: 'mc-ghost', disabled: g.hintStage >= g.hintTotal }) +
      btn('⏭ 정답 공개', 'reveal', { cls: 'mc-primary' }) +
      '</div>' + reopenBtn(sec) + '</div>';
    return h;
  }

  /* ============================================================
     🧠 텔레파시
     ============================================================ */
  function telepathyPanel(st, g, sec) {
    if (g.stage === 'setup') {
      return '<div class="mc-card"><div class="mc-h2">게임 설정</div><div class="mc-setup-row">' +
        sel('mc-tpMode', '게임 방식', [['team', '가족팀 텔레파시'], ['majority', '다수결 눈치 게임']], g.mode || 'team') +
        sel('mc-tpTotal', '문제 수', [[3, '3문제'], [5, '5문제'], [7, '7문제']], g.total || 5) +
        '</div>' + btn('🧠 게임 시작', 'tp_begin', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'done') {
      return '<div class="mc-card center"><div class="mc-hero-emoji">🧠</div><div class="mc-hero-title">텔레파시 끝!</div>' +
        btn('점수판으로', 'go_home', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    const q = sec.q || { q: g.q, choices: g.choices || [] };
    const qCard = '<div class="mc-card"><div class="mc-q">' + esc(q.q || '') + '</div>' +
      '<div class="mc-chips">' + (q.choices || []).map(function (c, i) {
        return '<span class="mc-choice">' + (i + 1) + '. ' + esc(c) + '</span>';
      }).join('') + '</div></div>';
    if (g.stage === 'reveal') {
      let res = '';
      if (g.mode === 'majority' && g.majRes) {
        res = '<div class="mc-win">가장 많은 답: ' + esc((g.choices || [])[g.majRes.best] || '') + '</div>';
      } else if (g.teamRes && g.teamRes.teams) {
        res = g.teamRes.teams.map(function (tm) {
          const hit = tm.rows.filter(function (r) { return r.pts > 0; });
          return '<div class="mc-note"><b>' + esc(tm.name) + '</b>: ' + (hit.length ? hit.map(function (r) { return esc(r.name) + ' +' + r.pts; }).join(', ') : '겹친 답 없음') + '</div>';
        }).join('');
      }
      return qCard + '<div class="mc-card">' + res +
        '<div class="mc-h2">제출 현황</div>' +
        ((sec.answerNames && sec.answerNames.length) ? '<div class="mc-list">' + sec.answerNames.map(function (r) {
          return '<div class="mc-item"><span class="mc-av">' + avOf(r) + '</span><span class="mc-item-name">' + esc(r.name) + '</span><span class="mc-item-val">' + esc(r.v) + '</span></div>';
        }).join('') + '</div>' : '') +
        btn('점수 적용 → 다음 문제', 'apply', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    // answer
    const total = (st.players || []).filter(function (p) { return p.online; }).length;
    const n = (g.subs || []).length;
    return qCard +
      '<div class="mc-card"><div class="mc-h2">답한 사람 ' + n + ' / ' + total + '명</div>' +
      ((sec.answerNames && sec.answerNames.length) ? '<div class="mc-list">' + sec.answerNames.map(function (r) {
        return '<div class="mc-item"><span class="mc-av">' + avOf(r) + '</span><span class="mc-item-name">' + esc(r.name) + '</span><span class="mc-item-val">' + esc(r.v) + '</span></div>';
      }).join('') + '</div>' : '<div class="mc-note">아직 아무도 안 골랐어요.</div>') +
      btn('📢 일제히 공개!', 'reveal', { cls: 'mc-primary mc-big' }) + '</div>';
  }

  /* ============================================================
     ⏱️ 인간 스톱워치
     ============================================================ */
  function stopwatchPanel(st, g, sec) {
    if (g.stage === 'setup') {
      return '<div class="mc-card"><div class="mc-h2">판 수</div>' +
        sel('mc-swTotal', '판 수', [[1, '1판'], [2, '2판'], [3, '3판'], [5, '5판']], g.total || 3) +
        '<div class="mc-note">3초 카운트다운 뒤 TV에서 숫자가 사라져요. 참가자는 10초라고 느낄 때 폰을 눌러요.</div>' +
        btn('▶ 게임 시작', 'sw_begin', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'done') {
      return '<div class="mc-card center"><div class="mc-hero-emoji">⏱️</div><div class="mc-hero-title">스톱워치 끝!</div>' +
        btn('점수판으로', 'go_home', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'count') {
      return '<div class="mc-card center"><div class="mc-count">' + g.count + '</div>' +
        '<div class="mc-note">카운트다운 중… 3초 뒤 시작!</div>' + btn('결과 보기', 'finish', { cls: 'mc-ghost' }) + '</div>';
    }
    if (g.stage === 'run') {
      const total = (st.players || []).filter(function (p) { return p.online; }).length;
      return '<div class="mc-card center"><div class="mc-hero-emoji">🤫</div>' +
        '<div class="mc-hero-title">10초 세는 중!</div>' +
        '<div class="mc-note">' + (g.round || 1) + ' / ' + g.total + '판 · 멈춘 사람 ' + (g.subs || []).length + ' / ' + total + '명</div>' +
        btn('⏱️ 결과 보기', 'finish', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'result') {
      const rows = (sec.ranked || []).map(function (r, i) {
        const err = Math.abs(r.ms - 10000);
        return '<div class="mc-item ok"><span class="mc-item-name">' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1)) + ' ' + avOf(r) + ' ' + esc(r.name) + '</span>' +
          '<span class="mc-item-val">' + (r.ms / 1000).toFixed(2) + '초 (±' + (err / 1000).toFixed(2) + ')</span>' +
          '<span class="mc-item-mark">+' + r.pts + '</span></div>';
      }).join('');
      return '<div class="mc-card"><div class="mc-h2">결과</div>' + (rows ? '<div class="mc-list">' + rows + '</div>' : '<div class="mc-note">기록이 없어요.</div>') +
        btn('점수 적용 → 다음 판', 'apply', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    return '';
  }

  /* ============================================================
     🕵️ 라이어 게임
     ============================================================ */
  function liarPanel(st, g, sec) {
    if (g.stage === 'setup') {
      return '<div class="mc-card"><div class="mc-h2">게임 설정</div>' +
        '<div class="mc-setup-row">' +
        sel('mc-liarCount', '라이어 수', [[1, '1명'], [2, '2명']], g.liarCount || 1) +
        sel('mc-liarMin', '발언 시간', [[2, '2분'], [3, '3분'], [5, '5분']], g.minutes || 3) +
        sel('mc-liarWord', '라이어 단어', [['similar', '비슷한 다른 단어'], ['only', '"라이어"만']], 'similar') +
        sel('mc-liarTotal', '판 수', [[1, '1판'], [3, '3판'], [5, '5판']], g.total || 3) +
        '</div>' +
        '<div class="mc-note">3명 이상 접속해야 시작돼요.</div>' +
        btn('🕵️ 단어 나눠주기', 'liar_begin', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'result') {
      const caught = g.liars && g.liars.length && g.rows && g.rows.some(function (r) { return r.isLiar && r.votes > 0; });
      return '<div class="mc-card">' +
        '<div class="mc-h2">결과</div>' +
        '<div class="mc-win">시민 단어: ' + esc(g.civilWord || '') + ' · 라이어 단어: ' + esc(g.liarWord || '') + '</div>' +
        '<div class="mc-note">라이어: ' + esc((sec.liars || []).map(function (l) { return l.name; }).join(', ') || '—') + '</div>' +
        btn('점수 적용 → 다음 판', 'apply', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    // assign / talk / vote — 비밀 정보 카드
    const secretBox = '<div class="mc-card mc-secretbox">' +
      '<div class="mc-secret-label">🕵️ 비밀 정보 · 참가자에게 숨김</div>' +
      '<div class="mc-words">' +
        '<div><small>시민 단어</small><b>' + esc(sec.civilWord || '—') + '</b></div>' +
        '<div><small>라이어 단어</small><b class="mc-liar">' + (sec.wordMode === 'only' ? '(단어 없음)' : esc(sec.liarWord || '—')) + '</b></div>' +
      '</div>' +
      '<div class="mc-liar-names">😈 라이어: ' + ((sec.liars || []).map(function (l) { return avOf(l) + ' ' + esc(l.name); }).join(', ') || '—') + '</div>' +
      '</div>';
    if (g.stage === 'assign') {
      const total = Object.keys(sec.roles || {}).length;
      return secretBox + '<div class="mc-card"><div class="mc-note">참가자 ' + total + '명이 각자 단어를 확인해요.<br>모두 확인했으면 <b>발언 시작</b>을 눌러 주세요.</div>' +
        '<div class="mc-chips">' + btn('단어 다시 보내기', 'resend', { cls: 'mc-ghost' }) + btn('발언 시작 →', 'talk', { cls: 'mc-primary mc-big' }) + '</div></div>';
    }
    if (g.stage === 'talk') {
      const order = (sec.order || []).map(function (o, i) {
        return '<div class="mc-order-item"><span>' + (i + 1) + '</span>' + avOf(o) + ' ' + esc(o.name) + '</div>';
      }).join('');
      return secretBox + '<div class="mc-card"><div class="mc-h2">설명 순서</div>' +
        '<div class="mc-order">' + order + '</div>' +
        '<div class="mc-timer-big" data-mc-left="' + (g.endsAt || 0) + '">--</div>' +
        btn('시간 종료 · 투표 시작 →', 'vote', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'vote') {
      const voted = sec.votes || [];
      const total = Object.keys(sec.roles || {}).length;
      const list = voted.length ? '<div class="mc-list">' + voted.map(function (v) {
        return '<div class="mc-item"><span class="mc-item-name">' + esc(v.name) + '</span><span class="mc-item-val">→ ' + esc(v.targetName) + '</span></div>';
      }).join('') + '</div>' : '<div class="mc-note">아직 투표한 사람이 없어요.</div>';
      return secretBox + '<div class="mc-card"><div class="mc-h2">투표 ' + voted.length + ' / ' + total + '명</div>' + list +
        btn('결과 공개 →', 'result', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    return secretBox;
  }

  /* ============================================================
     🎨 그림 퀴즈
     ============================================================ */
  function drawingPanel(st, g, sec) {
    if (g.stage === 'setup') {
      return '<div class="mc-card"><div class="mc-h2">그림 설정</div><div class="mc-setup-row">' +
        sel('mc-drawSec', '그리는 시간', [[10, '10초'], [15, '15초'], [20, '20초'], [30, '30초']], g.seconds || 15) +
        sel('mc-drawTotal', '문제 수', [[1, '1개'], [2, '2개'], [3, '3개'], [4, '4개']], g.total || 3) +
        '</div>' + btn('🎨 그리기 시작', 'draw_begin', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'done') {
      return '<div class="mc-card center"><div class="mc-hero-emoji">🎨</div><div class="mc-hero-title">그림 퀴즈 끝!</div>' +
        btn('점수판으로', 'go_home', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    const promptCard = '<div class="mc-card mc-answer"><div class="mc-answer-label">주제 · TV와 같아요</div><div class="mc-answer-main">' + esc(g.prompt || '') + '</div></div>';
    if (g.stage === 'draw') {
      return promptCard + '<div class="mc-card">' +
        '<div class="mc-row"><span class="pill gold">' + g.round + ' / ' + g.total + ' 문제</span>' +
        '<span class="pill" data-mc-timer="' + (g.endsAt || 0) + '">--</span>' +
        '<span class="pill">제출 ' + (g.subs || []).length + '명</span></div>' +
        btn('그만 받기 → 갤러리', 'toGallery', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'gallery') {
      return promptCard + '<div class="mc-card"><div class="mc-note">작품 ' + (g.subs || []).length + '개 도착! TV 갤러리를 확인하세요.</div>' +
        btn('최고 작품 투표 시작', 'toVote', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'vote') {
      return promptCard + '<div class="mc-card"><div class="mc-note">투표 ' + (g.subs || []).length + '명 참여</div>' +
        btn('결과 공개 →', 'result', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    if (g.stage === 'result') {
      const win = (sec.winners || []).map(function (w, i) {
        return '<div class="mc-item ok"><span class="mc-item-name">' + (i === 0 ? '👑 ' : '') + esc(w.name) + '</span><span class="mc-item-val">♥' + w.votes + '</span><span class="mc-item-mark">+' + w.pts + '</span></div>';
      }).join('');
      return promptCard + '<div class="mc-card"><div class="mc-h2">결과</div>' + (win ? '<div class="mc-list">' + win + '</div>' : '') +
        btn('점수 적용 → 다음 그림', 'apply', { cls: 'mc-primary mc-big' }) + '</div>';
    }
    return promptCard;
  }

  /* ============================================================
     🎁 룰렛
     ============================================================ */
  function roulettePanel(st, g, sec) {
    const opts = (sec.audience || []).map(function (o) { return [o.value, o.label]; });
    const cur = g.targetKind === 'team' ? 'team:' + g.targetTeam : (g.targetKind === 'player' ? 'player:' + g.targetPid : 'random');
    let h = '<div class="mc-card">' +
      '<div class="mc-note">룰렛 판은 TV 화면에 보여요. 여기서 대상과 돌리기를 제어해요.</div>' +
      sel('mc-rtarget', '돌릴 대상', [['random', '🎲 아무나 (랜덤)']].concat(opts), cur);
    if (g.result) {
      h += '<div class="mc-win">' + esc(g.result.targetLabel) + ' → ' + esc(g.result.label) + (g.applied ? ' (반영 완료)' : '') +
        (g.result.explain ? '<div class="mc-note">' + esc(g.result.explain) + '</div>' : '') + '</div>';
    }
    h += '<div class="mc-chips" style="margin-top:8px">';
    if (g.result && !g.applied) h += btn('점수에 반영하기', 'applyNow', { cls: 'mc-ok' });
    h += btn(g.spinning ? '🎡 돌아가는 중…' : '🎡 룰렛 돌리기', 'spin', { cls: 'mc-gold', disabled: !!g.spinning });
    h += '</div></div>';
    return h;
  }

  /* ------------------------------------------------ events */
  document.addEventListener('click', function (e) {
    const b = e.target.closest('[data-mc-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.mcAct;
    if (act === 'adjust_score') { send('adjust_score', { pid: b.dataset.pid, delta: Number(b.dataset.delta) }); return; }
    if (act === 'select_game') { send('select_game', { gameId: b.dataset.game }); return; }
    if (act === 'go_home') { send('go_home'); return; }
    if (act === 'cho_begin') {
      send('begin', { dataset: { tier: valOf('mc-csTier', 'all'), total: valOf('mc-csTotal', '8') } });
      return;
    }
    if (act === 'tp_begin') {
      send('begin', { dataset: { mode: valOf('mc-tpMode', 'team'), total: valOf('mc-tpTotal', '5') } });
      return;
    }
    if (act === 'sw_begin') {
      send('begin', { dataset: { total: valOf('mc-swTotal', '3') } });
      return;
    }
    if (act === 'liar_begin') {
      send('begin', { dataset: {
        liarCount: valOf('mc-liarCount', '1'), liarMin: valOf('mc-liarMin', '3'),
        liarWord: valOf('mc-liarWord', 'similar'), liarTotal: valOf('mc-liarTotal', '3')
      } });
      return;
    }
    if (act === 'draw_begin') {
      send('begin', { dataset: { drawSec: valOf('mc-drawSec', '15'), drawTotal: valOf('mc-drawTotal', '3') } });
      return;
    }
    let ds = {};
    if (b.dataset.mcDs) { try { ds = JSON.parse(b.dataset.mcDs); } catch (err) { ds = {}; } }
    send(act, { dataset: ds });
  });

  document.addEventListener('change', function (e) {
    const s = e.target.closest('[data-mc-sel]');
    if (!s || !s.id) return;
    MC.sel[s.id] = s.value;
    if (s.id === 'mc-rtarget') send('rtarget', { value: s.value });
  });

  /* 남은 시간 표시 (라이어 발언 타이머 · 그림 타이머) */
  setInterval(function () {
    if (!MC.s || !MC.s.g) return;
    U.$$('[data-mc-left]').forEach(function (el) {
      const left = Math.max(0, Number(el.dataset.mcLeft) - Date.now());
      const s = Math.ceil(left / 1000);
      el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      el.classList.toggle('warn', left < 10000);
    });
    U.$$('[data-mc-timer]').forEach(function (el) {
      const left = Math.max(0, Number(el.dataset.mcTimer) - Date.now());
      el.textContent = (left / 1000).toFixed(1) + '초';
      el.classList.toggle('warn', left < 5000);
    });
  }, 300);

  window.McApp = MC;
})();
