/* ============================================================
   game: 🧠 세대공감 텔레파시
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'telepathy');

  function pool(mode) {
    return mode === 'majority' ? window.TELEPATHY_MAJORITY : window.TELEPATHY_TEAM;
  }

  function newRound(H) {
    const g = H.g;
    g.round++;
    g.answers = {};
    g.stage = 'answer';
    if (g.round > g.total) { g.stage = 'done'; H.bump(); return; }
    const p = pool(g.mode);
    if (!g.queue.length) g.queue = U.shuffle(p.map((_, i) => i));
    const idx = g.queue.shift();
    g.q = p[idx];
    H.lastSig = '';
    H.bump();
  }

  /* 팀전: 같은 팀에서 같은 답 -> 그 인원수만큼 점수 */
  function teamResult(H) {
    const g = H.g;
    const teams = [];
    let totalPts = 0;
    for (let t = 1; t <= 4; t++) {
      const members = H.byTeam(t);
      if (!members.length) continue;
      const groups = {};
      members.forEach(function (p) {
        const a = g.answers[p.pid];
        if (a == null) return;
        (groups[a] = groups[a] || []).push(p);
      });
      const rows = members.map(function (p) {
        const a = g.answers[p.pid];
        const n = a == null ? 0 : groups[a].length;
        const pts = n >= 2 ? (100 + 30 * (n - 2)) : 0;
        totalPts += pts;
        return { pid: p.pid, name: p.name, avatar: p.avatar, v: a == null ? null : g.q.choices[a], n: n, pts: pts };
      });
      teams.push({ team: t, name: H.s.teams[t - 1], rows: rows });
    }
    return { teams: teams, totalPts: totalPts };
  }

  function majorityResult(H) {
    const g = H.g;
    const counts = (g.q.choices || []).map(function () { return 0; });
    Object.keys(g.answers).forEach(function (pid) { counts[g.answers[pid]]++; });
    let best = 0;
    counts.forEach(function (c, i) { if (c > counts[best]) best = i; });
    const rows = H.s.players.map(function (p) {
      const a = g.answers[p.pid];
      const win = a === best && counts[best] > 0;
      return { pid: p.pid, name: p.name, avatar: p.avatar, v: a == null ? null : g.q.choices[a], pts: win ? 100 : 0, win: win };
    });
    return { counts: counts, best: best, rows: rows };
  }

  G.telepathy = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'setup',
        mode: 'team',
        round: 0,
        total: 5,
        q: null,
        answers: {},
        queue: []
      };
    },
    leave: function () {},

    pub: function (H) {
      const g = H.g;
      const rev = g.stage === 'reveal' || g.stage === 'done';
      const out = {
        stage: g.stage,
        mode: g.mode,
        round: g.round,
        total: g.total,
        q: g.q ? g.q.q : '',
        choices: g.q ? g.q.choices : [],
        subs: Object.keys(g.answers || {}),
        revealed: rev,
        myAnswer: null
      };
      if (rev && g.q) {
        if (g.mode === 'team') out.teamRes = teamResult(H);
        else out.majRes = majorityResult(H);
        out.answers = g.answers;
      }
      return out;
    },

    mcSecret: function (H) {
      const g = H.g;
      const answerNames = Object.keys(g.answers || {}).map(function (pid) {
        const p = H.player(pid) || {};
        return { pid: pid, name: p.name || '?', avatar: p.avatar || 'bear', v: g.q ? g.q.choices[g.answers[pid]] : '' };
      });
      return {
        q: g.q ? { q: g.q.q, choices: g.q.choices.slice() } : null,
        answerNames: answerNames,
        answers: Object.assign({}, g.answers)
      };
    },

    tv: function (H, el) {
      const g = H.g;
      if (g.stage === 'setup') return tvSetup(H, el);
      if (g.stage === 'done') {
        el.innerHTML = '<div class="tv-huge">🧠</div><div class="tv-title">텔레파시 끝!</div>' +
          '<div class="tv-sub">우리 가족은 생각보다 통했나요? 점수는 홈에 쌓였어요.</div>';
        return;
      }
      if (g.stage === 'reveal') return tvReveal(H, el);
      return tvAnswer(H, el);
    },

    refresh: function (H) {
      const live = document.getElementById('tp-live');
      if (live) {
        const n = Object.keys(H.g.answers || {}).length;
        const total = H.active().length;
        live.innerHTML = '<span class="pill' + (n >= total && total ? ' ok' : '') + '">' + n + ' / ' + total + '명 답함</span>';
      }
    },

    controls: function (H, bar) {
      const g = H.g;
      if (g.stage === 'setup') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
          '<span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="begin">게임 시작</button>';
        return;
      }
      if (g.stage === 'done') {
        bar.innerHTML = '<button class="btn btn-gold btn-lg" data-act="go-home">점수판 · 홈으로</button>';
        return;
      }
      if (g.stage === 'reveal') {
        bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
          '<button class="btn btn-primary btn-lg" data-ctl="apply">점수 적용 → 다음 문제</button>';
        return;
      }
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button><span class="spacer"></span>' +
        '<button class="btn btn-forest btn-lg" data-ctl="reveal">일제히 공개!</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'begin') {
        const ds = (t && t.dataset) || {};
        if (ds.mode != null && ds.mode !== '') g.mode = ds.mode;
        else { const sel = document.querySelector('[data-ctl="tpMode"]'); if (sel) g.mode = sel.value; }
        if (ds.total != null && ds.total !== '') g.total = Number(ds.total);
        else { const tot = document.querySelector('[data-ctl="tpTotal"]'); if (tot) g.total = Number(tot.value); }
        newRound(H);
        return;
      }
      if (act === 'reveal') { g.stage = 'reveal'; H.bump(); U.sfx('ding'); return; }
      if (act === 'apply') {
        if (g.mode === 'team') {
          const res = teamResult(H);
          res.teams.forEach(function (tm) {
            tm.rows.forEach(function (r) { if (r.pts) H.addScore(r.pid, r.pts); });
          });
          if (res.totalPts) U.toast('가족 텔레파시 성공! 점수를 줬어요', 'ok');
        } else {
          const res = majorityResult(H);
          let n = 0;
          res.rows.forEach(function (r) { if (r.pts) { H.addScore(r.pid, r.pts); n++; } });
          if (n) U.toast(n + '명이 다수결 적중!', 'ok');
        }
        newRound(H);
        return;
      }
    },

    onData: function (H, pid, msg) {
      const g = H.g;
      if (msg.t === 'pick' && g.stage === 'answer') {
        const i = Number(msg.v);
        if (!(i >= 0 && i < (g.q.choices || []).length)) return;
        g.answers[pid] = i;
        U.sfx('tick');
        H.bumpOnly();
      }
    }
  };

  function tvSetup(H, el) {
    const g = H.g;
    el.innerHTML =
      '<div class="tv-title">🧠 3대 텔레파시</div>' +
      '<div class="tv-sub">같은 질문에 가족이 <b>같은 답</b>을 하면 성공!<br>' +
      '가족팀 모드에서는 같은 팀 안에서 답이 겹칠수록 점수가 커지고, 눈치 모드에서는 <b>가장 많은 사람이 고른 답</b>이 정답이에요.</div>' +
      '<div class="setup-grid" style="margin-top:6px">' +
      '<div class="setup-field"><label>게임 방식</label><select class="select" data-ctl="tpMode">' +
      '<option value="team">가족팀 텔레파시 (우리 가족은?)</option><option value="majority">다수결 눈치 게임</option></select></div>' +
      '<div class="setup-field"><label>문제 수</label><select class="select" data-ctl="tpTotal">' +
      [3, 5, 7].map(n => '<option value="' + n + '"' + (n === 5 ? ' selected' : '') + '>' + n + '문제</option>').join('') +
      '</select></div></div>' +
      '<div class="small muted" style="margin-top:10px">7세도 바로 고를 수 있게 모든 문제가 <b>객관식</b>이에요. 할머니·할아버지·부모·아이가 한 폰씩 들고 함께 골라요.</div>';
  }

  function tvAnswer(H, el) {
    const g = H.g;
    el.innerHTML =
      '<div class="row" style="gap:10px;justify-content:center">' +
      '<span class="pill gold big-pill">' + g.round + ' / ' + g.total + ' 문제</span>' +
      '<span class="pill">' + (g.mode === 'team' ? '가족팀 텔레파시' : '다수결 눈치 게임') + '</span></div>' +
      '<div class="tv-title" style="font-size:clamp(28px,3.6vw,58px)">' + U.esc(g.q.q) + '</div>' +
      '<div class="tv-sub">폰에서 하나를 고르세요. 모두 고르면 일제히 공개!</div>' +
      '<div class="stat-row" id="tp-live"></div>' +
      '<div class="row wrap-row" style="justify-content:center;gap:8px;max-width:1000px">' +
      g.q.choices.map(function (c) { return '<span class="pill big-pill">' + U.esc(c) + '</span>'; }).join('') +
      '</div>';
    G.telepathy.refresh(H);
  }

  function tvReveal(H, el) {
    const g = H.g;
    if (g.mode === 'team') {
      const res = teamResult(H);
      const cols = res.teams.map(function (tm) {
        const rows = tm.rows.map(function (r) {
          const a = U.avatar(r.avatar);
          return '<div class="ans-card ' + (r.pts > 0 ? 'ok' : 'no') + '">' +
            '<span style="font-size:18px">' + a.emoji + '</span>' +
            '<div style="flex:1"><div class="who">' + U.esc(r.name) + '</div>' +
            '<div class="val">' + (r.v == null ? '<span class="muted">(안 냄)</span>' : U.esc(r.v)) + '</div></div>' +
            '<div class="mark">' + (r.pts > 0 ? '💞' : '') + '</div>' +
            '<div class="edithint">' + (r.pts ? '+' + r.pts : '') + '</div></div>';
        }).join('');
        return '<div style="flex:1;min-width:260px"><div class="board-title" style="font-size:17px;color:' +
          TEAM_COLORS[tm.team - 1] + '">' + U.esc(tm.name) + '</div>' + rows + '</div>';
      }).join('');
      el.innerHTML = '<div class="tv-title" style="font-size:clamp(22px,2.6vw,40px)">' + U.esc(g.q.q) + '</div>' +
        '<div class="tv-sub">같은 답을 낸 가족끼리 점수를 받아요</div>' +
        '<div class="row" style="gap:14px;align-items:flex-start;max-width:1300px;width:100%">' + cols + '</div>';
    } else {
      const res = majorityResult(H);
      const max = Math.max(1, ...res.counts);
      const bars = g.q.choices.map(function (c, i) {
        const n = res.counts[i];
        const win = i === res.best && n > 0;
        return '<div class="tt-row" style="grid-template-columns:150px 1fr 40px">' +
          '<div class="tt-name" style="' + (win ? 'color:var(--burgundy)' : '') + '">' + U.esc(c) + '</div>' +
          '<div class="tt-bar"><div class="tt-fill" style="width:' + Math.round(n / max * 100) + '%;background:' + (win ? 'var(--gold)' : 'rgba(123,34,49,.25)') + '"></div></div>' +
          '<div class="tt-score">' + n + '</div></div>';
      }).join('');
      const winners = res.rows.filter(r => r.win).map(function (r) {
        const a = U.avatar(r.avatar);
        return '<span class="pchip"><span class="av">' + a.emoji + '</span>' + U.esc(r.name) + '</span>';
      }).join('');
      el.innerHTML = '<div class="tv-title" style="font-size:clamp(22px,2.6vw,40px)">' + U.esc(g.q.q) + '</div>' +
        '<div class="tv-sub">가장 많은 사람이 고른 답은 <b>' + U.esc(g.q.choices[res.best]) + '</b></div>' +
        '<div class="team-total" style="width:min(760px,100%)">' + bars + '</div>' +
        '<div class="chips" style="justify-content:center;margin-top:10px">' + (winners || '<span class="muted small">적중한 사람이 없어요</span>') + '</div>';
    }
  }
})();
