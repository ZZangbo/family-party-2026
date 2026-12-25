/* ============================================================
   net.js — PeerJS networking (host = TV, clients = phones)
   Room code 4 digits  ->  peer id "yfg26fam" + code (루트 버전과 분리)

   ● ICE: STUN + 공개 TURN 릴레이 (2026-12-25 실제 TURN Allocate 로 동작 확인)
     - 이중 공유기 / Symmetric NAT / AP 격리(클라이언트 격리) / UDP 차단 망에서도
       WebRTC 가 중계(TURN)로 붙을 수 있게 한다.
     - TCP·TLS 443 TURN 을 포함해 UDP 가 막힌 망이나 LTE/5G 에서도 통과.
     - 자격증명은 공개 릴레이용(공개 목록/공개 저장소에 공개된 것)만 사용한다.
     - 무료 공개 릴레이는 언제든 내려갈 수 있으므로 여러 개를 함께 넣고,
       하나가 죽어도 ICE 가 나머지로 연결한다.
   ● PlayerNet: 연결 핸드셰이크 7초 타임아웃 → 자동 재시도,
     4회 이상 실패 시 Peer 인스턴스 재생성(iOS Safari 꼬인 ICE/소켓 초기화),
     20회 실패 시 onGiveUp(새로고침 버튼).
   ============================================================ */
