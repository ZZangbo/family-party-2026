/* ============================================================
   game: 🕵️ 라이어 게임
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'liar');

  function sendWord(H, pid) {
    const g = H.g;
    if (!g.roles || !g.roles[pid]) return;
    H.net.send(pid, { t: 'word', word: g.roles[pid].word, isLiar: g.roles[pid].isLiar, stage: g.stage });
  }
  function sendAll(H) {
    H.s.players.forEach(function (p) { sendWord(H, p.pid); });
  }

  function assign(H) {
    const g = H.g;
    const players = H.s.players.filter(function (p) { return p.online; });
    if (players.length < 3) { U.toast('3명 이상이어야 라이어 게임을 할 수 있어요', 'warn'); return false; }
    const pair = U.pick(window.LIAR_PAIRS);
    const liars = U.shuffle(players.map(p => p.pid)).slice(0, Math.min(g.liarCount, players.length - 2));
    g.civilWord = pair.a;
    g.liarWord = pair.b;
    g.roles = {};
    players.forEach(function (p) {
      const isLiar = liars.indexOf(p.pid) >= 0;
      g.roles[p.pid] = {
        isLiar: isLiar,
        word: g.wordMode === 'only' ? null : (isLiar ? g.liarWord : g.civilWord)
      };
    });
    g.order = U.shuffle(players.map(p => p.pid));
    g.votes = {};
    g.stage = 'assign';
    return true;
  }

  function tally(H) {
    const g = H.g;
    const counts = {};
    Object.keys(g.votes).forEach(function (v) { counts[v] = (counts[v] || 0) + 1; });
    let top = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > top) top = counts[k]; });
    const topPids = Object.keys(counts).filter(function (k) { return counts[k] === top; });
    const liars = Object.keys(g.roles).filter(function (pid) { return g.roles[pid].isLiar; });
    const caught = liars.some(function (l) { return topPids.indexOf(l) >= 0; });
    return { counts: counts, top: top, topPids: topPids, liars: liars, caught: caught };
  }

  function ptsFor(H, pid) {
    const g = H.g;
    if (!g.roles || !g.roles[pid]) return 0;
    if (!Object.keys(g.votes || {}).length) return 0;
    const t = tally(H);
    const me = g.roles[pid];
    if (me.isLiar) return t.caught ? 0 : 200;
    if (t.caught) {
      const voted = g.votes[pid];
      return voted && g.roles[voted] && g.roles[voted].isLiar ? 100 : 0;
    }
    return 100;
  }

  G.liar = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        round: 0,
        total: 3,
        liarCount: 1,
        minutes: 3,
        wordMode: 'similar',
        roles: null,
        order: [],
        votes: {},
        civilWord: '',
        liarWord: '',
        endsAt: 0
      };
    },
    leave: function () { H.clearTimer(); },

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'result';
      const orderNames = (g.order || []).map(function (pid) {
        const p = H.player(pid);
        return p ? { pid: pid, name: p.name, avatar: p.avatar } : null;
      }).filter(Boolean);
      return {
        stage: g.stage,
        round: g.round,
        total: g.total,
        liarCount: g.liarCount,
        endsAt: g.endsAt,
        minutes: g.minutes,
        order: orderNames,
        subs: Object.keys(g.votes || {}),
        revealed: rev,
        civilWord: rev ? g.civilWord : null,
        liarWord: rev ? g.liarWord : null,
        liars: rev ? (tally(H).liars || []) : [],
        rows: rev ? H.s.players.map(function (p) {
          const r = g.roles[p.pid] || {};
          return {
            pid: p.pid, name: p.name, avatar: p.avatar,
            isLiar: !!r.isLiar, votes: tally(H).counts[p.pid] || 0, pts: ptsFor(H, p.pid),
            voted: g.votes[p.pid] || null
          };
        }) : null
      };
    },

    mcSecret: function (H) {
      const g = H.g;
      const nameOf = function (pid) { const p = H.player(pid) || {}; return { pid: pid, name: p.name || '?', avatar: p.avatar || 'bear' }; };
      return {
        civilWord: g.civilWord || '',
        liarWord: g.liarWord || '',
        wordMode: g.wordMode,
        roles: g.roles ? JSON.parse(JSON.stringify(g.roles)) : null,
        order: (g.order || []).map(nameOf),
        liars: g.roles ? Object.keys(g.roles).filter(function (pid) { return g.roles[pid].isLiar; }).map(function (pid) {
          const p = H.player(pid) || {};
          return { pid: pid, name: p.name || '?', avatar: p.avatar || 'bear' };
        }) : [],
        votes: Object.keys(g.votes || {}).map(function (pid) {
          const p = H.player(pid) || {};
          const tp = H.player(g.votes[pid]) || {};
          return { pid: pid, name: p.name || '?', target: g.votes[pid], targetName: tp.name || '?' };
        }),
        endsAt: g.endsAt,
        minutes: g.minutes
      };
    },

    onJoin: function (H, pid) {
      if (H.g && H.g.roles && H.g.stage !== 'setup' && H.g.stage !== 'result') sendWord(H, pid);
    },

    tv: function (H, el) {
      const g = H.g;
      if (g.stage === 'setup') return tvSetup(H, el);
      if (g.stage === 'assign') {
        el.innerHTML = '<div class="tv-title">🕵️ 단어가 도착했어요</div>' +
          '<div class="tv-sub">폰을 가리고 자기 단어만 확인하세요.<br>한 명(또는 두 명)만 <b>조금 다른 단어</b>를 받았어요.</div>' +
          '<div class="tv-huge" style="font-size:clamp(40px,7vw,90px)">🤫</div>' +
          '<div class="stat-row" id="liar-live"></div>' +
          '<div class="small muted">모두 확인했으면 아래 <b>발언 시작</b>을 눌러 주세요.</div>';
        G.liar.refresh(H);
        return;
      }
      if (g.stage === 'talk') {
        const order = (g.order || []).map(function (pid, i) {
          const p = H.player(pid);
          if (!p) return '';
          const a = U.avatar(p.avatar);
          return '<span class="order-item"><span class="n">' + (i + 1) + '</span>' + a.emoji + ' ' + U.esc(p.name) + '</span>';
        }).join('');
        el.innerHTML = '<div class="tv-title">한 사람씩 한 문장으로 설명하세요</div>' +
          '<div class="order-list" style="margin:6px 0 4px">' + order + '</div>' +
          '<div class="timer-big" id="liar-timer">--</div>' +
          '<div class="tv-sub">순서대로 돌아가며 <b>한 문장</b>씩! 너무 노골적으로 말하면 라이어가 들켜요 😉</div>' +
          '<div class="stat-row"><span class="pill gold big-pill">투표는 타이머가 끝난 뒤</span></div>';
        startTimerDisplay(H);
        return;
      }
      if (g.stage === 'vote') {
        el.innerHTML = '<div class="tv-title">🕵️ 라이어는 누구일까요?</div>' +
          '<div class="tv-sub">폰에서 한 명을 지목해 주세요. 자기 자신은 안 돼요.</div>' +
          '<div class="tv-huge" style="font-size:clamp(40px,7vw,90px)">🗳️</div>' +
          '<div class="stat-row" id="liar-live"></div>';
        G.liar.refresh(H);
        return;
      }
      if (g.stage === 'result') return tvResult(H, el);
      el.innerHTML = '<div class="tv-huge">🕵️</div><div class="tv-title">라이어 게임</div>' +
        '<div class="tv-sub">한 명만 다른 단어를 받았어요. 설명을 듣고 라이어를 찾아내세요!</div>' +
        '<div class="small muted">시작을 누르면 단어가 각자 폰으로 갑니다.</div>';
    },

    refresh: function (H) {
      const live = document.getElementById('liar-live');
      if (!live) return;
      const g = H.g;
      if (g.stage === 'assign') {
        live.innerHTML = '<span class="pill">참가자 ' + Object.keys(g.roles || {}).length + '명 · 라이어 ' + g.liarCount + '명</span>';
      } else if (g.stage === 'vote') {
        const n = Object.keys(g.votes || {}).length;
        const total = Object.keys(g.roles || {}).length;
        live.innerHTML = '<span class="pill' + (n >= total ? ' ok' : '') + '">' + n + ' / ' + total + '명 투표</span>';
      }
    },

    controls: function (H, bar) {
      const g = H.g;
      if (g.stage === 'setup') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="begin">단어 나눠주기</button>';
        return;
      }
      if (g.stage === 'assign') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
          '<button class="btn btn-sm" data-ctl="resend">단어 다시 보내기</button><span class="spacer"></span>' +
          '<button class="btn btn-forest btn-lg" data-ctl="talk">발언 시작 →</button>';
        return;
      }
      if (g.stage === 'talk') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="vote">시간 종료 · 투표 시작 →</button>';
        return;
      }
      if (g.stage === 'vote') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-forest btn-lg" data-ctl="result">결과 공개 →</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
        '<button class="btn btn-primary btn-lg" data-ctl="apply">점수 적용 → 다음 판</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'begin') {
        const ds = (t && t.dataset) || {};
        if (ds.liarCount != null && ds.liarCount !== '') g.liarCount = Number(ds.liarCount);
        else { const n = document.querySelector('[data-ctl="liarCount"]'); if (n) g.liarCount = Number(n.value); }
        if (ds.liarMin != null && ds.liarMin !== '') g.minutes = Number(ds.liarMin);
        else { const m = document.querySelector('[data-ctl="liarMin"]'); if (m) g.minutes = Number(m.value); }
        if (ds.liarWord != null && ds.liarWord !== '') g.wordMode = ds.liarWord;
        else { const wm = document.querySelector('[data-ctl="liarWord"]'); if (wm) g.wordMode = wm.value; }
        if (ds.liarTotal != null && ds.liarTotal !== '') g.total = Number(ds.liarTotal);
        else { const tot = document.querySelector('[data-ctl="liarTotal"]'); if (tot) g.total = Number(tot.value); }
        g.round = 1;
        if (!assign(H)) return;
        H.lastSig = '';
        H.bump();
        sendAll(H);
        return;
      }
      if (act === 'resend') { sendAll(H); U.toast('단어를 다시 보냈어요'); return; }
      if (act === 'talk') {
        g.stage = 'talk';
        g.endsAt = Date.now() + g.minutes * 60000;
        H.lastSig = '';
        H.bump();
        return;
      }
      if (act === 'vote') {
        H.clearTimer();
        g.stage = 'vote';
        H.lastSig = '';
        H.bump();
        return;
      }
      if (act === 'result') {
        H.clearTimer();
        g.stage = 'result';
        H.lastSig = '';
        H.bump();
        U.sfx('win');
        return;
      }
      if (act === 'apply') {
        H.s.players.forEach(function (p) {
          const v = ptsFor(H, p.pid);
          if (v) H.addScore(p.pid, v);
        });
        U.toast('점수를 반영했어요', 'ok');
        g.round++;
        if (g.round > g.total) {
          g.stage = 'setup'; g.round = 0;
          H.bump();
          return;
        }
        g.roles = null; g.votes = {}; g.order = []; g.civilWord = ''; g.liarWord = '';
        if (!assign(H)) return;
        H.lastSig = '';
        H.bump();
        sendAll(H);
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (msg.t === 'vote' && g.stage === 'vote') {
        const target = String(msg.v || '');
        if (target === pid) return;
        if (!g.roles || !g.roles[target]) return;
        g.votes[pid] = target;
        U.sfx('tick');
        H.bumpOnly();
      }
    }
  };

  function startTimerDisplay(H) {
    H.clearTimer();
    const el = document.getElementById('liar-timer');
    const tick = function () {
      const left = Math.max(0, H.g.endsAt - Date.now());
      const s = Math.ceil(left / 1000);
      if (el) {
        el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        el.classList.toggle('warn', left < 30000);
      }
      if (left <= 0) { H.clearTimer(); if (el) el.textContent = '0:00'; }
    };
    tick();
    H.setTimer(tick, 500);
  }

  function tvSetup(H, el) {
    el.innerHTML =
      '<div class="tv-title">🕵️ 라이어 게임</div>' +
      '<div class="tv-sub">모두 같은 단어를 받지만, <b>한 명만 다른 단어</b>를 받아요.<br>' +
      '순서대로 한 문장씩 설명하고, 다 같이 라이어를 지목하세요.</div>' +
      '<div class="setup-grid" style="margin-top:6px">' +
      '<div class="setup-field"><label>라이어 수</label><select class="select" data-ctl="liarCount">' +
      '<option value="1">1명</option><option value="2">2명</option></select></div>' +
      '<div class="setup-field"><label>발언 시간</label><select class="select" data-ctl="liarMin">' +
      [2, 3, 5].map(m => '<option value="' + m + '"' + (m === 3 ? ' selected' : '') + '>' + m + '분</option>').join('') +
      '</select></div>' +
      '<div class="setup-field"><label>라이어 단어</label><select class="select" data-ctl="liarWord">' +
      '<option value="similar">비슷한 다른 단어 (추천)</option><option value="only">"당신은 라이어!" 만</option></select></div>' +
      '<div class="setup-field"><label>판 수</label><select class="select" data-ctl="liarTotal">' +
      [1, 3, 5].map(n => '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>' + n + '판</option>').join('') +
      '</select></div></div>' +
      '<div class="small muted" style="margin-top:10px">예: 시민은 <b>떡볶이</b>, 라이어는 <b>라면</b>. 3명 이상 필요해요.</div>';
  }

  function tvResult(H, el) {
    const g = H.g;
    const t = tally(H);
    const liarNames = t.liars.map(function (pid) {
      const p = H.player(pid);
      return p ? p.name : '?';
    }).join(', ');
    const cards = H.s.players.map(function (p) {
      const r = g.roles[p.pid] || {};
      const a = U.avatar(p.avatar);
      const votes = t.counts[p.pid] || 0;
      return '<div class="ans-card ' + (r.isLiar ? 'no' : 'ok') + '" style="cursor:default">' +
        '<span style="font-size:20px">' + a.emoji + '</span>' +
        '<div style="flex:1"><div class="who">' + U.esc(p.name) + (r.isLiar ? ' 🕵️' : '') + '</div>' +
        '<div class="val tiny">' + (r.isLiar ? '라이어 · ' + (g.wordMode === 'only' ? '단어 없음' : U.esc(g.liarWord)) : U.esc(g.civilWord)) + '</div></div>' +
        '<div class="mark">' + (votes ? '🗳️' + votes : '') + '</div>' +
        '<div class="edithint">+' + ptsFor(H, p.pid) + '</div></div>';
    }).join('');
    el.innerHTML =
      '<div class="tv-title">' + (t.caught ? '🕵️ 라이어 검거 성공!' : '😈 라이어 승리!') + '</div>' +
      '<div class="tv-sub">라이어는 <b>' + U.esc(liarNames) + '</b> · 시민 단어 <b>' + U.esc(g.civilWord) + '</b> / 라이어 단어 <b>' + U.esc(g.liarWord) + '</b></div>' +
      '<div class="ans-grid">' + cards + '</div>' +
      '<div class="small muted">검거 성공: 라이어를 지목한 시민 +100, 라이어 0 · 실패: 라이어 +200, 시민 +100</div>';
  }
})();
