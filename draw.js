(() => {
  'use strict';
  const MAX_SPRITES = 12, SPEED = 4.8;
  let on = false, mode = 'off', glitch = false, pressed = false, pressTimer = 0, showNames = false;
  let nextAxis = 'x';                            // which axis the next tap starts
  const HOLD_MS = 260;                           // longer press than this = glitch
  let sprites = [], raf = 0, last = 0, bg = null;
  let W = 0, H = 0, lastW = innerWidth, lastH = innerHeight;

  // ---------- UI ----------
  const css = document.createElement('style');
  css.textContent = `
    /* page buttons share the draw-mode liquid-glass look */
    #drawBtn,#aboutBtn,#sortSelect,#likeBtn,#back-btn,#overlayPrev,#overlayNext{
      background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.015)),rgba(0,0,0,.04);
      -webkit-backdrop-filter:blur(10px) saturate(1.7);backdrop-filter:blur(10px) saturate(1.7);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 -1px 0 rgba(255,255,255,.08),
                 inset 0 0 12px rgba(255,255,255,.05),0 6px 20px rgba(0,0,0,.22);
      color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6);border:none;border-radius:999px;cursor:pointer;opacity:1;
      font-family:inherit;transition:background .2s,transform .15s}
    #drawBtn,#aboutBtn,#sortSelect{padding:.3rem .9rem;font-size:.9rem;line-height:1.3}
    #aboutBtn{margin-left:2em}
    #aboutBtn,#likeBtn,main h2,#about h2{text-transform:lowercase}      /* lowercase, except key names written in the text */
    #sortSelect option{background:#111;color:#fff;text-shadow:none}   /* fallback: readable dropdown list */
    /* see-through glass dropdown where the browser supports styling it (Chrome/Edge 135+) */
    @supports (appearance:base-select){
      #sortSelect,#sortSelect::picker(select){appearance:base-select}
      #sortSelect::picker(select){
        background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.015)),rgba(0,0,0,.04);
        -webkit-backdrop-filter:blur(14px) saturate(1.7);backdrop-filter:blur(14px) saturate(1.7);
        border:0;border-radius:18px;padding:6px;margin-top:6px;color:#fff;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 8px 24px rgba(0,0,0,.3)}
      #sortSelect option{background:transparent;color:#fff;padding:6px 14px;border-radius:12px;font-size:.9rem}
      #sortSelect option:hover,#sortSelect option:focus{background:rgba(255,255,255,.18)}
      #sortSelect option:checked{background:rgba(255,255,255,.1)}
      #sortSelect option::checkmark{display:none}
    }
    #sortControls,main h2,#about h2{border:0!important}                /* no divider lines around the controls */
    #likeBtn{padding:.5rem 1.1rem}
    #back-btn,#overlayPrev,#overlayNext{width:46px;height:46px;padding:0;display:flex;align-items:center;justify-content:center;font-size:1.4rem}
    #drawBtn:hover,#aboutBtn:hover,#sortSelect:hover,#sortSelect:focus,#likeBtn:hover,#back-btn:hover,#overlayPrev:hover,#overlayNext:hover{
      background:linear-gradient(135deg,rgba(255,255,255,.26),rgba(255,255,255,.05)),rgba(0,0,0,.03);color:#fff;outline:none}
    #drawBtn:active,#aboutBtn:active,#likeBtn:active,#back-btn:active,#overlayPrev:active,#overlayNext:active{transform:scale(.96)}
    #overlayPrev,#overlayNext{transform:translateY(-50%)}
    #overlayPrev:active,#overlayNext:active{transform:translateY(-50%) scale(.96)}
    #drawOverlay{position:fixed;inset:0;z-index:10000;background:transparent;touch-action:none;overscroll-behavior:contain;
      user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
    #drawOverlay[hidden]{display:none}
    #drawCanvas{display:block;width:100%;height:100%}
    #drawLabels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
    .dLabel{position:absolute;left:0;top:0;white-space:nowrap;color:#00ff41;font:11px 'Roboto Mono',monospace;
      will-change:transform}
    #drawDock{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);
      max-width:96vw;display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
    /* liquid glass: very see-through, lightly blurred backdrop, soft light edge */
    .dBtn,#drawGuide{
      background:linear-gradient(135deg,rgba(255,255,255,.13),rgba(255,255,255,.015)),rgba(0,0,0,.04);
      -webkit-backdrop-filter:blur(10px) saturate(1.7);backdrop-filter:blur(10px) saturate(1.7);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 -1px 0 rgba(255,255,255,.08),
                 inset 0 0 12px rgba(255,255,255,.05),0 6px 20px rgba(0,0,0,.22)}
    .dBtn{color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6);border:none;padding:9px 16px;border-radius:999px;cursor:pointer;
      font-family:'Roboto Mono',monospace;font-size:12px;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
      transition:background .2s,transform .15s}
    .dBtn:hover{background:linear-gradient(135deg,rgba(255,255,255,.26),rgba(255,255,255,.05)),rgba(0,0,0,.03)}
    .dBtn:active{transform:scale(.96)}
    .dBtn.active{background:linear-gradient(135deg,rgba(255,255,255,.4),rgba(255,255,255,.14));
      box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 0 22px rgba(255,255,255,.5),0 6px 20px rgba(0,0,0,.22)}
    #dMove,#dGuideMove{touch-action:none;min-width:182px}
    #dHelp{width:36px;padding:9px 0}
    #drawGuide{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(92vw,400px);
      border-radius:26px;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.55);padding:20px;text-align:center;
      font:13px/1.55 'Roboto Mono',monospace;transition:opacity .3s}
    #drawGuide.fade{opacity:0;pointer-events:none}
    #drawGuide .dBtn{margin-top:4px}
    #drawGuide[hidden]{display:none}
    #drawGuide b{display:block;letter-spacing:.15em;margin-bottom:8px}
    #drawGuide p{margin-bottom:8px}
    #drawFlash{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .25s;pointer-events:none}
    @media (pointer:coarse){.dBtn{padding:12px 16px;font-size:13px}#dHelp{width:44px}}`;
  document.head.appendChild(css);
  const fontLink = document.createElement('link');
  fontLink.rel = 'stylesheet'; fontLink.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono&display=swap';
  document.head.appendChild(fontLink);

  const btn = document.createElement('button');
  btn.id = 'drawBtn'; btn.textContent = 'draw'; btn.title = 'draw mode';
  const bar = document.getElementById('sortControls');
  if (bar) bar.appendChild(btn);
  else { btn.style.cssText += ';position:fixed;top:12px;right:12px;z-index:900'; document.body.appendChild(btn); }

  const overlay = document.createElement('div');
  overlay.id = 'drawOverlay'; overlay.hidden = true;
  overlay.innerHTML = `
    <canvas id="drawCanvas"></canvas>
    <div id="drawLabels"></div>
    <div id="drawGuide">
      <p>drawing mode, have fun!</p>
      <p>click on the MOVE button or press SPACE to move on X-Y </p>
      <p>download your drawing with the screenshot button or pressing S </p>
      <button class="dBtn" id="dGuideMove">move (SPACE)</button></div>
    <div id="drawDock">
      <button class="dBtn" id="dMove">move (SPACE)</button>
      <button class="dBtn" id="dNew">new images (R)</button>
      <button class="dBtn" id="dNames">names (N)</button>
      <button class="dBtn" id="dReset">reset (C)</button>
      <button class="dBtn" id="dShot">screenshot (S)</button>
      <button class="dBtn" id="dHelp" title="show guide">?</button>
      <button class="dBtn" id="dExit">exit (ESC)</button>
    </div>
    <div id="drawFlash"></div>`;
  document.body.appendChild(overlay);
  const $ = id => overlay.querySelector(id);
  const canvas = $('#drawCanvas'), ctx = canvas.getContext('2d'), guide = $('#drawGuide'),
        moveBtn = $('#dMove'), flash = $('#drawFlash'), labelsBox = $('#drawLabels'), namesBtn = $('#dNames'), gMove = $('#dGuideMove');

  // ---------- helpers ----------
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const thumb = src => (typeof thumbOf === 'function' ? thumbOf(src) : src);
  const speedOf = () => (0.5 + Math.random()) * SPEED * (Math.random() < .5 ? -1 : 1);
  const dprNow = () => Math.min(devicePixelRatio || 1, 2);

  function folderOf(src) {                       // ".../04_arch/x.png" -> "04 arch"
    let p = src;
    try { p = decodeURIComponent(new URL(src, location.href).pathname); } catch (e) {}
    const seg = p.split('/').filter(Boolean), i = seg.findIndex(s => s === 'thumbs' || s === 'projects');
    const dir = seg.slice(i + 1, -1);
    return (dir[dir.length - 1] || '').replace(/[-_]/g, ' ');
  }
  const mk = (img, x, y, w, h, src) =>
    ({ img, x, y, w, h, hx: x, hy: y, vx: speedOf(), vy: speedOf(), folder: folderOf(src), el: null });

  const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

  function cover(c, img, x, y, w, h) {           // object-fit: cover, like the grid cards
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
    c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }

  const T0 = 205, T1 = 245;                      // whites: channel value where fading starts / fully transparent
  const B0 = 45, B1 = 12;                        // blacks: brightest channel where fading starts / fully transparent
  function keyWhite(img) {                       // returns a copy of the image with whites and blacks removed
    try {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const k = Math.min(1, 512 / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
      const im = x.getImageData(0, 0, w, h), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const m = Math.min(d[i], d[i + 1], d[i + 2]);          // "whiteness" = the darkest channel
        if (m >= T1) d[i + 3] = 0;
        else if (m > T0) d[i + 3] = Math.round(d[i + 3] * (T1 - m) / (T1 - T0));
        const M = Math.max(d[i], d[i + 1], d[i + 2]);          // "blackness" = the brightest channel
        if (M <= B1) d[i + 3] = 0;
        else if (M < B0) d[i + 3] = Math.round(d[i + 3] * (M - B1) / (B0 - B1));
      }
      x.putImageData(im, 0, 0);
      return c;
    } catch (e) { return null; }                 // tainted / unreadable: fall back to the original
  }
  function skin(s) {
    if (s.keyed === undefined) s.keyed = keyWhite(s.img);
    return s.keyed || s.img;
  }

  function setupCanvas() {
    W = innerWidth; H = innerHeight; lastW = W; lastH = H;
    const dpr = dprNow();
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
  }
  function paint(clear) {                        // canvas is transparent: the page shows through
    if (clear) ctx.clearRect(0, 0, W, H);
    sprites.forEach(s => cover(ctx, skin(s), s.x, s.y, s.w, s.h));
  }

  // ---------- frozen page snapshot (used for the screenshot) ----------
  function drawText(c, el) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || cs.visibility === 'hidden') return;
    const txt = (el.id === 'sortSelect' ? (el.selectedOptions[0] || {}).text : el.textContent || '').trim();
    if (!txt) return;
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') { c.fillStyle = cs.backgroundColor; c.fillRect(r.left, r.top, r.width, r.height); }
    const fs = parseFloat(cs.fontSize) || 12, lh = parseFloat(cs.lineHeight) || fs * 1.25;
    const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
    const w = r.width - pl - pr, al = cs.textAlign;
    c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    c.fillStyle = cs.color; c.textBaseline = 'top';
    c.textAlign = al === 'center' ? 'center' : (al === 'right' || al === 'end') ? 'right' : 'left';
    const x = al === 'center' ? r.left + pl + w / 2 : c.textAlign === 'right' ? r.right - pr : r.left + pl;
    let line = '', y = r.top + pt;
    c.save(); c.beginPath(); c.rect(r.left, r.top, r.width, r.height); c.clip();
    txt.split(/\s+/).forEach(word => {
      const t = line ? line + ' ' + word : word;
      if (line && c.measureText(t).width > w) { c.fillText(line, x, y); y += lh; line = word; } else line = t;
    });
    c.fillText(line, x, y); c.restore();
  }
  function snapshotPage() {
    const dpr = dprNow();
    bg = document.createElement('canvas');
    bg.width = Math.round(innerWidth * dpr); bg.height = Math.round(innerHeight * dpr);
    const c = bg.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = getComputedStyle(document.body).backgroundColor || '#000';
    c.fillRect(0, 0, innerWidth, innerHeight);
    document.querySelectorAll('#gallery .project-card img').forEach(img => {
      if (!img.complete || !img.naturalWidth) return;
      const r = img.getBoundingClientRect();
      if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
      cover(c, img, r.left, r.top, r.width, r.height);
    });
    document.querySelectorAll('header h1, header p, #aboutBtn, #sortControls label, #sortSelect, #gallery h3, .like-badge')
      .forEach(el => drawText(c, el));
  }

  // ---------- picking images ----------
  function visibleSprites() {                    // exactly what the person sees, in place
    const out = [];
    document.querySelectorAll('#gallery .project-card img').forEach(img => {
      if (!img.complete || !img.naturalWidth) return;
      const r = img.getBoundingClientRect();
      if (r.width < 30 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
      out.push(mk(img, r.left, r.top, r.width, r.height, img.currentSrc || img.src));
    });
    return shuffle(out).slice(0, MAX_SPRITES);
  }
  async function randomSprites() {               // fresh set from the current category (whole portfolio on the main page)
    const pool = [];
    const add = f => {                           // a folder's images plus all its subfolders'
      (f.images || []).forEach(n => pool.push(`projects/${f.path}/${n}`));
      (f.children || []).forEach(add);
    };
    const here = (typeof currentStack !== 'undefined' && currentStack.length) ? currentStack[currentStack.length - 1] : null;
    if (here) add(here);                         // inside a category: only that category's images
    else if (typeof allProjects !== 'undefined')
      allProjects.forEach(p => (p.images || []).forEach(n => pool.push(`projects/${p.path}/${n}`)));
    shuffle(pool);
    const size = Math.max(110, Math.min(240, Math.min(innerWidth, innerHeight) * 0.3));
    const out = [];
    for (let i = 0; i < pool.length && out.length < MAX_SPRITES; i += MAX_SPRITES) {
      const part = pool.slice(i, i + MAX_SPRITES - out.length);
      const ims = await Promise.all(part.map(p => loadImg(thumb(p))));
      ims.forEach((im, k) => {
        if (!im || out.length >= MAX_SPRITES) return;
        const a = im.naturalWidth / im.naturalHeight, w = a >= 1 ? size : size * a, h = a >= 1 ? size / a : size;
        out.push(mk(im, innerWidth / 2 + (Math.random() - .5) * innerWidth * .72 - w / 2,
                        innerHeight / 2 + (Math.random() - .5) * innerHeight * .72 - h / 2, w, h, part[k]));
      });
    }
    return out;
  }

  // ---------- folder-name labels ----------
  function buildLabels() {
    labelsBox.innerHTML = '';
    sprites.forEach(s => {
      s.el = null;
      if (!showNames || !s.folder) return;
      s.el = document.createElement('div'); s.el.className = 'dLabel'; s.el.textContent = s.folder;
      labelsBox.appendChild(s.el);
    });
    syncLabels();
  }
  function syncLabels() {
    if (!showNames) return;
    sprites.forEach(s => {
      if (!s.el) return;
      const x = Math.max(50, Math.min(W - 50, s.x + s.w / 2)), y = Math.max(26, Math.min(H - 60, s.y + s.h - 8));
      s.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    });
  }

  // ---------- movement ----------
  // TAP Move / SPACE : 1 → X, 2 stop, 3 ↓ Y, 4 stop, then loops
  // HOLD Move / SPACE: staircase drag, alternating X and Y runs, only while pressed; letting go returns to the tap state
  function updateMoveLabel() {
    const t = glitch ? 'glitching' : mode === 'x' ? 'moving → X' : mode === 'y' ? 'moving ↓ Y' : 'move (SPACE)';
    const act = glitch || mode !== 'off';
    moveBtn.textContent = t; gMove.textContent = t;
    moveBtn.classList.toggle('active', act); gMove.classList.toggle('active', act);
  }
  const wrap = s => {
    if (s.x > W) s.x = -s.w; else if (s.x < -s.w) s.x = W;
    if (s.y > H) s.y = -s.h; else if (s.y < -s.h) s.y = H;
  };
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(2.5, (now - last) / 16.667); last = now;
    if (glitch) {                                // hold: staircase drag, X run then Y run, at the normal move speed
      sprites.forEach(s => {                     // staircase: a run along X, then a run along Y, same speed throughout
        if (!s.gLen) { s.gLen = 5 + Math.random() * 90; s.gAxis = Math.random() < .5 ? 'x' : 'y'; s.gLeft = s.gLen; }
        const v = s.gAxis === 'x' ? s.vx : s.vy, d = Math.abs(v) * dt;
        if (s.gAxis === 'x') s.x += Math.sign(v) * d; else s.y += Math.sign(v) * d;
        s.gLeft -= d;
        if (s.gLeft <= 0) { s.gAxis = s.gAxis === 'x' ? 'y' : 'x'; s.gLeft = s.gLen; }
        wrap(s);
      });
    } else {
      sprites.forEach(s => { if (mode === 'x') s.x += s.vx * dt; else s.y += s.vy * dt; wrap(s); });
    }
    paint(false);                                // never erased = trails
    syncLabels();
  }
  function ensureLoop() {
    const need = glitch || mode !== 'off';
    if (need && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    if (!need && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function pressDown() {
    if (pressed || !on) return;
    pressed = true;
    guide.classList.add('fade');
    pressTimer = setTimeout(() => { pressTimer = 0; glitch = true; updateMoveLabel(); ensureLoop(); }, HOLD_MS);
  }
  function pressUp() {
    if (!pressed) return;
    pressed = false;
    if (pressTimer) { clearTimeout(pressTimer); pressTimer = 0; if (mode === 'off') mode = nextAxis; else { nextAxis = mode === 'x' ? 'y' : 'x'; mode = 'off'; } } // tap: X, stop, Y, stop, loop
    else glitch = false;                                                                                                  // end of hold
    if (guide.classList.contains('fade')) guide.hidden = true;
    updateMoveLabel(); ensureLoop();
  }
  function stopAll() {
    pressed = false; if (pressTimer) { clearTimeout(pressTimer); pressTimer = 0; }
    glitch = false; mode = 'off';
    ensureLoop(); updateMoveLabel();
  }
  function showGuide() { guide.classList.remove('fade'); guide.hidden = false; }

  // ---------- actions ----------
  async function enter() {
    if (on) return;
    on = true; nextAxis = 'x'; btn.blur();
    try { document.fonts.load('16px "JetBrains Mono"'); } catch (e) {}
    snapshotPage();                              // freeze what the page looks like right now
    sprites = visibleSprites();
    if (!sprites.length) sprites = await randomSprites();
    overlay.hidden = false;
    document.documentElement.style.scrollbarGutter = 'stable';   // no layout jump when scrolling is locked
    document.documentElement.style.overflow = document.body.style.overflow = 'hidden';
    setupCanvas(); paint(true); buildLabels();
    stopAll(); showGuide();
  }
  function exit() {
    if (!on) return;
    stopAll(); on = false; sprites = []; bg = null;
    overlay.hidden = true; guide.hidden = true; labelsBox.innerHTML = '';
    document.documentElement.style.scrollbarGutter = '';
    document.documentElement.style.overflow = document.body.style.overflow = '';
  }
  async function fresh() {                       // new set ON TOP of the existing drawing
    stopAll();
    sprites = await randomSprites();
    paint(false); buildLabels();
  }
  function resetCanvas() {                       // wipe the drawing, images return to their start spots
    stopAll();
    sprites.forEach(s => { s.x = s.hx; s.y = s.hy; });
    paint(true); syncLabels();
  }
  function toggleNames() {
    showNames = !showNames;
    namesBtn.classList.toggle('active', showNames);
    buildLabels();
  }
  async function screenshot() {
    flash.style.opacity = '.8'; setTimeout(() => (flash.style.opacity = '0'), 80);
    const out = document.createElement('canvas');
    out.width = canvas.width; out.height = canvas.height;
    const o = out.getContext('2d');
    o.fillStyle = '#000'; o.fillRect(0, 0, out.width, out.height);
    if (bg) o.drawImage(bg, 0, 0);               // frozen page
    o.drawImage(canvas, 0, 0);                   // + your drawing
    try {                                        // make sure the watermark font is ready (max 1.5 s)
      await Promise.race([document.fonts.load('16px "JetBrains Mono"'), new Promise(r => setTimeout(r, 1500))]);
    } catch (e) {}
    const fs = Math.max(13 * dprNow(), Math.round(out.width * 0.011));
    o.font = `400 ${fs}px "JetBrains Mono", monospace`;
    o.textAlign = 'right'; o.textBaseline = 'bottom';
    o.shadowColor = 'rgba(0,0,0,.55)'; o.shadowBlur = fs * 0.3;
    o.fillStyle = 'rgba(255,255,255,.92)';
    o.fillText('denizguvendi.github.io', out.width - fs, out.height - fs * 0.9);
    out.toBlob(blob => {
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
  function bindHold(el) {                        // mouse, finger or pen: short press = tap, long press = hold
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {} pressDown(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, pressUp));
  }
  bindHold(moveBtn); bindHold(gMove);
  btn.addEventListener('click', enter);
  $('#dNew').addEventListener('click', fresh);
  $('#dNames').addEventListener('click', toggleNames);
  $('#dReset').addEventListener('click', resetCanvas);
  $('#dShot').addEventListener('click', screenshot);
  $('#dHelp').addEventListener('click', showGuide);
  $('#dExit').addEventListener('click', exit);
  guide.addEventListener('click', () => (guide.hidden = true));
  overlay.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });
  overlay.addEventListener('contextmenu', e => e.preventDefault());
  overlay.addEventListener('wheel', e => e.preventDefault(), { passive: false });

  window.addEventListener('keydown', e => {      // D starts draw mode from anywhere (not while typing)
    if (on || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'd') return;
    const t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    e.preventDefault(); enter();
  });
  window.addEventListener('keydown', e => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) pressDown(); }
    else if (k === 's') { e.stopPropagation(); screenshot(); }
    else if (k === 'r') { e.stopPropagation(); fresh(); }
    else if (k === 'c') { e.stopPropagation(); resetCanvas(); }
    else if (k === 'n') { e.stopPropagation(); toggleNames(); }
    else if (k === 'h' || k === '?') { e.stopPropagation(); showGuide(); }
    else if (k === 'escape') { e.stopPropagation(); exit(); }
    else if (['arrowup', 'arrowdown', 'pageup', 'pagedown', 'home', 'end'].includes(k)) e.preventDefault();
  }, true);
  window.addEventListener('keyup', e => { if (on && e.key === ' ') { e.preventDefault(); pressUp(); } }, true);
  window.addEventListener('blur', pressUp);

  window.addEventListener('resize', () => {
    if (!on) return;
    if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) return;  // phone address bar must not wipe the drawing
    const snap = document.createElement('canvas'), oW = W, oH = H;
    snap.width = canvas.width; snap.height = canvas.height; snap.getContext('2d').drawImage(canvas, 0, 0);
    setupCanvas();
    ctx.drawImage(snap, 0, 0, oW, oH);           // keep what was drawn
  });
})();