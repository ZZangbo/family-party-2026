/* ============================================================
   ui.js — DOM helpers, snow, sound, small utilities
   ============================================================ */
(function () {
  'use strict';

  const U = {};

  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  U.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  U.rand = (n) => Math.floor(Math.random() * n);
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  U.uid = function (len) {
    const s = 'abcdefghijkmnpqrstuvwxyz23456789';
    let out = '';
    for (let i = 0; i < (len || 8); i++) out += s[U.rand(s.length)];
    return out;
  };

  /* --- answer normalisation (Korean friendly) --- */
  U.norm = function (s) {
    if (s == null) return '';
    let t = String(s).toLowerCase();
    t = t.replace(/\(.*?\)|\[.*?\]|\{.*?\}/g, ' ');
    t = t.replace(/feat\.?.*$|ft\.?.*$/g, ' ');
    t = t.replace(/[\s\u00a0]+/g, '');
    t = t.replace(/[.,!?~'"`·…\-_/\\:;]/g, '');
    t = t.replace(/^(정답|답|the|a|an)/, '');
    return t;
  };
  // fuzzy-ish match: exact, or one contains the other when long enough
  U.match = function (input, accepted) {
    const a = U.norm(input);
    if (!a) return false;
    const list = Array.isArray(accepted) ? accepted : [accepted];
    for (const cand of list) {
      const c = U.norm(cand);
      if (!c) continue;
      if (a === c) return true;
      if (c.length >= 3 && a.length >= 3 && (a.indexOf(c) >= 0 || c.indexOf(a) >= 0)) return true;
    }
    return false;
  };

  U.fmt = function (n) { return (n || 0).toLocaleString('ko-KR'); };
  U.fmtSec = function (ms) {
    const s = Math.max(0, ms) / 1000;
    return s.toFixed(2);
  };

  /* --- storage --- */
  U.save = function (k, v) {
    try { localStorage.setItem('fpj3_' + k, JSON.stringify(v)); } catch (e) {}
  };
  U.load = function (k, d) {
    try {
      const v = localStorage.getItem('fpj3_' + k);
      return v == null ? d : JSON.parse(v);
    } catch (e) { return d; }
  };

  /* --- toast --- */
  U.toast = function (msg, kind, ms) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity .3s, transform .3s';
      t.style.opacity = '0';
      t.style.transform = 'translateY(8px)';
      setTimeout(() => t.remove(), 320);
    }, ms || 2200);
  };

  /* --- sound (WebAudio, no assets) --- */
  let actx = null;
  function ctx() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  U.unlockAudio = ctx;
  U.sfx = function (kind) {
    const a = ctx(); if (!a) return;
    const now = a.currentTime;
    const beep = (freq, start, dur, type, gain) => {
      const o = a.createOscillator(); const g = a.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.exponentialRampToValueAtTime(gain || 0.16, now + start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      o.connect(g); g.connect(a.destination);
      o.start(now + start); o.stop(now + start + dur + 0.02);
    };
    switch (kind) {
      case 'ding': beep(880, 0, .16); beep(1320, .1, .22); break;
      case 'correct': beep(660, 0, .12); beep(880, .1, .12); beep(1320, .2, .26); break;
      case 'wrong': beep(220, 0, .18, 'triangle'); beep(170, .14, .22, 'triangle'); break;
      case 'buzz': beep(520, 0, .08, 'square', .1); break;
      case 'tick': beep(1200, 0, .04, 'square', .06); break;
      case 'spin': beep(400, 0, .06, 'sawtooth', .07); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => beep(f, i * .12, .3, 'sine', .14)); break;
      case 'pop': beep(700, 0, .1, 'sine', .12); break;
      default: beep(600, 0, .1);
    }
  };

  /* --- snowfall --- */
  U.snow = function (canvas) {
    const c = canvas || document.getElementById('snow');
    if (!c) return;
    const g = c.getContext('2d');
    let w, h, flakes = [];
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = Math.floor(w * dpr); c.height = Math.floor(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(150, Math.max(45, (w * h) / 16000)));
      flakes = [];
      for (let i = 0; i < target; i++) flakes.push(newFlake(true));
    }
    function newFlake(anywhere) {
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -12,
        r: 1 + Math.random() * 2.8,
        vy: .22 + Math.random() * .75,
        vx: -.25 + Math.random() * .5,
        a: .25 + Math.random() * .55,
        ph: Math.random() * Math.PI * 2
      };
    }
    let raf = null;
    function frame() {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy; f.ph += .01;
        f.x += f.vx + Math.sin(f.ph) * .35;
        if (f.y > h + 10 || f.x < -20 || f.x > w + 20) { flakes[i] = newFlake(false); continue; }
        g.beginPath();
        g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        g.fillStyle = 'rgba(172,199,226,' + (f.a * .9).toFixed(2) + ')';
        g.fill();
        g.beginPath();
        g.arc(f.x - f.r * .25, f.y - f.r * .25, f.r * .5, 0, Math.PI * 2);
        g.fillStyle = 'rgba(255,255,255,' + (f.a * .85).toFixed(2) + ')';
        g.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    resize();
    window.addEventListener('resize', resize);
    if (!reduce) frame();
    else { /* one static frame */ frame(); cancelAnimationFrame(raf); }
  };

  /* --- confetti --- */
  U.confetti = function (n) {
    const c = document.getElementById('snow');
    if (!c) return;
    const g = c.getContext('2d');
    const colors = ['#C9A227', '#A63A4A', '#2C6A50', '#E8C96A', '#7B2231', '#FFF'];
    const parts = [];
    for (let i = 0; i < (n || 60); i++) {
      parts.push({
        x: c.clientWidth / 2 + (Math.random() - .5) * c.clientWidth * .6,
        y: -20 - Math.random() * 200,
        vx: (Math.random() - .5) * 5, vy: 2 + Math.random() * 5,
        w: 5 + Math.random() * 6, h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
        col: colors[U.rand(colors.length)], life: 120 + Math.random() * 60
      });
    }
    let t = 0;
    (function step() {
      t++;
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += .06; p.rot += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillStyle = p.col; g.globalAlpha = Math.max(0, 1 - t / p.life);
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
      }
      if (t < 180) requestAnimationFrame(step);
      else g.clearRect(0, 0, c.width, c.height);
    })();
  };

  /* --- QR --- */
  U.qr = function (el, text, size) {
    if (!el) return;
    el.innerHTML = '';
    try {
      // qrcodejs renders a canvas + img fallback
      new QRCode(el, {
        text: text,
        width: size || 200,
        height: size || 200,
        colorDark: '#2B1B1F',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
      });
      const cv = el.querySelector('canvas');
      if (cv) { cv.style.width = '100%'; cv.style.height = 'auto'; cv.style.display = 'block'; }
      const img = el.querySelector('img');
      if (img) { img.style.display = 'none'; }
    } catch (e) {
      el.textContent = 'QR 생성 실패';
    }
  };

  U.copy = async function (text) {
    try {
      await navigator.clipboard.writeText(text);
      U.toast('복사했어요', 'ok');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); U.toast('복사했어요', 'ok'); } catch (e2) {}
      ta.remove();
    }
  };

  U.fullscreen = function () {
    const d = document.documentElement;
    if (!document.fullscreenElement) {
      (d.requestFullscreen || d.webkitRequestFullscreen || function () {}).call(d);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document);
    }
  };

  U.avatar = function (id) {
    return (window.AVATARS || []).find(a => a.id === id) || (window.AVATARS || [])[0] || { emoji: '🐻', color: '#7B2231' };
  };

  U.t0 = () => (window.performance && performance.now ? performance.now() : Date.now());
  U.now = () => Date.now();

  window.U = U;
})();
