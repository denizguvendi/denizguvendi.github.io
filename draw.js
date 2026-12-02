/* DRAW MODE for the portfolio.
   Freezes the images currently on screen on a black canvas; MOVE (button / SPACE) slides them
   along X, then Y, then stops, and because nothing is erased they leave trails = a drawing.
   SCREENSHOT downloads the canvas as PNG. EXIT returns to the normal scrolling page.
   Needs nothing but this file + <script src="draw.js"></script> before </body>. */
(() => {
  'use strict';
  const MAX_SPRITES = 12, SPEED = 1.8;
  let on = false, mx = false, my = false, sprites = [], raf = 0, last = 0;
  let W = 0, H = 0, lastW = innerWidth, lastH = innerHeight;
  let canvas, ctx, overlay, guide, moveBtn, flash;

  // ---------- UI ----------
  const css = document.createElement('style');
  css.textContent = `
    #drawBtn{background:#111;color:#aaa;border:none;padding:.3rem .8rem;font-family:inherit;font-size:.9rem;cursor:pointer}
    #drawBtn:hover{color:#fff}
    #drawOverlay{position:fixed;inset:0;z-index:10000;background:#000;touch-action:none;overscroll-behavior:contain;
      user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
    #drawOverlay[hidden]{display:none}
    #drawCanvas{display:block;width:100%;height:100%}
    #drawDock{position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);
      max-width:96vw;display:flex;flex-wrap:wrap;justify-content:center;gap:6px;padding:8px 10px;
      background:rgba(0,0,0,.78);border-radius:8px}
    .dBtn{background:#1c1c1c;color:#ddd;border:none;padding:7px 11px;border-radius:4px;cursor:pointer;
      font-family:'Roboto Mono',monospace;font-size:12px;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
    .dBtn:hover{background:#333;color:#fff}
    .dBtn.active{background:#fff;color:#000;font-weight:700}
    #drawGuide{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(92vw,400px);
      background:rgba(0,0,0,.88);color:#ddd;padding:18px;text-align:center;font:13px/1.55 'Roboto Mono',monospace}
    #drawGuide[hidden]{display:none}
    #drawGuide b{display:block;letter-spacing:.15em;margin-bottom:8px;color:#fff}
    #drawGuide p{margin-bottom:8px}
    #drawFlash{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .25s;pointer-events:none}
    @media (pointer:coarse){.dBtn{padding:11px 13px;font-size:13px}}`;
  document.head.appendChild(css);

  const btn = document.createElement('button');
  btn.id = 'drawBtn'; btn.textContent = 'Draw'; btn.title = 'Draw mode';
  const bar = document.getElementById('sortControls');
  if (bar) bar.appendChild(btn);
  else { btn.style.cssText += ';position:fixed;top:12px;right:12px;z-index:900'; document.body.appendChild(btn); }

  overlay = document.createElement('div');
  overlay.id = 'drawOverlay'; overlay.hidden = true;
  overlay.innerHTML = `
    <canvas id="drawCanvas"></canvas>
    <div id="drawGuide"><b>DRAW MODE</b>
      <p>The images on screen are frozen. Press MOVE (or SPACE) and they slide across the screen leaving trails.</p>
      <p>Each press changes direction: → X, then ↓ Y, then stop.</p>
      <p>SCREENSHOT saves your drawing as a PNG. NEW IMAGES (R) deals a fresh set. EXIT goes back to the page.</p>
      <button class="dBtn" id="dGuideMove">Move (SPACE)</button></div>
    <div id="drawDock">
      <button class="dBtn" id="dMove">Move (SPACE)</button>
      <button class="dBtn" id="dNew">New images (R)</button>
      <button class="dBtn" id="dShot">Screenshot (S)</button>
      <button class="dBtn" id="dHelp" title="Show guide">?</button>
      <button class="dBtn" id="dExit">Exit (ESC)</button>
    </div>
    <div id="drawFlash"></div>`;
  document.body.appendChild(overlay);
  canvas = overlay.querySelector('#drawCanvas');
  ctx = canvas.getContext('2d');
  guide = overlay.querySelector('#drawGuide');
  moveBtn = overlay.querySelector('#dMove');
  flash = overlay.querySelector('#drawFlash');

  // ---------- helpers ----------
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const thumb = src => (typeof thumbOf === 'function' ? thumbOf(src) : src);
  const speedOf = () => (0.5 + Math.random()) * SPEED * (Math.random() < .5 ? -1 : 1);
  const mk = (img, x, y, w, h) => ({ img, x, y, w, h, vx: speedOf(), vy: speedOf() });

  function loadImg(src) {
    return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }

  function setupCanvas() {
    W = innerWidth; H = innerHeight; lastW = W; lastH = H;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
  }

  function drawSprite(s) {                       // object-fit: cover, like the grid cards
    const iw = s.img.naturalWidth, ih = s.img.naturalHeight;
    if (!iw || !ih) return;
    const k = Math.max(s.w / iw, s.h / ih), sw = s.w / k, sh = s.h / k;
    ctx.drawImage(s.img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, s.x, s.y, s.w, s.h);
  }
  function paint(clear) {
    if (clear) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    sprites.forEach(drawSprite);
  }

  // ---------- picking images ----------
  function visibleSprites() {                    // exactly what the person sees, in place
    const out = [];
    document.querySelectorAll('#gallery .project-card img').forEach(img => {
      if (!img.complete || !img.naturalWidth) return;
      const r = img.getBoundingClientRect();
      if (r.width < 30 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
      out.push(mk(img, r.left, r.top, r.width, r.height));
    });
    return shuffle(out).slice(0, MAX_SPRITES);
  }

  async function randomSprites() {               // fresh set from the whole portfolio
    const pool = [];
    if (typeof allProjects !== 'undefined')
      allProjects.forEach(p => (p.images || []).forEach(n => pool.push(`projects/${p.path}/${n}`)));
    shuffle(pool);
    const size = Math.max(110, Math.min(240, Math.min(innerWidth, innerHeight) * 0.3));
    const out = [];
    for (let i = 0; i < pool.length && out.length < MAX_SPRITES; i += MAX_SPRITES) {
      const batch = await Promise.all(pool.slice(i, i + MAX_SPRITES - out.length).map(p => loadImg(thumb(p))));
      batch.forEach(im => {
        if (!im || out.length >= MAX_SPRITES) return;
        const a = im.naturalWidth / im.naturalHeight, w = a >= 1 ? size : size * a, h = a >= 1 ? size / a : size;
        out.push(mk(im, innerWidth / 2 + (Math.random() - .5) * innerWidth * .72 - w / 2,
                        innerHeight / 2 + (Math.random() - .5) * innerHeight * .72 - h / 2, w, h));
      });
    }
    return out;
  }

  // ---------- movement ----------
  function updateMoveLabel() {
    moveBtn.textContent = mx ? 'Moving → X (SPACE)' : my ? 'Moving ↓ Y (SPACE)' : 'Move (SPACE)';
    moveBtn.classList.toggle('active', mx || my);
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(2.5, (now - last) / 16.667); last = now;
    sprites.forEach(s => {
      if (mx) { s.x += s.vx * dt; if (s.x > W) s.x = -s.w; else if (s.x < -s.w) s.x = W; }
      if (my) { s.y += s.vy * dt; if (s.y > H) s.y = -s.h; else if (s.y < -s.h) s.y = H; }
    });
    paint(false);                                // no clearing = trails
  }
  function cycleMove() {
    if (!mx && !my) mx = true; else if (mx) { mx = false; my = true; } else my = false;
    guide.hidden = true;
    updateMoveLabel();
    if ((mx || my) && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    if (!mx && !my && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function stopMoving() { mx = my = false; if (raf) cancelAnimationFrame(raf); raf = 0; updateMoveLabel(); }

  // ---------- actions ----------
  async function enter() {
    if (on) return;
    on = true;
    sprites = visibleSprites();
    if (!sprites.length) sprites = await randomSprites();
    overlay.hidden = false;
    document.documentElement.style.overflow = document.body.style.overflow = 'hidden';
    setupCanvas(); paint(true);
    stopMoving(); guide.hidden = false;
  }
  function exit() {
    if (!on) return;
    on = false; stopMoving(); sprites = [];
    overlay.hidden = true; guide.hidden = true;
    document.documentElement.style.overflow = document.body.style.overflow = '';
  }
  async function fresh() {
    stopMoving();
    sprites = await randomSprites();
    setupCanvas(); paint(true);
  }
  function screenshot() {
    flash.style.opacity = '.8'; setTimeout(() => (flash.style.opacity = '0'), 80);
    canvas.toBlob(blob => {
      if (!blob) return;
      const t = new Date(), p = n => String(n).padStart(2, '0');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `deniz_draw_${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}_${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  }

  // ---------- events ----------
  btn.addEventListener('click', enter);
  overlay.querySelector('#dMove').addEventListener('click', cycleMove);
  overlay.querySelector('#dGuideMove').addEventListener('click', e => { e.stopPropagation(); cycleMove(); });
  overlay.querySelector('#dNew').addEventListener('click', fresh);
  overlay.querySelector('#dShot').addEventListener('click', screenshot);
  overlay.querySelector('#dHelp').addEventListener('click', () => (guide.hidden = false));
  overlay.querySelector('#dExit').addEventListener('click', exit);
  guide.addEventListener('click', () => (guide.hidden = true));
  overlay.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); }); // so SPACE never "clicks" a button
  overlay.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) cycleMove(); }
    else if (k === 's') { e.stopPropagation(); screenshot(); }
    else if (k === 'r') { e.stopPropagation(); fresh(); }
    else if (k === 'h' || k === '?') { e.stopPropagation(); guide.hidden = false; }
    else if (k === 'escape') { e.stopPropagation(); exit(); }
  }, true);
  window.addEventListener('keyup', e => { if (on && e.key === ' ') e.preventDefault(); }, true);

  window.addEventListener('resize', () => {
    if (!on) return;
    if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) return;  // phone address bar must not wipe the drawing
    setupCanvas(); paint(true);
  });
})();