/* ============================================================
   game: 🎵 노래 맞추기
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'song');

  const SNIPS = [1, 3, 5, 10, 30];

  /* ---------------- iTunes search (fetch, JSONP fallback) ---------------- */
  let seq = 0;
  function itunes(term, country) {
    const url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(term) +
      '&country=' + country + '&entity=song&media=music&limit=8';
    return fetch(url, { mode: 'cors', cache: 'no-store' })
      .then(r => r.ok ? r.json() : Promise.reject(new Error('http')))
      .catch(() => jsonp(url));
  }
  function jsonp(url) {
    return new Promise(function (resolve) {
      const name = '__it' + (++seq) + Math.floor(Math.random() * 1e6);
      const s = document.createElement('script');
      let done = false;
      const finish = function (data) {
        if (done) return; done = true;
        try { delete window[name]; } catch (e) { window[name] = undefined; }
        s.remove();
        resolve(data || { results: [] });
      };
      window[name] = finish;
      s.src = url + '&callback=' + name;
      s.onerror = function () { finish(null); };
      document.head.appendChild(s);
      setTimeout(function () { finish(null); }, 7000);
    });
  }
  function searchSong(q) {
    return Promise.all([itunesSafe(q, 'US'), itunesSafe(q, 'KR')]).then(function (res) {
      const all = [];
      res.forEach(function (d) {
        (d.results || []).forEach(function (r) {
          if (r.kind !== 'song' && r.wrapperType !== 'track') return;
          if (!r.previewUrl) return;
          if (all.some(x => x.trackId === r.trackId)) return;
          all.push(r);
        });
      });
      return all;
    });
  }
  function itunesSafe(q, c) {
    return itunes(q, c).catch(function () { return { results: [] }; });
  }

  const FN_STRIP = /\s*[\(\[]([^\)\]]*(feat|with|remix|version|ver\.|inst|live)[^\)\]]*)[\)\]]/gi;
  function cleanTitle(t) {
    return String(t || '').replace(FN_STRIP, '').replace(/\s+/g, ' ').trim();
  }

  /* ---------------- audio ---------------- */
  function stopAudio(H) {
    if (H.snipTimer) { clearTimeout(H.snipTimer); H.snipTimer = null; }
    if (H.audio) { try { H.audio.pause(); } catch (e) {} }
    H.playing = false;
  }

  function loadAudio(url) {
    return new Promise(function (resolve) {
      const a = new Audio();
      a.preload = 'auto';
      a.src = String(url).replace(/^http:/, 'https:');
      let done = false;
      const ok = function (v) { if (done) return; done = true; resolve(v ? a : null); };
      a.addEventListener('canplaythrough', function () { ok(true); }, { once: true });
      a.addEventListener('loadeddata', function () { ok(true); }, { once: true });
      a.addEventListener('error', function () { ok(false); }, { once: true });
      setTimeout(function () { ok(a.readyState >= 2); }, 8000);
      try { a.load(); } catch (e) {}
    });
  }

  function playSnip(H, secs) {
    const a = H.audio;
    if (!a) { U.toast('음원을 아직 못 불러왔어요'); return; }
    try { a.pause(); } catch (e) {}
    try { a.currentTime = 0.4; } catch (e) {}
    if (H.snipTimer) clearTimeout(H.snipTimer);
    const p = a.play();
    if (p && p.catch) p.catch(function () { U.toast('TV에서 소리가 켜져 있는지 확인해 주세요'); });
    H.playing = true;
    if (H.g) H.g.played = (H.g.played || []).concat([secs]);
    if (secs < 30) {
      H.snipTimer = setTimeout(function () { try { a.pause(); } catch (e) {} H.playing = false; H.refresh(); }, secs * 1000 + 60);
    } else {
      a.onended = function () { H.playing = false; H.refresh(); };
    }
    H.refresh();
  }

  /* ---------------- helpers ---------------- */
  function subCount(g) { return Object.keys(g.answers || {}).length; }

  function scoreOf(H, pid) {
    const p = H.player(pid);
    const ans = (H.g.answers || {})[pid];
    if (!p || !ans) return 0;
    const j = (H.g.judged || {})[pid];
    if (j === 'none') return 0;
    if (j === 'artist') return 50;
    if (j === 'title') return 100;
    const alt = (H.g.alt || []).filter(Boolean);
    if (U.match(ans.v, alt)) return 100;
    if (U.match(ans.v, H.g.song && H.g.song.t)) return 100;
    if (U.match(ans.v, H.g.song && H.g.song.a)) return 50;
    return 0;
  }
  function judgedKind(H, pid) {
    const ans = (H.g.answers || {})[pid];
    if (!ans) return 'none';
    const j = (H.g.judged || {})[pid];
    if (j) return j;
    const alt = (H.g.alt || []).filter(Boolean);
    if (U.match(ans.v, alt)) return 'title';
    if (U.match(ans.v, H.g.song && H.g.song.t)) return 'title';
    if (U.match(ans.v, H.g.song && H.g.song.a)) return 'artist';
    return 'none';
  }

  /* 후보 곡 하나를 찾아서 음원까지 준비. 실패하면 null */
  function resolveSong(s, cb) {
    const title = s.trackName || s.t || '';
    const artist = s.artistName || s.a || '';
    const queries = [title, (title + ' ' + artist).trim()];
    const tryNext = function (i) {
      if (i >= queries.length) { cb(null); return; }
      searchSong(queries[i]).then(function (list) {
        if (!list.length) { tryNext(i + 1); return; }
        let best = list.find(function (r) {
          return U.norm(cleanTitle(r.trackName)) === U.norm(cleanTitle(title));
        });
        if (!best && artist) {
          best = list.find(function (r) { return U.norm(r.artistName).indexOf(U.norm(artist)) >= 0; });
        }
        if (!best) best = list[0];
        loadAudio(best.previewUrl).then(function (audio) {
          if (!audio) { tryNext(i + 1); return; }
          cb({
            audio: audio,
            song: {
              t: s.t || cleanTitle(best.trackName),
              a: s.a || best.artistName || '',
              artwork: (best.artworkUrl100 || s.artwork || '').replace('100x100', '400x400'),
              preview: best.previewUrl
            },
            alt: [s.t || '', cleanTitle(best.trackName), best.trackName]
          });
        });
      }).catch(function () { tryNext(i + 1); });
    };
    tryNext(0);
  }

  function dequeue(H) {
    const g = H.g;
    for (let i = 0; i < 10; i++) {
      if (!g.queue.length) g.queue = U.shuffle(filtered(H));
      if (!g.queue.length) return null;
      const s = g.queue.shift();
      if (!g.usedIds) g.usedIds = [];
      if (g.usedIds.indexOf(s.t) >= 0 && g.queue.length) continue;
      g.usedIds.push(s.t);
      return s;
    }
    return null;
  }

  function nextSong(H) {
    const g = H.g;
    g.round++;
    g.answers = {};
    g.judged = {};
    g.played = [];
    g.revealed = false;
    g.stage = 'play';
    g.alt = [];
    g.song = null;
    g.audioState = 'loading';
    g.preview = '';
    stopAudio(H);
    H.audio = null;
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    H.lastSig = '';
    H.bump();
    g.token = (g.token || 0) + 1;
    tryPick(H, g.token, 0);
  }

  /* 음원이 준비되는 곡을 찾을 때까지 후보를 넘겨가며 시도 */
  function tryPick(H, token, tries) {
    const g = H.g;
    if (token !== g.token) return;
    if (tries >= 6) {
      g.audioState = 'none';
      g.song = null;
      H.refresh();
      return;
    }
    const s = dequeue(H);
    if (!s) { g.audioState = 'none'; H.refresh(); return; }
    resolveSong(s, function (res) {
      if (token !== g.token) { if (res && res.audio) { try { res.audio.pause(); } catch (e) {} } return; }
      if (!res) { tryPick(H, token, tries + 1); return; }
      g.song = res.song;
      g.alt = res.alt.filter(Boolean);
      g.audioState = 'ready';
      H.audio = res.audio;
      H.refresh();
    });
  }

  function filtered(H) {
    const cat = H.g.cat || 'all';
    const list = window.SONGS.filter(function (s) { return cat === 'all' || s.cat === cat; });
    return list.length ? list : window.SONGS;
  }

  /* ---------------- game object ---------------- */
  G.song = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        round: 0,
        total: 6,
        mode: 'submit',
        snip: 3,
        cat: 'all',
        queue: [],
        usedIds: [],
        token: 0,
        song: null,
        answers: {},
        judged: {},
        played: [],
        revealed: false,
        audioState: 'idle',
        alt: []
      };
    },

    leave: function (H) { stopAudio(H); },

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'reveal' || g.stage === 'done';
      return {
        stage: g.stage,
        round: g.round,
        total: g.total,
        mode: g.mode,
        snip: g.snip,
        cat: g.cat,
        audioState: g.audioState,
        played: g.played || [],
        subs: Object.keys(g.answers || {}),
        revealed: rev,
        song: rev ? { t: g.song && g.song.t, a: g.song && g.song.a, artwork: g.song && g.song.artwork } : null,
        rows: rev ? H.s.players.map(function (p) {
          const ans = (g.answers || {})[p.pid];
          const kind = ans ? judgedKind(H, p.pid) : 'none';
          return {
            pid: p.pid, name: p.name, avatar: p.avatar, team: p.team,
            v: ans ? ans.v : '', kind: kind,
            pts: ans ? scoreOf(H, p.pid) : 0
          };
        }) : null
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
        const n = subCount(g);
        const total = H.active().length || H.s.players.length;
        live.innerHTML = '<span class="pill' + (n >= total && total > 0 ? ' ok' : '') + '">제출 ' + n + ' / ' + total + '</span>';
      }
      const st = document.getElementById('song-audio');
      if (st) {
        const s = g.audioState;
        st.innerHTML = s === 'loading' ? '<span class="pill">음원 불러오는 중…</span>'
          : s === 'ready' ? '<span class="pill ok">음원 준비 완료</span>'
            : s === 'none' ? '<span class="pill hot">이 곡은 미리듣기가 없어요 · 다른 곡으로 넘어가 주세요</span>'
              : '<span class="pill">곡을 고르면 음원이 준비됩니다</span>';
      }
      const wave = document.getElementById('song-wave');
      if (wave) wave.classList.toggle('on', !!H.playing);
      const btnWrap = document.getElementById('song-snips');
      if (btnWrap) {
        const played = g.played || [];
        U.$$('[data-ctl="snip"]', btnWrap).forEach(function (b) {
          b.disabled = g.audioState !== 'ready';
          b.classList.toggle('btn-gold', played.indexOf(Number(b.dataset.sec)) < 0 && g.audioState === 'ready');
        });
      }
    },

    controls: function (H, bar) {
      const g = H.g;
      if (g.stage === 'setup') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
          '<span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="begin">게임 시작 (6문제)</button>';
        return;
      }
      if (g.stage === 'done') {
        bar.innerHTML = '<button class="btn btn-gold btn-lg" data-act="go-home">점수판 · 홈으로</button>';
        return;
      }
      if (g.stage === 'reveal') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
          '<button class="btn btn-sm" data-ctl="play-again">마지막 전주 다시 듣기</button>' +
          '<span class="spacer"></span>' +
          '<span class="small muted">답을 누르면 정답 인정이 바뀝니다</span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="apply">점수 적용 → 다음 곡</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
        '<button class="btn btn-sm" data-ctl="search">곡 검색·추가</button>' +
        '<button class="btn btn-sm" data-ctl="skip">다른 곡</button>' +
        '<span class="spacer"></span>' +
        '<button class="btn btn-forest btn-lg" data-ctl="reveal">정답 공개</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'begin') {
        const tot = document.querySelector('[data-ctl="total"]');
        g.total = tot ? Number(tot.value) : 6;
        nextSong(H);
        return;
      }
      if (act === 'snip') { playSnip(H, Number(t.dataset.sec)); return; }
      if (act === 'skip') { nextSong(H); return; }
      if (act === 'reveal') {
        stopAudio(H);
        g.stage = 'reveal';
        g.judged = {};
        H.bump(); U.sfx('ding');
        return;
      }
      if (act === 'judge') {
        const pid = t.dataset.pid;
        const order = ['title', 'artist', 'none'];
        const cur = judgedKind(H, pid);
        const idx = order.indexOf(cur === 'none' ? 'none' : cur);
        g.judged[pid] = order[(idx + 1) % 3];
        H.bump(); U.sfx('tick');
        return;
      }
      if (act === 'apply') {
        let n = 0;
        Object.keys(g.answers || {}).forEach(function (pid) {
          const pts = scoreOf(H, pid);
          if (pts) { H.addScore(pid, pts); n++; }
        });
        U.toast(n + '명에게 점수를 줬어요', 'ok');
        nextSong(H);
        return;
      }
      if (act === 'play-again') { if (g.played && g.played.length) playSnip(H, g.played[g.played.length - 1]); return; }
      if (act === 'search') { openSearch(H); return; }
      if (act === 'pick') {
        const s = JSON.parse(decodeURIComponent(t.dataset.song));
        closeSearch();
        const g2 = H.g;
        g2.token = (g2.token || 0) + 1;
        const token = g2.token;
        g2.song = null;
        g2.alt = [];
        g2.audioState = 'loading';
        stopAudio(H);
        H.audio = null;
        H.bump();
        resolveSong(s, function (res) {
          if (token !== g2.token) return;
          if (!res) { g2.audioState = 'none'; H.refresh(); U.toast('이 곡은 미리듣기를 못 찾았어요'); return; }
          g2.song = res.song;
          g2.alt = res.alt.filter(Boolean);
          g2.audioState = 'ready';
          H.audio = res.audio;
          H.refresh();
        });
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (msg.t === 'ans' && g.stage === 'play') {
        const v = String(msg.v || '').slice(0, 60);
        if (!v.trim()) return;
        g.answers[pid] = { v: v, at: Date.now() };
        U.sfx('tick');
        H.bumpOnly();
      }
      if (msg.t === 'buzz' && g.stage === 'play') {
        g.buzz = (g.buzz || []).concat([{ pid: pid, at: Date.now() }]);
        U.sfx('buzz');
        H.bump();
      }
    }
  };

  /* ---------------- TV views ---------------- */
  function tvSetup(H, el) {
    const g = H.g;
    const cats = window.SONG_CATS.map(function (c) {
      return '<option value="' + c.id + '"' + (g.cat === c.id ? ' selected' : '') + '>' + c.label + '</option>';
    }).join('');
    el.innerHTML =
      '<div class="tv-title">🎵 노래 맞추기</div>' +
      '<div class="tv-sub">전주만 듣고 제목을 맞혀요. 1초부터 30초까지 원하는 만큼 들려주세요.<br>' +
      'TV 소리로 다 같이 듣고, 각자 폰에 정답을 적어요.</div>' +
      '<div class="setup-grid" style="margin-top:6px">' +
        '<div class="setup-field"><label>곡 분위기</label><select class="select" data-ctl="cat">' + cats + '</select></div>' +
        '<div class="setup-field"><label>문제 수</label><select class="select" data-ctl="total">' +
          [4, 6, 8, 10].map(function (n) { return '<option value="' + n + '"' + (n === 6 ? ' selected' : '') + '>' + n + '문제</option>'; }).join('') +
        '</select></div>' +
        '<div class="setup-field"><label>답 제출 방식</label><select class="select" data-ctl="mode">' +
          '<option value="submit">전원 동시 제출 (공평해요)</option><option value="buzz" disabled>선착순 버저 (준비중)</option>' +
        '</select></div>' +
      '</div>' +
      '<div class="small muted" style="max-width:700px">※ 곡은 준비된 목록에서 자동으로 나오고, 진행 중 <b>‘곡 검색·추가’</b>로 어떤 노래든 바로 넣을 수 있어요.</div>';
  }

  function tvPlay(H, el) {
    const g = H.g;
    const snips = SNIPS.map(function (s) {
      return '<button class="btn btn-lg" data-ctl="snip" data-sec="' + s + '">' + (s === 30 ? '30초 전체' : s + '초') + '</button>';
    }).join('');
    el.innerHTML =
      '<div class="row" style="justify-content:center;gap:10px"><span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span id="song-audio"></span></div>' +
      '<div class="wave" id="song-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="tv-title">이 노래는 무엇일까요?</div>' +
      '<div class="tv-sub">전주를 듣고 폰에 <b>제목</b>을 적어 주세요. 가수만 맞혀도 절반 점수!</div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:8px" id="song-snips">' + snips + '</div>' +
      '<div id="song-live" class="stat-row" style="margin-top:4px"></div>' +
      '<div class="small muted" style="margin-top:2px">많이 들을수록 정답에 가까워지지만, 점수는 같아요 😉</div>';
    G.song.refresh(H);
  }

  function tvReveal(H, el) {
    const g = H.g;
    const rows = H.s.players.slice().sort(function (a, b) { return scoreOf(H, b.pid) - scoreOf(H, a.pid); });
    const cards = rows.map(function (p) {
      const ans = (g.answers || {})[p.pid];
      const kind = ans ? judgedKind(H, p.pid) : 'none';
      const pts = ans ? scoreOf(H, p.pid) : 0;
      const a = U.avatar(p.avatar);
      return '<div class="ans-card ' + (pts > 0 ? 'ok' : 'no') + '" data-ctl="judge" data-pid="' + p.pid + '">' +
        '<span style="font-size:20px">' + a.emoji + '</span>' +
        '<div style="flex:1"><div class="who">' + U.esc(p.name) + '</div>' +
        '<div class="val">' + (ans ? U.esc(ans.v) : '<span class="muted">(제출 없음)</span>') + '</div></div>' +
        '<div class="mark">' + (pts >= 100 ? '✅' : pts > 0 ? '🟡' : (ans ? '❌' : '·')) + '</div>' +
        '<div class="edithint">' + (pts ? '+' + pts : '') + '</div>' +
        '</div>';
    }).join('');
    const art = g.song && g.song.artwork
      ? '<img class="artwork" src="' + U.esc(g.song.artwork) + '" alt="" onerror="this.style.display=\'none\'">' : '';
    el.innerHTML =
      '<div class="row" style="justify-content:center;gap:16px;align-items:center">' + art +
        '<div><div class="small" style="letter-spacing:.2em;color:var(--ink-soft);font-weight:800">정답</div>' +
        '<div class="tv-answer">' + U.esc(g.song ? g.song.t : '') + '</div>' +
        '<div class="tv-sub" style="margin-top:4px">' + U.esc(g.song ? g.song.a : '') + '</div></div></div>' +
      '<div class="ans-grid" style="margin-top:8px">' + cards + '</div>';
  }

  function tvDone(H, el) {
    el.innerHTML = '<div class="tv-huge">🎉</div><div class="tv-title">노래 맞추기 끝!</div>' +
      '<div class="tv-sub">점은 홈 점수판에 모두 쌓였어요.<br>Ties are fine — 다음 게임에서 뒤집을 수 있어요!</div>';
  }

  /* ---------------- search overlay (TV) ---------------- */
  function closeSearch() {
    const o = document.getElementById('song-search');
    if (o) o.remove();
  }
  function openSearch(H) {
    closeSearch();
    const o = document.createElement('div');
    o.id = 'song-search';
    o.style.cssText = 'position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;align-items:center;gap:12px;padding:24px;background:rgba(43,27,31,.55);backdrop-filter:blur(3px);overflow:auto';
    o.innerHTML = '<div class="card" style="width:min(760px,100%)">' +
      '<div class="row"><h2 style="color:var(--burgundy)">곡 검색</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm btn-ghost" data-close="1">닫기</button></div>' +
      '<div class="search-box" style="margin-top:10px"><input class="text-input" id="song-q" placeholder="곡 제목이나 가수 (예: 밤편지, Jingle Bells)" />' +
      '<button class="btn btn-primary" id="song-go">검색</button></div>' +
      '<div class="small muted" style="margin:6px 0 10px">Apple Music 미리듣기(30초)로 재생해요. 한국어·영어 모두 검색됩니다.</div>' +
      '<div class="result-list" id="song-results"></div></div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) { if (e.target === o || e.target.dataset.close) closeSearch(); });
    const go = function () {
      const q = U.$('#song-q', o).value.trim();
      if (!q) return;
      const box = U.$('#song-results', o);
      box.innerHTML = '<div class="small muted" style="padding:10px">검색 중…</div>';
      searchSong(q).then(function (list) {
        if (!list.length) { box.innerHTML = '<div class="small muted" style="padding:10px">결과가 없어요. 다른 검색어로 해보세요.</div>'; return; }
        box.innerHTML = list.map(function (r) {
          const payload = encodeURIComponent(JSON.stringify({
            t: cleanTitle(r.trackName), a: r.artistName,
            artwork: (r.artworkUrl100 || '').replace('100x100', '400x400')
          }));
          return '<button class="result-item" data-ctl="pick" data-song="' + payload + '">' +
            '<img src="' + U.esc(r.artworkUrl100 || '') + '" alt="">' +
            '<div><div class="ri-t">' + U.esc(cleanTitle(r.trackName)) + '</div>' +
            '<div class="ri-a">' + U.esc(r.artistName) + (r.collectionName ? ' · ' + U.esc(r.collectionName) : '') + '</div></div></button>';
        }).join('');
      });
    };
    U.$('#song-go', o).addEventListener('click', go);
    U.$('#song-q', o).addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    setTimeout(function () { U.$('#song-q', o).focus(); }, 60);
  }

  /* cat / total pickers (change events, delegated) */
  document.addEventListener('change', function (e) {
    if (!window.H || !H.g || H.s.gameId !== 'song') return;
    const t = e.target.closest('[data-ctl]');
    if (!t) return;
    if (t.dataset.ctl === 'cat') H.g.cat = t.value;
    if (t.dataset.ctl === 'total') H.g.total = Number(t.value);
    if (t.dataset.ctl === 'mode') H.g.mode = t.value;
  });
})();
