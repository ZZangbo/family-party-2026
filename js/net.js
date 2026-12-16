/* ============================================================
   net.js — PeerJS networking (host = TV, clients = phones)
   Room code 4 digits  ->  peer id "yfg26" + code
   ============================================================ */
(function () {
  'use strict';

  const PREFIX = 'yfg26';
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

  /* ------------------------------------------------ HOST */
  function HostNet(handlers) {
    this.h = handlers || {};
    this.peer = null;
    this.code = null;
    this.conns = new Map();       // peerId -> { conn: DataConnection, pid: string }
    this.pidToPeer = new Map();   // pid -> peerId
    this.alive = true;
    this.bootTries = 0;
  }

  HostNet.prototype.start = function (code) {
    const self = this;
    self.code = code;
    if (self.peer) { try { self.peer.destroy(); } catch (e) {} }
    self.conns.clear(); self.pidToPeer.clear();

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
      if (!entry) return;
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
    return n;
  };

  HostNet.prototype.count = function () {
    let n = 0;
    this.conns.forEach(function (e) { if (e && e.conn.open) n++; });
    return n;
  };

  HostNet.prototype.destroy = function () {
    this.alive = false;
    try { this.peer && this.peer.destroy(); } catch (e) {}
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
  }

  PlayerNet.prototype.start = function (code) {
    const self = this;
    self.code = code;
    self.joined = false;
    self.retry = 0;
    if (!self.peer) {
      self.peer = new Peer(null, OPTS);
      self.peer.on('error', function (err) {
        const t = err && err.type;
        if (t === 'peer-unavailable') {
          if (!self.everConnected) {
            if (self.h.onUnavailable) self.h.onUnavailable();
            self.alive = false;
          } else {
            self._scheduleReconnect();
          }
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
    if (!self.alive || self.conn && self.conn.open) return;
    const conn = self.peer.connect(hostIdFor(self.code), { reliable: true, serialization: 'json' });
    self.conn = conn;
    conn.on('open', function () {
      self.retry = 0;
      self.everConnected = true;
      if (self.h.onOpen) self.h.onOpen();
    });
    conn.on('data', function (msg) {
      if (msg && typeof msg === 'object' && self.h.onData) self.h.onData(msg);
    });
    conn.on('close', function () {
      if (!self.alive) return;
      if (self.h.onClose) self.h.onClose();
      self._scheduleReconnect();
    });
    conn.on('error', function () {});
  };

  PlayerNet.prototype._scheduleReconnect = function () {
    const self = this;
    if (!self.alive || self.retryTimer) return;
    self.retry++;
    if (self.retry > 25) { if (self.h.onGiveUp) self.h.onGiveUp(); return; }
    const wait = Math.min(8000, 1200 + self.retry * 600);
    self.retryTimer = setTimeout(function () {
      self.retryTimer = null;
      if (!self.alive) return;
      if (!self.peer) { self.peer = null; self.start(self.code); return; }
      if (self.peer.destroyed) { self.peer = null; self.start(self.code); return; }
      if (self.peer.open) self._connect();
      else if (self.peer.disconnected) { try { self.peer.reconnect(); } catch (e) { self.start(self.code); } }
      else self._scheduleReconnect();
    }, wait);
  };

  PlayerNet.prototype.send = function (obj) {
    if (this.conn && this.conn.open) {
      try { this.conn.send(obj); return true; } catch (e) { return false; }
    }
    return false;
  };

  PlayerNet.prototype.destroy = function () {
    this.alive = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    try { this.conn && this.conn.close(); } catch (e) {}
    try { this.peer && this.peer.destroy(); } catch (e) {}
  };

  window.NET = {
    HostNet: HostNet,
    PlayerNet: PlayerNet,
    hostIdFor: hostIdFor,
    ICE: ICE,
    PREFIX: PREFIX
  };
})();
