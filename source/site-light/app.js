(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  /* canvas palette: dark theme by default, light theme when <html data-theme="light"> */
  var LIGHT = document.documentElement.getAttribute('data-theme') === 'light';
  var PAL = LIGHT ? {
    grid: 'rgba(10,11,12,.055)', ground: 'rgba(10,11,12,.28)',
    convFrame: '#d8d3c9', convStroke: 'rgba(10,11,12,.35)',
    shadow: 'rgba(10,11,12,.16)', pallet: '#a98663', palletStroke: 'rgba(10,11,12,.5)',
    label: 'rgba(10,11,12,.52)', pedestal: '#262a2e', pedestalStroke: 'rgba(10,11,12,.35)',
    column: '#31363a', corner: 'rgba(10,11,12,.4)',
    roller: '#ebe6dc', rollerStroke: 'rgba(10,11,12,.35)', spoke: 'rgba(10,11,12,.42)',
    boxTop: 'rgba(255,255,255,.4)', boxStroke: 'rgba(10,11,12,.55)',
    filmFill: 'rgba(10,11,12,.05)', filmLine: 'rgba(10,11,12,.12)', filmBorder: 'rgba(10,11,12,.42)',
    cable: 'rgba(10,11,12,.3)', armHi: 'rgba(255,255,255,.5)', gripper: '#3a4045', cup: '#2a2f33'
  } : {
    grid: 'rgba(238,234,226,.045)', ground: 'rgba(238,234,226,.22)',
    convFrame: '#23272a', convStroke: 'rgba(238,234,226,.28)',
    shadow: 'rgba(0,0,0,.5)', pallet: '#4a3a2a', palletStroke: 'rgba(10,11,12,.7)',
    label: 'rgba(238,234,226,.42)', pedestal: '#1d2124', pedestalStroke: 'rgba(238,234,226,.25)',
    column: '#23282c', corner: 'rgba(238,234,226,.35)',
    roller: '#171a1d', rollerStroke: 'rgba(238,234,226,.24)', spoke: 'rgba(238,234,226,.34)',
    boxTop: 'rgba(255,255,255,.16)', boxStroke: 'rgba(10,11,12,.6)',
    filmFill: 'rgba(238,234,226,.08)', filmLine: 'rgba(255,255,255,.16)', filmBorder: 'rgba(238,234,226,.4)',
    cable: 'rgba(238,234,226,.22)', armHi: 'rgba(255,196,156,.5)', gripper: '#d8d4cb', cup: '#23272a'
  };

  var hasGSAP = !!(window.gsap && window.ScrollTrigger);
  var useMotion = hasGSAP && !reduce;
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

  var sections = {
    arm: document.querySelector('[data-scrolly="arm"]'),
    belt: document.querySelector('[data-scrolly="belt"]'),
    portal: document.querySelector('[data-scrolly="portal"]'),
    years: document.querySelector('[data-scrolly="years"]')
  };
  var progEl = document.getElementById('prog');
  var tickerSkew = document.getElementById('tickerSkew');

  var geo = {};
  var heroH = 0;
  var heroBgY = null, heroInnerY = null, lastHeroP = -1;
  function measureGeo() {
    var ids = ['arm', 'belt', 'portal', 'years'];
    for (var i = 0; i < ids.length; i++) {
      var el = sections[ids[i]];
      if (!el) continue;
      var r = el.getBoundingClientRect();
      geo[ids[i]] = { top: r.top + window.scrollY, total: el.offsetHeight - window.innerHeight };
    }
    var hero = document.querySelector('.hero');
    heroH = hero ? hero.offsetHeight : 0;
    lastHeroP = -1;
  }
  var curY = 0;              // last known scroll offset (never read back from the DOM mid-frame)
  function progressOf(el) {
    if (!el) return 0;
    var g = geo[el.getAttribute('data-scrolly')];
    if (!g) return 0;
    if (g.total <= 0) return 0;
    return clamp((curY - g.top) / g.total, 0, 1);
  }
  var maxY = 0;
  function maxScroll() {
    return maxY;
  }
  function measureScroll() {
    maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  /* ---------------------------------------------------------- SMOOTH SCROLL */
  var ss = { enabled: false, target: 0, current: 0, last: 0, progY: -1, checkNative: false, ownScroll: false };

  function onWheel(e) {
    if (e.ctrlKey || e.defaultPrevented) return;
    var d = e.deltaY;
    if (e.deltaMode === 1) d *= 32;
    else if (e.deltaMode === 2) d *= window.innerHeight;
    if (!d) return;
    e.preventDefault();
    ss.target = clamp(ss.target + d, 0, maxY);
    kickSmooth();
  }
  function onScrollEvent() {
    // no DOM read here: a scroll handler runs after rAF writes, so reading scrollY
    // would force a style/layout pass. A scroll caused by our own scrollTo is expected
    // and needs no sync; only foreign scrolls (keyboard / scrollbar) set the sync flag.
    if (ss.enabled) {
      if (ss.ownScroll) ss.ownScroll = false;
      else ss.checkNative = true;
    }
    wake();
  }
  function kickSmooth() {
    if (!raf) {
      ss.last = 0;
      wake();
    }
  }
  function scrollToY(y) {
    y = clamp(y, 0, maxScroll());
    if (!ss.enabled) {
      window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    ss.target = y;
    kickSmooth();
  }
  function initSmoothScroll() {
    if (!useMotion) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    ss.enabled = true;
    document.documentElement.classList.add('has-smooth');
    ss.target = ss.current = window.scrollY;
    window.addEventListener('wheel', onWheel, { passive: false });
  }
  function initAnchors() {
    var links = document.querySelectorAll('a[href^="#"]');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function (e) {
        var id = this.getAttribute('href').slice(1);
        if (!id) return;
        var el = document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        var navH = id === 'top' ? 0 : 58;
        scrollToY(el.getBoundingClientRect().top + window.scrollY - navH);
        if (history.replaceState) history.replaceState(null, '', '#' + id);
      });
    }
  }

  /* ------------------------------------------------------------------ ARM */
  var cv = document.getElementById('armCanvas');
  var ctx = cv ? cv.getContext('2d') : null;
  var armCount = document.getElementById('armCount');
  var armLayer = document.getElementById('armLayer');
  var armSteps = Array.prototype.slice.call(document.querySelectorAll('#armSteps li'));
  var W = 0, H = 0, DPR = 1;
  var armP = 0;
  var lastArmKey = '';
  var bgCanvas = null, bgCtx = null, bgKey = '';
  var armL = null;                 // cached layout (rebuilt on resize)
  var rollerSprite = null, rollerR = 0;   // pre-rendered roller disc
  var beamDash = [0, 0];
  var tipX = 0, tipY = 0;          // scratch (no per-frame objects)

  function resizeCanvas() {
    if (!cv || !ctx) return;
    var r = cv.parentElement.getBoundingClientRect();
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgKey = '';
    armL = null;
    rollerSprite = null;
  }

  function buildRollerSprite(s) {
    var rad = 13 * s, lw = 1.5 * s;
    var rr = rad + lw + 0.5;
    rollerR = rr;
    var px = Math.ceil(rr * 2 * DPR);
    if (!rollerSprite) rollerSprite = document.createElement('canvas');
    rollerSprite.width = px;
    rollerSprite.height = px;
    var b = rollerSprite.getContext('2d');
    b.setTransform(DPR, 0, 0, DPR, 0, 0);
    b.clearRect(0, 0, rr * 2, rr * 2);
    b.beginPath();
    b.arc(rr, rr, rad, 0, Math.PI * 2);
    b.fillStyle = PAL.roller; b.fill();
    b.strokeStyle = PAL.rollerStroke; b.lineWidth = lw; b.stroke();
  }

  /* ---- robot paint: KUKA-orange castings, graphite joints (same palette in both themes) ---- */
  var ARMR = {
    or: '#ff5a1a', or2: '#ff6424', hi: 'rgba(255,200,162,.45)', lo: 'rgba(104,26,0,.30)',
    ink: '#0d1012', dark: '#15191d', dark2: '#1d2228', bolt: '#3d454c', line: 'rgba(10,11,12,.72)'
  };

  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function beamPath(c, x0, y0, x1, y1, w0, w1) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    c.beginPath();
    c.moveTo(x0 + nx * w0, y0 + ny * w0);
    c.lineTo(x1 + nx * w1, y1 + ny * w1);
    c.quadraticCurveTo(x1 + ux * w1, y1 + uy * w1, x1 - nx * w1, y1 - ny * w1);
    c.lineTo(x0 - nx * w0, y0 - ny * w0);
    c.quadraticCurveTo(x0 - ux * w0, y0 - uy * w0, x0 + nx * w0, y0 + ny * w0);
    c.closePath();
  }

  function edgeBand(c, x0, y0, x1, y1, a0, b0, a1, b1) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len, ny = dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; }       // positive offset = upper side of the link
    c.beginPath();
    c.moveTo(x0 + nx * a0, y0 + ny * a0);
    c.lineTo(x1 + nx * a1, y1 + ny * a1);
    c.lineTo(x1 + nx * b1, y1 + ny * b1);
    c.lineTo(x0 + nx * b0, y0 + ny * b0);
    c.closePath();
  }

  function boltDot(c, x, y, r, col) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col || ARMR.bolt; c.fill();
  }

  function warnTri(c, x, y, r) {
    c.beginPath();
    c.moveTo(x, y - r);
    c.lineTo(x + r * 1.1, y + r * 0.85);
    c.lineTo(x - r * 1.1, y + r * 0.85);
    c.closePath();
    c.fillStyle = '#f2bd2e'; c.fill();
    c.lineWidth = Math.max(1, r * 0.18); c.strokeStyle = 'rgba(12,13,14,.9)'; c.stroke();
    c.fillStyle = '#0c0d0e';
    c.fillRect(x - r * 0.14, y - r * 0.36, r * 0.28, r * 0.6);
    c.beginPath(); c.arc(x, y + r * 0.45, r * 0.16, 0, Math.PI * 2); c.fill();
  }

  /* orange knuckle casting with a dark bolted joint disc */
  function drawKnuckle(c, x, y, rOut, rDisc, rBolt, nBolts) {
    c.beginPath(); c.arc(x, y, rOut, 0, Math.PI * 2);
    c.fillStyle = ARMR.or; c.fill();
    c.strokeStyle = ARMR.line; c.lineWidth = Math.max(1.5, rOut * 0.045); c.stroke();
    c.beginPath(); c.arc(x, y, rOut * 0.86, -Math.PI * 0.95, -Math.PI * 0.3);
    c.strokeStyle = ARMR.hi; c.lineWidth = Math.max(1.2, rOut * 0.06); c.stroke();
    c.beginPath(); c.arc(x, y, rDisc, 0, Math.PI * 2);
    c.fillStyle = ARMR.ink; c.fill();
    c.strokeStyle = 'rgba(255,90,26,.5)'; c.lineWidth = Math.max(1, rDisc * 0.05); c.stroke();
    var i, an;
    for (i = 0; i < nBolts; i++) {
      an = i * Math.PI * 2 / nBolts + 0.4;
      boltDot(c, x + Math.cos(an) * rDisc * 0.76, y + Math.sin(an) * rDisc * 0.76, rBolt, ARMR.bolt);
    }
    c.beginPath(); c.arc(x, y, rDisc * 0.36, 0, Math.PI * 2);
    c.fillStyle = ARMR.dark2; c.fill();
    c.strokeStyle = 'rgba(238,234,226,.22)'; c.lineWidth = Math.max(1, rDisc * 0.04); c.stroke();
    c.beginPath(); c.arc(x - rDisc * 0.1, y - rDisc * 0.1, rDisc * 0.09, 0, Math.PI * 2);
    c.fillStyle = 'rgba(238,234,226,.28)'; c.fill();
  }

  /* static base: floor plate, pedestal, orange turntable with the wordmark, column up to the shoulder */
  function drawArmBase(b, L) {
    var s = L.s, cx = L.baseX, g = L.groundY, sh = L.shoulderY;
    var i, x;
    // floor plate
    rrect(b, cx - 108 * s, g - 17 * s, 216 * s, 17 * s, 3 * s);
    b.fillStyle = '#121518'; b.fill();
    b.strokeStyle = PAL.pedestalStroke; b.lineWidth = 1.2 * s; b.stroke();
    b.fillStyle = 'rgba(238,234,226,.12)';
    b.fillRect(cx - 102 * s, g - 17 * s, 204 * s, 1.2 * s);
    for (i = -3; i <= 3; i++) {
      x = cx + i * 28 * s;
      boltDot(b, x, g - 8 * s, 3 * s, '#3a4147');
      boltDot(b, x - 0.9 * s, g - 8.9 * s, 1 * s, 'rgba(238,234,226,.3)');
    }
    // pedestal skirt (dark) with a hazard band
    b.beginPath();
    b.moveTo(cx - 88 * s, g - 17 * s);
    b.lineTo(cx - 70 * s, g - 56 * s);
    b.lineTo(cx + 70 * s, g - 56 * s);
    b.lineTo(cx + 88 * s, g - 17 * s);
    b.closePath();
    b.fillStyle = '#181c20'; b.fill();
    b.save(); b.clip();
    b.fillStyle = '#ff5a1a'; b.fillRect(cx - 92 * s, g - 27 * s, 184 * s, 10 * s);
    b.fillStyle = '#0a0b0c';
    for (x = cx - 98 * s; x < cx + 100 * s; x += 16 * s) {
      b.beginPath();
      b.moveTo(x, g - 17 * s); b.lineTo(x + 8 * s, g - 17 * s);
      b.lineTo(x + 15 * s, g - 27 * s); b.lineTo(x + 7 * s, g - 27 * s);
      b.closePath(); b.fill();
    }
    b.restore();
    b.beginPath();
    b.moveTo(cx - 88 * s, g - 17 * s);
    b.lineTo(cx - 70 * s, g - 56 * s);
    b.lineTo(cx + 70 * s, g - 56 * s);
    b.lineTo(cx + 88 * s, g - 17 * s);
    b.closePath();
    b.strokeStyle = PAL.pedestalStroke; b.lineWidth = 1.3 * s; b.stroke();

    // orange turntable housing with the wordmark
    var tw = 132 * s, th = 64 * s, ty = g - 120 * s;
    rrect(b, cx - tw / 2, ty, tw, th, 8 * s);
    b.fillStyle = ARMR.or; b.fill();
    b.save(); b.clip();
    b.fillStyle = ARMR.hi; b.fillRect(cx - tw / 2, ty, 13 * s, th);
    b.fillStyle = ARMR.lo; b.fillRect(cx + tw / 2 - 24 * s, ty, 24 * s, th);
    b.fillStyle = 'rgba(104,26,0,.24)'; b.fillRect(cx - tw / 2, ty + th - 13 * s, tw, 13 * s);
    b.fillStyle = 'rgba(255,232,214,.35)'; b.fillRect(cx - tw / 2, ty, tw, 2 * s);
    b.restore();
    b.strokeStyle = ARMR.line; b.lineWidth = 2 * s;
    rrect(b, cx - tw / 2, ty, tw, th, 8 * s); b.stroke();
    b.save();
    b.textAlign = 'center'; b.textBaseline = 'middle';
    b.fillStyle = 'rgba(12,13,14,.88)';
    b.font = '700 ' + Math.round(27 * s) + 'px Oswald, "Arial Narrow", Arial, sans-serif';
    b.fillText('KUKA', cx, ty + th * 0.5 + 1 * s);
    b.restore();
    for (i = 0; i < 4; i++) {
      var bx = cx + (i % 2 ? 50 : -50) * s, by = ty + (i < 2 ? 12 : th - 12) * s;
      boltDot(b, bx, by, 3.2 * s, '#22272c');
      boltDot(b, bx - 0.9 * s, by - 0.9 * s, 1.1 * s, 'rgba(255,220,195,.5)');
    }

    // collar ring
    rrect(b, cx - 52 * s, ty - 11 * s, 104 * s, 12 * s, 2 * s);
    b.fillStyle = ARMR.dark2; b.fill();
    b.strokeStyle = PAL.pedestalStroke; b.lineWidth = 1.2 * s; b.stroke();
    for (i = -3; i <= 3; i++) boltDot(b, cx + i * 14 * s, ty - 5 * s, 2.2 * s, '#4a5259');

    // orange column up to the shoulder pivot
    b.beginPath();
    b.moveTo(cx - 44 * s, ty - 11 * s);
    b.lineTo(cx - 46 * s, sh);
    b.lineTo(cx + 46 * s, sh);
    b.lineTo(cx + 44 * s, ty - 11 * s);
    b.closePath();
    b.fillStyle = ARMR.or; b.fill();
    b.save(); b.clip();
    b.fillStyle = ARMR.hi; b.fillRect(cx - 46 * s, sh, 9 * s, ty - 11 * s - sh);
    b.fillStyle = ARMR.lo; b.fillRect(cx + 30 * s, sh, 16 * s, ty - 11 * s - sh);
    b.fillStyle = 'rgba(255,232,214,.3)'; b.fillRect(cx - 46 * s, sh, 92 * s, 2 * s);
    b.restore();
    b.strokeStyle = ARMR.line; b.lineWidth = 2 * s;
    b.beginPath();
    b.moveTo(cx - 44 * s, ty - 11 * s);
    b.lineTo(cx - 46 * s, sh);
    b.lineTo(cx + 46 * s, sh);
    b.lineTo(cx + 44 * s, ty - 11 * s);
    b.stroke();
    b.strokeStyle = 'rgba(104,26,0,.45)'; b.lineWidth = 1.4 * s;
    var midY = ty - 11 * s - (ty - 11 * s - sh) * 0.42;
    b.beginPath(); b.moveTo(cx - 41 * s, midY); b.lineTo(cx + 41 * s, midY); b.stroke();
    for (i = -1; i <= 1; i += 2) {
      boltDot(b, cx + i * 38 * s, midY - 16 * s, 2.4 * s, '#22272c');
      boltDot(b, cx + i * 38 * s, midY + 16 * s, 2.4 * s, '#22272c');
    }
  }

  function drawArmBox(cx, cy, alpha, boxW, boxH, s) {
    var x = cx - boxW / 2, y = cy - boxH / 2;
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.fillStyle = '#c7aa80';
    ctx.fillRect(x, y, boxW, boxH);
    ctx.fillStyle = 'rgba(10,11,12,.28)';
    ctx.fillRect(cx - 3 * s, y, 6 * s, boxH);
    ctx.fillStyle = PAL.boxTop;
    ctx.fillRect(x, y, boxW, 3 * s);
    ctx.strokeStyle = PAL.boxStroke;
    ctx.lineWidth = 1.4 * s;
    ctx.strokeRect(x, y, boxW, boxH);
    if (alpha !== undefined) ctx.globalAlpha = 1;
  }

  function armLayout() {
    var s = clamp(W / 1280, 0.62, 1.12);
    var narrow = W < 720;
    var groundY = H * 0.86;
    var palletW = 150 * s, palletH = 16 * s;
    var beltY = groundY - 58 * s;
    var palletX, baseX, pickX, convX0, sceneX0 = 0;
    if (narrow) {
      palletX = W * 0.165; baseX = W * 0.47; pickX = W * 0.82; convX0 = W * 0.63;
    } else {
      sceneX0 = Math.min(420, W * 0.44) + 8;
      var sw = W - sceneX0;
      palletX = sceneX0 + sw * 0.11 + 75 * s;
      baseX = sceneX0 + sw * 0.46;
      pickX = sceneX0 + sw * 0.895;
      convX0 = sceneX0 + sw * 0.66;
    }
    var boxW = 50 * s, boxH = 40 * s;
    var yHigh = groundY - palletH - 5 * boxH - 70 * s;
    var shoulderX = baseX, shoulderY = groundY - 260 * s;
    // arm reach fits the actual workspace: on wide screens pick/pallet sit farther than the base arm
    var drop = 30 * s;
    var dPick = Math.hypot(pickX - shoulderX, beltY - boxH / 2 - drop - shoulderY);
    var dLift = Math.hypot(pickX - shoulderX, yHigh - drop - shoulderY);
    var dPut = Math.hypot(palletX - boxW / 2 - 1.5 * s - shoulderX, groundY - palletH - boxH / 2 - drop - shoulderY);
    var reach = Math.max(340 * s, Math.max(dPick, dLift, dPut) * 1.05);
    return {
      key: Math.round(W) + 'x' + Math.round(H) + 'x' + Math.round(DPR * 100),
      s: s, narrow: narrow, groundY: groundY,
      palletW: palletW, palletH: palletH, palletX: palletX, baseX: baseX,
      beltY: beltY, convX0: convX0, pickX: pickX, sceneX0: sceneX0,
      boxW: boxW, boxH: boxH,
      yHigh: yHigh,
      L1: reach * 0.34, L2: reach * 0.66,
      shoulderX: shoulderX, shoulderY: shoulderY
    };
  }

  /* static layer: grid, glow, ground, conveyor frame, pallet, pedestal, labels */
  function renderArmBg(L) {
    if (!bgCanvas) {
      bgCanvas = document.createElement('canvas');
      bgCtx = bgCanvas.getContext('2d');
    }
    bgCanvas.width = Math.round(W * DPR);
    bgCanvas.height = Math.round(H * DPR);
    var b = bgCtx;
    var s = L.s;
    b.setTransform(DPR, 0, 0, DPR, 0, 0);
    b.clearRect(0, 0, W, H);

    b.lineWidth = 1;
    b.strokeStyle = PAL.grid;
    var step = 96 * s;
    for (var gx = (W * 0.5) % step; gx < W; gx += step) {
      b.beginPath(); b.moveTo(gx, 0); b.lineTo(gx, H); b.stroke();
    }
    for (var gy = (H * 0.5) % step; gy < H; gy += step) {
      b.beginPath(); b.moveTo(0, gy); b.lineTo(W, gy); b.stroke();
    }

    var glow = b.createRadialGradient(L.baseX, L.groundY - 190 * s, 0, L.baseX, L.groundY - 190 * s, 420 * s);
    glow.addColorStop(0, 'rgba(255,90,26,.11)');
    glow.addColorStop(1, 'rgba(255,90,26,0)');
    b.fillStyle = glow;
    b.fillRect(L.sceneX0, 0, W - L.sceneX0, H);

    b.strokeStyle = PAL.ground;
    b.beginPath(); b.moveTo(L.sceneX0, L.groundY + 0.5); b.lineTo(W, L.groundY + 0.5); b.stroke();

    // conveyor frame
    b.fillStyle = PAL.convFrame;
    b.fillRect(L.convX0 - 26 * s, L.beltY - 3 * s, W - L.convX0 + 60 * s, 8 * s);
    b.strokeStyle = PAL.convStroke;
    b.strokeRect(L.convX0 - 26 * s, L.beltY - 3 * s, W - L.convX0 + 60 * s, 8 * s);
    b.fillStyle = 'rgba(255,90,26,.85)';
    b.fillRect(L.convX0 - 26 * s, L.beltY - 3 * s, 30 * s, 2 * s);

    // floor shadows
    b.fillStyle = PAL.shadow;
    b.beginPath(); b.ellipse(L.palletX, L.groundY + 2 * s, L.palletW * 0.62, 6 * s, 0, 0, Math.PI * 2); b.fill();
    b.beginPath(); b.ellipse(L.baseX, L.groundY + 2 * s, 112 * s, 7 * s, 0, 0, Math.PI * 2); b.fill();

    // pallet
    var px = L.palletX - L.palletW / 2, py = L.groundY - L.palletH;
    b.fillStyle = PAL.pallet;
    b.fillRect(px, py, L.palletW, L.palletH);
    b.strokeStyle = PAL.palletStroke;
    b.lineWidth = 1.5 * s;
    b.strokeRect(px, py, L.palletW, L.palletH);
    for (var sx = px + 16 * s; sx < px + L.palletW - 8 * s; sx += 18 * s) {
      b.beginPath(); b.moveTo(sx, py); b.lineTo(sx, py + L.palletH); b.stroke();
    }

    // labels
    b.fillStyle = PAL.label;
    b.font = Math.round(10 * s) + 'px Consolas, monospace';
    b.fillText('ПАЛЛЕТА', px, py + L.palletH + 18 * s);
    b.fillText('ЗОНА ЗАХВАТА', L.pickX - 34 * s, L.beltY - 12 * s);

    // robot base (floor plate, pedestal, orange turntable with the wordmark, column)
    drawArmBase(b, L);

    // corner marks
    b.strokeStyle = PAL.corner;
    b.lineWidth = 1.5;
    var m = 18, len = 14;
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(function (c) {
      b.beginPath();
      b.moveTo(c[0] + c[2] * len, c[1]); b.lineTo(c[0], c[1]); b.lineTo(c[0], c[1] + c[3] * len);
      b.stroke();
    });

    buildRollerSprite(s);
    bgKey = L.key;
  }

  /* #line scene timeline: ONE pass — the gripper waits at the pickup point, takes the
     box, carries it to the pallet, sweeps the ten slots bottom-to-top, lifts and returns. */
  var A_GRAB = 0.06;   // grab starts
  var A_LIFT = 0.16;   // box lifted to travel height
  var A_OVER = 0.27;   // box is above the first slot
  var A_PUT0 = 0.34;   // first slot placed
  var A_TOP = 0.86;    // top slot placed
  var A_UP = 0.93;     // gripper lifted off the stack; then return to the pickup point

  function setArm(p) {
    armP = clamp(p, 0, 1);
    if (!armCount) return;
    var N = 10;
    var cnt = 0, layerNo = 1, activeStep = 0;
    if (armP < A_GRAB) {
      activeStep = 0;
    } else if (armP < A_LIFT) {
      activeStep = 1;
    } else if (armP < A_TOP) {
      activeStep = 2;
      if (armP >= A_PUT0) {
        var sw = (armP - A_PUT0) / (A_TOP - A_PUT0) * (N - 1);
        cnt = Math.min(N, Math.floor(sw) + 1);
        layerNo = clamp(Math.floor(cnt / 2) + 1, 1, 5);
      }
    } else {
      activeStep = 3;
      cnt = N;
      layerNo = 5;
    }
    var key = cnt + '|' + layerNo + '|' + activeStep;
    if (key === lastArmKey) return;
    lastArmKey = key;
    armCount.textContent = 'Уложено ' + (cnt < 10 ? '0' + cnt : cnt) + ' / 10';
    armLayer.textContent = 'Ярус 0' + layerNo + ' из 05';
    for (var si = 0; si < armSteps.length; si++) {
      armSteps[si].classList.toggle('on', si === activeStep);
    }
  }

  function slotX(i, palletX, boxW, s) {
    return palletX + (((i % 2) === 0) ? -(boxW / 2 + 1.5 * s) : (boxW / 2 + 1.5 * s));
  }
  function slotY(i, groundY, palletH, boxH) {
    return groundY - palletH - boxH / 2 - Math.floor(i / 2) * boxH;
  }

  function drawArm(p, time) {
    if (!ctx || !W || !H) return;
    var L = armL || (armL = armLayout());
    if (!isFinite(L.baseX) || !isFinite(L.groundY) || !isFinite(L.s)) return;
    if (L.key !== bgKey) renderArmBg(L);
    var s = L.s;
    var groundY = L.groundY, beltY = L.beltY, palletX = L.palletX, pickX = L.pickX;
    var convX0 = L.convX0, boxW = L.boxW, boxH = L.boxH, yHigh = L.yHigh;
    var palletH = L.palletH;
    var N = 10;

    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bgCanvas, 0, 0, W, H);

    // rollers: pre-rendered disc + batched spokes (no per-roller save/rotate)
    var beltDist = reduce ? 40 : time * 0.045;
    var rad = 13 * s;
    var cyR = beltY + rad + 5 * s;
    var ang = beltDist / rad, ca = Math.cos(ang), sa = Math.sin(ang);
    var sp = rad * 0.7;
    var rx0 = convX0 - 4 * s, rstep = 33 * s;
    for (var rx = rx0; rx < W + rad; rx += rstep) {
      if (rollerSprite) ctx.drawImage(rollerSprite, rx - rollerR, cyR - rollerR, rollerR * 2, rollerR * 2);
    }
    ctx.strokeStyle = PAL.spoke; ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    for (rx = rx0; rx < W + rad; rx += rstep) {
      ctx.moveTo(rx - sp * ca, cyR - sp * sa); ctx.lineTo(rx + sp * ca, cyR + sp * sa);
      ctx.moveTo(rx + sp * sa, cyR - sp * ca); ctx.lineTo(rx - sp * sa, cyR + sp * ca);
    }
    ctx.stroke();

    // pickup sensor beam
    ctx.save();
    ctx.strokeStyle = (p >= A_GRAB && p < A_LIFT) ? 'rgba(255,90,26,0.8)' : 'rgba(255,90,26,0.26)';
    ctx.lineWidth = 1.4 * s;
    beamDash[0] = 5 * s; beamDash[1] = 5 * s;
    ctx.setLineDash(beamDash);
    ctx.beginPath(); ctx.moveTo(pickX, beltY); ctx.lineTo(pickX, beltY - 155 * s); ctx.stroke();
    ctx.restore();

    // drifting boxes on the belt
    if (!reduce) {
      var span = pickX - convX0 + 40 * s;
      for (var j = 0; j < 3; j++) {
        var bx = convX0 + ((j * 150 * s + beltDist * 1.4) % span);
        drawArmBox(bx, beltY - boxH / 2, 0.38, boxW, boxH, s);
      }
    }

    var ax = pickX, ay = beltY - boxH / 2;
    var sx0 = slotX(0, palletX, boxW, s), sy0 = slotY(0, groundY, palletH, boxH);
    var sx9 = slotX(N - 1, palletX, boxW, s), sy9 = slotY(N - 1, groundY, palletH, boxH);
    var carrying = false;
    var placed = 0;

    if (p < A_GRAB) {
      // 01 · supply: the gripper waits over the pickup point
      tipX = ax; tipY = ay;
    } else if (p < A_LIFT) {
      // 02 · vacuum grab and lift the box off the conveyor
      var u1 = smooth((p - A_GRAB) / (A_LIFT - A_GRAB));
      tipX = ax;
      tipY = lerp(ay, yHigh, u1);
      carrying = true;
    } else if (p < A_OVER) {
      // 03 · carry the box above the first slot
      var u2 = smooth((p - A_LIFT) / (A_OVER - A_LIFT));
      var cxp = (ax + sx0) / 2, cyp = yHigh - 46 * s;
      var a1 = (1 - u2) * (1 - u2), a2 = 2 * (1 - u2) * u2, a3 = u2 * u2;
      tipX = a1 * ax + a2 * cxp + a3 * sx0;
      tipY = a1 * yHigh + a2 * cyp + a3 * yHigh;
      carrying = true;
    } else if (p < A_PUT0) {
      // 03 · lower the first box into the bottom slot
      var u3 = smooth((p - A_OVER) / (A_PUT0 - A_OVER));
      tipX = sx0;
      tipY = lerp(yHigh, sy0, u3);
      carrying = true;
    } else if (p < A_TOP) {
      // 03 · one sweep up the stack: slot after slot, layer after layer
      var usw = (p - A_PUT0) / (A_TOP - A_PUT0) * (N - 1);
      var wj = Math.min(N - 2, Math.floor(usw));
      var wf = usw - wj;
      var wx0 = slotX(wj, palletX, boxW, s), wy0 = slotY(wj, groundY, palletH, boxH);
      var wx1 = slotX(wj + 1, palletX, boxW, s), wy1 = slotY(wj + 1, groundY, palletH, boxH);
      var wcy = Math.min(wy0, wy1) - boxH * 1.12;
      if (wf < 0.22) {
        tipX = wx0;
        tipY = lerp(wy0, wcy, smooth(wf / 0.22));
      } else if (wf < 0.78) {
        tipX = lerp(wx0, wx1, smooth((wf - 0.22) / 0.56));
        tipY = wcy;
      } else {
        tipX = wx1;
        tipY = lerp(wcy, wy1, smooth((wf - 0.78) / 0.22));
      }
      carrying = true;
      placed = Math.min(N, Math.floor(usw) + 1);
    } else if (p < A_UP) {
      // 04 · lift the gripper off the finished stack
      var u4 = smooth((p - A_TOP) / (A_UP - A_TOP));
      tipX = sx9;
      tipY = lerp(sy9, yHigh, u4);
      placed = N;
    } else {
      // 04 · return to the pickup point
      var u5 = smooth((p - A_UP) / (1 - A_UP));
      tipX = lerp(sx9, ax, u5);
      tipY = lerp(yHigh, ay, u5) - Math.sin(u5 * Math.PI) * 28 * s;
      placed = N;
    }

    // placed boxes
    var nPlaced = Math.min(placed, N);
    for (var i = 0; i < nPlaced; i++) {
      drawArmBox(slotX(i, palletX, boxW, s), slotY(i, groundY, palletH, boxH), undefined, boxW, boxH, s);
    }

    // stretch film over the finished stack
    var wrap = smooth((p - 0.95) / 0.05);
    if (wrap > 0) {
      var stackTop = groundY - palletH - 5 * boxH - 8 * s;
      var stackL = palletX - boxW - 9 * s, stackR = palletX + boxW + 9 * s;
      var stackH = groundY - palletH - stackTop;
      ctx.save();
      ctx.globalAlpha = wrap;
      ctx.beginPath();
      ctx.rect(stackL, stackTop, stackR - stackL, stackH);
      ctx.clip();
      ctx.fillStyle = PAL.filmFill;
      ctx.fillRect(stackL, stackTop, stackR - stackL, stackH);
      ctx.strokeStyle = PAL.filmLine;
      ctx.lineWidth = 4 * s;
      for (var sh = stackL - 240 * s; sh < stackR + 60 * s; sh += 30 * s) {
        ctx.beginPath();
        ctx.moveTo(sh, groundY - palletH);
        ctx.lineTo(sh + stackH, stackTop);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = wrap;
      ctx.strokeStyle = PAL.filmBorder;
      ctx.lineWidth = 1.5 * s;
      ctx.strokeRect(stackL, stackTop, stackR - stackL, stackH);
      ctx.restore();
    }

    // ---- robot arm (IK, KUKA-style side view) ----
    var shoulderX = L.shoulderX, shoulderY = L.shoulderY, L1 = L.L1, L2 = L.L2;
    var wristX = tipX, wristY = tipY - 30 * s;
    var dx = wristX - shoulderX, dy = wristY - shoulderY;
    var dist = Math.hypot(dx, dy);
    var maxD = L1 + L2 - 1, minD = Math.abs(L1 - L2) + 1;
    var dcl = clamp(dist, minD, maxD);
    var a = Math.atan2(dy, dx);
    var cosA = (L1 * L1 + dcl * dcl - L2 * L2) / (2 * L1 * dcl);
    var angIK = Math.acos(clamp(cosA, -1, 1));
    var a1r = a - angIK;
    var ex = shoulderX + Math.cos(a1r) * L1, ey = shoulderY + Math.sin(a1r) * L1;
    var wx = wristX, wy = wristY;
    if (dist > maxD) {
      var kk = maxD / dist;
      wx = shoulderX + dx * kk;
      wy = shoulderY + dy * kk;
    }
    var u1x = Math.cos(a1r), u1y = Math.sin(a1r);        // shoulder -> elbow
    var f2x = wx - ex, f2y = wy - ey;
    var l2d = Math.hypot(f2x, f2y) || 1;
    var u2x = f2x / l2d, u2y = f2y / l2d;                // elbow -> wrist
    // outer side of the elbow bend (opposite the wrist): cable run and motor pack live there
    var side = (u1x * (wy - shoulderY) - u1y * (wx - shoulderX)) >= 0 ? -1 : 1;
    var nx1 = -side * u1y, ny1 = side * u1x;             // unit normal pointing outward
    var t1x = -u1y, t1y = u1x;                           // unit normal pointing "up" (screen)
    if (t1y > 0) { t1x = -t1x; t1y = -t1y; }
    var hw0 = 35 * s, hw1 = 24 * s;                      // lower-arm half-widths
    var fw0 = 23 * s, fw1 = 12 * s;                      // forearm half-widths
    var i, an, t, qx, qy;

    ctx.lineCap = 'round';

    // cable hose looping on the outer side of the shoulder link
    var hx0 = shoulderX + nx1 * 46 * s - u1x * 16 * s, hy0 = shoulderY + ny1 * 46 * s - u1y * 16 * s;
    var hx1 = ex + nx1 * 26 * s - u1x * 4 * s, hy1 = ey + ny1 * 26 * s - u1y * 4 * s;
    var hmx = (hx0 + hx1) / 2 + nx1 * 58 * s, hmy = (hy0 + hy1) / 2 + ny1 * 58 * s;
    ctx.beginPath();
    ctx.moveTo(hx0, hy0); ctx.quadraticCurveTo(hmx, hmy, hx1, hy1);
    ctx.strokeStyle = '#0e1114'; ctx.lineWidth = 7.5 * s; ctx.stroke();
    ctx.strokeStyle = 'rgba(238,234,226,.12)'; ctx.lineWidth = 1.5 * s; ctx.stroke();

    // lower arm casting (shoulder -> elbow)
    beamPath(ctx, shoulderX, shoulderY, ex, ey, hw0, hw1);
    ctx.fillStyle = ARMR.or; ctx.fill();
    edgeBand(ctx, shoulderX, shoulderY, ex, ey, 11 * s, 27 * s, 7 * s, 18 * s);
    ctx.fillStyle = ARMR.hi; ctx.fill();
    edgeBand(ctx, shoulderX, shoulderY, ex, ey, -33 * s, -19 * s, -23 * s, -13 * s);
    ctx.fillStyle = ARMR.lo; ctx.fill();
    beamPath(ctx, shoulderX, shoulderY, ex, ey, hw0, hw1);
    ctx.strokeStyle = ARMR.line; ctx.lineWidth = 2.2 * s; ctx.stroke();
    // panel seam + bolts on the casting
    t = 0.56;
    qx = lerp(shoulderX, ex, t); qy = lerp(shoulderY, ey, t);
    var pw = lerp(hw0, hw1, t) * 0.92;
    ctx.beginPath();
    ctx.moveTo(qx - nx1 * pw, qy - ny1 * pw);
    ctx.lineTo(qx + nx1 * pw, qy + ny1 * pw);
    ctx.strokeStyle = 'rgba(104,26,0,.5)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
    t = 0.28;
    qx = lerp(shoulderX, ex, t); qy = lerp(shoulderY, ey, t);
    boltDot(ctx, qx + t1x * 18 * s, qy + t1y * 18 * s, 2.4 * s, ARMR.bolt);
    t = 0.78;
    qx = lerp(shoulderX, ex, t); qy = lerp(shoulderY, ey, t);
    boltDot(ctx, qx + t1x * 13 * s, qy + t1y * 13 * s, 2.2 * s, ARMR.bolt);

    // motor pack with a warning triangle on the outer side, near the elbow
    t = 0.7;
    var mpx = lerp(shoulderX, ex, t) + nx1 * 40 * s, mpy = lerp(shoulderY, ey, t) + ny1 * 40 * s;
    var ang1 = Math.atan2(u1y, u1x);
    if (Math.cos(ang1) < 0) ang1 += Math.PI;
    ctx.save();
    ctx.translate(mpx, mpy);
    ctx.rotate(ang1);
    rrect(ctx, -25 * s, -15 * s, 50 * s, 30 * s, 5 * s);
    ctx.fillStyle = '#161a1e'; ctx.fill();
    ctx.strokeStyle = 'rgba(238,234,226,.2)'; ctx.lineWidth = 1.4 * s; ctx.stroke();
    ctx.fillStyle = 'rgba(238,234,226,.1)'; ctx.fillRect(6 * s, -15 * s, 1.5 * s, 30 * s);
    warnTri(ctx, -11 * s, 0, 6.2 * s);
    ctx.restore();

    // forearm (elbow -> wrist)
    beamPath(ctx, ex, ey, wx, wy, fw0, fw1);
    ctx.fillStyle = ARMR.or2; ctx.fill();
    edgeBand(ctx, ex, ey, wx, wy, 6 * s, 17 * s, 3 * s, 9 * s);
    ctx.fillStyle = ARMR.hi; ctx.fill();
    edgeBand(ctx, ex, ey, wx, wy, -22 * s, -12 * s, -12 * s, -7 * s);
    ctx.fillStyle = ARMR.lo; ctx.fill();
    beamPath(ctx, ex, ey, wx, wy, fw0, fw1);
    ctx.strokeStyle = ARMR.line; ctx.lineWidth = 2 * s; ctx.stroke();
    // seam between forearm and wrist
    t = 0.7;
    qx = lerp(ex, wx, t); qy = lerp(ey, wy, t);
    var fwv = lerp(fw0, fw1, t) * 0.92;
    var p2x = -u2y, p2y = u2x;
    ctx.beginPath();
    ctx.moveTo(qx - p2x * fwv, qy - p2y * fwv);
    ctx.lineTo(qx + p2x * fwv, qy + p2y * fwv);
    ctx.strokeStyle = 'rgba(104,26,0,.5)'; ctx.lineWidth = 1.5 * s; ctx.stroke();
    // wordmark along the forearm
    if (l2d > 120 * s) {
      var ta = Math.atan2(f2y, f2x);
      if (Math.cos(ta) < 0) ta += Math.PI;
      ctx.save();
      ctx.translate((ex + wx) / 2, (ey + wy) / 2);
      ctx.rotate(ta);
      ctx.font = '700 ' + Math.round(Math.min(19 * s, l2d * 0.15)) + 'px Oswald, "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(12,13,14,.85)';
      ctx.fillText('KUKA', 0, 1.5 * s);
      ctx.restore();
    }

    // orange knuckles + dark bolted joint discs
    drawKnuckle(ctx, shoulderX, shoulderY, 48 * s, 33 * s, 2.8 * s, 8);
    drawKnuckle(ctx, ex, ey, 40 * s, 27 * s, 2.5 * s, 8);

    // wrist flange
    ctx.beginPath(); ctx.arc(wx, wy, 12 * s, 0, Math.PI * 2);
    ctx.fillStyle = ARMR.dark; ctx.fill();
    ctx.strokeStyle = 'rgba(238,234,226,.3)'; ctx.lineWidth = 1.4 * s; ctx.stroke();
    for (i = 0; i < 6; i++) {
      an = i * Math.PI / 3 + 0.5;
      boltDot(ctx, wx + Math.cos(an) * 8 * s, wy + Math.sin(an) * 8 * s, 1.6 * s, '#48525a');
    }
    ctx.beginPath(); ctx.arc(wx, wy, 4.5 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#2a3138'; ctx.fill();

    // vacuum tool: bar with end caps + cups
    var barY = tipY - boxH / 2 - 5 * s;
    rrect(ctx, wx - boxW * 0.55, barY - 4 * s, boxW * 1.1, 8 * s, 2 * s);
    ctx.fillStyle = PAL.gripper; ctx.fill();
    ctx.strokeStyle = ARMR.line; ctx.lineWidth = 1.2 * s; ctx.stroke();
    ctx.fillStyle = '#ff5a1a';
    ctx.fillRect(wx - boxW * 0.55 + 1 * s, barY - 3 * s, 8 * s, 6 * s);
    ctx.fillRect(wx + boxW * 0.55 - 9 * s, barY - 3 * s, 8 * s, 6 * s);

    // carried box
    if (carrying) {
      drawArmBox(tipX, tipY, undefined, boxW, boxH, s);
      ctx.fillStyle = PAL.cup;
      ctx.fillRect(tipX - boxW * 0.34, barY - 1 * s, 8 * s, 7 * s);
      ctx.fillRect(tipX + boxW * 0.34 - 8 * s, barY - 1 * s, 8 * s, 7 * s);
    }
  }

  /* ------------------------------------------------------------------ BELT */
  var beltTrack = document.getElementById('beltTrack');
  var beltView = document.getElementById('beltView');
  var rollersWrap = document.getElementById('rollers');
  var beltMax = 0;
  var lastBeltDeg = -1;
  var lastBeltX = 1e9;

  function buildRollers() {
    if (!rollersWrap) return;
    rollersWrap.innerHTML = '';
    var n = clamp(Math.round((beltView ? beltView.clientWidth : 1200) / 78), 8, 22);
    var frag = document.createDocumentFragment();
    for (var i = 0; i < n; i++) {
      var d = document.createElement('div');
      d.className = 'roller';
      frag.appendChild(d);
    }
    rollersWrap.appendChild(frag);
    lastBeltDeg = -1;
  }

  function measureBelt() {
    if (!beltTrack || !beltView) return;
    beltMax = Math.max(0, beltTrack.scrollWidth - beltView.clientWidth + 8);
    lastBeltX = 1e9;
  }

  function drawBelt(p) {
    if (!beltTrack || !beltView) return;
    p = clamp(p, 0, 1);
    var x = -p * beltMax;
    if (Math.abs(x - lastBeltX) > 0.08) {
      lastBeltX = x;
      beltTrack.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
    }
    if (rollersWrap) {
      var deg = (p * beltMax) / 19 * 180 / Math.PI;
      if (Math.abs(deg - lastBeltDeg) > 0.5) {
        lastBeltDeg = deg;
        rollersWrap.style.setProperty('--deg', deg.toFixed(1) + 'deg');
      }
    }
  }

  /* ------------------------------------------------------------------ PORTAL */
  var portalImg = document.getElementById('portalImg');
  var portalDark = document.getElementById('portalDark');
  var portalDepth = document.getElementById('portalDepth');
  var pStages = Array.prototype.slice.call(document.querySelectorAll('#portalStages .pstage'));
  var portalStage = -1;
  var portalDarkVal = -1;
  var portalScaleVal = -1;
  var lastDepth = '';

  function drawPortal(p) {
    p = clamp(p, 0, 1);
    if (portalImg) {
      var sc = 1 + p * p * 2.6 + p * 0.35;
      if (Math.abs(sc - portalScaleVal) > 0.004) {
        portalScaleVal = sc;
        portalImg.style.transform = 'scale(' + sc.toFixed(3) + ')';
      }
    }
    if (portalDark) {
      var dv = clamp((p - 0.12) * 1.15, 0, 0.86) + smooth((p - 0.74) / 0.2) * 0.14;
      if (Math.abs(dv - portalDarkVal) > 0.006) {
        portalDarkVal = dv;
        portalDark.style.opacity = dv.toFixed(3);
      }
    }
    if (portalDepth) {
      var dm = (p * 24).toFixed(1);
      var txt = '−' + ('0' + dm).slice(-4) + ' м';
      if (txt !== lastDepth) {
        lastDepth = txt;
        portalDepth.textContent = txt;
      }
    }
    var st = p >= 0.985 ? 3 : Math.min(3, Math.floor(p * 4));
    if (st !== portalStage) {
      portalStage = st;
      for (var i = 0; i < pStages.length; i++) {
        pStages[i].classList.toggle('on', i === st);
      }
    }
  }

  /* ------------------------------------------------------------------ YEARS */
  var yearBig = document.getElementById('yearBig');
  var yearsList = Array.prototype.slice.call(document.querySelectorAll('#yearsList li'));
  var yearsFill = document.getElementById('yearsFill');
  var yearsMarks = document.getElementById('yearsMarks');
  var Y0 = 2011, Y1 = 2026;
  var yearsEvents = yearsList.map(function (li) { return parseInt(li.getAttribute('data-year'), 10); });
  var lastYear = -1;

  function buildMarks() {
    if (!yearsMarks) return;
    var frag = document.createDocumentFragment();
    yearsEvents.forEach(function (y) {
      var i = document.createElement('i');
      i.style.left = ((y - Y0) / (Y1 - Y0) * 100) + '%';
      var b = document.createElement('b');
      b.textContent = y;
      i.appendChild(b);
      frag.appendChild(i);
    });
    yearsMarks.appendChild(frag);
  }

  function drawYears(p) {
    p = clamp(p, 0, 1);
    var y = Math.round(Y0 + p * (Y1 - Y0));
    if (y === lastYear) return;
    lastYear = y;
    if (yearBig) yearBig.textContent = y;
    var active = 0;
    for (var i = 0; i < yearsEvents.length; i++) {
      if (y >= yearsEvents[i]) active = i;
    }
    for (var j = 0; j < yearsList.length; j++) {
      yearsList[j].classList.toggle('on', j === active);
    }
    if (yearsMarks) {
      var marks = yearsMarks.children;
      for (var m = 0; m < marks.length; m++) {
        marks[m].classList.toggle('done', yearsEvents[m] <= y);
      }
    }
    if (yearsFill) yearsFill.style.transform = 'scaleX(' + ((y - Y0) / (Y1 - Y0)).toFixed(4) + ')';
  }

  /* ------------------------------------------------------------- INDUSTRIES */
  var IND = {
    krup: { code: 'Отр. 01', title: 'Крупы и бакалея', text: 'Мешки и короба с крупами и бакалеей фасуем, взвешиваем и укладываем на паллету. Готовую паллету упаковываем.', tags: ['Мешки', 'Короба', 'Паллетирование'] },
    bum: { code: 'Отр. 02', title: 'Бумажные производства', text: 'Рулоны и гофрокороба укладываем роботом на паллету: подача паллет, укладка, стретч-упаковка.', tags: ['Рулоны', 'Гофрокороба', 'Стретч'] },
    bottle: { code: 'Отр. 03', title: 'Бутилированная продукция', text: 'Бутылки и банки собираем в группы, укладываем на паллету, подаём паллеты и обматываем стретч-плёнкой.', tags: ['Бутылки', 'Банки', 'Паллетирование'] },
    chem: { code: 'Отр. 04', title: 'Бытовая химия', text: 'Короба и канистры ложатся на паллету, стретч-худ закрывает её чехлом от влаги и пыли при хранении и перевозке.', tags: ['Короба', 'Канистры', 'Стретч-худ'] },
    sss: { code: 'Отр. 05', title: 'Сухие строительные смеси', text: 'Мешки с гипсом, цементом и смесями робот укладывает на паллету, стретч-худ закрывает её чехлом. В линии магазин паллет, рольганги, ленточный конвейер, весы и поворотные секции.', tags: ['До 900 мешков/ч', 'Стретч-худ', 'Гипс · цемент'] },
    sugar: { code: 'Отр. 06', title: 'Производство сахара', text: 'Мешки с сахаром по 50 кг робот укладывает на паллету, подача и выгрузка паллет идут на столах. Проект с минимальными затратами.', tags: ['Мешки 50 кг', 'Робот-паллетайзер', 'Быстрая окупаемость'] },
    peat: { code: 'Отр. 07', title: 'Грунт и торф', text: 'Грунт, торф и топливные брикеты фасуем и укладываем на паллету: конвейеры, робот-укладчик, упаковка паллет.', tags: ['Грунт', 'Торф', 'Брикеты'] },
    oil: { code: 'Отр. 08', title: 'Масложировые производства', text: 'Короба и блоки масложировой продукции укладываем на паллету, подаём паллеты и упаковываем готовую паллету.', tags: ['Короба', 'Блоки', 'Паллетирование'] },
    flour: { code: 'Отр. 09', title: 'Мукомольные производства', text: 'Робот KUKA укладывает мешки с мукой на две паллеты, подача идёт роликовыми конвейерами. Схему укладки настраиваем под тип мешка.', tags: ['KUKA', 'Две паллеты', 'Мешки с мукой'] },
    box: { code: 'Отр. 10', title: 'Продукция в коробах', text: 'Короба с сыром и печеньем робот укладывает слоями, между ними кладём листы картона, в конце стретч-упаковка. Проект в Кобрине даёт 400 коробов/ч.', tags: ['400 коробов/ч', 'KUKA', 'Robopac'] },
    veg: { code: 'Отр. 11', title: 'Овощи и сельхозпродукция', text: 'Мешки с картофелем укладываются на паллету прямо на полу. Робот-паллетайзер и роликовые конвейеры, минимальный бюджет.', tags: ['Мешки', 'Минимальный бюджет', 'Роликовые конвейеры'] }
  };
  var indCells = Array.prototype.slice.call(document.querySelectorAll('#indsCells .cell'));
  var indCode = document.getElementById('indCode');
  var indTitle = document.getElementById('indTitle');
  var indText = document.getElementById('indText');
  var indTags = document.getElementById('indTags');

  function selectIndustry(key) {
    var d = IND[key];
    if (!d) return;
    for (var i = 0; i < indCells.length; i++) {
      indCells[i].setAttribute('aria-pressed', indCells[i].getAttribute('data-ind') === key ? 'true' : 'false');
    }
    if (indCode) indCode.textContent = d.code;
    if (indTitle) indTitle.textContent = d.title;
    if (indText) indText.textContent = d.text;
    if (indTags) {
      var frag = document.createDocumentFragment();
      for (var t = 0; t < d.tags.length; t++) {
        var sp = document.createElement('span');
        sp.textContent = d.tags[t];
        frag.appendChild(sp);
      }
      indTags.innerHTML = '';
      indTags.appendChild(frag);
    }
    if (useMotion && indTitle) {
      gsap.fromTo(indTitle, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' });
      gsap.fromTo(indText, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, delay: 0.03, ease: 'power2.out' });
    }
  }
  indCells.forEach(function (c) {
    c.addEventListener('click', function () { selectIndustry(c.getAttribute('data-ind')); });
  });

  /* ---------------------------------------------------------------- CONTACT */
  var form = document.getElementById('contactForm');
  var note = document.getElementById('formNote');
  var noteDefault = note ? note.textContent : '';
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameEl = document.getElementById('cf-name');
      var contactEl = document.getElementById('cf-contact');
      var msgEl = document.getElementById('cf-msg');
      var name = nameEl.value.trim();
      var contact = contactEl.value.trim();
      var msg = msgEl.value.trim();
      nameEl.setAttribute('aria-invalid', name ? 'false' : 'true');
      contactEl.setAttribute('aria-invalid', contact ? 'false' : 'true');
      if (!name || !contact) {
        note.className = 'form-note err';
        note.textContent = 'Не хватает имени и способа связи. Добавьте имя и телефон или e-mail.';
        (name ? contactEl : nameEl).focus();
        return;
      }
      var subject = 'Запрос с сайта: автоматизация производства, ' + name;
      var body = 'Имя: ' + name + '\r\nКонтакт: ' + contact + '\r\n\r\nЗадача:\r\n' + (msg || '—') + '\r\n';
      note.className = 'form-note ok';
      note.textContent = 'Открываем почтовый клиент с письмом на info@am-eng.ru. Если окно не появилось, позвоните: +7 (812) 438 0081.';
      window.location.href = 'mailto:info@am-eng.ru?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
    form.addEventListener('input', function (e) {
      if (e.target && e.target.getAttribute) e.target.setAttribute('aria-invalid', 'false');
      if (note && note.classList.contains('err')) {
        note.className = 'form-note';
        note.textContent = noteDefault;
      }
    });
  }

  /* ----------------------------------------------------------- RAIL / CURSOR */
  var railLinks = Array.prototype.slice.call(document.querySelectorAll('#rail a'));
  var railIds = ['top', 'line', 'equipment', 'inside', 'years', 'industries', 'projects', 'services', 'contacts'];
  var railTops = [];
  var railActive = -1;

  function measureRail() {
    railTops = railIds.map(function (id) {
      var el = document.getElementById(id);
      return el ? el.getBoundingClientRect().top + window.scrollY : 0;
    });
    railActive = -1;
  }
  function updateRail(y) {
    if (!railLinks.length) return;
    if (y === undefined) y = window.scrollY;
    y += window.innerHeight * 0.42;
    var active = 0;
    for (var i = 0; i < railTops.length; i++) {
      if (railTops[i] <= y) active = i;
    }
    if (active !== railActive) {
      railActive = active;
      for (var j = 0; j < railLinks.length; j++) railLinks[j].classList.toggle('on', j === active);
    }
  }

  function initCursor() {
    var cur = document.getElementById('cursor');
    if (!cur || !useMotion) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    document.documentElement.classList.add('has-cursor');
    var xTo = gsap.quickTo(cur, 'x', { duration: 0.22, ease: 'power3' });
    var yTo = gsap.quickTo(cur, 'y', { duration: 0.22, ease: 'power3' });
    var shown = false;
    window.addEventListener('mousemove', function (e) {
      if (!shown) {
        shown = true;
        gsap.set(cur, { x: e.clientX, y: e.clientY });
        cur.classList.add('on');
      }
      xTo(e.clientX); yTo(e.clientY);
    }, { passive: true });
    document.addEventListener('mouseover', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('a, button, .cell, input, textarea') : null;
      cur.classList.toggle('big', !!t);
    });
  }

  function initMagnetic() {
    if (!useMotion) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var els = document.querySelectorAll('.btn, .nav-tel, .cell');
    for (var i = 0; i < els.length; i++) {
      (function (el) {
        var xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' });
        var yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3' });
        el.addEventListener('mousemove', function (e) {
          var r = el.getBoundingClientRect();
          xTo((e.clientX - r.left - r.width / 2) * 0.22);
          yTo((e.clientY - r.top - r.height / 2) * 0.22);
        });
        el.addEventListener('mouseleave', function () { xTo(0); yTo(0); });
      })(els[i]);
    }
  }

  /* --------------------------------------------------------------- REVEALS */
  function initReveals() {
    var rvEls = Array.prototype.slice.call(document.querySelectorAll('.rv'));
    if (!rvEls.length) return;
    if (useMotion) {
      gsap.set(rvEls, { opacity: 0, y: 22 });
      if ('IntersectionObserver' in window) {
        var pending = rvEls.slice();
        var take = function (el, batch) {
          var k = pending.indexOf(el);
          if (k < 0) return;
          pending.splice(k, 1);
          bio.unobserve(el);
          batch.push(el);
        };
        var bio = new IntersectionObserver(function (entries) {
          var batch = [];
          for (var i = 0; i < entries.length; i++) {
            if (entries[i].isIntersecting || entries[i].boundingClientRect.top < 0) take(entries[i].target, batch);
          }
          // a jump (keyboard End, script scroll) skips elements without them ever intersecting:
          // reveal anything already above the viewport, as the previous ScrollTrigger batch did
          for (var j = pending.length - 1; j >= 0; j--) {
            if (pending[j].getBoundingClientRect().bottom <= 0) take(pending[j], batch);
          }
          if (batch.length) gsap.to(batch, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out', overwrite: true });
        }, { rootMargin: '0px 0px -10% 0px' });
        rvEls.forEach(function (el) { bio.observe(el); });
      } else {
        gsap.to(rvEls, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out', overwrite: true });
      }
    } else if ('IntersectionObserver' in window && !reduce) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            io.unobserve(en.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      rvEls.forEach(function (el) { io.observe(el); });
    } else {
      rvEls.forEach(function (el) { el.classList.add('in'); });
    }
  }

  /* ------------------------------------------------------------- MAIN LOOP */
  var raf = 0;                     // one frame scheduler for scroll / chrome / canvas
  var armVisible = false;
  var lastScrollY = window.scrollY;
  var vel = 0;
  var lastSkew = 0;
  var lastProg = -1;
  var lastArmT = 0;
  var lastArmP = -1;
  var lastTick = 0;

  function wake() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function updateChrome(y) {
    if (y === undefined) y = window.scrollY;
    var v = maxY > 0 ? clamp(y / maxY, 0, 1) : 0;
    if (progEl && Math.abs(v - lastProg) > 0.0004) {
      lastProg = v;
      progEl.style.transform = 'scaleX(' + v.toFixed(4) + ')';
    }
    updateRail(y);
    if (!useMotion) {
      setArm(progressOf(sections.arm));
      drawBelt(progressOf(sections.belt));
      drawPortal(progressOf(sections.portal));
      drawYears(progressOf(sections.years));
    }
  }

  function tick(now) {
    raf = 0;
    var fdt = lastTick ? Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000)) : 0.016;
    lastTick = now;
    var y;
    // 0. native-scroll sync (keyboard / scrollbar): read the real offset once, before any writes
    if (ss.enabled && ss.checkNative) {
      ss.checkNative = false;
      var actual = window.scrollY;
      if (Math.abs(actual - ss.progY) > 3) {
        ss.target = ss.current = actual;
        ss.last = 0;
      }
    }
    // 1. smooth scroll step (wheel inertia)
    if (ss.enabled) {
      if (ss.current !== ss.target) {
        if (!ss.last) ss.last = now - 16;
        var dt = Math.min(0.05, Math.max(0.001, (now - ss.last) / 1000));
        ss.last = now;
        var k = 1 - Math.exp(-13 * dt);
        ss.current = lerp(ss.current, ss.target, k);
        if (Math.abs(ss.target - ss.current) < 0.4) ss.current = ss.target;
      } else {
        ss.last = 0;
      }
      y = ss.current;
      ss.ownScroll = false;
      if (y !== ss.progY) {
        ss.progY = y;
        ss.ownScroll = true;
        window.scrollTo(0, y);
      }
    } else {
      // no custom smooth scroll (touch / reduced motion): read the offset before any write
      y = window.scrollY;
    }
    curY = y;
    // 2. velocity + ticker skew
    var dy = y - lastScrollY;
    lastScrollY = y;
    vel = lerp(vel, dy, 0.14);
    if (tickerSkew) {
      var sk = clamp(-vel * 0.55, -14, 14);
      if (Math.abs(sk - lastSkew) > 0.05) {
        lastSkew = sk;
        tickerSkew.style.transform = sk === 0 ? '' : 'skewX(' + sk.toFixed(2) + 'deg)';
      }
    }
    // 3. progress bar, rail, (non-GSAP scenes) — cached geometry
    updateChrome(y);
    // 3b. scroll scenes: target from cached geometry; frame-rate independent chase.
    // The step must keep moving while the target itself changes every frame (continuous
    // wheel scroll): a tween restarted on each target change stays frozen at frac 0.
    var scenesBusy = false;
    for (var si = 0; si < sceneList.length; si++) {
      var sc = sceneList[si];
      if (!sc.el) continue;
      sc.target = progressOf(sc.el);
      var sd = sc.target - sc.cur;
      if (sd !== 0) {
        sc.cur += sd * (1 - Math.exp(-fdt / sc.tau));
        if (Math.abs(sc.target - sc.cur) < 0.0004) sc.cur = sc.target;
        sc.apply(sc.cur);
        if (sc.cur !== sc.target) scenesBusy = true;
      }
    }
    // 3c. hero parallax (transform only, no ScrollTrigger)
    if (heroBgY || heroInnerY) {
      var hp = heroH > 0 ? clamp(y / heroH, 0, 1) : 0;
      if (hp !== lastHeroP) {
        lastHeroP = hp;
        if (heroBgY) heroBgY(hp * 14);
        if (heroInnerY) heroInnerY(hp * -6);
      }
    }
    // 4. canvas: progress change redraws at once, idle animation capped at ~120 Hz
    if (armVisible) {
      if (reduce) {
        if (armP !== lastArmP) { lastArmP = armP; drawArm(armP, now); }
      } else if (armP !== lastArmP || now - lastArmT >= 7.5) {
        lastArmT = now; lastArmP = armP;
        drawArm(armP, now);
      }
    }
    // 5. sleep when nothing needs a frame
    var busy = (ss.enabled && ss.current !== ss.target) || scenesBusy || (armVisible && !reduce) ||
      Math.abs(vel) > 0.02 || Math.abs(lastSkew) > 0.05;
    if (busy) raf = requestAnimationFrame(tick);
  }

  function initIntro() {
    if (!useMotion) return;
    var lines = gsap.utils.toArray('.hero h1 .hl > span');
    var tl = gsap.timeline({ defaults: { ease: 'power4.out' }, delay: 0.08 });
    tl.fromTo('.hero-bg', { scale: 1.1 }, { scale: 1.02, duration: 1.8, ease: 'power2.out' }, 0)
      .from('.hero-top', { opacity: 0, duration: 0.6 }, 0)
      .from('.hero .eyebrow', { opacity: 0, y: 14, duration: 0.55 }, 0.08);
    if (lines.length) {
      gsap.set(lines, { yPercent: 112 });
      tl.to(lines, { yPercent: 0, duration: 1.05, stagger: 0.08 }, 0.14);
    }
    tl.from('.hero .lead', { opacity: 0, y: 16, duration: 0.65 }, 0.5)
      .from('.hero-cta .btn', { opacity: 0, y: 14, duration: 0.55, stagger: 0.08 }, 0.58)
      .from('.hero-specs > div', { opacity: 0, y: 16, duration: 0.65, stagger: 0.07 }, 0.65);
  }

  /* scroll scenes: progress target comes from cached geometry; the chase is a
     frame-rate independent exponential approach (tau = time constant, seconds).
     Unlike a restarted tween it keeps moving while the scroll is continuous. */
  var sceneList = [];
  function initScenes() {
    if (!useMotion) return;
    sceneList = [
      { el: sections.arm, tau: 0.09, apply: function (p) { setArm(p); } },
      { el: sections.belt, tau: 0.09, apply: function (p) { drawBelt(p); } },
      { el: sections.portal, tau: 0.09, apply: function (p) { drawPortal(p); } },
      { el: sections.years, tau: 0.09, apply: function (p) { drawYears(p); } }
    ];
    for (var i = 0; i < sceneList.length; i++) {
      var sc = sceneList[i];
      if (!sc.el) continue;
      var p = progressOf(sc.el);
      sc.cur = p; sc.target = p;
    }
  }

  /* hero parallax: transform only (same 14% / -6% over the hero scroll range) */
  function initHeroParallax() {
    if (!useMotion) return;
    var bg = document.querySelector('.hero-bg');
    var inner = document.querySelector('.hero-inner');
    if (bg) heroBgY = gsap.quickSetter(bg, 'yPercent');
    if (inner) heroInnerY = gsap.quickSetter(inner, 'yPercent');
  }

  var resizeTimer = 0;
  function doResize() {
    resizeCanvas();
    measureScroll();
    measureGeo();
    measureBelt();
    buildRollers();
    measureRail();
    lastArmKey = '';
    lastBeltDeg = -1;
    lastArmP = -1;
    lastHeroP = -1;
    if (!useMotion) updateChrome();
    wake();
  }
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(doResize, 140);
  }

  /* ------------------------------------------------------------------- INIT */
  buildMarks();
  resizeCanvas();
  measureScroll();
  measureGeo();
  curY = window.scrollY;
  measureBelt();
  buildRollers();
  initSmoothScroll();
  initAnchors();
  updateChrome();
  selectIndustry('sss');
  measureRail();

  if ('IntersectionObserver' in window && sections.arm) {
    var armIO = new IntersectionObserver(function (entries) {
      armVisible = entries[0].isIntersecting;
      if (armVisible) wake();
    }, { rootMargin: '0px' });
    armIO.observe(sections.arm);
  } else {
    armVisible = true;
  }

  initIntro();
  initReveals();
  initScenes();
  initHeroParallax();
  initCursor();
  initMagnetic();

  // initial states
  setArm(progressOf(sections.arm));
  drawBelt(progressOf(sections.belt));
  drawPortal(progressOf(sections.portal));
  drawYears(progressOf(sections.years));

  window.addEventListener('scroll', onScrollEvent, { passive: true });
  window.addEventListener('resize', onResize);
  window.addEventListener('load', function () {
    measureScroll();
    measureGeo();
    measureBelt();
    measureRail();
    updateChrome();
    wake();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      measureScroll();
      measureGeo();
      measureBelt();
      measureRail();
      wake();
    });
  }

  wake();
})();
