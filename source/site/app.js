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

  function progressOf(el) {
    if (!el) return 0;
    var r = el.getBoundingClientRect();
    var total = el.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    return clamp(-r.top / total, 0, 1);
  }
  function maxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  /* ---------------------------------------------------------- SMOOTH SCROLL */
  var ss = { enabled: false, target: 0, current: 0, raf: 0, last: 0, progY: -1 };

  function onWheel(e) {
    if (e.ctrlKey || e.defaultPrevented) return;
    var d = e.deltaY;
    if (e.deltaMode === 1) d *= 32;
    else if (e.deltaMode === 2) d *= window.innerHeight;
    if (!d) return;
    e.preventDefault();
    ss.target = clamp(ss.target + d, 0, maxScroll());
    kickSmooth();
  }
  function onNativeScroll() {
    if (!ss.enabled) return;
    if (Math.abs(window.scrollY - ss.progY) > 3) {
      ss.target = ss.current = window.scrollY;
    }
  }
  function kickSmooth() {
    if (!ss.raf) {
      ss.last = performance.now();
      ss.raf = requestAnimationFrame(smoothTick);
    }
  }
  function smoothTick(now) {
    var dt = Math.min(0.05, Math.max(0.001, (now - ss.last) / 1000));
    ss.last = now;
    var k = 1 - Math.exp(-13 * dt);
    ss.current = lerp(ss.current, ss.target, k);
    if (Math.abs(ss.target - ss.current) < 0.4) {
      ss.current = ss.target;
      ss.progY = ss.current;
      window.scrollTo(0, ss.current);
      ss.raf = 0;
      return;
    }
    ss.progY = ss.current;
    window.scrollTo(0, ss.current);
    ss.raf = requestAnimationFrame(smoothTick);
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
    window.addEventListener('scroll', onNativeScroll, { passive: true });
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
    return {
      key: Math.round(W) + 'x' + Math.round(H) + 'x' + Math.round(DPR * 100),
      s: s, narrow: narrow, groundY: groundY,
      palletW: palletW, palletH: palletH, palletX: palletX, baseX: baseX,
      beltY: beltY, convX0: convX0, pickX: pickX, sceneX0: sceneX0,
      boxW: boxW, boxH: boxH,
      yHigh: groundY - palletH - 5 * boxH - 70 * s,
      L1: 260 * s, L2: 245 * s,
      shoulderX: baseX, shoulderY: groundY - 150 * s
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
    b.beginPath(); b.ellipse(L.baseX, L.groundY + 2 * s, 72 * s, 7 * s, 0, 0, Math.PI * 2); b.fill();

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

    // pedestal
    b.fillStyle = PAL.pedestal;
    b.beginPath();
    b.moveTo(L.baseX - 58 * s, L.groundY);
    b.lineTo(L.baseX - 34 * s, L.groundY - 52 * s);
    b.lineTo(L.baseX + 34 * s, L.groundY - 52 * s);
    b.lineTo(L.baseX + 58 * s, L.groundY);
    b.closePath();
    b.fill();
    b.strokeStyle = PAL.pedestalStroke; b.lineWidth = 1.2 * s; b.stroke();
    b.save();
    b.beginPath();
    b.rect(L.baseX - 56 * s, L.groundY - 12 * s, 112 * s, 5 * s);
    b.clip();
    b.fillStyle = '#ff5a1a';
    b.fillRect(L.baseX - 56 * s, L.groundY - 12 * s, 112 * s, 5 * s);
    b.fillStyle = '#0a0b0c';
    for (var hx = L.baseX - 64 * s; hx < L.baseX + 64 * s; hx += 16 * s) {
      b.beginPath();
      b.moveTo(hx, L.groundY - 7 * s);
      b.lineTo(hx + 8 * s, L.groundY - 7 * s);
      b.lineTo(hx + 2 * s, L.groundY - 12 * s);
      b.lineTo(hx - 6 * s, L.groundY - 12 * s);
      b.closePath();
      b.fill();
    }
    b.restore();
    b.fillStyle = PAL.column;
    b.fillRect(L.baseX - 20 * s, L.shoulderY, 40 * s, L.groundY - 52 * s - L.shoulderY + 2);

    // corner marks
    b.strokeStyle = PAL.corner;
    b.lineWidth = 1.5;
    var m = 18, len = 14;
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(function (c) {
      b.beginPath();
      b.moveTo(c[0] + c[2] * len, c[1]); b.lineTo(c[0], c[1]); b.lineTo(c[0], c[1] + c[3] * len);
      b.stroke();
    });

    bgKey = L.key;
  }

  function setArm(p) {
    armP = clamp(p, 0, 1);
    if (!armCount) return;
    var N = 10, COLS = 2;
    var k = armP >= 1 ? N - 1 : Math.min(N - 1, Math.floor(armP * N));
    var t = armP >= 1 ? 1 : armP * N - k;
    var cnt = armP >= 1 ? N : k + (t >= 0.84 ? 1 : 0);
    var layerNo = clamp(Math.floor(k / COLS) + 1, 1, 5);
    var activeStep;
    if (armP >= 1) activeStep = 3;
    else if (t < 0.28) activeStep = 0;
    else if (t < 0.42) activeStep = 1;
    else if (t < 0.84) activeStep = 2;
    else activeStep = 3;
    var key = cnt + '|' + layerNo + '|' + activeStep;
    if (key === lastArmKey) return;
    lastArmKey = key;
    armCount.textContent = 'Коробов ' + (cnt < 10 ? '0' + cnt : cnt) + ' / 10';
    armLayer.textContent = 'Ярус 0' + layerNo + ' / 05';
    for (var si = 0; si < armSteps.length; si++) {
      armSteps[si].classList.toggle('on', si === activeStep);
    }
  }

  function drawArm(p, time) {
    if (!ctx || !W || !H) return;
    var L = armLayout();
    if (!isFinite(L.baseX) || !isFinite(L.groundY) || !isFinite(L.s)) return;
    if (L.key !== bgKey) renderArmBg(L);
    var s = L.s;
    var groundY = L.groundY, beltY = L.beltY, palletX = L.palletX, baseX = L.baseX, pickX = L.pickX;
    var convX0 = L.convX0, boxW = L.boxW, boxH = L.boxH, yHigh = L.yHigh;
    var N = 10, COLS = 2;

    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bgCanvas, 0, 0, W, H);

    var k = p >= 1 ? N - 1 : Math.min(N - 1, Math.floor(p * N));
    var t = p >= 1 ? 1 : p * N - k;

    // rollers (animated)
    var beltDist = reduce ? 40 : time * 0.045;
    var rad = 13 * s;
    for (var rx = convX0 - 4 * s; rx < W + rad; rx += 33 * s) {
      var cy = beltY + rad + 5 * s;
      ctx.beginPath();
      ctx.arc(rx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = PAL.roller; ctx.fill();
      ctx.strokeStyle = PAL.rollerStroke; ctx.lineWidth = 1.5 * s; ctx.stroke();
      var ang = beltDist / rad;
      ctx.save();
      ctx.translate(rx, cy);
      ctx.rotate(ang);
      ctx.strokeStyle = PAL.spoke; ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.moveTo(-rad * 0.7, 0); ctx.lineTo(rad * 0.7, 0);
      ctx.moveTo(0, -rad * 0.7); ctx.lineTo(0, rad * 0.7);
      ctx.stroke();
      ctx.restore();
    }

    // pickup sensor beam
    var beamAlpha = (t >= 0.28 && t < 0.42) ? 0.8 : 0.26;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,90,26,' + beamAlpha + ')';
    ctx.lineWidth = 1.4 * s;
    ctx.setLineDash([5 * s, 5 * s]);
    ctx.beginPath(); ctx.moveTo(pickX, beltY); ctx.lineTo(pickX, beltY - 155 * s); ctx.stroke();
    ctx.restore();

    function drawBox(cx, cy, alpha) {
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

    // drifting boxes on the belt
    if (!reduce) {
      var span = pickX - convX0 + 40 * s;
      for (var j = 0; j < 3; j++) {
        var bx = convX0 + ((j * 150 * s + beltDist * 1.4) % span);
        drawBox(bx, beltY - boxH / 2, 0.38);
      }
    }

    function slotPos(i) {
      var layer = Math.floor(i / COLS);
      var col = i % COLS;
      return {
        x: palletX + (col === 0 ? -(boxW / 2 + 1.5 * s) : (boxW / 2 + 1.5 * s)),
        y: groundY - L.palletH - boxH / 2 - layer * boxH
      };
    }

    var A = { x: pickX, y: beltY - boxH / 2 };
    var B = { x: pickX, y: yHigh };
    var D = slotPos(k);
    var C = { x: D.x, y: yHigh };
    var prevUp = k === 0 ? A : { x: slotPos(k - 1).x, y: yHigh };
    var tip;

    if (t < 0.28) {
      var u = smooth(t / 0.28);
      tip = { x: lerp(prevUp.x, A.x, u), y: lerp(prevUp.y, A.y, u) - Math.sin(u * Math.PI) * 28 * s };
    } else if (t < 0.42) {
      var u1 = smooth((t - 0.28) / 0.14);
      tip = { x: A.x, y: lerp(A.y, B.y, u1) };
    } else if (t < 0.62) {
      var u2 = smooth((t - 0.42) / 0.2);
      var cxp = (B.x + C.x) / 2, cyp = yHigh - 46 * s;
      var a1 = (1 - u2) * (1 - u2), a2 = 2 * (1 - u2) * u2, a3 = u2 * u2;
      tip = { x: a1 * B.x + a2 * cxp + a3 * C.x, y: a1 * B.y + a2 * cyp + a3 * C.y };
    } else if (t < 0.84) {
      var u3 = smooth((t - 0.62) / 0.22);
      tip = { x: C.x, y: lerp(C.y, D.y, u3) };
    } else {
      var u4 = smooth((t - 0.84) / 0.16);
      tip = { x: D.x, y: lerp(D.y, C.y, u4) };
    }

    // placed boxes
    var placed = p >= 1 ? N : k + (t >= 0.84 ? 1 : 0);
    for (var i = 0; i < Math.min(placed, N); i++) {
      var sp = slotPos(i);
      drawBox(sp.x, sp.y);
    }

    // stretch film over the finished stack
    var wrap = smooth((p - 0.95) / 0.05);
    if (wrap > 0) {
      var stackTop = groundY - L.palletH - 5 * boxH - 8 * s;
      var stackL = palletX - boxW - 9 * s, stackR = palletX + boxW + 9 * s;
      ctx.save();
      ctx.globalAlpha = wrap;
      ctx.beginPath();
      ctx.rect(stackL, stackTop, stackR - stackL, groundY - L.palletH - stackTop);
      ctx.clip();
      ctx.fillStyle = PAL.filmFill;
      ctx.fillRect(stackL, stackTop, stackR - stackL, groundY - L.palletH - stackTop);
      ctx.strokeStyle = PAL.filmLine;
      ctx.lineWidth = 4 * s;
      for (var sh = stackL - 240 * s; sh < stackR + 60 * s; sh += 30 * s) {
        ctx.beginPath();
        ctx.moveTo(sh, groundY - L.palletH);
        ctx.lineTo(sh + (groundY - L.palletH - stackTop), stackTop);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = wrap;
      ctx.strokeStyle = PAL.filmBorder;
      ctx.lineWidth = 1.5 * s;
      ctx.strokeRect(stackL, stackTop, stackR - stackL, groundY - L.palletH - stackTop);
      ctx.restore();
    }

    // ---- robot arm (IK) ----
    var shoulderX = L.shoulderX, shoulderY = L.shoulderY, L1 = L.L1, L2 = L.L2;
    var wrist = { x: tip.x, y: tip.y - 30 * s };
    var dx = wrist.x - shoulderX, dy = wrist.y - shoulderY;
    var dist = Math.hypot(dx, dy);
    var maxD = L1 + L2 - 1, minD = Math.abs(L1 - L2) + 1;
    var dcl = clamp(dist, minD, maxD);
    var a = Math.atan2(dy, dx);
    var cosA = (L1 * L1 + dcl * dcl - L2 * L2) / (2 * L1 * dcl);
    var angIK = Math.acos(clamp(cosA, -1, 1));
    var a1r = a - angIK;
    var elbow = { x: shoulderX + Math.cos(a1r) * L1, y: shoulderY + Math.sin(a1r) * L1 };
    var wristEff = wrist;
    if (dist > maxD) {
      var kk = maxD / dist;
      wristEff = { x: shoulderX + dx * kk, y: shoulderY + dy * kk };
    }

    // cable
    ctx.strokeStyle = PAL.cable;
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY - 8 * s);
    ctx.quadraticCurveTo((shoulderX + elbow.x) / 2, Math.min(shoulderY, elbow.y) - 74 * s, elbow.x, elbow.y - 6 * s);
    ctx.stroke();

    // segments
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ff5a1a';
    ctx.lineWidth = 26 * s;
    ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY); ctx.lineTo(elbow.x, elbow.y); ctx.stroke();
    ctx.strokeStyle = '#ff6c2e';
    ctx.lineWidth = 19 * s;
    ctx.beginPath(); ctx.moveTo(elbow.x, elbow.y); ctx.lineTo(wristEff.x, wristEff.y); ctx.stroke();
    ctx.strokeStyle = PAL.armHi;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(lerp(shoulderX, elbow.x, 0.08), lerp(shoulderY, elbow.y, 0.08));
    ctx.lineTo(lerp(shoulderX, elbow.x, 0.92), lerp(shoulderY, elbow.y, 0.92));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lerp(elbow.x, wristEff.x, 0.1), lerp(elbow.y, wristEff.y, 0.1));
    ctx.lineTo(lerp(elbow.x, wristEff.x, 0.9), lerp(elbow.y, wristEff.y, 0.9));
    ctx.stroke();

    function joint(x, y, r) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0b0c'; ctx.fill();
      ctx.strokeStyle = '#ff5a1a'; ctx.lineWidth = 3.5 * s; ctx.stroke();
    }
    joint(shoulderX, shoulderY, 15 * s);
    joint(elbow.x, elbow.y, 12 * s);
    joint(wristEff.x, wristEff.y, 8 * s);
    ctx.beginPath(); ctx.arc(shoulderX, shoulderY, 5 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#ff5a1a'; ctx.fill();

    // gripper
    var gx = wristEff.x, gy = wristEff.y;
    var barY = tip.y - boxH / 2 - 5 * s;
    ctx.strokeStyle = '#9aa1a6';
    ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, barY); ctx.stroke();
    ctx.fillStyle = PAL.gripper;
    ctx.fillRect(gx - boxW * 0.52, barY - 3 * s, boxW * 1.04, 7 * s);
    ctx.fillStyle = '#ff5a1a';
    ctx.fillRect(gx - boxW * 0.52, barY - 3 * s, 8 * s, 7 * s);
    ctx.fillRect(gx + boxW * 0.52 - 8 * s, barY - 3 * s, 8 * s, 7 * s);

    // carried box
    if (t >= 0.28 && t < 0.84) {
      drawBox(tip.x, tip.y);
      ctx.fillStyle = PAL.cup;
      ctx.fillRect(tip.x - boxW * 0.34, barY + 4 * s, 8 * s, 5 * s);
      ctx.fillRect(tip.x + boxW * 0.34 - 8 * s, barY + 4 * s, 8 * s, 5 * s);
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
    krup: { code: 'Отр. 01', title: 'Крупы и бакалея', text: 'Линии фасовки и паллетирования мешков и коробов с крупами, мукой и бакалеей: подача, взвешивание, укладка роботом, упаковка готовой паллеты.', tags: ['Мешки', 'Короба', 'Паллетирование'] },
    bum: { code: 'Отр. 02', title: 'Бумажные производства', text: 'Паллетирование и упаковка рулонов, бумажной продукции и гофрокоробов: подача паллет, укладка роботом, стретч-упаковка.', tags: ['Рулоны', 'Гофрокороба', 'Стретч'] },
    bottle: { code: 'Отр. 03', title: 'Бутилированная продукция', text: 'Групповая упаковка и паллетирование бутылок и банок, автоматическая подача паллет и упаковка готовой паллеты стретч-плёнкой.', tags: ['Бутылки', 'Банки', 'Паллетирование'] },
    chem: { code: 'Отр. 04', title: 'Бытовая химия', text: 'Укладка коробов и канистр на паллету, стретч-худ для защиты от влаги и пыли при хранении и перевозке.', tags: ['Короба', 'Канистры', 'Стретч-худ'] },
    sss: { code: 'Отр. 05', title: 'Сухие строительные смеси', text: 'Робот-паллетайзер укладывает мешки с гипсом, цементом и смесями на паллету, стретч-худ упаковывает готовую паллету. В линии — магазин паллет, рольганги, ленточный конвейер, весы и поворотные секции.', tags: ['До 900 мешков/ч', 'Стретч-худ', 'Гипс · цемент'] },
    sugar: { code: 'Отр. 06', title: 'Производство сахара', text: 'Робот-паллетайзер укладывает мешки с сахаром по 50 кг на паллету. Минимальный по затратам проект с коротким сроком окупаемости; подача и выгрузка паллет — на столах.', tags: ['Мешки 50 кг', 'Робот-паллетайзер', 'Быстрая окупаемость'] },
    peat: { code: 'Отр. 07', title: 'Грунт и торф', text: 'Фасовка и паллетирование грунтов, торфа и топливных брикетов: конвейеры, робот-укладчик и упаковка паллет.', tags: ['Грунт', 'Торф', 'Брикеты'] },
    oil: { code: 'Отр. 08', title: 'Масложировые производства', text: 'Упаковка и паллетирование коробов и блоков масложировой продукции с подачей паллет и упаковкой готовой паллеты.', tags: ['Короба', 'Блоки', 'Паллетирование'] },
    flour: { code: 'Отр. 09', title: 'Мукомольные производства', text: 'Робот KUKA укладывает мешки с мукой на две паллеты; подача — роликовыми конвейерами. Схема укладки настраивается под тип мешка.', tags: ['KUKA', 'Две паллеты', 'Мешки с мукой'] },
    box: { code: 'Отр. 10', title: 'Продукция в коробах', text: 'Укладка коробов с сыром и печеньем, прокладка листов картона между слоями, стретч-упаковка паллеты. Проект в Кобрине работает на 400 коробов в час.', tags: ['400 коробов/ч', 'KUKA', 'Robopac'] },
    veg: { code: 'Отр. 11', title: 'Овощи и сельхозпродукция', text: 'Укладка мешков с картофелем на паллету на полу — проект минимальной стоимости с быстрой окупаемостью. Робот-паллетайзер и роликовые конвейеры.', tags: ['Мешки', 'Минимальный бюджет', 'Роликовые конвейеры'] }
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
        note.textContent = 'Укажите имя и способ связи — телефон или e-mail, чтобы мы могли ответить.';
        (name ? contactEl : nameEl).focus();
        return;
      }
      var subject = 'Запрос с сайта: автоматизация производства — ' + name;
      var body = 'Имя: ' + name + '\r\nКонтакт: ' + contact + '\r\n\r\nЗадача:\r\n' + (msg || '—') + '\r\n';
      note.className = 'form-note ok';
      note.textContent = 'Открываем почтовый клиент с письмом на info@am-eng.ru. Если он не открылся — позвоните: +7 (812) 438 0081.';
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
  function updateRail() {
    if (!railLinks.length) return;
    var y = window.scrollY + window.innerHeight * 0.42;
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
      ScrollTrigger.batch(rvEls, {
        start: 'top 90%',
        onEnter: function (els) {
          gsap.to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out', overwrite: true });
        }
      });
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
  var ticking = false;
  var armVisible = false;
  var lastScrollY = window.scrollY;
  var vel = 0;
  var lastSkew = 0;
  var lastProg = -1;

  function updateChrome() {
    ticking = false;
    var max = maxScroll();
    var v = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
    if (progEl && Math.abs(v - lastProg) > 0.0004) {
      lastProg = v;
      progEl.style.transform = 'scaleX(' + v.toFixed(4) + ')';
    }
    updateRail();
    if (!useMotion) {
      setArm(progressOf(sections.arm));
      drawBelt(progressOf(sections.belt));
      drawPortal(progressOf(sections.portal));
      drawYears(progressOf(sections.years));
    }
  }
  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateChrome);
    }
  }

  function frame(now) {
    var y = window.scrollY;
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
    if (armVisible && sections.arm) {
      drawArm(armP, now);
    }
    requestAnimationFrame(frame);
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

  function initGSAPScroll() {
    if (!useMotion) return;

    ScrollTrigger.create({
      trigger: sections.arm, start: 'top top', end: 'bottom bottom', scrub: 0.25,
      onUpdate: function (self) { setArm(self.progress); }
    });
    ScrollTrigger.create({
      trigger: sections.belt, start: 'top top', end: 'bottom bottom', scrub: 0.2,
      onUpdate: function (self) { drawBelt(self.progress); }
    });
    ScrollTrigger.create({
      trigger: sections.portal, start: 'top top', end: 'bottom bottom', scrub: 0.2,
      onUpdate: function (self) { drawPortal(self.progress); }
    });
    ScrollTrigger.create({
      trigger: sections.years, start: 'top top', end: 'bottom bottom', scrub: 0.2,
      onUpdate: function (self) { drawYears(self.progress); }
    });

    // hero parallax: transform only (composited, no repaint)
    gsap.to('.hero-bg', {
      yPercent: 14, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
    gsap.to('.hero-inner', {
      yPercent: -6, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
  }

  var resizeTimer = 0;
  function doResize() {
    resizeCanvas();
    measureBelt();
    buildRollers();
    measureRail();
    lastArmKey = '';
    lastBeltDeg = -1;
    if (useMotion) ScrollTrigger.refresh();
    else updateChrome();
  }
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(doResize, 140);
  }

  /* ------------------------------------------------------------------- INIT */
  buildMarks();
  resizeCanvas();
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
    }, { rootMargin: '12% 0px' });
    armIO.observe(sections.arm);
  } else {
    armVisible = true;
  }

  initIntro();
  initReveals();
  initGSAPScroll();
  initCursor();
  initMagnetic();

  // initial states
  setArm(progressOf(sections.arm));
  drawBelt(progressOf(sections.belt));
  drawPortal(progressOf(sections.portal));
  drawYears(progressOf(sections.years));

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  window.addEventListener('load', function () {
    measureBelt();
    measureRail();
    if (useMotion) ScrollTrigger.refresh();
    updateChrome();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      measureBelt();
      measureRail();
      if (useMotion) ScrollTrigger.refresh();
    });
  }

  requestAnimationFrame(frame);
})();
