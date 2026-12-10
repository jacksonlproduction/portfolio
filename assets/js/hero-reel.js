// Hero: an interactive 3D film reel built with Three.js.
// Each project from projects.js is one frame on a loop of 35mm film.
// Drag (or arrow keys) to spin, hover a frame to preview, click to open it.
(() => {
  const canvas = document.getElementById('reel');
  if (!canvas) return;
  const hero = canvas.closest('.hero');
  // The reel needs enough frames to look like a loop of film, so short project lists repeat around it.
  // P = frames on the reel (each remembers its project as _i); SRC = the real projects.
  const SRC = window.PROJECTS || [];
  const P = [];
  const reps = SRC.length ? Math.max(1, Math.ceil(9 / SRC.length)) : 0;
  for (let r = 0; r < reps; r++) SRC.forEach((p, k) => P.push(Object.assign({}, p, { _i: k })));
  const N = P.length;
  const meta = window.projectMeta || (p => p.kind);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad2 = n => String(n).padStart(2, '0');
  const mod = (a, n) => ((a % n) + n) % n;

  /* ───────── "Spin me" hint ─────────
     Shows a few seconds after load, fades after a while, and drifts back (fainter, with longer gaps)
     while nobody has touched the reel. Any reel interaction or scrolling the page retires it for good. */
  const hint = document.getElementById('spin-hint');
  const HINT_ON = 5000;                     // how long each appearance stays
  const HINT_GAPS = [9000, 15000, 24000];   // rests before each comeback; then it stops for good
  let hintState = hint ? 'waiting' : 'gone', hintGoneAt = 0, wiggleStart = 0, hintRound = 0;
  let hintNextAt = performance.now() + (reduce ? 400 : 2300);
  // wait for the signature intro to hand over before offering the hint
  if (document.documentElement.classList.contains('intro-on')) {
    hintNextAt = Infinity;
    addEventListener('intro:done', () => { if (hintState === 'waiting') hintNextAt = performance.now() + 2600; }, { once: true });
  }
  function showHint(nowMs) {
    hintState = 'shown';
    hintNextAt = nowMs + HINT_ON;
    hint.classList.remove('show', 'rest', 'hide');
    void hint.offsetWidth;                  // restart the pop-in animation
    hint.classList.toggle('again', hintRound > 0);
    hint.classList.add('show');
    wiggleStart = nowMs;
  }
  function restHint(nowMs) {
    hintState = 'resting';
    hintGoneAt = nowMs;
    hint.classList.remove('show');
    hint.classList.add('rest');
    hintNextAt = hintRound < HINT_GAPS.length ? nowMs + HINT_GAPS[hintRound++] : Infinity;
  }
  function dismissHint() {
    if (hintState === 'gone') return;
    const wasShown = hintState === 'shown';
    hintState = 'gone';
    wiggleStart = 0;
    if (!wasShown) return;
    hintGoneAt = performance.now();
    hint.classList.remove('show');
    hint.classList.add('hide');
  }

  /* ───────── Lightbox (lives in lightbox.js, shared with the work grid) ───────── */
  let lbOpen = false;
  const openProject = i => { dismissHint(); window.Lightbox.open(P[i]._i); };
  addEventListener('lightbox:change', e => {
    lbOpen = e.detail.open;
    if (lbOpen) dismissHint();
    if (typeof syncRunning === 'function') syncRunning();
  });

  /* ───────── Accessible list (and fallback when WebGL is missing) ───────── */
  const list = document.getElementById('reel-list');
  list.replaceChildren();   // drop the build-time list from the page source (tools/prerender.js)
  SRC.forEach((p, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.cursor = 'link';
    const t = document.createElement('b'); t.textContent = p.title;
    const k = document.createElement('i'); k.textContent = meta(p, ['client', 'kind', 'year']);
    b.append(t, k);
    b.addEventListener('click', () => { dismissHint(); window.Lightbox.open(i); });
    li.append(b);
    list.append(li);
  });

  /* ───────── "Now showing" label ───────── */
  const ns = document.querySelector('.now-showing');
  const nsIndex = document.getElementById('ns-index');
  const nsTitle = document.getElementById('ns-title');
  const nsKind = document.getElementById('ns-kind');
  document.getElementById('ns-total').textContent = pad2(SRC.length);
  let shown = -1;
  function setNow(i) {
    if (i === shown) return;
    shown = i;
    nsIndex.textContent = pad2(P[i]._i + 1);
    nsTitle.textContent = P[i].title;
    nsKind.textContent = meta(P[i], ['client', 'kind']);
    ns.classList.remove('swap'); void ns.offsetWidth; ns.classList.add('swap');
  }
  setNow(0);

  /* ───────── Light version for computers that can't run the 3D reel ─────────
     Shown when WebGL is missing, when the browser would draw 3D without the graphics card
     (software rendering, which crawls), or when the reel still runs slowly at its lowest quality.
     The reel's frames become a scrollable strip of thumbnails, and html.lite turns off the
     heaviest visual effects. Add ?lite or ?full to the address to force either version. */
  const params = new URLSearchParams(location.search);
  let lite = false;
  function showFallback() {
    if (lite) return;
    lite = true;
    hero.classList.add('no-webgl');
    document.documentElement.classList.add('lite');
    canvas.remove();
    if (hint) hint.remove();
    hintState = 'gone';
    list.querySelectorAll('li').forEach((li, i) => {
      const thumbs = window.thumbSources ? window.thumbSources(SRC[i]) : [];
      if (!thumbs.length || li.querySelector('img')) return;
      const im = document.createElement('img');
      im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
      li.querySelector('button').prepend(im);
      window.loadThumb(im, thumbs, () => im.remove());
    });
  }
  // the inline script at the top of index.html already checked the graphics and set html.lite
  if (document.documentElement.classList.contains('lite')) { showFallback(); return; }

  /* ───────── WebGL setup ───────── */
  let renderer;
  try {
    if (!window.THREE) throw new Error('three missing');
    // Dense (Retina) screens already look smooth, so skip the costly edge-smoothing there.
    renderer = new THREE.WebGLRenderer({ canvas, antialias: (devicePixelRatio || 1) < 2, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    showFallback();
    return;
  }
  // Render resolution: full sharpness up to 2x on Retina/phone screens.
  // If the device can't keep up, the loop below steps it down (see "Adaptive quality").
  let dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x050505, 8, 16);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  const R = 3.6;            // reel radius
  const H_BAND = 1.9;       // film height including sprocket edges
  const H_FRAME = 1.24;     // picture height
  const STEP = (Math.PI * 2) / N;
  const ARC = STEP * 0.88;  // picture width as an angle; the rest is the black gap between frames

  const tilt = new THREE.Group();   // overall attitude of the reel
  const spin = new THREE.Group();   // rotates around the reel's own axis
  tilt.add(spin);
  scene.add(tilt);
  const TILT = { x: 0.1, z: -0.09, y: -0.7 };
  tilt.rotation.set(TILT.x, 0, TILT.z);
  tilt.position.y = TILT.y;

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(3, 5, 8);
  scene.add(key);
  const rim = new THREE.PointLight(0xb3122e, 2.2, 14);
  rim.position.set(0, 0.4, -2);
  scene.add(rim);

  // Older Safari lacks canvas roundRect; plain rectangles are fine there.
  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
  }

  /* Film base: black stock with sprocket holes and edge markings, repeated once per frame. */
  function makeBandTexture() {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const g = c.getContext('2d');
    const m = Math.round(S * ((H_BAND - H_FRAME) / 2) / H_BAND); // edge height in px
    g.fillStyle = '#121212';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#0a0a0a';
    g.fillRect(0, m, S, S - m * 2);
    const holes = 5, hw = 34, hh = Math.round(m * 0.4), top = Math.round(m * 0.2);
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < holes; k++) {
      const x = (k + 0.5) * (S / holes) - hw / 2;
      g.beginPath(); g.roundRect(x, top, hw, hh, 6); g.fill();
      g.beginPath(); g.roundRect(x, S - top - hh, hw, hh, 6); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(255, 196, 120, .42)';
    g.font = '600 15px Poppins, sans-serif';
    g.textBaseline = 'middle';
    const ty = S - m + (m - top - hh) / 2 - 2;
    g.fillText('JACKSON LURIA  ▸  500T', 18, ty);
    g.fillText('▸ 24', S - 64, m - (m - top - hh) / 2 + 2);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(N, 1);
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  /* Motion blur: pictures and film edge smear along the direction of spin, scaled by speed.
     Injected into Three's own materials so lighting, fog and colour handling stay the same. */
  const blurFrame = { value: 0 }, blurBand = { value: 0 };
  function addBlur(mat, uniform) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uBlur = uniform;
      sh.fragmentShader = 'uniform float uBlur;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 sampledDiffuseColor;
  if (uBlur < 0.0005) {
    sampledDiffuseColor = texture2D(map, vUv);
  } else {
    sampledDiffuseColor = vec4(0.0);
    for (int k = 0; k < 12; k++) {
      float o = (float(k) / 11.0 - 0.5) * uBlur;
      sampledDiffuseColor += texture2D(map, vUv + vec2(o, 0.0));
    }
    sampledDiffuseColor /= 12.0;
  }
  diffuseColor *= sampledDiffuseColor;
#endif`);
    };
    mat.customProgramCacheKey = () => 'reel-blur';
    return mat;
  }

  const bandTex = makeBandTexture();
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, H_BAND, 160, 1, true, -STEP / 2, Math.PI * 2),
    addBlur(new THREE.MeshStandardMaterial({ map: bandTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.42, metalness: 0.25 }), blurBand)
  );
  spin.add(band);

  /* Film grain: three pre-baked layers cycled while a frame plays (cheap to draw, no blend modes). */
  const FW = 640, FH = Math.round(640 * H_FRAME / (R * ARC));   // logical frame size (layout units)
  // Texture detail: draw the frames at 1.6x on big or dense screens so the front frame isn't upscaled
  // (soft/pixelated); stay at 1x on small, low-power devices.
  const Q = (Math.min(innerWidth, 1800) * Math.min(devicePixelRatio || 1, 2) > 1400 && (navigator.hardwareConcurrency || 4) >= 4) ? 1.6 : 1;
  const TW = Math.round(FW * Q), TH = Math.round(FH * Q);
  const grains = [0, 1, 2].map(() => {
    const c = document.createElement('canvas');
    c.width = TW; c.height = TH;
    const g = c.getContext('2d');
    const d = g.createImageData(TW, TH);
    for (let k = 0; k < d.data.length; k += 4) {
      const v = Math.random() < 0.5 ? 0 : 255;
      d.data[k] = d.data[k + 1] = d.data[k + 2] = v;
      d.data[k + 3] = Math.random() * 30;
    }
    g.putImageData(d, 0, 0);
    return c;
  });

  /* One frame per project. Front faces show the picture; back faces show it mirrored and dim, like light through film. */
  const frames = P.map((p, i) => {
    const c = document.createElement('canvas');
    c.width = TW; c.height = TH;
    c.getContext('2d').setTransform(Q, 0, 0, Q, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const front = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 0.006, R + 0.006, H_FRAME, 40, 1, true, -ARC / 2, ARC),
      addBlur(new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }), blurFrame)
    );
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(R - 0.006, R - 0.006, H_FRAME, 40, 1, true, -ARC / 2, ARC),
      addBlur(new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, color: 0x5a5a5a }), blurFrame)
    );
    front.userData.index = i;
    const lift = new THREE.Group();
    lift.add(front, back);
    const pivot = new THREE.Group();
    pivot.rotation.y = i * STEP;
    pivot.add(lift);
    spin.add(pivot);
    const f = { p, i, c, g: c.getContext('2d'), tex, front, lift, pop: 0, play: 0, dim: 1, img: null, bg: null, fg: null, lastDraw: 0 };
    const thumbs = window.thumbSources ? window.thumbSources(p) : [];
    if (thumbs.length) {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.decoding = 'async';
      im.addEventListener('load', () => { if (im.naturalWidth > 120) { f.img = im; bake(f); draw(f, performance.now() / 1000); } });
      const nearFront = i < 3 || i > P.length - 3;
      if (nearFront) window.loadThumb(im, thumbs);
      else { if ('fetchPriority' in im) im.fetchPriority = 'low'; setTimeout(() => window.loadThumb(im, thumbs), 900 + i * 60); }
    }
    return f;
  });
  const hitTargets = frames.map(f => f.front);

  function fitTitle(g, text, maxW) {
    const words = text.toUpperCase().split(' ');
    for (let size = 58; size >= 22; size -= 2) {
      g.font = `800 ${size}px "Akira Expanded", "Arial Black", sans-serif`;
      if (g.measureText(words.join(' ')).width <= maxW) return { size, lines: [words.join(' ')] };
      if (words.length > 1 && size <= 46) {
        let best = null;
        for (let k = 1; k < words.length; k++) {
          const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
          const w = Math.max(g.measureText(a).width, g.measureText(b).width);
          if (w <= maxW && (!best || w < best.w)) best = { w, lines: [a, b] };
        }
        if (best) return { size, lines: best.lines };
      }
    }
    return { size: 22, lines: [text.toUpperCase()] };
  }

  // Static layers for each frame, rebuilt only when fonts or a poster image arrive.
  function bake(f) {
    const { p, i } = f;
    const W = FW, H = FH;
    f.bg = f.bg || document.createElement('canvas');
    f.fg = f.fg || document.createElement('canvas');
    f.bg.width = f.fg.width = TW;
    f.bg.height = f.fg.height = TH;
    const b = f.bg.getContext('2d');
    b.setTransform(Q, 0, 0, Q, 0, 0);
    if (f.img && p.vertical) {
      // Shorts: blurred fill behind, the 9:16 picture (centre of the thumbnail) standing in the middle
      const iw = f.img.width, ih = f.img.height, s = Math.max(W / iw, H / ih);
      b.filter = `blur(${Math.round(18 * Q)}px) brightness(.55)`;
      b.drawImage(f.img, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
      b.filter = 'none';
      // portrait thumbnails (the Short's own frame) are used whole; landscape ones are cropped to the centre
      const portrait = ih > iw;
      const cw = portrait ? iw : ih * 9 / 16, ch = portrait ? Math.min(ih, iw * 16 / 9) : ih;
      const ph = H * 0.84, pw = ph * 9 / 16;
      b.save();
      b.beginPath(); b.roundRect((W - pw) / 2, (H - ph) / 2, pw, ph, 14); b.clip();
      b.imageSmoothingQuality = 'high';
      b.drawImage(f.img, (iw - cw) / 2, (ih - ch) / 2, cw, ch, (W - pw) / 2, (H - ph) / 2, pw, ph);
      b.restore();
      b.fillStyle = 'rgba(0,0,0,.18)';
      b.fillRect(0, 0, W, H);
    } else if (f.img) {
      b.imageSmoothingQuality = 'high';
      const s = Math.max(W / f.img.width, H / f.img.height);
      const w = f.img.width * s, h = f.img.height * s;
      b.drawImage(f.img, (W - w) / 2, (H - h) / 2, w, h);
      b.fillStyle = 'rgba(0,0,0,.35)';
      b.fillRect(0, 0, W, H);
    } else {
      const gr = b.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, p.tint[0]);
      gr.addColorStop(1, p.tint[1]);
      b.fillStyle = gr;
      b.fillRect(0, 0, W, H);
    }
    const g = f.fg.getContext('2d');
    g.setTransform(Q, 0, 0, Q, 0, 0);
    g.clearRect(0, 0, W, H);
    // vignette for legibility
    const vg = g.createLinearGradient(0, H * 0.35, 0, H);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.font = '500 17px Poppins, sans-serif';
    g.fillText(pad2(p._i + 1), 28, 42);
    g.textAlign = 'right';
    if (p.stat) {
      g.font = '600 15px Poppins, sans-serif';
      g.fillStyle = '#fff';
      g.fillText(p.stat.toUpperCase(), W - 28, 42);
      const tw = g.measureText(p.stat.toUpperCase()).width;
      g.fillStyle = '#e0234a';
      g.beginPath(); g.arc(W - 28 - tw - 12, 37, 4, 0, Math.PI * 2); g.fill();
      g.font = '500 17px Poppins, sans-serif';
      g.fillStyle = 'rgba(255,255,255,.6)';
    } else if (p.length) g.fillText(p.length, W - 28, 42);
    g.textAlign = 'left';
    const fit = fitTitle(g, p.title, W - 56);
    g.font = `800 ${fit.size}px "Akira Expanded", "Arial Black", sans-serif`;
    g.fillStyle = '#fff';
    const lh = fit.size * 0.98;
    const base = H - 74;
    fit.lines.forEach((ln, k) => g.fillText(ln, 26, base - (fit.lines.length - 1 - k) * lh));
    g.font = 'italic 400 27px "Apple Garamond", Garamond, serif';
    g.fillStyle = 'rgba(255,255,255,.78)';
    g.fillText(meta(p, ['client', 'kind', 'year']), 28, H - 34);
  }

  // Composite one frame of "footage": background, drifting light leak, grain, then text on top.
  let grainTick = 0;
  let dirty = true;   // the scene only re-renders when something on it actually changed
  function draw(f, t) {
    if (!f.bg) bake(f);
    const { g, i } = f;
    const W = FW, H = FH, ph = f.play;
    g.drawImage(f.bg, 0, 0, W, H);
    if (!f.img) {
      const lx = W * (0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.7 + i * 1.7)));
      const ly = H * (0.45 + 0.2 * Math.cos(t * 0.5 + i));
      const rg = g.createRadialGradient(lx, ly, 0, lx, ly, W * 0.55);
      rg.addColorStop(0, `rgba(255, 205, 185, ${0.08 + 0.2 * ph})`);
      rg.addColorStop(1, 'rgba(255, 205, 185, 0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, W, H);
    }
    g.globalAlpha = 0.55 + 0.45 * ph;
    g.drawImage(grains[ph > 0.02 ? (grainTick++ % 3) : 0], 0, 0, W, H);
    g.globalAlpha = 1;
    g.drawImage(f.fg, 0, 0, W, H);
    if (ph > 0.01) {
      const prog = (t * 0.07 + i * 0.137) % 1;
      g.fillStyle = `rgba(255,255,255,${0.18 * ph})`;
      g.fillRect(28, H - 16, W - 56, 2);
      g.fillStyle = `rgba(179,18,46,${ph})`;
      g.fillRect(28, H - 16, (W - 56) * prog, 2);
    }
    f.lastDraw = t;
    f.tex.needsUpdate = true;
    dirty = true;
  }

  frames.forEach(f => draw(f, 0));
  if (document.fonts && document.fonts.load) {
    Promise.all([
      '800 40px "Akira Expanded"', 'italic 400 24px "Apple Garamond"', '500 17px Poppins', '600 15px Poppins'
    ].map(s => document.fonts.load(s))).then(() => {
      frames.forEach(f => { bake(f); draw(f, 0); });
      const nt = makeBandTexture();
      band.material.map = nt; band.material.needsUpdate = true; bandTex.dispose();
    }).catch(() => {});
  }

  /* ───────── Hover clips (desktop only) ─────────
     Rest the pointer on the front frame and its real video plays on it: a muted YouTube loop
     (ytloop.js) warped onto the frame's four on-screen corners, so it sits exactly on the film. */
  const canHoverClip = matchMedia('(hover: hover) and (pointer: fine)').matches && !!window.YTLoop;
  const clipLayer = canHoverClip ? document.createElement('div') : null;
  if (clipLayer) { clipLayer.className = 'reel-clips'; clipLayer.setAttribute('aria-hidden', 'true'); canvas.after(clipLayer); }
  let clip = null, clipFor = -1, dwellFor = -1, dwellSince = 0;
  const CLIP_DWELL = 450;
  const corner = new THREE.Vector3();
  function stopClip() {
    if (!clip) return;
    const c = clip;
    clip = null; clipFor = -1;
    c.el.classList.remove('live');
    setTimeout(() => c.destroy(), 400);
  }
  function startClip(i) {
    const p = P[i];
    clip = window.YTLoop.create(p.youtube);
    clipFor = i;
    // Shorts play in the same 9:16 "phone" the frame draws; wide videos cover the whole picture
    const fy = p.vertical ? 0.84 : 1;
    const ph = FH * fy, pw = p.vertical ? ph * 9 / 16 : FW;
    clip.w = pw; clip.h = ph;
    clip.fx = pw / FW; clip.fy = fy;
    clip.el.style.width = pw + 'px';
    clip.el.style.height = ph + 'px';
    clip.el.classList.toggle('vertical', !!p.vertical);
    const f = clip.el.querySelector('iframe');
    const ih = ph * 1.08, iw = p.vertical ? pw * 1.08 : ih * 16 / 9;   // a touch of zoom crops YouTube's edges
    f.style.width = iw + 'px'; f.style.height = (p.vertical ? ih : ih) + 'px';
    clipLayer.append(clip.el);
  }
  // CSS matrix3d that maps a w×h box onto four screen points (top-left, top-right, bottom-right, bottom-left)
  function quadMatrix(w, h, q) {
    const src = [[0, 0], [w, 0], [w, h], [0, h]];
    const A = [], b = [];
    for (let k = 0; k < 4; k++) {
      const [x, y] = src[k], [X, Y] = q[k];
      A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y);
    }
    for (let c = 0; c < 8; c++) {          // Gaussian elimination with partial pivoting
      let m = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r;
      [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const k = A[r][c] / A[c][c];
        for (let j = c; j < 8; j++) A[r][j] -= k * A[c][j];
        b[r] -= k * b[c];
      }
    }
    const v = b.map((x, k) => x / A[k][k]);
    return [v[0], v[3], 0, v[6], v[1], v[4], 0, v[7], 0, 0, 1, 0, v[2], v[5], 0, 1];
  }
  function placeClip() {
    const f = frames[clipFor];
    const a = ARC / 2 * clip.fx, y = H_FRAME / 2 * clip.fy, r = R + 0.01;
    const q = [[-a, y], [a, y], [a, -y], [-a, -y]].map(([th, yy]) => {
      corner.set(r * Math.sin(th), yy, r * Math.cos(th));
      f.front.localToWorld(corner);
      corner.project(camera);
      return [(corner.x + 1) / 2 * W, (1 - corner.y) / 2 * H];
    });
    clip.el.style.transform = `matrix3d(${quadMatrix(clip.w, clip.h, q).map(n => +n.toFixed(6)).join(',')})`;
  }

  /* ───────── Sizing ───────── */
  let W = 0, H = 0, radiusPx = 400;
  function resize() {
    dirty = true;
    W = hero.clientWidth; H = hero.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const want = R * (camera.aspect < 1 ? 0.5 : 1.08);   // desktop: a touch smaller so it clears the labels below
    const dist = Math.max(8.6, want / (half * camera.aspect) + R);
    camera.position.set(0, 0.7, dist);
    camera.lookAt(0, camera.aspect < 1 ? -0.05 : -0.22, 0);   // desktop: sit the reel a little higher, leaving room above the labels
    camera.updateProjectionMatrix();
    scene.fog.near = dist - R * 0.3;
    scene.fog.far = dist + R * 1.7;
    // How many screen pixels the reel's radius covers, so a drag moves the film about as far as your finger.
    tilt.updateMatrixWorld(true);
    const c0 = new THREE.Vector3(0, 0, 0).applyMatrix4(tilt.matrixWorld).project(camera);
    const c1 = new THREE.Vector3(R, 0, 0).applyMatrix4(tilt.matrixWorld).project(camera);
    radiusPx = Math.max(120, Math.abs(c1.x - c0.x) * W / 2 / tilt.scale.x);
  }
  resize();
  addEventListener('resize', resize);

  /* ───────── Interaction ───────── */
  let angle = 0, target = 0, vel = 0;
  let wheeling = false, wheelTimer = 0;
  let dragging = false, engaged = false, isTouch = false, startX = 0, lastX = 0, moved = 0, lastMoveT = 0, pressed = -1;
  const MAX_VEL = 0.055;    // caps how far a flick can throw the reel (about two frames), per 60fps frame
  const DRAG_GAIN = 1.1;    // 1 = film moves exactly with the finger; higher turns a little further
  let dragAngle = 0, carry = 0; // pointer events arrive unevenly, so the reel eases toward dragAngle each frame
  const TOUCH_SLOP = 10;    // px a finger must move sideways before the reel starts turning
  let hovered = -1, pointerIn = false, lastInteract = performance.now();
  const mouse = new THREE.Vector2();
  const ray = new THREE.Raycaster();

  if (!reduce) { angle = target + 2.6; tilt.scale.setScalar(0.84); tilt.rotation.x = 0.55; }

  const hintPos = new THREE.Vector3();
  const snap = a => Math.round(a / STEP) * STEP;
  const frontIndex = () => mod(Math.round(-angle / STEP), N);
  function goTo(i, thenOpen) {
    let d = mod(-i * STEP - angle + Math.PI, Math.PI * 2) - Math.PI;
    target = angle + d;
    vel = 0;
    lastInteract = performance.now();
    if (thenOpen) setTimeout(() => openProject(i), reduce || Math.abs(d) < 0.01 ? 0 : 560);
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (e.pointerType === 'mouse') dismissHint();   // on touch, wait to see if it's a drag/tap or a page scroll
    // remember which frame is under the finger/pointer as the press starts. Touch has no hover beforehand,
    // so find the frame right here rather than relying on the last hover.
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    camera.updateMatrixWorld();
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(hitTargets, false)[0];
    pressed = hit ? hit.object.userData.index : -1;
    dragging = true; moved = 0; vel = 0; carry = 0;
    dragAngle = angle;
    isTouch = e.pointerType !== 'mouse';
    engaged = !isTouch;
    startX = lastX = e.clientX; lastMoveT = performance.now();
    canvas.setPointerCapture(e.pointerId);
    lastInteract = performance.now();
  });
  canvas.addEventListener('pointermove', e => {
    pointerIn = true;
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (!dragging) return;
    if (!engaged) {
      // On touch, ignore small sideways wobble so scrolling the page doesn't turn the reel.
      moved = Math.abs(e.clientX - startX);
      if (moved < TOUCH_SLOP) return;
      engaged = true;
      dismissHint();
      lastX = e.clientX;
    }
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    moved += Math.abs(dx);
    const d = dx / radiusPx * DRAG_GAIN;
    dragAngle += d;
    const now = performance.now();
    const per60 = d / (Math.max(4, now - lastMoveT) / 16.667); // speed as if sampled at 60fps
    vel = Math.max(-MAX_VEL, Math.min(MAX_VEL, vel * 0.5 + per60 * 0.5));
    lastMoveT = now;
    lastInteract = now;
  });
  const endDrag = e => {
    if (!dragging) return;
    dragging = false;
    carry = dragAngle - angle;   // finish the bit of drag the eased reel hadn't caught up to yet
    // pointercancel means the browser took over (usually a vertical page scroll): stop where we are.
    if (e.type === 'pointercancel' || performance.now() - lastMoveT > 90) vel = 0;
    if (moved < 6 && e.type === 'pointerup' && pressed >= 0) { dismissHint(); vel = 0; goTo(pressed, true); return; }
    if (Math.abs(vel) < 0.002) { vel = 0; target = snap(angle + carry); }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => { pointerIn = false; });
  // Two-finger sideways swipe on a trackpad (or shift + mouse wheel) spins the reel like a drag.
  // Mostly-vertical gestures are left alone so the page still scrolls normally.
  canvas.addEventListener('wheel', e => {
    let dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
    if (!dx || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
    e.preventDefault();                       // also stops the browser's swipe-to-go-back
    if (e.deltaMode === 1) dx *= 16; else if (e.deltaMode === 2) dx *= innerWidth;
    dismissHint();
    if (!wheeling) { wheeling = true; dragAngle = angle; vel = 0; carry = 0; }
    dragAngle -= dx / radiusPx * DRAG_GAIN;
    lastInteract = performance.now();
    clearTimeout(wheelTimer);
    // the OS keeps sending momentum events after the fingers lift, so wait for them to stop, then settle on a frame
    wheelTimer = setTimeout(() => {
      wheeling = false;
      carry = dragAngle - angle;
      target = snap(angle + carry);
    }, 140);
  }, { passive: false });
  canvas.addEventListener('keydown', e => {
    if (e.key.startsWith('Arrow') || e.key === 'Enter' || e.key === ' ') dismissHint();
    if (e.key === 'ArrowRight') { e.preventDefault(); vel = 0; target = snap(target) - STEP; lastInteract = performance.now(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); vel = 0; target = snap(target) + STEP; lastInteract = performance.now(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProject(frontIndex()); }
  });

  /* ───────── Loop ───────── */
  const lerp = (a, b, k) => a + (b - a) * k;
  const glowBoost = hero.querySelector('.hero-glow-boost');
  let running = true, raf = 0, prevRot = angle, boost = 0, lastBoost = -1, lastT = 0, blurSm = 0;
  let lastRot = NaN, lastScale = NaN, lastTiltX = NaN, mouseMoved = true;
  canvas.addEventListener('pointermove', () => { mouseMoved = true; }, { passive: true });
  addEventListener('scroll', () => { mouseMoved = true; }, { passive: true });   // the page moved under a still pointer
  // Adaptive quality: if rendering keeps running slow (under ~38fps), lower the resolution a step at a time.
  const DPR_STEPS = [2, 1.75, 1.5, 1.25, 1, 0.85, 0.75];
  let slowSum = 0, slowN = 0, startedAt = performance.now(), lastTick = 0, renderedLastTick = false;
  // gap = time since the previous animation tick; only counted when that tick also rendered, because the
  // reel renders on demand and a pause between renders is idle time, not slowness.
  function checkSpeed(nowMs, gap) {
    if (!gap || gap > 250 || nowMs - startedAt < 3000) return;   // ignore start-up and tab-switch pauses
    slowSum += gap; slowN++;
    if (slowN < 40) return;
    const avg = slowSum / slowN;
    slowSum = 0; slowN = 0;
    if (avg > 26) {
      const next = DPR_STEPS.find(d => d < dpr - 0.01);
      if (next) { dpr = next; renderer.setPixelRatio(dpr); resize(); }
      else if (avg > 50 && !params.has('full')) goLite();   // under ~20fps even at the lowest quality
    }
  }

  let lastFloat = 0, lastFloatY = 0;
  // Phones/tablets: the same float done by CSS on the canvas, so the GPU doesn't redraw the reel 30x a second.
  const cssFloat = !canHoverClip;
  if (cssFloat) canvas.classList.add('reel-float');
  const footageStep = cssFloat ? 1 / 12 : 1 / 24;
  let lastPageScroll = 0;
  addEventListener('scroll', () => { lastPageScroll = performance.now(); }, { passive: true });
  function frame(nowMs) {
    raf = requestAnimationFrame(frame);
    const tickGap = lastTick ? nowMs - lastTick : 0;
    lastTick = nowMs;
    const t = nowMs / 1000;
    // Time-based easing so motion feels the same on 60Hz and 120Hz screens.
    const dt = lastT ? Math.min(0.05, (nowMs - lastT) / 1000) : 1 / 60;
    lastT = nowMs;
    const f60 = dt * 60;
    const ease = k => (reduce ? 1 : 1 - Math.pow(1 - k, f60));

    // spin: drag → inertia → settle on a frame
    if (dragging || wheeling) {
      angle = lerp(angle, dragAngle, ease(0.38));
    } else {
      if (carry) { const c = carry * ease(0.38); angle += c; carry = Math.abs(carry - c) < 1e-5 ? 0 : carry - c; }
      if (Math.abs(vel) > 0.0015) {
        angle += vel * f60;
        vel *= Math.pow(0.92, f60);
        if (Math.abs(vel) <= 0.0015) { vel = 0; target = snap(angle + carry); }
      } else if (!carry) {
        angle = lerp(angle, target, ease(0.075));
        if (Math.abs(target - angle) < 1e-5) angle = target;   // land exactly, so a resting reel stops re-rendering
      }
    }
    // autoplay: advance one frame every few seconds when nobody is touching it
    if (!reduce && !dragging && !wheeling && !lbOpen && hovered < 0 && vel === 0 &&
        Math.abs(target - angle) < 0.003 && nowMs - lastInteract > 4200 && nowMs - lastPageScroll > 1200) {   // not mid-scroll
      target -= STEP;
      lastInteract = nowMs;
    }
    // "spin me" hint: pops up from inside the ring and the reel gives a little wiggle
    if ((hintState === 'waiting' || hintState === 'resting') && nowMs >= hintNextAt && !lbOpen) showHint(nowMs);
    else if (hintState === 'shown' && nowMs >= hintNextAt) restHint(nowMs);
    const wt = nowMs - wiggleStart;
    const nudge = wiggleStart && !reduce && wt < 1800 ? Math.sin(wt / 1000 * 10) * 0.075 * Math.exp(-wt / 520) : 0;
    spin.rotation.y = angle + nudge;
    if (hintState === 'shown' || nowMs - hintGoneAt < 900) {
      tilt.updateMatrixWorld(true);
      hintPos.set(0, 0.28, 0);
      spin.localToWorld(hintPos);
      hintPos.project(camera);
      hint.style.transform = `translate3d(${((hintPos.x + 1) / 2 * W).toFixed(1)}px, ${((1 - hintPos.y) / 2 * H).toFixed(1)}px, 0)`;
    }

    // intro settle (snaps once close, so a settled reel stops changing)
    const sc = lerp(tilt.scale.x, 1, ease(0.045));
    tilt.scale.setScalar(Math.abs(sc - 1) < 1e-4 ? 1 : sc);
    const rx = lerp(tilt.rotation.x, TILT.x, ease(0.045));
    tilt.rotation.x = Math.abs(rx - TILT.x) < 1e-5 ? TILT.x : rx;

    // levitation: a slow float and sway. Stepped ~30 times a second so a resting reel stays cheap to draw.
    if (!reduce && !cssFloat && nowMs - lastFloat >= 33) {
      lastFloat = nowMs;
      tilt.position.y = TILT.y + Math.sin(t * 1.15) * 0.07;
      tilt.rotation.z = TILT.z + Math.sin(t * 0.7 + 1) * 0.014;
    }

    // has the reel itself moved since the last render?
    const rotNow = spin.rotation.y;
    const reelMoved = rotNow !== lastRot || tilt.scale.x !== lastScale || tilt.rotation.x !== lastTiltX || tilt.position.y !== lastFloatY;
    if (reelMoved) { dirty = true; lastRot = rotNow; lastScale = tilt.scale.x; lastTiltX = tilt.rotation.x; lastFloatY = tilt.position.y; }

    // hover (only re-checked when the pointer or the reel moved)
    if (!pointerIn || dragging || lbOpen) hovered = -1;
    else if (mouseMoved || reelMoved) {
      mouseMoved = false;
      hovered = -1;
      camera.updateMatrixWorld();
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(hitTargets, false)[0];
      if (hit) hovered = hit.object.userData.index;
    }
    const wantCursor = dragging ? 'drag' : hovered >= 0 ? 'play' : 'drag';
    const wantLabel = dragging ? 'Drag' : hovered >= 0 ? 'Play' : 'Drag';
    if (canvas.dataset.cursor !== wantCursor) canvas.dataset.cursor = wantCursor;
    if (canvas.dataset.label !== wantLabel) canvas.dataset.label = wantLabel;

    const fi = frontIndex();
    setNow(fi);
    const settled = Math.abs(target - angle) < 0.02 && !dragging && !wheeling && vel === 0;
    if (clipLayer) {
      const want = hovered >= 0 && hovered === fi && settled && !lbOpen && P[hovered].youtube ? hovered : -1;
      if (want !== dwellFor) { dwellFor = want; dwellSince = nowMs; }
      if (clip && want !== clipFor) stopClip();
      if (want >= 0 && !clip && nowMs - dwellSince > CLIP_DWELL) startClip(want);
      if (clip && (dirty || !clip.placed)) { placeClip(); clip.placed = true; }
    }

    const near = (v, goal, eps) => (Math.abs(v - goal) < eps ? goal : v);
    for (const f of frames) {
      const isHover = f.i === hovered;
      const pop = near(lerp(f.pop, isHover ? 1 : 0, ease(0.12)), isHover ? 1 : 0, 1e-3);
      const dimGoal = hovered >= 0 && !isHover ? 0.5 : 1;
      const dim = near(lerp(f.dim, dimGoal, ease(0.1)), dimGoal, 1e-3);
      if (pop !== f.pop || dim !== f.dim) dirty = true;
      f.pop = pop; f.dim = dim;
      f.lift.position.z = f.pop * 0.2;
      f.lift.scale.setScalar(1 + f.pop * 0.035);
      f.front.material.color.setScalar(f.dim);
      const wantPlay = isHover || (hovered < 0 && settled && f.i === fi) ? 1 : 0;
      f.play = lerp(f.play, wantPlay, ease(0.08));
      // the "footage" on a frame updates at 24fps, like film, while the reel itself moves at full frame rate
      // phones: 12fps, and paused while the page is scrolling so scrolling stays smooth
      if (f.play > 0.01 && t - f.lastDraw >= footageStep && nowMs - lastPageScroll > 220) draw(f, t);
      else if (f.play <= 0.01 && f.play > 0.0005) { f.play = 0; draw(f, t); }
    }

    // angular speed of what's on screen (rad/s), including the hint wiggle
    const rot = spin.rotation.y;
    const omega = Math.abs(rot - prevRot) / dt;
    prevRot = rot;

    // motion blur like a film camera's 180° shutter at 24fps (1/48s of motion); slow drifts stay sharp
    // capped low: a strong smear wipes out the pictures and sprocket holes and reads as a glitch
    blurSm = lerp(blurSm, reduce ? 0 : Math.min(0.035, Math.max(0, omega - 0.8) / 64), ease(0.35));
    if (blurSm < 1e-5) blurSm = 0;
    if (blurSm !== blurFrame.value * ARC) dirty = true;
    blurFrame.value = blurSm / ARC;
    blurBand.value = blurSm / (Math.PI * 2) * N;

    // glow reacts to spin speed and hover (opacity only, so the browser never repaints the blur)
    boost = lerp(boost, Math.min(1, omega * 0.35 + (hovered >= 0 ? 0.35 : 0)), ease(0.08));
    if (glowBoost && Math.abs(boost - lastBoost) > 0.01) { glowBoost.style.opacity = boost.toFixed(3); lastBoost = boost; }

    if (dirty) {
      dirty = false;
      renderer.render(scene, camera);
      if (renderedLastTick) checkSpeed(nowMs, tickGap);
      renderedLastTick = true;
    } else renderedLastTick = false;   // idle ticks don't count toward the speed check
  }

  // Give up on the 3D reel for good and switch to the light version.
  function goLite() {
    setRunning(false);
    if (typeof stopClip === 'function') stopClip();
    if (clipLayer) clipLayer.remove();
    renderer.dispose();
    showFallback();
  }

  function setRunning(on) {
    if (on === running) return;
    running = on;
    if (!on && typeof stopClip === 'function') stopClip();
    lastT = 0;
    dirty = true;
    if (on) raf = requestAnimationFrame(frame);
    else cancelAnimationFrame(raf);
  }
  // The reel pauses while offscreen, while the tab is hidden, and while a project is open on top of it.
  var syncRunning = () => setRunning(!lite && onScreen && !document.hidden && !lbOpen);
  raf = requestAnimationFrame(frame);
  let onScreen = true;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; syncRunning(); }).observe(hero);

  // As the hero scrolls out of view, report how far (0..1) so CSS can drift and fade its contents.
  let outRaf = 0;
  function onScroll() {
    outRaf = 0;
    const h = hero.offsetHeight || innerHeight;
    const p = Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / h));
    hero.style.setProperty('--out', p.toFixed(3));
    if (p > 0.04) dismissHint();   // once they've scrolled on, the hint has done its job
  }
  addEventListener('scroll', () => { if (!outRaf) outRaf = requestAnimationFrame(onScroll); }, { passive: true });
  onScroll();
  document.addEventListener('visibilitychange', syncRunning);
})();
