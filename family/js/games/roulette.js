/* ============================================================
   game: 🎁 막판 뒤집기 찬스 (보너스 룰렛)
   · 바퀴 세그먼트 i 의 중심 각도 = angle + i * SEG (Canvas 0° = 3시, 시계 방향 +)
   · 핀(▼)은 12시 = 270° → 세그먼트 idx 를 핀 아래에 두려면 angle = 270 - idx*SEG
   · 대상 모드(random/player/team)는 spin 이 덮어쓰지 않고 그대로 유지된다
   · '팀 +100' 은 대상이 팀이어도 팀원 각자 +100 한 번씩만 (팀원 수 × 팀원 수 금지)
   ============================================================ */
(function () {
  'use strict';
  const G = window.GAMES;
  const M = window.GAMES_META.find(g => g.id === 'roulette');

  const SEGMENTS = [
    { label: '+50', type: 'add', v: 50, color: '#1F4D3A', text: '#fff' },
    { label: '+100', type: 'add', v: 100, color: '#C9A227', text: '#3B2A08' },
    { label: '×2', type: 'mul', v: 2, color: '#A63A4A', text: '#fff' },
    { label: '+30', type: 'add', v: 30, color: '#3E6B8A', text: '#fff' },
    { label: '+200', type: 'add', v: 200, color: '#7B2231', text: '#fff' },
    { label: '1등의 70%', type: 'catchup', v: 0.7, color: '#E8C96A', text: '#3B2A08' },
    { label: '팀 +100', type: 'teamadd', v: 100, color: '#2C6A50', text: '#fff' },
    { label: '×1.5', type: 'mul', v: 1.5, color: '#8C5A3B', text: '#fff' }
  ];
  const SEG = 360 / SEGMENTS.length;
  const PIN = 270;   // 12시 방향 핀 (Canvas 각도)

  /* 세그먼트 idx 를 핀(270°) 아래에 정확히 두는 바퀴 각도 */
  function wantFor(idx) {
    return ((PIN - idx * SEG) % 360 + 360) % 360;
  }
  /* 바퀴 각도 angle 일 때 핀(270°) 아래에 실제로 있는 세그먼트 인덱스 */
  function idxUnderPin(angle) {
    const a = ((angle % 360) + 360) % 360;
    const rel = ((PIN - a) % 360 + 360) % 360;      // 핀의 '세그먼트 0 중심 기준' 상대 각도
    let best = 0, bestD = 1e9;
    for (let i = 0; i < SEGMENTS.length; i++) {
      let d = Math.abs(rel - i * SEG);
      d = Math.min(d, 360 - d);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { idx: best, dist: bestD };
  }

  function drawWheel(cv, angle) {
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, Hh = cv.height;
    const cx = W / 2, cy = Hh / 2, R = Math.min(W, Hh) / 2 - 8;
    ctx.clearRect(0, 0, W, Hh);
    ctx.save();
    ctx.translate(cx, cy);
    SEGMENTS.forEach(function (s, i) {
      const start = (angle + i * SEG - SEG / 2) * Math.PI / 180;
      const end = (angle + i * SEG + SEG / 2) * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, start, end);
      ctx.closePath();
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 3;
      ctx.stroke();
      // label
      ctx.save();
      ctx.rotate((angle + i * SEG) * Math.PI / 180);
      ctx.translate(R * 0.62, 0);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = s.text;
      ctx.font = '700 ' + Math.round(R * 0.105) + 'px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.label, 0, 0);
      ctx.restore();
    });
    ctx.restore();
    // hub
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF8EE';
    ctx.fill();
    ctx.strokeStyle = '#C9A227';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#7B2231';
    ctx.font = '700 ' + Math.round(R * 0.13) + 'px Jua, Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎁', cx, cy + 1);
  }

  function audience(H) {
    const list = [];
    H.s.players.forEach(function (p) {
      list.push({ kind: 'player', pid: p.pid, label: p.name });
    });
    [1, 2, 3, 4].forEach(function (t) {
      if (H.byTeam(t).length) list.push({ kind: 'team', team: t, label: '👨‍👩‍👧 ' + H.s.teams[t - 1] + ' 팀 전체' });
    });
    return list;
  }

  function explainOf(seg) {
    if (seg.type === 'mul') return seg.label + ' — 점수가 ' + seg.v + '배가 돼요';
    if (seg.type === 'catchup') return '1등 점수의 70%까지 올라가요 (이미 더 높으면 그대로)';
    if (seg.type === 'teamadd') return '팀 전원에게 +' + seg.v + '점씩 (한 명당 한 번)';
    return '+' + seg.v + '점';
  }

  /* 실제 점수 반영 — target 이 팀이면 팀원 전원이 대상, 개인이면 그 사람(또는 그 사람 팀)만.
     '팀 +100' 은 대상이 팀이어도 팀원 각자 +100 씩 딱 한 번씩만 오른다. */
  function applyEffect(H, target, seg) {
    const g = H.g;
    const scores = H.s.players.map(p => p.score || 0);
    const top = Math.max.apply(null, scores.concat([0]));
    const teamMembers = function (teamNo) { return H.byTeam(teamNo).filter(Boolean); };
    let targets = [];
    let teamTargets = [];
    if (!target) return;
    if (target.kind === 'team') {
      targets = teamMembers(target.team);
      teamTargets = targets;
    } else {
      const p = H.player(target.pid);
      if (!p) return;
      targets = [p];
      teamTargets = teamMembers(p.team);
    }
    if (seg.type === 'teamadd') {
      teamTargets.forEach(function (q) { H.addScore(q.pid, seg.v); });
    } else {
      targets.forEach(function (q) {
        if (seg.type === 'add') H.addScore(q.pid, seg.v);
        else if (seg.type === 'mul') H.setScore(q.pid, Math.round((q.score || 0) * seg.v));
        else if (seg.type === 'catchup') {
          const v = Math.round(top * seg.v);
          if (v > (q.score || 0)) H.setScore(q.pid, v);
        }
      });
    }
    g.applied = true;
    g.result = {
      label: seg.label,
      targetLabel: target.label,
      explain: explainOf(seg)
    };
  }

  G.roulette = {
    meta: M,

    start: function (H) {
      H.g = {
        stage: 'ready',
        angle: 0,
        spinning: false,
        targetKind: 'random',
        targetPid: '',
        targetTeam: 1,
        lastPickedLabel: '',
        result: null,
        applied: false,
        rounds: 0
      };
    },
    leave: function () {},

    restore: function (H) { if (H.g) H.g.spinning = false; },

    pub: function (H) {
      const g = H.g;
      return {
        stage: g.stage,
        spinning: g.spinning,
        targetKind: g.targetKind || 'random',
        result: g.result ? { label: g.result.label, targetLabel: g.result.targetLabel, explain: g.result.explain || '' } : null,
        applied: g.applied,
        angle: g.spinning ? null : (g.angle % 360)
      };
    },

    mcSecret: function (H) {
      const g = H.g;
      return {
        targetKind: g.targetKind, targetPid: g.targetPid, targetTeam: g.targetTeam,
        lastPickedLabel: g.lastPickedLabel || '',
        result: g.result ? { label: g.result.label, targetLabel: g.result.targetLabel, explain: g.result.explain || '' } : null,
        applied: !!g.applied,
        audience: audience(H).map(function (o) {
          return { value: o.kind === 'team' ? 'team:' + o.team : 'player:' + o.pid, label: o.label };
        })
      };
    },

    tv: function (H, el) {
      const g = H.g;
      const opts = audience(H).map(function (o) {
        const sel = (o.kind === 'team' ? (g.targetKind === 'team' && Number(g.targetTeam) === o.team)
          : (g.targetKind === 'player' && g.targetPid === o.pid)) ? ' selected' : '';
        return '<option value="' + (o.kind === 'team' ? 'team:' + o.team : 'player:' + o.pid) + '"' + sel + '>' +
          U.esc(o.label) + '</option>';
      }).join('');
      el.innerHTML =
        '<div class="row" style="gap:10px;justify-content:center">' +
        '<span class="pill gold big-pill">🎁 막판 뒤집기 찬스</span></div>' +
        '<div class="row" style="gap:10px;justify-content:center;flex-wrap:wrap">' +
        '<span class="small muted">돌릴 대상</span>' +
        '<select class="select" data-ctl="rtarget" style="width:auto;min-width:220px">' +
        '<option value="random"' + (g.targetKind === 'random' ? ' selected' : '') + '>🎲 아무나 (랜덤)</option>' + opts + '</select></div>' +
        '<div class="wheel-wrap"><div class="wheel-pin">▼</div>' +
        '<canvas id="wheel" width="560" height="560"></canvas></div>' +
        '<div id="rt-result" style="min-height:56px">' + (g.result ?
          '<div class="wheel-result">' + U.esc(g.result.targetLabel) + ' → <b>' + U.esc(g.result.label) + '</b>' +
          (g.result.explain ? ' <span class="small muted">(' + U.esc(g.result.explain) + ')</span>' : '') +
          (g.applied ? ' <span class="pill ok">반영 완료</span>' : '') + '</div>' : '') + '</div>';
      const cv = document.getElementById('wheel');
      if (cv) { drawWheel(cv, g.angle); }
    },

    refresh: function () {},

    controls: function (H, bar) {
      const g = H.g;
      bar.innerHTML = '<button class="btn btn-ghost" data-act="go-home">홈으로</button>' +
        '<span class="spacer"></span>' +
        (g.result && !g.applied ? '<button class="btn btn-primary btn-lg" data-ctl="applyNow">점수에 반영하기</button>' : '') +
        '<button class="btn btn-gold btn-lg" data-ctl="spin"' + (g.spinning ? ' disabled' : '') + '>🎡 룰렛 돌리기</button>';
    },

    ctl: function (H, act, t) {
      const g = H.g;
      if (act === 'spin') { spin(H); return; }
      if (act === 'applyNow') {
        if (!g.result || g.applied) return;
        applyEffect(H, g.result.target, g.result.seg);
        H.bump();
        U.sfx('win');
        return;
      }
    },

    onData: function () {},

    target: null
  };

  /* 대상 고르기 — 사용자가 고른 모드(random/player/team)는 그대로 두고 이번 회차의 대상만 뽑는다 */
  function pickTarget(H) {
    const g = H.g;
    const kind = g.targetKind || 'random';
    if (kind === 'player') {
      const p = H.player(g.targetPid);
      if (p) return { kind: 'player', pid: p.pid, label: p.name };
    }
    if (kind === 'team') {
      const members = H.byTeam(g.targetTeam);
      if (members.length) return { kind: 'team', team: Number(g.targetTeam), label: H.s.teams[g.targetTeam - 1] + ' 팀 전체' };
    }
    const all = H.s.players;
    if (!all.length) return null;
    const p = U.pick(all);
    return { kind: 'player', pid: p.pid, label: p.name };
  }

  function spin(H) {
    const g = H.g;
    if (g.spinning) return;
    const target = pickTarget(H);
    if (!target) { U.toast('참가자를 먼저 기다려 주세요'); return; }
    const idx = U.rand(SEGMENTS.length);
    const seg = SEGMENTS[idx];
    g.spinning = true;
    /* targetKind(모드)와 고른 대상은 절대 덮어쓰지 않는다 — random 이면 매번 새로 뽑힌다 */
    g.lastPickedLabel = target.label;
    g.result = null; g.applied = false;

    const bar = document.getElementById('bar');
    if (bar) G.roulette.controls(H, bar);
    const resBox = document.getElementById('rt-result');
    if (resBox) resBox.innerHTML = '<div class="pill big-pill">돌아가는 중…</div>';

    const cv = document.getElementById('wheel');
    const start = ((g.angle % 360) + 360) % 360;
    /* 세그먼트 idx 중심을 핀(270°) 아래에 정확히 맞춘다 */
    const want = wantFor(idx);
    /* 흔들림은 ±(SEG/2 - 7°) 안 — 핀 아래 세그먼트가 idx 에서 벗어나지 않는다 */
    const jitter = (Math.random() - 0.5) * (SEG - 14);
    const finalAngle = ((want + jitter) % 360 + 360) % 360;
    const turns = 5 + U.rand(3);
    const delta = turns * 360 + ((((want + jitter) - start) % 360) + 360) % 360;
    const dur = 4200;
    const t0 = performance.now();
    U.sfx('spin');
    let lastTick = 0;
    function frame(now) {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      const ang = start + delta * e;
      g.angle = ang;
      if (cv) drawWheel(cv, ang);
      if (now - lastTick > 90) { lastTick = now; U.sfx('tick'); }
      if (p < 1) requestAnimationFrame(frame);
      else {
        g.angle = finalAngle;
        g.spinning = false;
        g.result = {
          label: seg.label,
          targetLabel: target.label,
          explain: explainOf(seg),
          seg: seg,
          segIdx: idx,
          target: target
        };
        if (cv) drawWheel(cv, g.angle);
        const box = document.getElementById('rt-result');
        if (box) {
          box.innerHTML = '<div class="wheel-result">' + U.esc(target.label) + ' → <b>' + U.esc(seg.label) + '</b>' +
            ' <span class="small muted">(' + U.esc(g.result.explain) + ')</span></div>';
        }
        const b = document.getElementById('bar');
        if (b) G.roulette.controls(H, b);
        U.sfx('win');
        U.confetti(50);
        H.bumpOnly();
      }
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('change', function (e) {
    if (!window.H || !H.g || H.s.gameId !== 'roulette') return;
    const t = e.target.closest('[data-ctl="rtarget"]');
    if (!t) return;
    const v = t.value;
    if (v === 'random') { H.g.targetKind = 'random'; }
    else if (v.indexOf('team:') === 0) { H.g.targetKind = 'team'; H.g.targetTeam = Number(v.split(':')[1]); }
    else if (v.indexOf('player:') === 0) { H.g.targetKind = 'player'; H.g.targetPid = v.split(':')[1]; }
    H.g.result = null; H.g.applied = false;
  });

  /* 테스트용 공개 (순수 수학 검증) */
  window.__roulette = {
    SEGMENTS: SEGMENTS,
    SEG: SEG,
    PIN: PIN,
    wantFor: wantFor,
    idxUnderPin: idxUnderPin
  };
})();
