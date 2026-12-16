/* ============================================================
   puzzles.js — 초근접 사진 퀴즈용 그림 (직접 그린 SVG)
   ============================================================ */
(function () {
  'use strict';

  function svg(inner, extra) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">' +
      (extra || '') +
      '<defs><pattern id="grain" width="26" height="26" patternUnits="userSpaceOnUse">' +
      '<circle cx="5" cy="7" r="1.6" fill="#ffffff" opacity="0.22"/>' +
      '<circle cx="17" cy="19" r="1.3" fill="#000000" opacity="0.10"/>' +
      '<circle cx="22" cy="4" r="0.9" fill="#000000" opacity="0.07"/>' +
      '</pattern></defs>' +
      inner +
      '<rect width="800" height="800" fill="url(#grain)"/>' +
      '</svg>';
  }
  function stars(n, seed) {
    let s = '', x = seed || 7;
    const rnd = function () { x = (x * 9301 + 49297) % 233280; return x / 233280; };
    for (let i = 0; i < n; i++) {
      const cx = rnd() * 800, cy = rnd() * 520, r = 1 + rnd() * 2.4;
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="#ffffff" opacity="' + (0.3 + rnd() * 0.6).toFixed(2) + '"/>';
    }
    return s;
  }
  function flakes(n, seed, col) {
    let s = '', x = seed || 13;
    const rnd = function () { x = (x * 7919 + 104729) % 233280; return x / 233280; };
    for (let i = 0; i < n; i++) {
      const cx = rnd() * 800, cy = rnd() * 800, r = 2 + rnd() * 4;
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + (col || '#ffffff') + '" opacity="' + (0.45 + rnd() * 0.5).toFixed(2) + '"/>';
    }
    return s;
  }

  const defsSky =
    '<defs>' +
    '<radialGradient id="sky" cx="50%" cy="18%" r="85%">' +
    '<stop offset="0" stop-color="#28405c"/><stop offset="1" stop-color="#0e1826"/></radialGradient>' +
    '<radialGradient id="ball" cx="36%" cy="30%" r="74%">' +
    '<stop offset="0" stop-color="#ffffff"/><stop offset="0.65" stop-color="#eef5fc"/><stop offset="1" stop-color="#c3d4e4"/></radialGradient>' +
    '<linearGradient id="scarf" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#c0392b"/><stop offset="1" stop-color="#8e1f16"/></linearGradient>' +
    '</defs>';

  /* ---------------- 1. 눈사람 ---------------- */
  const snowman = svg(
    '<rect width="800" height="800" fill="url(#sky)"/>' + stars(46, 11) +
    '<ellipse cx="400" cy="795" rx="560" ry="140" fill="#dbe9f6"/>' +
    '<ellipse cx="400" cy="742" rx="330" ry="92" fill="#f6fbff"/>' +
    // body balls
    '<circle cx="400" cy="612" r="146" fill="url(#ball)"/>' +
    '<circle cx="400" cy="440" r="114" fill="url(#ball)"/>' +
    '<circle cx="400" cy="286" r="88" fill="url(#ball)"/>' +
    // body buttons
    '<circle cx="400" cy="404" r="11" fill="#33404d"/><circle cx="400" cy="456" r="11" fill="#33404d"/>' +
    '<circle cx="400" cy="508" r="11" fill="#33404d"/>' +
    '<circle cx="400" cy="566" r="12" fill="#33404d"/><circle cx="400" cy="628" r="12" fill="#33404d"/>' +
    // arms
    '<g stroke="#6b4a2f" stroke-width="12" stroke-linecap="round" fill="none">' +
    '<path d="M292 424 C238 392 208 402 176 372"/><path d="M300 470 C258 486 236 520 200 528"/>' +
    '<path d="M508 424 C562 392 592 402 624 372"/><path d="M500 470 C542 486 564 520 600 528"/>' +
    '</g>' +
    '<circle cx="176" cy="372" r="7" fill="#6b4a2f"/><circle cx="200" cy="528" r="7" fill="#6b4a2f"/>' +
    '<circle cx="624" cy="372" r="7" fill="#6b4a2f"/><circle cx="600" cy="528" r="7" fill="#6b4a2f"/>' +
    // scarf
    '<path d="M318 352 C356 384 444 384 482 352 L486 386 C446 418 354 418 314 386 Z" fill="url(#scarf)"/>' +
    '<path d="M404 392 L424 392 L432 500 L404 512 L392 402 Z" fill="url(#scarf)"/>' +
    '<path d="M404 430 L424 430 M406 466 L424 466" stroke="#f6d9a0" stroke-width="6"/>' +
    '<path d="M318 352 C356 384 444 384 482 352" stroke="#f6d9a0" stroke-width="5" fill="none" stroke-dasharray="9 12"/>' +
    // face
    '<circle cx="374" cy="272" r="9" fill="#1c2630"/><circle cx="426" cy="272" r="9" fill="#1c2630"/>' +
    '<path d="M400 292 L400 326" stroke="#e07a2b" stroke-width="6" fill="none"/>' +
    '<polygon points="404,300 468,314 404,330" fill="#f08a2a"/>' +
    '<polygon points="404,300 468,314 404,314" fill="#ffa94d"/>' +
    '<circle cx="388" cy="340" r="5" fill="#1c2630"/><circle cx="400" cy="346" r="5" fill="#1c2630"/>' +
    '<circle cx="412" cy="340" r="5" fill="#1c2630"/>' +
    // hat
    '<ellipse cx="400" cy="228" rx="112" ry="16" fill="#1b232c"/>' +
    '<path d="M352 226 L352 156 C352 126 448 126 448 156 L448 226 Z" fill="#1b232c"/>' +
    '<rect x="352" y="196" width="96" height="20" fill="#c0392b"/>' +
    // hat pom
    '<circle cx="400" cy="128" r="20" fill="#f7fafc"/>' +
    // belly texture
    flakes(60, 29, '#ffffff'),
    defsSky
  );

  /* ---------------- 2. 산타 ---------------- */
  const santa = svg(
    '<rect width="800" height="800" fill="#f5e3d0"/>' +
    '<rect width="800" height="800" fill="none"/>' +
    '<g opacity="0.5">' + flakes(38, 33, '#ffffff') + '</g>' +
    // head
    '<circle cx="400" cy="430" r="196" fill="#f7d2b0"/>' +
    '<circle cx="330" cy="450" r="22" fill="#f3b48c" opacity="0.7"/><circle cx="470" cy="450" r="22" fill="#f3b48c" opacity="0.7"/>' +
    // beard
    '<path d="M232 470 C232 620 300 700 400 700 C500 700 568 620 568 470 C540 560 470 590 400 590 C330 590 260 560 232 470 Z" fill="#fbfbfb"/>' +
    '<path d="M262 520 C280 600 330 650 400 650 C470 650 520 600 538 520" stroke="#e6e6e6" stroke-width="6" fill="none"/>' +
    '<path d="M300 570 C330 620 370 640 400 640 C430 640 470 620 500 570" stroke="#e6e6e6" stroke-width="5" fill="none"/>' +
    // moustache
    '<path d="M400 470 C360 442 300 452 292 494 C320 512 372 500 400 486 C428 500 480 512 508 494 C500 452 440 442 400 470 Z" fill="#ffffff"/>' +
    // eyes
    '<circle cx="338" cy="404" r="15" fill="#3a2a25"/><circle cx="462" cy="404" r="15" fill="#3a2a25"/>' +
    '<circle cx="343" cy="399" r="5" fill="#ffffff"/><circle cx="467" cy="399" r="5" fill="#ffffff"/>' +
    // glasses
    '<g stroke="#8a5b2b" stroke-width="5" fill="none"><circle cx="338" cy="404" r="34"/><circle cx="462" cy="404" r="34"/>' +
    '<path d="M372 404 L428 404"/><path d="M304 400 L252 388"/><path d="M496 400 L548 388"/></g>' +
    // nose
    '<ellipse cx="400" cy="448" rx="28" ry="24" fill="#e07a6a"/>' +
    // hat
    '<path d="M226 330 C240 210 330 150 400 150 C470 150 560 210 574 330 Z" fill="#c0392b"/>' +
    '<path d="M206 330 L594 330 L594 372 C594 384 582 392 570 392 L230 392 C218 392 206 384 206 372 Z" fill="#fbfbfb"/>' +
    '<circle cx="576" cy="196" r="34" fill="#fbfbfb"/>' +
    '<path d="M252 300 C300 250 360 230 420 236" stroke="#a52f22" stroke-width="8" fill="none" opacity="0.6"/>' +
    // collar / coat
    '<path d="M232 640 C260 720 330 760 400 760 C470 760 540 720 568 640 L600 800 L200 800 Z" fill="#c0392b"/>' +
    '<path d="M200 800 L600 800 L600 762 C520 790 280 790 200 762 Z" fill="#fbfbfb"/>' +
    '<circle cx="400" cy="742" r="16" fill="#f6d9a0"/>',
    '<defs></defs>'
  );

  /* ---------------- 3. 루돌프 ---------------- */
  const reindeer = svg(
    '<rect width="800" height="800" fill="#2b4a3c"/>' +
    stars(30, 5) +
    // antlers
    '<g stroke="#7a5230" stroke-width="18" stroke-linecap="round" fill="none">' +
    '<path d="M330 250 C300 170 250 140 214 96"/><path d="M300 186 C266 176 236 178 206 158"/>' +
    '<path d="M340 210 C322 156 330 118 356 78"/>' +
    '<path d="M470 250 C500 170 550 140 586 96"/><path d="M500 186 C534 176 564 178 594 158"/>' +
    '<path d="M460 210 C478 156 470 118 444 78"/>' +
    '</g>' +
    // ears
    '<ellipse cx="236" cy="352" rx="58" ry="34" fill="#a9784a" transform="rotate(-28 236 352)"/>' +
    '<ellipse cx="564" cy="352" rx="58" ry="34" fill="#a9784a" transform="rotate(28 564 352)"/>' +
    '<ellipse cx="236" cy="352" rx="30" ry="16" fill="#e0a882" transform="rotate(-28 236 352)"/>' +
    '<ellipse cx="564" cy="352" rx="30" ry="16" fill="#e0a882" transform="rotate(28 564 352)"/>' +
    // face
    '<ellipse cx="400" cy="430" rx="192" ry="204" fill="#a9784a"/>' +
    '<ellipse cx="400" cy="470" rx="132" ry="150" fill="#c99a6a"/>' +
    // eyes
    '<circle cx="332" cy="392" r="22" fill="#231a14"/><circle cx="468" cy="392" r="22" fill="#231a14"/>' +
    '<circle cx="340" cy="384" r="8" fill="#fff"/><circle cx="476" cy="384" r="8" fill="#fff"/>' +
    // muzzle + nose
    '<ellipse cx="400" cy="556" rx="72" ry="58" fill="#e8c39e"/>' +
    '<circle cx="400" cy="524" r="40" fill="#d63b2f"/>' +
    '<circle cx="386" cy="512" r="13" fill="#f07a6a" opacity="0.85"/>' +
    '<path d="M400 564 L400 590 M400 590 C384 606 368 600 362 588 M400 590 C416 606 432 600 438 588" stroke="#6b4a2f" stroke-width="7" fill="none" stroke-linecap="round"/>' +
    // cheeks
    '<circle cx="300" cy="480" r="18" fill="#e08a7a" opacity="0.5"/><circle cx="500" cy="480" r="18" fill="#e08a7a" opacity="0.5"/>' +
    // scarf
    '<path d="M300 620 C360 668 440 668 500 620 L512 676 C446 724 354 724 288 676 Z" fill="#c0392b"/>' +
    '<path d="M300 620 C360 668 440 668 500 620" stroke="#f6d9a0" stroke-width="6" fill="none" stroke-dasharray="10 14"/>' +
    '<rect x="470" y="672" width="70" height="110" rx="16" fill="#8e1f16" transform="rotate(12 505 727)"/>' +
    '<path d="M482 706 L536 716 M486 740 L540 750" stroke="#f6d9a0" stroke-width="7"/>' +
    // snow
    '<ellipse cx="400" cy="790" rx="440" ry="70" fill="#eaf4fb"/>' +
    flakes(34, 41, '#ffffff'),
    '<defs></defs>'
  );

  /* ---------------- 4. 크리스마스 트리 ---------------- */
  const tree = svg(
    '<rect width="800" height="800" fill="#101c2b"/>' + stars(40, 3) +
    '<ellipse cx="400" cy="780" rx="420" ry="90" fill="#1b2c3d"/>' +
    // trunk
    '<rect x="372" y="640" width="56" height="120" fill="#6b4a2f"/>' +
    // layers
    '<polygon points="400,80 540,300 260,300" fill="#1f5c40"/>' +
    '<polygon points="400,180 580,430 220,430" fill="#226848"/>' +
    '<polygon points="400,300 620,600 180,600" fill="#1f5c40"/>' +
    '<polygon points="400,380 660,700 140,700" fill="#226848"/>' +
    // layer shading
    '<polygon points="400,80 470,220 330,220" fill="#2b7a56" opacity="0.55"/>' +
    '<polygon points="400,300 500,470 300,470" fill="#2b7a56" opacity="0.4"/>' +
    '<polygon points="400,460 520,660 280,660" fill="#2b7a56" opacity="0.35"/>' +
    // garland
    '<path d="M270 290 C330 330 470 330 530 290" stroke="#f0c419" stroke-width="8" fill="none"/>' +
    '<path d="M232 420 C320 480 480 480 568 420" stroke="#c0392b" stroke-width="8" fill="none"/>' +
    '<path d="M192 580 C320 660 480 660 608 580" stroke="#f0c419" stroke-width="8" fill="none"/>' +
    // lights
    ['#ffd166', '#ff6b6b', '#7ee8fa', '#c77dff', '#95f985', '#ffd166', '#ff6b6b', '#7ee8fa'].map(function (c, i) {
      const cx = 280 + i * 34, cy = 300 + (i % 2 ? 14 : -6);
      return '<circle cx="' + cx + '" cy="' + cy + '" r="8" fill="' + c + '"/>';
    }).join('') +
    // ornaments
    '<circle cx="330" cy="380" r="16" fill="#c0392b"/><circle cx="470" cy="392" r="14" fill="#f0c419"/>' +
    '<circle cx="400" cy="470" r="15" fill="#7ee8fa"/><circle cx="300" cy="520" r="17" fill="#c77dff"/>' +
    '<circle cx="512" cy="540" r="15" fill="#c0392b"/><circle cx="352" cy="600" r="16" fill="#f0c419"/>' +
    '<circle cx="458" cy="628" r="16" fill="#95f985"/><circle cx="238" cy="650" r="14" fill="#7ee8fa"/>' +
    // star
    '<polygon points="400,24 418,72 470,72 428,102 444,152 400,122 356,152 372,102 330,72 382,72" fill="#f7d04a"/>' +
    // snow on branches
    '<path d="M260 300 C300 292 340 300 400 296 C460 300 500 292 540 300" stroke="#f2f8ff" stroke-width="6" fill="none" opacity="0.9"/>' +
    '<path d="M180 600 C260 588 340 600 400 594 C460 600 560 588 620 600" stroke="#f2f8ff" stroke-width="7" fill="none" opacity="0.9"/>' +
    // presents
    '<rect x="150" y="660" width="120" height="110" rx="8" fill="#c0392b"/><rect x="196" y="660" width="26" height="110" fill="#f0c419"/>' +
    '<rect x="540" y="676" width="130" height="96" rx="8" fill="#2b6fa8"/><rect x="592" y="676" width="26" height="96" fill="#f2f8ff"/>' +
    '<circle cx="209" cy="656" r="16" fill="#f0c419"/><circle cx="605" cy="672" r="16" fill="#f2f8ff"/>' +
    flakes(30, 17, '#ffffff'),
    '<defs></defs>'
  );

  /* ---------------- 5. 선물 상자 ---------------- */
  const gift = svg(
    '<rect width="800" height="800" fill="#f7e9d7"/>' +
    '<circle cx="400" cy="420" r="330" fill="#fdf3e6"/>' +
    // box body
    '<rect x="170" y="360" width="460" height="360" rx="14" fill="#b8323f"/>' +
    '<rect x="170" y="360" width="460" height="360" rx="14" fill="none" stroke="#8e1f16" stroke-width="6"/>' +
    // lid
    '<rect x="140" y="286" width="520" height="90" rx="12" fill="#c0392b"/>' +
    '<rect x="140" y="286" width="520" height="90" rx="12" fill="none" stroke="#8e1f16" stroke-width="6"/>' +
    // ribbon vertical
    '<rect x="366" y="360" width="68" height="360" fill="#f0c419"/>' +
    '<rect x="366" y="286" width="68" height="90" fill="#f7d04a"/>' +
    // ribbon horizontal
    '<rect x="170" y="486" width="460" height="56" fill="#f0c419"/>' +
    // bow
    '<ellipse cx="330" cy="256" rx="82" ry="54" fill="#f7d04a" transform="rotate(-18 330 256)"/>' +
    '<ellipse cx="470" cy="256" rx="82" ry="54" fill="#f7d04a" transform="rotate(18 470 256)"/>' +
    '<ellipse cx="330" cy="256" rx="46" ry="26" fill="#e8b92f" transform="rotate(-18 330 256)"/>' +
    '<ellipse cx="470" cy="256" rx="46" ry="26" fill="#e8b92f" transform="rotate(18 470 256)"/>' +
    '<circle cx="400" cy="262" r="34" fill="#f7d04a"/>' +
    // pattern dots
    '<g fill="#f6d9a0" opacity="0.55">' +
    [0, 1, 2, 3].map(function (r) {
      return [0, 1, 2, 3, 4, 5].map(function (c) {
        const x = 205 + c * 66, y = 400 + r * 74;
        if (x > 350 && x < 450) return '';
        return '<circle cx="' + x + '" cy="' + y + '" r="6"/>';
      }).join('');
    }).join('') +
    '</g>' +
    // tag
    '<g transform="rotate(-12 610 500)"><rect x="566" y="470" width="120" height="70" rx="10" fill="#fdf6e9" stroke="#c9a227" stroke-width="4"/>' +
    '<path d="M586 500 L666 500 M586 520 L646 520" stroke="#b9a58c" stroke-width="6" stroke-linecap="round"/></g>' +
    '<path d="M566 486 L500 452" stroke="#c9a227" stroke-width="5"/>' +
    // floor shadow
    '<ellipse cx="400" cy="748" rx="300" ry="34" fill="#e5d3bd"/>',
    '<defs></defs>'
  );

  /* ---------------- 6. 눈 오는 마을 ---------------- */
  const village = svg(
    '<defs>' +
    '<linearGradient id="vsky" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#1b2c50"/><stop offset="0.62" stop-color="#3f5d8a"/><stop offset="1" stop-color="#8fa8c9"/></linearGradient>' +
    '</defs>' +
    '<rect width="800" height="800" fill="url(#vsky)"/>' + stars(34, 9) +
    '<circle cx="640" cy="130" r="54" fill="#fdf6d8"/><circle cx="620" cy="118" r="10" fill="#f2e7b8" opacity="0.7"/>' +
    // far hills
    '<path d="M0 560 L120 470 L240 545 L360 460 L500 550 L640 480 L800 560 L800 800 L0 800 Z" fill="#2b4468"/>' +
    '<path d="M0 620 L160 545 L300 610 L440 540 L600 615 L800 560 L800 800 L0 800 Z" fill="#20364f"/>' +
    // houses
    '<g>' +
    '<rect x="150" y="540" width="180" height="140" fill="#8e5b41"/>' +
    '<polygon points="130,540 240,462 350,540" fill="#c0392b"/>' +
    '<polygon points="130,540 240,462 350,540" fill="none" stroke="#8e1f16" stroke-width="5"/>' +
    '<path d="M130 540 C170 528 200 548 240 536 C280 548 310 528 350 540 L350 556 C310 546 280 566 240 554 C200 566 170 546 130 556 Z" fill="#f2f8ff"/>' +
    '<rect x="180" y="580" width="46" height="46" fill="#ffd166"/>' +
    '<rect x="256" y="580" width="46" height="46" fill="#ffd166"/>' +
    '<rect x="222" y="640" width="42" height="40" fill="#5c3a2a"/>' +
    '<path d="M274 500 L274 470 L292 470 L292 500" fill="#6b4a2f"/>' +
    '<circle cx="283" cy="452" r="14" fill="#ffffff" opacity="0.35"/>' +
    '</g>' +
    '<g>' +
    '<rect x="470" y="590" width="160" height="120" fill="#7d6a55"/>' +
    '<polygon points="452,590 550,520 648,590" fill="#1f5c40"/>' +
    '<path d="M452 590 C490 580 520 598 550 588 C580 598 610 580 648 590 L648 604 C610 596 580 612 550 602 C520 612 490 596 452 604 Z" fill="#f2f8ff"/>' +
    '<rect x="498" y="622" width="40" height="40" fill="#ffd166"/>' +
    '<rect x="562" y="622" width="40" height="40" fill="#ffd166"/>' +
    '</g>' +
    // trees
    '<g fill="#14472f">' +
    '<polygon points="90,640 150,540 210,640"/><polygon points="96,586 150,500 204,586"/>' +
    '<polygon points="700,660 760,556 820,660"/><polygon points="706,600 760,514 814,600"/>' +
    '</g>' +
    '<path d="M90 640 C120 632 180 632 210 640" stroke="#f2f8ff" stroke-width="6" fill="none"/>' +
    // snow ground
    '<path d="M0 700 C140 672 260 712 400 690 C540 712 660 672 800 700 L800 800 L0 800 Z" fill="#eff6fd"/>' +
    '<ellipse cx="400" cy="742" rx="240" ry="40" fill="#ffffff" opacity="0.8"/>' +
    // snowman small
    '<circle cx="380" cy="726" r="26" fill="#ffffff"/><circle cx="380" cy="690" r="18" fill="#ffffff"/>' +
    '<circle cx="374" cy="686" r="3" fill="#333"/><circle cx="386" cy="686" r="3" fill="#333"/>' +
    '<polygon points="380,690 396,694 380,698" fill="#f08a2a"/>' +
    // path of footprints
    '<g fill="#dce8f5">' + [0, 1, 2, 3, 4, 5].map(function (i) {
      return '<ellipse cx="' + (300 + i * 42) + '" cy="' + (770 + (i % 2) * 14) + '" rx="9" ry="5"/>';
    }).join('') + '</g>' +
    flakes(75, 23, '#ffffff'),
    ''
  );

  window.ZOOM_PUZZLES = [
    { id: 'snowman', name: '눈사람', answers: ['눈사람'], focus: [50, 44], svg: snowman },
    { id: 'santa', name: '산타 할아버지', answers: ['산타', '산타클로스', '산타 할아버지', 'santa'], focus: [42, 52], svg: santa },
    { id: 'reindeer', name: '루돌프', answers: ['루돌프', '사슴', '순록', 'reindeer'], focus: [50, 64], svg: reindeer },
    { id: 'tree', name: '크리스마스 트리', answers: ['크리스마스 트리', '트리', '나무', 'christmas tree'], focus: [40, 74], svg: tree },
    { id: 'gift', name: '선물 상자', answers: ['선물', '선물 상자', '선물상자', '상자', 'gift'], focus: [30, 66], svg: gift },
    { id: 'village', name: '눈 오는 마을', answers: ['마을', '눈 오는 마을', '집', '겨울 마을'], focus: [50, 66], svg: village }
  ];
})();
