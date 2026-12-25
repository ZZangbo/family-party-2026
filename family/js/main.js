/* ============================================================
   main.js — 화면 진입 분기
   ============================================================ */
(function () {
  'use strict';

  U.snow();

  const params = new URLSearchParams(location.search);
  const room = (params.get('room') || params.get('r') || '').trim();
  const wantHost = params.get('host') === '1';
  const wantMc = params.get('mc') === '1';
  const wantPlay = params.get('play') === '1';

  function landing() {
    document.getElementById('app').innerHTML =
      '<div class="landing">' +
        '<div class="landing-badge">🎄 2026 성탄 · 우리 가족 3대 게임쇼</div>' +
        '<h1>우리 가족 3대 게임쇼</h1>' +
        '<div class="sub">TV 하나와 각자의 폰·패드만 있으면 돼요.<br>' +
        '설치할 것도, 회원가입도 없이 링크로 바로 시작!</div>' +
        '<div class="landing-choices">' +
          '<button class="choice" data-go="host"><div class="emoji">📺</div>' +
            '<div class="t">TV로 진행하기</div>' +
            '<div class="d">큰 화면에서 방을 열고 게임을 진행해요.<br>4자리 방 코드와 QR이 나옵니다.</div></button>' +
          '<button class="choice" data-go="player"><div class="emoji">📱</div>' +
            '<div class="t">폰으로 참가하기</div>' +
            '<div class="d">TV에 뜬 4자리 코드를 입력하고<br>캐릭터와 가족 팀을 고르세요.</div></button>' +
        '</div>' +
        '<div class="howto"><strong>이렇게 해요</strong>' +
          '<ol><li>TV(또는 노트북)로 <b>TV로 진행하기</b>를 열어 방 코드를 확인해요.</li>' +
          '<li>가족들이 각자 폰으로 QR을 찍거나 주소를 열고 코드를 입력해요.</li>' +
          '<li>이름·캐릭터·팀을 고르면 준비 끝! 진행자가 게임을 골라 시작해요.</li></ol></div>' +
        '<div class="footnote">8가지 게임 · 개인 순위와 가족팀 순위를 함께 집계해요</div>' +
      '</div>';
    document.getElementById('app').addEventListener('click', function (e) {
      const b = e.target.closest('[data-go]');
      if (!b) return;
      if (b.dataset.go === 'host') {
        location.href = location.pathname + '?host=1';
      } else {
        P.boot('');
      }
    });
  }

  if (wantMc) {
    document.title = '🎤 진행자(MC) · 우리 가족 3대 게임쇼';
    McApp.boot(room);
  } else if (wantHost) {
    document.title = '진행자 · 우리 가족 3대 게임쇼';
    HostApp.boot();
  } else if (wantPlay && !room) {
    document.title = '참가 · 우리 가족 3대 게임쇼';
    P.boot('');
  } else if (/^\d{3,4}$/.test(room)) {
    document.title = '참가 · 우리 가족 3대 게임쇼';
    P.boot(room);
  } else {
    landing();
  }
})();
