/* ============================================================
   net.js — PeerJS networking (host = TV, clients = phones)
   Room code 4 digits  ->  peer id "yfg26fam" + code (루트 버전과 분리)
   ============================================================ */
(function () {
  'use strict';

  const PREFIX = 'yfg26fam';
  const ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ],
    sdpSemantics: 'unified-plan'
  };
  const OPTS = { debug: 0, config: ICE };

  function hostIdFor(code) { return PREFIX + code; }

  /* ------------------------------------------------------------------
     같은 브라우저(탭 두 개)에서 바로 테스트할 수 있는 로컬 전송
     — TV 탭과 폰 탭이 같은 origin 이면 BroadcastChannel 로 연결합니다.
     실제 폰·TV(다른 기기)는 그대로 WebRTC(PeerJS)를 씁니다.
     ------------------------------------------------------------------ */
  function LocalBus(code) {
    this.ch = null;
    this.handlers = [];
    try { this.ch = new BroadcastChannel('fpj3-room-' + code); } catch (e) { this.ch = null; }
    const self = this;
    if (this.ch) {
      this.ch.onmessage = function (ev) {
        const m = ev.data;
        if (!m || !m.__fpj3) return;
        self.handlers.forEach(function (f) { try { f(m); } catch (e) {} });
      };
    }
  }
  LocalBus.prototype.post = function (obj) {
    if (!this.ch) return;
    obj.__fpj3 = true;
    try { this.ch.postMessage(obj); } catch (e) {}
  };
  LocalBus.prototype.on = function (fn) { this.handlers.push(fn); };
  LocalBus.prototype.close = function () { try { this.ch && this.ch.close(); } catch (e) {} };
  LocalBus.supported = function () { return typeof BroadcastChannel !== 'undefined'; };

  /* ------------------------------------------------ HOST */
  function HostNet(handlers) {
    this.h = handlers || {};
    this.peer = null;
    this.code = null;
    this.conns = new Map();       // peerId -> { conn: DataConnection, pid: string }
    this.pidToPeer = new Map();   // pid -> peerId
    this.local = new Set();       // 같은 브라우저 탭에서 온 pid
    this.bus = null;
    this.alive = true;
    this.bootTries = 0;
  }

  HostNet.prototype.start = function (code) {
    const self = this;
    self.code = code;
    if (self.peer) { try { self.peer.destroy(); } catch (e) {} }
    self.conns.clear(); self.pidToPeer.clear();
    if (self.bus) self.bus.close();
    self.local.clear();

    /* 같은 브라우저 안의 참가자 탭 */
    if (LocalBus.supported()) {
      self.bus = new LocalBus(code);
      self.bus.on(function (m) {
        if (m.to !== 'host') return;
        if (m.t === 'hello') { self.bus.post({ to: m.pid, t: 'yes' }); return; }
        if (m.t === 'hb') {
          // TV를 새로고침해 참가 목록을 잃었으면 다시 join 을 요청한다
          if (!self.local.has(m.pid)) { self.bus.post({ to: m.pid, t: 'rejoin' }); return; }
          self.bus.post({ to: m.pid, t: 'hb' });
          return;
        }
        if (m.t === 'bye') { self.local.delete(m.pid); if (self.h.onLeave) self.h.onLeave(m.pid); return; }
        if (m.t === 'join') {
          self.local.add(m.pid);
          self.h.onJoin && self.h.onJoin(m.pid, m, function (reply) {
            self.bus.post({ to: m.pid, payload: reply });
          });
          return;
        }
        if (self.h.onData) self.h.onData(m.pid, m.payload);
      });
    }

    const peer = new Peer(hostIdFor(code), OPTS);
    self.peer = peer;

    peer.on('open', function () {
      self.bootTries = 0;
      if (self.h.onReady) self.h.onReady(code);
    });

    peer.on('connection', function (conn) { self._wire(conn); });

    peer.on('error', function (err) {
      const t = err && err.type;
      if (t === 'unavailable-id') {
        if (self.h.onCodeTaken) self.h.onCodeTaken(code);
      } else if (t === 'server-error' || t === 'socket-error' || t === 'network') {
        // try to recover once after a short pause
        if (self.alive) {
          self.bootTries++;
          if (self.bootTries <= 4 && self.h.onStatus) self.h.onStatus('연결 재시도 중…');
          if (self.bootTries > 4 && self.h.onFail) self.h.onFail();
          setTimeout(function () { if (self.alive) self.start(self.code); }, 1800 * self.bootTries);
        }
      } else if (t === 'peer-unavailable') {
        /* player left before handshake — ignore */
      }
    });

    peer.on('disconnected', function () {
      if (!self.alive) return;
      try { peer.reconnect(); } catch (e) {}
    });
  };

  HostNet.prototype._wire = function (conn) {
    const self = this;
    conn.on('data', function (msg) {
      if (!msg || typeof msg !== 'object') return;
      let entry = self.conns.get(conn.peer);
      if (msg.t === 'join') {
        const pid = String(msg.pid || conn.peer);
        // replace an older socket for the same player (reconnect / second tab)
        const oldPeer = self.pidToPeer.get(pid);
        if (oldPeer && oldPeer !== conn.peer) {
          const old = self.conns.get(oldPeer);
          self.conns.delete(oldPeer);
          if (old) { try { old.conn.close(); } catch (e) {} }
        }
        self.conns.set(conn.peer, { conn: conn, pid: pid });
        self.pidToPeer.set(pid, conn.peer);
        if (self.h.onJoin) self.h.onJoin(pid, msg, function reply(obj) {
          snack(conn, obj);
        });
        return;
      }
      if (!entry) {
        // join 이 유실돼도 상태만은 받을 수 있게: pid 를 모르면 무시
        return;
      }
      if (self.h.onData) self.h.onData(entry.pid, msg);
    });

    conn.on('close', function () {
      const entry = self.conns.get(conn.peer);
      if (entry) {
        self.conns.delete(conn.peer);
        if (self.pidToPeer.get(entry.pid) === conn.peer) self.pidToPeer.delete(entry.pid);
        if (self.h.onLeave) self.h.onLeave(entry.pid);
      }
    });

    conn.on('error', function () { /* handled by close */ });
  };

  function snack(conn, obj) {
    try { if (conn.open) conn.send(obj); } catch (e) {}
  }

  HostNet.prototype.send = function (pid, obj) {
    if (this.local.has(pid) && this.bus) {
      this.bus.post({ to: pid, payload: obj });
      return true;
    }
    const peerId = this.pidToPeer.get(pid);
    if (!peerId) return false;
    const e = this.conns.get(peerId);
    if (!e || !e.conn.open) return false;
    try { e.conn.send(obj); return true; } catch (err) { return false; }
  };

  HostNet.prototype.broadcast = function (obj) {
    let n = 0;
    this.conns.forEach(function (e) {
      if (e && e.conn.open) { try { e.conn.send(obj); n++; } catch (err) {} }
    });
    if (this.bus && this.local.size) {
      this.bus.post({ to: '*', payload: obj });
      n += this.local.size;
    }
    return n;
  };

  HostNet.prototype.count = function () {
    let n = 0;
    this.conns.forEach(function (e) { if (e && e.conn.open) n++; });
    return n + this.local.size;
  };

  HostNet.prototype.destroy = function () {
    this.alive = false;
    try { this.peer && this.peer.destroy(); } catch (e) {}
    if (this.bus) this.bus.close();
  };

  /* ---------------------------------------------- PLAYER */
  function PlayerNet(handlers) {
    this.h = handlers || {};
    this.peer = null;
    this.conn = null;
    this.code = null;
    this.pid = null;
    this.joined = false;
    this.alive = true;
    this.retry = 0;
    this.retryTimer = null;
    this.everConnected = false;
    this.localMode = false;
    this.bus = null;
    this.hbTimer = null;
    this.lastHeard = 0;
    this.joinTimer = null;
    this.waitingSince = 0;
  }

  PlayerNet.prototype.start = function (code, pid) {
    const self = this;
    self.code = code;
    if (pid) self.pid = pid;
    self.joined = false;
    self.retry = 0;
    if (self.localMode) return;
    self._probeLocal();
    self._startPeer();
  };

  /* 같은 브라우저에 TV 탭이 있으면 그쪽으로 바로 연결 (테스트용) */
  PlayerNet.prototype._probeLocal = function () {
    const self = this;
    if (!LocalBus.supported()) return;
    if (!self.bus) {
      self.bus = new LocalBus(self.code);
      self.bus.on(function (m) {
        if (!m) return;
        if (m.to !== self.pid && m.to !== '*') return;
        self.lastHeard = Date.now();
        if (m.t === 'yes') { self._goLocal(); return; }
        if (m.t === 'rejoin') { self.joined = false; self._sendJoin(); return; }
        if (m.payload && self.h.onData) self.h.onData(m.payload);
      });
    }
    let tries = 0;
    const hello = function () {
      if (!self.alive || self.localMode || tries++ > 4) return;
      self.bus.post({ to: 'host', t: 'hello', pid: self.pid });
      setTimeout(hello, 700);
    };
    hello();
  };

  PlayerNet.prototype._goLocal = function () {
    const self = this;
    if (self.localMode) return;
    self.localMode = true;
    self.everConnected = true;
    self.lastHeard = Date.now();
    if (self.peer) { try { self.peer.destroy(); } catch (e) {} self.peer = null; }
    if (self.retryTimer) { clearTimeout(self.retryTimer); self.retryTimer = null; }
    if (self.h.onOpen) self.h.onOpen();
    if (self.hbTimer) clearInterval(self.hbTimer);
    self.hbTimer = setInterval(function () {
      if (!self.alive) return;
      if (!self.localMode) return;
      self.bus.post({ to: 'host', t: 'hb', pid: self.pid });
      if (Date.now() - self.lastHeard > 15000 && self.h.onClose) self.h.onClose();
    }, 3000);
  };

  PlayerNet.prototype._startPeer = function () {
    const self = this;
    if (!self.peer) {
      self.peer = new Peer(null, OPTS);
      self.peer.on('error', function (err) {
        if (self.localMode) return;
        const t = err && err.type;
        if (t === 'peer-unavailable') {
          // TV 가 아직 방을 열지 않았을 수 있다 → 계속 다시 시도한다
          self._scheduleReconnect();
        } else if (t === 'network' || t === 'server-error' || t === 'socket-error') {
          self._scheduleReconnect();
        } else if (t === 'unavailable-id') {
          try { self.peer.destroy(); } catch (e) {}
          self.peer = null;
          self._scheduleReconnect();
        }
      });
      self.peer.on('disconnected', function () {
        try { self.peer.reconnect(); } catch (e) {}
      });
      self.peer.on('open', function () { self._connect(); });
    } else if (self.peer.open) {
      self._connect();
    } else if (self.peer.disconnected) {
      try { self.peer.reconnect(); } catch (e) {}
    }
  };

  PlayerNet.prototype._connect = function () {
    const self = this;
    if (!self.alive) return;
    if (self.conn && self.conn.open) {
      self._sendJoin();
      return;
    }
    const conn = self.peer.connect(hostIdFor(self.code), { reliable: true, serialization: 'json' });
    self.conn = conn;
    conn.on('open', function () {
      self.retry = 0;
      self.everConnected = true;
      self.waitingSince = Date.now();
      if (self.h.onOpen) self.h.onOpen();
      self._sendJoin();
    });
    conn.on('data', function (msg) {
      if (msg && typeof msg === 'object' && self.h.onData) self.h.onData(msg);
    });
    conn.on('close', function () {
      if (!self.alive) return;
      self.joined = false;
      if (self.h.onClose) self.h.onClose();
      self._scheduleReconnect();
    });
    conn.on('error', function () {});
  };

  /* join 을 확인(hi) 받을 때까지 다시 보낸다 — 첫 join 이 유실되는 경우 대비 */
  PlayerNet.prototype._sendJoin = function () {
    const self = this;
    if (self.joinTimer) { clearInterval(self.joinTimer); self.joinTimer = null; }
    const info = self.h.joinInfo ? self.h.joinInfo() : null;
    if (!info) return;
    const fire = function () {
      if (!self.alive || self.joined) {
        if (self.joinTimer) { clearInterval(self.joinTimer); self.joinTimer = null; }
        return;
      }
      const join = { t: 'join', pid: self.pid, name: info.name, avatar: info.avatar, team: info.team };
      if (info.role) join.role = info.role;
      if (self.conn && self.conn.open) {
        try { self.conn.send(join); } catch (e) {}
      } else if (self.localMode && self.bus) {
        self.bus.post(Object.assign({ to: 'host' }, join));
      }
    };
    fire();
    self.joinTimer = setInterval(fire, 2500);
  };

  /* player.js 가 'hi' 를 받으면 호출 */
  PlayerNet.prototype.joinedOk = function () {
    this.joined = true;
    if (this.joinTimer) { clearInterval(this.joinTimer); this.joinTimer = null; }
  };

  PlayerNet.prototype._scheduleReconnect = function () {
    const self = this;
    if (!self.alive || self.retryTimer) return;
    self.retry++;
    if (self.retry > 20) { if (self.h.onGiveUp) self.h.onGiveUp(); return; }
    if (self.retry === 3 && self.h.onSearching) self.h.onSearching();
    const wait = Math.min(3000, 600 + self.retry * 350);
    self.retryTimer = setTimeout(function () {
      self.retryTimer = null;
      if (!self.alive) return;
      if (!self.peer || self.peer.destroyed) { self.peer = null; self._startPeer(); return; }
      if (self.peer.open) self._connect();
      else if (self.peer.disconnected) { try { self.peer.reconnect(); } catch (e) { self.peer = null; self._startPeer(); } }
      else self._scheduleReconnect();
    }, wait);
  };

  PlayerNet.prototype.send = function (obj) {
    if (this.localMode && this.bus) {
      if (obj && obj.t === 'join') {
        const j = { to: 'host', t: 'join', pid: this.pid, name: obj.name, avatar: obj.avatar, team: obj.team };
        if (obj.role) j.role = obj.role;
        this.bus.post(j);
      } else {
        this.bus.post({ to: 'host', pid: this.pid, payload: obj });
      }
      return true;
    }
    if (this.conn && this.conn.open) {
      try { this.conn.send(obj); return true; } catch (e) { return false; }
    }
    return false;
  };

  PlayerNet.prototype.destroy = function () {
    this.alive = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.hbTimer) clearInterval(this.hbTimer);
    if (this.joinTimer) clearInterval(this.joinTimer);
    if (this.localMode && this.bus) this.bus.post({ to: 'host', t: 'bye', pid: this.pid });
    try { this.conn && this.conn.close(); } catch (e) {}
    try { this.peer && this.peer.destroy(); } catch (e) {}
    if (this.bus) this.bus.close();
  };

  window.NET = {
    HostNet: HostNet,
    PlayerNet: PlayerNet,
    hostIdFor: hostIdFor,
    ICE: ICE,
    PREFIX: PREFIX
  };
})();
