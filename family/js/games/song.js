/* ============================================================
   game: 🎵 노래 맞추기 — 3대 가족용 (동요·CCM·찬송가·캐럴·OST·국민 가요·팝송)
   · 폰에는 큰 [🔔 정답!] 버튼만 (텍스트 입력 없음)
   · 가장 먼저 누른 1명이 도전자 → TV에서 ⭕/❌ 판정
   · 버저가 울리면 재생을 멈춰 말소리가 들리게 한다
   · 점수: 들은 길이 [1초 150 · 3초 120 · 5초 100 · 10초 70 · 30초 50], 안 들었으면 100
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'song');

  const SNIPS = [1, 3, 5, 10, 30];
  const SONG_PTS = [[1, 150], [3, 120], [5, 100], [10, 70], [30, 50]];
  const DEFAULT_PTS = 100;

  /* 이번 라운드에 들려준 가장 긴 구간으로 점수를 정한다 */
  function ptsFor(g) {
    const list = (g.played || []).slice().sort(function (a, b) { return b - a; });
    const secs = list[0] || 0;
    if (!secs) return DEFAULT_PTS;
    for (let i = 0; i < SONG_PTS.length; i++) {
      if (secs <= SONG_PTS[i][0]) return SONG_PTS[i][1];
    }
    return SONG_PTS[SONG_PTS.length - 1][1];
  }

  /* ------------------------------------------------------------
     유튜브 IFrame Player (TV 소리만 사용, 화면에는 안 보이게)
     ------------------------------------------------------------ */
  let apiPromise = null;
  let yt = null;            // YT.Player
  let ytReady = false;
  let ytWaiters = [];
  let currentVideo = '';
  let curHost = null;

  function loadApi() {
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve) {
      if (window.YT && window.YT.Player) { resolve(); return; }
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof prev === 'function') { try { prev(); } catch (e) {} }
        resolve();
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = function () { resolve(); };
      document.head.appendChild(s);
    });
    return apiPromise;
  }

  function ensurePlayer(cb) {
    loadApi().then(function () {
      if (!window.YT || !window.YT.Player) { cb(false); return; }
      if (ytReady) { cb(true); return; }
      ytWaiters.push(cb);
      if (yt) return;
      let box = document.getElementById('yt-audio');
      if (!box) {
        box = document.createElement('div');
        box.id = 'yt-audio';
        document.body.appendChild(box);
      }
      const holder = document.createElement('div');
      holder.id = 'yt-frame';
      box.appendChild(holder);
      yt = new window.YT.Player('yt-frame', {
        width: 4, height: 4,
        playerVars: {
          controls: 0, disablekb: 1, modestbranding: 1, rel: 0, playsinline: 1,
          iv_load_policy: 3, fs: 0, origin: location.origin
        },
        events: {
          onReady: function () {
            ytReady = true;
            const list = ytWaiters.slice();
            ytWaiters = [];
            list.forEach(function (f) { try { f(true); } catch (e) {} });
          },
          onStateChange: function (e) { songState(e.data); },
          onError: function (e) { songError(e.data); }
        }
      });
    });
  }

  function songState(st) {
    const H = curHost;
    if (!H || !H.g || H.s.gameId !== 'song') return;
    const g = H.g;
    if (st === 1) {
      g.audioState = 'playing';
      H.refresh();
    }
    if (st === 2 || st === 0) { if (g.audioState === 'playing') { g.audioState = 'ready'; H.refresh(); } }
    if (st === 5) { g.audioState = 'ready'; H.refresh(); }
  }

  function songError(code) {
    const H = curHost;
    if (!H || !H.g || H.s.gameId !== 'song') return;
    const g = H.g;
    g.lastErr = code;
    // 한 번은 같은 곡으로 다시 시도하고, 그래도 안 되면 다음 곡으로
    if (!g.retriedSet) g.retriedSet = [];
    const vid = g.song && g.song.yt;
    if (vid && g.retriedSet.indexOf(vid) < 0) {
      g.retriedSet.push(vid);
      g.audioState = 'loading';
      U.toast('음원을 다시 불러오는 중…', 'warn', 1600);
      H.refresh();
      setTimeout(function () {
        if (H.g && H.s.gameId === 'song' && H.g.stage === 'play') cueVideo(H, vid);
      }, 1400);
      return;
    }
    g.audioState = 'error';
    g.badYt = (g.badYt || []).concat(vid ? [vid] : []);
    U.toast('이 곡은 재생할 수 없어 다음 곡으로 넘어가요', 'warn', 2600);
    H.refresh();
    setTimeout(function () { if (H.g && H.s.gameId === 'song' && H.g.stage === 'play') nextSong(H); }, 1200);
  }

  function cueVideo(H, videoId) {
    currentVideo = videoId;
    ensurePlayer(function (ok) {
      if (!ok) { H.g.audioState = 'error'; H.refresh(); return; }
      try {
        yt.cueVideoById({ videoId: videoId, startSeconds: 0 });
        yt.seekTo(0, true);
        H.g.audioState = 'ready';
      } catch (e) {
        H.g.audioState = 'error';
      }
      H.refresh();
    });
  }

  function stopAudio(H) {
    if (H.snipTimer) { clearTimeout(H.snipTimer); H.snipTimer = null; }
    if (H.snipPoll) { clearTimeout(H.snipPoll); H.snipPoll = null; }
    H.playing = false;
    if (yt && ytReady) { try { yt.pauseVideo(); } catch (e) {} }
  }

  /* 인트로(0초)부터 secs 초 만큼만 들려준다 — 실제 재생 시간으로 정확히 자른다 */
  function playSnip(H, secs) {
    ensurePlayer(function (ok) {
      const g = H.g;
      if (!ok || !g.song) { U.toast('음원을 아직 못 불러왔어요'); return; }
      const from = g.song.from || 0;
      try {
        yt.pauseVideo();
        yt.seekTo(from, true);
        yt.setVolume(100);
        yt.playVideo();
      } catch (e) {}
      if (H.snipTimer) { clearTimeout(H.snipTimer); H.snipTimer = null; }
      if (H.snipPoll) { clearTimeout(H.snipPoll); H.snipPoll = null; }
      H.playing = true;
      g.audioState = 'playing';
      g.played = (g.played || []).concat([secs]);
      const stopNow = function () {
        if (H.snipPoll) { clearTimeout(H.snipPoll); H.snipPoll = null; }
        try { yt.pauseVideo(); } catch (e) {}
        H.playing = false;
        H.refresh();
      };
      const startedAt = Date.now();
      const poll = function () {
        if (!H.playing) return;
        let t = -1;
        try { t = yt.getCurrentTime(); } catch (e) {}
        if (t - from >= secs - 0.05) { stopNow(); return; }
        // 재생 시간이 안 흐르면 3배 시간을 상한으로 둔다
        if (Date.now() - startedAt > secs * 1000 * 3 + 2000) { stopNow(); return; }
        H.snipPoll = setTimeout(poll, 80);
      };
      H.snipPoll = setTimeout(poll, 120);
      // 자동재생이 막힌 경우를 감지해 안내
      setTimeout(function () {
        if (!H.playing || secs < 3) return;
        let st = -1;
        try { st = yt.getPlayerState(); } catch (e) {}
        if (st !== 1 && st !== 3) {
          U.toast('TV에서 소리 재생을 한 번만 눌러 주세요', 'warn', 3200);
          const box = document.getElementById('song-hint');
          if (box) box.innerHTML = '<button class="btn btn-gold btn-lg" data-ctl="resume">▶ 소리 켜기 (한 번만)</button>';
        }
      }, 1500);
      H.bump();      // ⭕ 버튼의 점수 표시를 새로 계산한다
    });
  }

  /* ---------------- helpers ---------------- */
  function lockedOf(g) { return Object.keys(g.locked || {}); }
  function winnerOf(g) { return g.winner || null; }

  function selectedEras(g) {
    if (Array.isArray(g.eras)) return g.eras.filter(Boolean);
    const e = String(g.era || 'all');
    return e === 'all' ? [] : e.split(',').filter(Boolean);
  }
  function pool(H) {
    const sel = selectedEras(H.g);          // 빈 배열 = 전체
    const bad = H.g.badYt || [];
    const list = window.SONGS.filter(function (s) {
      const eras = String(s.era || '').split(',');
      const pick = !sel.length || sel.some(function (id) { return eras.indexOf(id) >= 0; });
      return pick && bad.indexOf(s.yt) < 0;
    });
    return list.length ? list : window.SONGS.filter(function (s) { return bad.indexOf(s.yt) < 0; });
  }

  function dequeue(H) {
    const g = H.g;
    if (!g.queue.length) g.queue = U.shuffle(pool(H));
    return g.queue.shift() || null;
  }

  function resetRound(g) {
    g.buzzPid = null;
    g.locked = {};
    g.wrongOrder = [];
    g.winner = null;
    g.played = [];
    g.revealed = false;
    g.song = null;
    g.audioState = 'loading';
  }

  function nextSong(H) {
    const g = H.g;
    g.round++;
    resetRound(g);
    stopAudio(H);
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    const s = dequeue(H);
    if (!s) { g.stage = 'done'; H.bump(); return; }
    g.song = { t: s.t, a: s.a, yt: s.yt, from: s.from || 0, era: s.era };
    g.stage = 'play';
    H.lastSig = '';
    H.bump();
    cueVideo(H, s.yt);
  }

  /* 버저를 누른 1명만 도전자로 (나머지 버저는 잠김) */
  function onBuzz(H, pid) {
    const g = H.g;
    if (g.stage !== 'play') return;
    if (!H.player(pid)) return;
    if (g.winner || g.buzzPid) return;          // 이미 도전자 있음
    if (g.locked && g.locked[pid]) return;      // 이번 곡에서 이미 틀린 사람
    g.buzzPid = pid;
    g.buzzAt = Date.now();
    stopAudio(H);            // 말소리가 들리도록 재생을 멈춘다
    U.sfx('buzz');
    H.bump();
  }

  function judge(H, right) {
    const g = H.g;
    const pid = g.buzzPid;
    if (!pid) { U.toast('아직 버저를 누른 사람이 없어요', 'warn'); return; }
    if (right) {
      const pts = ptsFor(g);
      g.winner = { pid: pid, pts: pts };
      H.addScore(pid, pts);
      stopAudio(H);
      g.stage = 'reveal';
      g.audioState = 'ready';
      H.lastSig = '';
      U.sfx('correct');
      const p = H.player(pid);
      if (p) U.toast(p.name + ' 정답! +' + pts + '점', 'ok', 2400);
      H.bump();
      return;
    }
    // 오답 — 이번 곡은 아웃, 다른 사람에게 기회
    g.locked[pid] = true;
    g.wrongOrder = (g.wrongOrder || []).concat([pid]);
    g.buzzPid = null;
    const p = H.player(pid);
    U.sfx('wrong');
    if (p) U.toast(p.name + ' 오답! 다른 사람 도전~', 'warn', 2200);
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
    g.buzzAt = 0;
    U.sfx('pop');
    U.toast('🔄 기회를 다시 열었어요 — 전원 다시 도전!', 'ok', 2400);
    H.bump();
  }

  /* ---------------- game object ---------------- */
  G.song = {
    meta: M,

    start: function (H) {
      curHost = H;
      H.g = {
        stage: 'setup',
        round: 0,
        total: 6,
        era: 'all',         // 호환용(쉼표로 이은 문자열) · 실제 선택은 eras 배열
        eras: [],           // 여러 장르 동시 선택 (빈 배열 = 전체 섞어서)
        queue: [],
        song: null,
        played: [],
        revealed: false,
        audioState: 'idle',
        badYt: [],
        buzzPid: null,
        locked: {},
        wrongOrder: [],
        winner: null
      };
      loadApi();
    },

    leave: function (H) { stopAudio(H); },

    /* TV 새로고침 후 이어하기 — 유튜브 플레이어를 다시 연결해 준다 */
    restore: function (H) {
      curHost = H;
      loadApi();
      const g = H.g;
      if (g && g.stage === 'play' && g.song) {
        g.audioState = 'ready';
        cueVideo(H, g.song.yt);
      }
    },

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'reveal' || g.stage === 'done';
      return {
        stage: g.stage,
        round: g.round,
        total: g.total,
        era: g.era,
        eras: selectedEras(g),
        audioState: g.audioState,
        played: g.played || [],
        pts: ptsFor(g),
        buzzPid: g.buzzPid || null,
        locked: lockedOf(g),
        wrong: (g.wrongOrder || []).slice(),
        winner: winnerOf(g),
        allOut: allOutOf(H),
        revealed: rev,
        song: rev ? { t: g.song && g.song.t, a: g.song && g.song.a } : null,
        rows: rev ? H.s.players.map(function (p) {
          return {
            pid: p.pid, name: p.name, avatar: p.avatar, team: p.team,
            pts: g.winner && g.winner.pid === p.pid ? g.winner.pts : 0,
            won: !!(g.winner && g.winner.pid === p.pid),
            wrong: !!(g.locked && g.locked[p.pid])
          };
        }) : null
      };
    },

    /* 진행자(MC) 폰에만 보내는 비밀 정보 (참가자 pub 에는 안 들어감) */
    mcSecret: function (H) {
      const g = H.g;
      const eraNames = (g.song ? String(g.song.era || '').split(',') : []).map(function (id) {
        const e = (window.SONG_ERAS || []).find(function (x) { return x.id === id; });
        return e ? e.label : id;
      }).filter(Boolean).join(' · ');
      const sel = selectedEras(g);
      return {
        song: g.song ? { t: g.song.t, a: g.song.a, yt: g.song.yt, from: g.song.from || 0, era: g.song.era } : null,
        era: g.era,
        eras: sel,
        eraLabel: eraNames,
        played: (g.played || []).slice(),
        pts: ptsFor(g),
        audioState: g.audioState,
        playing: !!H.playing,
        allOut: allOutOf(H),
        wrong: (g.wrongOrder || []).slice()
      };
    },

    /* -------- TV -------- */
    tv: function (H, el) {
      const g = H.g;
      if (g.stage === 'setup') return tvSetup(H, el);
      if (g.stage === 'done') return tvDone(H, el);
      if (g.stage === 'reveal') return tvReveal(H, el);
      return tvPlay(H, el);
    },

    refresh: function (H) {
      const g = H.g;
      const live = document.getElementById('song-live');
      if (live) {
        const wrong = (g.wrongOrder || []).map(function (pid) {
          const p = H.player(pid);
          return p ? '<span class="pill hot">😅 ' + U.esc(p.name) + '</span>' : '';
        }).join('');
        const total = H.active().length || H.s.players.length;
        live.innerHTML = '<span class="pill big-pill">참가자 ' + total + '명</span>' + wrong;
      }
      const banner = document.getElementById('song-buzz');
      if (banner) banner.innerHTML = buzzBanner(H);
      const st = document.getElementById('song-audio');
      if (st) {
        const s = g.audioState;
        st.innerHTML = s === 'loading' ? '<span class="pill big-pill">음원 준비 중…</span>'
          : s === 'error' ? '<span class="pill hot big-pill">다음 곡으로 넘어가요</span>'
            : s === 'playing' ? '<span class="pill ok big-pill">♪ 재생 중</span>'
              : '<span class="pill ok big-pill">음원 준비 완료</span>';
      }
      const wave = document.getElementById('song-wave');
      if (wave) wave.classList.toggle('on', !!H.playing);
      const btnWrap = document.getElementById('song-snips');
      if (btnWrap) {
        U.$$('[data-ctl="snip"]', btnWrap).forEach(function (b) {
          b.disabled = g.audioState === 'loading' || g.audioState === 'error';
        });
      }
      const rightBtn = document.querySelector('[data-ctl="right"]');
      if (rightBtn) {
        rightBtn.textContent = '⭕ 정답 (+' + ptsFor(g) + '점)';
        rightBtn.disabled = !g.buzzPid;
      }
      const wrongBtn = document.querySelector('[data-ctl="wrong"]');
      if (wrongBtn) wrongBtn.disabled = !g.buzzPid;
    },

    controls: function (H, bar) {
      const g = H.g;
      if (g.stage === 'setup') {
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-xl" data-ctl="begin">게임 시작</button>';
        return;
      }
      if (g.stage === 'done') {
        bar.innerHTML = '<button class="btn btn-gold btn-xl" data-act="go-home">점수판으로</button>';
        return;
      }
      if (g.stage === 'reveal') {
        bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button>' +
          '<button class="btn btn-lg" data-ctl="play-again">다시 듣기</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-xl" data-ctl="apply">다음 곡 →</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-lg btn-ghost" data-act="go-home">홈으로</button>' +
        '<button class="btn btn-lg" data-ctl="skip">다른 곡</button><span class="spacer"></span>' +
        '<button class="btn btn-forest btn-xl" data-ctl="right"' + (g.buzzPid ? '' : ' disabled') + '>⭕ 정답 (+' + ptsFor(g) + '점)</button>' +
        '<button class="btn btn-xl" data-ctl="wrong"' + (g.buzzPid ? '' : ' disabled') + '>❌ 오답 (다음 사람)</button>' +
        '<button class="btn btn-gold" data-ctl="reopen"' + ((g.wrongOrder || []).length ? '' : ' disabled') + '>🔄 전원 기회 다시 열기</button>' +
        '<button class="btn btn-lg btn-ghost" data-ctl="reveal">정답 공개</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'era') {
        // 장르 여러 개 동시 선택(토글). 'all' 이면 전체 섞어서(선택 비움)
        const id = t && t.dataset ? t.dataset.era : 'all';
        let sel = selectedEras(g).slice();
        if (!id || id === 'all') sel = [];
        else if (sel.indexOf(id) >= 0) sel = sel.filter(function (x) { return x !== id; });
        else sel.push(id);
        g.eras = sel;
        g.era = sel.length ? sel.join(',') : 'all';
        g.queue = [];
        g.lastSig = '';
        U.sfx('pop');
        H.bump();
        return;
      }
      if (act === 'begin') { g.round = 0; g.queue = []; nextSong(H); return; }
      if (act === 'snip') { playSnip(H, Number(t.dataset.sec)); return; }
      if (act === 'resume') { try { yt.playVideo(); } catch (e) {} return; }
      if (act === 'skip') { nextSong(H); return; }
      if (act === 'right') { judge(H, true); return; }
      if (act === 'wrong') { judge(H, false); return; }
      if (act === 'reopen') { reopenAll(H); return; }
      if (act === 'reveal') {
        stopAudio(H);
        g.stage = 'reveal';
        g.audioState = 'ready';
        H.lastSig = '';
        H.bump(); U.sfx('ding');
        return;
      }
      if (act === 'apply') { nextSong(H); return; }
      if (act === 'play-again') {
        if (g.played && g.played.length) playSnip(H, g.played[g.played.length - 1]);
        else playSnip(H, 5);
        return;
      }
    },

    onData: function (H, pid, msg) {
      if (msg.t === 'buzz') onBuzz(H, pid);
    }
  };

  /* ---------------- TV views ---------------- */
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
        '<span class="bz-name">' + U.esc(p ? p.name : '') + ' 도전!</span></div>' +
        '<div class="tv-sub">진행자 폰에서 ⭕ 정답 / ❌ 오답을 판정해요</div>';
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
      (n ? '<div class="tv-sub">' + n + '명은 이번 곡에서 아웃 — 남은 사람에게 기회!</div>' : '') + '</div>';
  }

  function tvSetup(H, el) {
    const g = H.g;
    const sel = selectedEras(g);
    const eras = (window.SONG_ERAS || []).map(function (c) {
      const on = c.id === 'all' ? !sel.length : sel.indexOf(c.id) >= 0;
      return '<button class="btn ' + (on ? 'btn-gold' : 'btn-ghost') + ' btn-lg" data-ctl="era" data-era="' + c.id + '">' +
        (on ? '✓ ' : '') + c.label + '</button>';
    }).join('');
    el.innerHTML =
      '<div class="tv-title">🎵 노래 맞추기</div>' +
      '<div class="tv-sub">전주 <b>1초</b>부터 들려줘요. 아는 노래가 나오면 폰의 <b>🔔 버저</b>를 누르세요!<br>' +
      '가장 먼저 누른 한 명만 도전하고, 들은 길이가 짧을수록 점수가 커요 (1초 150 · 30초 50)<br>' +
      '<b>🧸 동요 · 🙌 CCM · 🎹 찬송가</b>를 특히 많이 준비했어요 — 장르는 <b>여러 개를 함께</b> 눌러도 돼요! (7세부터 할머니·할아버지까지)</div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:.6em;max-width:1100px">' + eras + '</div>' +
      '<div class="tv-sub" style="font-size:var(--t-small);color:var(--ink-soft)">동요 · CCM · 찬송가 · 캐럴 · OST · 국민 가요 · 팝송 중에서 골라 나와요 (총 ' + (window.SONGS || []).length + '곡 · 모두 유튜브에서 재생 확인)</div>';
  }

  function tvPlay(H, el) {
    const g = H.g;
    const snips = SNIPS.map(function (s) {
      return '<button class="btn btn-primary btn-xl" data-ctl="snip" data-sec="' + s + '">' + s + '초</button>';
    }).join('');
    el.innerHTML =
      '<div class="row" style="justify-content:center;gap:.8em"><span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span id="song-audio"></span></div>' +
      '<div class="wave" id="song-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="tv-title">이 노래는?</div>' +
      '<div id="song-buzz"></div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:.6em" id="song-snips">' + snips + '</div>' +
      '<div id="song-hint" class="stat-row"></div>' +
      '<div id="song-live" class="stat-row"></div>';
    G.song.refresh(H);
  }

  function tvReveal(H, el) {
    const g = H.g;
    const w = g.winner;
    const wp = w ? H.player(w.pid) : null;
    const wAvatar = U.avatar(wp && wp.avatar);
    const winBox = w
      ? '<div class="buzz-live won"><span class="bz-emoji">' + wAvatar.emoji + '</span>' +
        '<span class="bz-name">' + U.esc(wp ? wp.name : '') + ' 정답!</span>' +
        '<span class="bz-pts">+' + w.pts + '점</span></div>'
      : '<div class="buzz-wait">이번 곡은 아무도 못 맞혔어요</div>';
    const out = (g.wrongOrder || []).map(function (pid) {
      const p = H.player(pid);
      return p ? '<span class="pill hot big-pill">😅 ' + U.esc(p.name) + ' 오답</span>' : '';
    }).join('');
    el.innerHTML =
      '<div class="row" style="justify-content:center;gap:1.4em;align-items:center;flex-wrap:wrap">' +
      '<div><div class="small" style="letter-spacing:.2em;color:var(--ink-soft);font-weight:900">정답</div>' +
      '<div class="tv-answer">' + U.esc(g.song ? g.song.t : '') + '</div>' +
      '<div class="tv-sub" style="margin-top:.2em">' + U.esc(g.song ? g.song.a : '') + '</div></div></div>' +
      winBox +
      (out ? '<div class="stat-row">' + out + '</div>' : '') +
      '<div class="tv-sub" style="font-size:var(--t-small)">점수는 이미 반영됐어요 · 아래 <b>다음 곡 →</b> 을 누르세요</div>';
  }

  function tvDone(H, el) {
    el.innerHTML = '<div class="tv-huge">🎉</div><div class="tv-title">노래 맞추기 끝!</div>' +
      '<div class="tv-sub">점수는 점수판에 모두 쌓였어요.</div>';
  }

  /* 테스트용: 현재 재생 상태를 확인할 수 있게 열어 둔다 */
  window.__song = {
    state: function () { try { return yt ? yt.getPlayerState() : -99; } catch (e) { return -98; } },
    time: function () { try { return yt ? yt.getCurrentTime() : -1; } catch (e) { return -1; } },
    video: function () { return currentVideo; },
    ready: function () { return ytReady; },
    pts: function () { return curHost && curHost.g ? ptsFor(curHost.g) : 0; }
  };
})();