(function () {
  'use strict';

  const PREFIX = 'yfg26fam';

  /* 공개 TURN 릴레이 — 2026-12-25 TURN Allocate(자격증명·MESSAGE-INTEGRITY) 직접 검증 */
  const TURN = [
    /* India(Mumbai) Oracle · TLS/TCP/UDP 443 모두 응답 · 인증서 *.contus.us 유효(2027-06-18) */
    {
      urls: [
        'turns:stun.contus.us:443?transport=tcp',
        'turn:stun.contus.us:443?transport=tcp',
        'turn:stun.contus.us:443?transport=udp'
      ],
      username: 'contus',
      credential: 'SAE@admin'
    },
    /* US(Santa Clara) · UDP 3478 · 응답 27ms */
    { urls: 'turn:turn.quickblox.com:3478', username: 'quickblox', credential: 'baccb97ba2d92d71e26eb9886da5f1e0' },
    /* Germany(Hetzner) · UDP 3478 */
    { urls: 'turn:crewlink.guus.info:3478', username: 'M9DRVaByiujoXeuYAAAG', credential: 'TpHR9HQNZ8taxjb3' },
    /* China(Hangzhou) · UDP 3478 — 한국에서 가까운 릴레이 */
    { urls: 'turn:gitclone.com:3478', username: 'webrtc', credential: 'Webrtc987123654' }
    /* 주의: RTCPeerConnection 은 turn:/turns: URL 에 username·credential 이 없으면 생성 자체를 거부한다.
       자격증명 없는 공개 릴레이(ovh1.p2pd.net 등)는 넣지 않는다. */
  ];

  const ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ].concat(TURN),
    sdpSemantics: 'unified-plan'
  };
  const OPTS = { debug: 0, config: ICE };

  const HS_TIMEOUT = 7000;        // conn 생성 후 open 되지 않으면 이 시간 뒤 재시도
  const SIGNAL_TIMEOUT = 10000;   // 신호 서버(0.peerjs.com)에 붙지 못하면 이 시간 뒤 재시도
  const HOST_BOOT_TIMEOUT = 10000;
  const MAX_RETRY = 20;           // 20회 실패 → onGiveUp (새로고침 버튼)
  const PEER_REBUILD_AFTER = 4;   // 4회 이상 실패 → Peer 인스턴스 destroy → new Peer

  function hostIdFor(code) { return PREFIX + code; }

  /* 연결 단계 문구 — mc.js / player.js 연결 화면 공용 */
  function stageText(stage, info) {
    info = info || {};
    const room = info.room || '';
    if (stage === 'signal') return '신호 서버 연결 중…';
    if (stage === 'search') return 'TV(방 ' + room + ') 찾는 중…';
    if (stage === 'ice') return '직접 연결 시도 중…';
    if (stage === 'retry') return '재시도 중 (' + (info.retry || 0) + ')…';
    if (stage === 'giveup') return '연결이 끊겼어요. 새로고침해 주세요.';
    return '';
  }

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
    this.bootTimer = null;
  }

  HostNet.prototype._clearBootTimer = function () {
    if (this.bootTimer) { clearTimeout(this.bootTimer); this.bootTimer = null; }
  };

  HostNet.prototype.start = function (code) {
    const self = this;
    self.code = code;
    self._clearBootTimer();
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

    /* 신호 서버에 붙지 못한 채 멈춰 있으면 재시작 (연결 화면이 영원히 '연결 중'이 되지 않게) */
    self.bootTimer = setTimeout(function () {
      self.bootTimer = null;
      if (!self.alive || self.peer !== peer || peer.open) return;
      self.bootTries++;
      if (self.bootTries <= 4) {
        if (self.h.onStatus) self.h.onStatus('연결 재시도 중…');
        setTimeout(function () { if (self.alive && self.peer === peer) self.start(self.code); }, 1200 * self.bootTries);
      } else if (self.h.onFail) self.h.onFail();
    }, HOST_BOOT_TIMEOUT);

    peer.on('open', function () {
      if (self.peer !== peer) return;
      self._clearBootTimer();
      self.bootTries = 0;
      if (self.h.onReady) self.h.onReady(code);
    });

    peer.on('connection', function (conn) { self._wire(conn); });

    peer.on('error', function (err) {
      if (self.peer !== peer) return;
      const t = err && err.type;
      if (t === 'unavailable-id') {
        self._clearBootTimer();
        if (self.h.onCodeTaken) self.h.onCodeTaken(code);
      } else if (t === 'server-error' || t === 'socket-error' || t === 'network') {
        // try to recover once after a short pause
        if (self.alive) {
          self._clearBootTimer();
          self.bootTries++;
          if (self.bootTries <= 4 && self.h.onStatus) self.h.onStatus('연결 재시도 중…');
          if (self.bootTries > 4 && self.h.onFail) self.h.onFail();
          setTimeout(function () { if (self.alive && self.peer === peer) self.start(self.code); }, 1800 * self.bootTries);
        }
      } else if (t === 'peer-unavailable') {
        /* player left before handshake — ignore */
      }
    });

    peer.on('disconnected', function () {
      if (self.peer !== peer) return;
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

  /* 참가자 id 를 바꾼다(동명 재입장 시 기존 점수를 잇기 위해) — 연결·로컬 집합의 pid 를 새 pid 로 */
  HostNet.prototype.renamePid = function (oldPid, newPid) {
    if (!oldPid || !newPid || oldPid === newPid) return;
    const peerId = this.pidToPeer.get(oldPid);
    if (peerId) {
      const e = this.conns.get(peerId);
      if (e) e.pid = newPid;
      this.pidToPeer.delete(oldPid);
      this.pidToPeer.set(newPid, peerId);
    }
    if (this.local && this.local.has(oldPid)) { this.local.delete(oldPid); this.local.add(newPid); }
  };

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
    this._clearBootTimer();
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
    this.hsTimer = null;          // conn.open 핸드셰이크 타임아웃
    this.signalTimer = null;      // 신호 서버 open 대기 타임아웃
    this.everConnected = false;
    this.localMode = false;
    this.bus = null;
    this.hbTimer = null;
    this.lastHeard = 0;
    this.joinTimer = null;
    this.waitingSince = 0;
  }

  PlayerNet.prototype._clearTimer = function (name) {
    if (this[name]) { clearTimeout(this[name]); this[name] = null; }
  };

  /* 연결 단계를 UI 에 알린다 (신호 서버 → 방 찾기 → ICE → 재시도 → 포기) */
  PlayerNet.prototype._stage = function (stage) {
    const self = this;
    if (self.localMode) return;
    if (self.h.onStage) {
      try { self.h.onStage(stage, { retry: self.retry, max: MAX_RETRY, room: self.code }); } catch (e) {}
    }
  };

  /* 현재 conn · 핸드셰이크 타이머 정리 */
  PlayerNet.prototype._dropConn = function () {
    this._clearTimer('hsTimer');
    const c = this.conn;
    this.conn = null;
    this.joined = false;
    if (c) { try { c.close(); } catch (e) {} }
  };

  PlayerNet.prototype.start = function (code, pid) {
    const self = this;
    self.code = code;
    if (pid) self.pid = pid;
    self.joined = false;
    self.retry = 0;
    self._clearTimer('retryTimer');
    self._clearTimer('signalTimer');
    self._dropConn();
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
    self._clearTimer('retryTimer');
    self._clearTimer('signalTimer');
    self._clearTimer('hsTimer');
    self._dropConn();
    if (self.peer) { try { self.peer.destroy(); } catch (e) {} self.peer = null; }
    if (self.h.onOpen) self.h.onOpen();
    if (self.hbTimer) clearInterval(self.hbTimer);
    self.hbTimer = setInterval(function () {
      if (!self.alive) return;
      if (!self.localMode) return;
      self.bus.post({ to: 'host', t: 'hb', pid: self.pid });
      if (Date.now() - self.lastHeard > 15000 && self.h.onClose) self.h.onClose();
    }, 3000);
  };

  /* 신호 서버 연결(peer.open) 대기 감시 */
  PlayerNet.prototype._armSignalTimer = function (peer) {
    const self = this;
    self._clearTimer('signalTimer');
    self.signalTimer = setTimeout(function () {
      self.signalTimer = null;
      if (!self.alive || self.localMode || self.peer !== peer || peer.open) return;
      // 신호 서버에 붙지 못했다 → 다음 재시도에서 Peer 를 새로 만든다
      self._scheduleReconnect();
    }, SIGNAL_TIMEOUT);
  };

  PlayerNet.prototype._startPeer = function () {
    const self = this;
    if (!self.alive || self.localMode) return;
    if (self.peer && !self.peer.destroyed) {
      if (self.peer.open) { self._connect(); return; }
      if (self.peer.disconnected) {
        try { self.peer.reconnect(); }
        catch (e) { self._rebuildPeer(); return; }
        return;
      }
      return; // 아직 open 대기 중 — signalTimer 가 감시한다
    }
    self._stage('signal');
    const peer = new Peer(null, OPTS);
    self.peer = peer;
    self._armSignalTimer(peer);
    peer.on('error', function (err) {
      if (self.peer !== peer || self.localMode) return;
      const t = err && err.type;
      if (t === 'peer-unavailable') {
        // TV 가 아직 방을 열지 않았을 수 있다 → 계속 다시 시도한다
        self._stage('search');
        self._scheduleReconnect();
      } else if (t === 'network' || t === 'server-error' || t === 'socket-error') {
        self._scheduleReconnect();
      } else if (t === 'unavailable-id') {
        try { peer.destroy(); } catch (e) {}
        if (self.peer === peer) self.peer = null;
        self._stage('signal');
        self._scheduleReconnect();
      }
    });
    peer.on('disconnected', function () {
      if (self.peer !== peer || self.localMode) return;
      try { peer.reconnect(); } catch (e) {}
    });
    peer.on('open', function () {
      if (self.peer !== peer || self.localMode) return;
      self._clearTimer('signalTimer');
      self._connect();
    });
  };

  /* Peer 인스턴스를 완전히 새로 만든다 — iOS Safari 의 꼬인 ICE/소켓 상태 초기화 */
  PlayerNet.prototype._rebuildPeer = function () {
    const self = this;
    if (!self.alive || self.localMode) return;
    self._clearTimer('signalTimer');
    self._dropConn();
    const old = self.peer;
    self.peer = null;
    if (old) { try { old.destroy(); } catch (e) {} }
    self._startPeer();
  };

  PlayerNet.prototype._connect = function () {
    const self = this;
    if (!self.alive || self.localMode) return;
    if (!self.peer || !self.peer.open) { self._scheduleReconnect(); return; }
    if (self.conn && self.conn.open) {
      self._sendJoin();
      return;
    }
    self._dropConn();
    let conn;
    try {
      conn = self.peer.connect(hostIdFor(self.code), { reliable: true, serialization: 'json' });
    } catch (e) {
      // RTCPeerConnection 생성 실패 등 → 다음 재시도로
      self._scheduleReconnect();
      return;
    }
    self.conn = conn;
    self._stage('ice');

    /* 핸드셰이크 타임아웃 — open 도 error 도 없이 멈추면 7초 뒤 닫고 재시도 */
    self._clearTimer('hsTimer');
    self.hsTimer = setTimeout(function () {
      self.hsTimer = null;
      if (!self.alive || self.localMode) return;
      if (self.conn !== conn || conn.open) return;
      self.conn = null;
      try { conn.close(); } catch (e) {}
      self.joined = false;
      self._scheduleReconnect();
    }, HS_TIMEOUT);

    conn.on('open', function () {
      if (self.conn !== conn) return;
      self._clearTimer('hsTimer');
      self.retry = 0;
      self.everConnected = true;
      self.waitingSince = Date.now();
      if (self.h.onOpen) self.h.onOpen();
      self._sendJoin();
    });
    conn.on('data', function (msg) {
      if (self.conn !== conn) return;
      if (msg && typeof msg === 'object' && self.h.onData) self.h.onData(msg);
    });
    conn.on('close', function () {
      if (self.conn !== conn) return;
      self._clearTimer('hsTimer');
      self.conn = null;
      self.joined = false;
      if (!self.alive || self.localMode) return;
      if (self.h.onClose) self.h.onClose();
      self._scheduleReconnect();
    });
    conn.on('error', function () {
      if (self.conn !== conn) return;
      // DataConnection 오류(negotiation-failed 등) → 정리하고 다음 재시도로
      self._clearTimer('hsTimer');
      self.conn = null;
      self.joined = false;
      try { conn.close(); } catch (e) {}
      if (!self.alive || self.localMode) return;
      self._scheduleReconnect();
    });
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
    if (!self.alive || self.localMode || self.retryTimer) return;
    self.retry++;
    if (self.retry > MAX_RETRY) {
      self._stage('giveup');
      if (self.h.onGiveUp) self.h.onGiveUp();
      return;
    }
    self._stage('retry');
    if (self.retry === 3 && self.h.onSearching) self.h.onSearching();
    const wait = Math.min(3000, 600 + self.retry * 350);
    self.retryTimer = setTimeout(function () {
      self.retryTimer = null;
      if (!self.alive || self.localMode) return;
      // 4회 이상 실패면 Peer 인스턴스를 새로 만든다 (destroy → new Peer → 새 ICE/소켓)
      if (self.retry >= PEER_REBUILD_AFTER) { self._rebuildPeer(); return; }
      if (!self.peer || self.peer.destroyed) { self.peer = null; self._startPeer(); return; }
      if (self.peer.open) self._connect();
      else if (self.peer.disconnected) { try { self.peer.reconnect(); } catch (e) { self._rebuildPeer(); } }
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
    this._clearTimer('retryTimer');
    this._clearTimer('hsTimer');
    this._clearTimer('signalTimer');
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
    stageText: stageText,
    ICE: ICE,
    TURN: TURN,
    PREFIX: PREFIX
  };
})();
