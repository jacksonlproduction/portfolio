// "What I shoot on": the LUMIX S9 body floats in the About section and, as you scroll, the Sigma
// 28-45mm slides in, lines up with the mount and twists on. Drag (or swipe sideways) to spin it.
// Everything loads only when the section is close to the screen, and the scene only redraws while
// something is actually moving (scroll, pointer, a spin that's still coasting).
(() => {
  const stage = document.getElementById('kit');
  if (!stage || !window.THREE || !window.buildSigmaLens || document.documentElement.classList.contains('lite')) return;
  const canvas = stage.querySelector('.kit-canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(hover: none), (pointer: coarse)').matches;
  const hint = stage.querySelector('.kit-hint');
  if (hint && coarse) hint.textContent = 'Swipe to spin';

  const loadScript = src => new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = fail;
    document.head.append(s);
  });

  let started = false;
  new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting || started) return;
    started = true; io.disconnect();
    loadScript(stage.dataset.loader).then(init).catch(() => stage.classList.add('kit-failed'));
  }, { rootMargin: '600px 0px' }).observe(stage);

  // A small photo studio for reflections: a dark room with a big overhead softbox, a cool strip on
  // the left, a warm strip behind on the right and a faint bounce from the floor. These are what
  // show up as long highlights on the barrel, the chrome mount and the front glass.
  function studio(T) {
    const s = new T.Scene();
    const room = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x050505, side: T.BackSide }));
    room.scale.set(24, 14, 24); room.position.y = 3; s.add(room);
    const panel = (w, h, color, power, x, y, z) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    panel(7, 4, 0xffffff, 4, 0.5, 8, 2.5);      // overhead softbox
    panel(1.1, 9, 0xd9e4ff, 4, -8, 1, 0.5);      // cool strip, left
    panel(1.1, 9, 0xffcfa8, 4.5, 7.5, 1.5, -4);  // warm strip, back right
    panel(3, 3, 0xffffff, 1.6, 6, 2.5, 6);       // small key reflector, front right
    panel(12, 2, 0xffffff, 0.35, 0, -5, 4);      // floor bounce
    return s;
  }


  // The generated body gets three real details it was missing: the actual back (Panasonic's rear
  // photo with the screen folded shut, on a slab with rounded edges), a proper accessory shoe on top
  // and a tripod socket underneath. Sizes are in the body's units (about 0.0151 per mm).
  function dress(T, parent, renderer) {
    const black = new T.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.55, metalness: 0.1 });
    const metal = new T.MeshStandardMaterial({ color: 0xa6a6a6, roughness: 0.28, metalness: 1 });
    const gunmetal = new T.MeshStandardMaterial({ color: 0x3c3c3e, roughness: 0.32, metalness: 1, envMapIntensity: 0.8 });
    const pad = new T.MeshStandardMaterial({ color: 0x080808, roughness: 0.8, metalness: 0, envMapIntensity: 0.5 });
    const shadowy = o => { o.castShadow = o.receiveShadow = true; return o; };

    // back: rounded slab, photo on its outer face
    const W = 1.74, H = W / 1.789, R = 0.05, B = 0.012, cy = -0.515 + B + H / 2;
    const sh = new T.Shape(), x0 = -W / 2, y0 = -H / 2;
    sh.moveTo(x0 + R, y0); sh.lineTo(-x0 - R, y0); sh.quadraticCurveTo(-x0, y0, -x0, y0 + R);
    sh.lineTo(-x0, -y0 - R); sh.quadraticCurveTo(-x0, -y0, -x0 - R, -y0); sh.lineTo(x0 + R, -y0);
    sh.quadraticCurveTo(x0, -y0, x0, -y0 - R); sh.lineTo(x0, y0 + R); sh.quadraticCurveTo(x0, y0, x0 + R, y0);
    const slab = new T.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: 3, curveSegments: 10 });
    const load = url => {
      const tx = new T.TextureLoader().load(url, () => kickRender());
      tx.repeat.set(-1 / W, 1 / H); tx.offset.set(0.5, 0.5);   // seen from behind, so mirror across
      tx.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tx;
    };
    const map = load(stage.dataset.back); map.encoding = T.sRGBEncoding;
    const face = new T.MeshStandardMaterial({ map, roughnessMap: load(stage.dataset.backRough), roughness: 1, metalness: 0.15, envMapIntensity: 1.3 });
    const back = shadowy(new T.Mesh(slab, [face, black]));
    back.position.set(0, cy, -0.282 + B);
    parent.add(back);

    // accessory shoe: raised base, satin metal plate, two folded rails and a stop at the front
    const shoe = new T.Group();
    shoe.position.set(0.22, 0, -0.1);
    const box = (w, h, d, m, x, y, z) => { const b = shadowy(new T.Mesh(new T.BoxGeometry(w, h, d), m)); b.position.set(x, y, z); shoe.add(b); };
    box(0.33, 0.026, 0.29, pad, 0, 0.508, 0);
    box(0.29, 0.008, 0.27, gunmetal, 0, 0.526, 0);
    for (const s of [-1, 1]) {
      box(0.012, 0.032, 0.27, gunmetal, s * 0.139, 0.542, 0);
      box(0.05, 0.007, 0.27, gunmetal, s * 0.118, 0.5575, 0);
    }
    box(0.29, 0.026, 0.014, gunmetal, 0, 0.539, 0.128);
    parent.add(shoe);

    // tripod socket, under the lens axis: metal collar, dark threaded hole
    const tri = new T.Group();
    tri.position.set(0.237, -0.52, -0.04);
    const cyl = (r, h, m, y) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, h, 48), m); c.position.y = y; tri.add(c); };
    cyl(0.07, 0.006, metal, -0.003);
    cyl(0.046, 0.004, new T.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.4, metalness: 1 }), -0.0065);
    cyl(0.036, 0.002, new T.MeshBasicMaterial({ color: 0x020202 }), -0.0085);
    for (let i = 0; i < 4; i++) {   // thread rings catching light just inside the hole
      const ring = new T.Mesh(new T.TorusGeometry(0.036 - i * 0.004, 0.0012, 6, 48), metal);
      ring.rotation.x = Math.PI / 2; ring.position.y = -0.0088 + i * 0.0004; tri.add(ring);
    }
    if (!stage.dataset.cage) parent.add(tri);   // with the cage on, its base plate covers the socket
  }

  // SmallRig 4515 cage (generated with Higgsfield from SmallRig's product photos). The generated mesh
  // comes out facing backwards and in arbitrary proportions, so turn it round and stretch it to the
  // real cage's 137 x 92.5 x 49.5 mm, in the body's units, wrapped around this body.
  // The generated cage bakes in lumpy normals and garbled pseudo-text into its maps.
  // Throw the maps away and give it one clean anodised-black finish (the real 4515 is
  // all black), and rebuild smooth vertex normals so the faces read as machined metal.
  function cleanCage(T, mesh) {
    const geo = mesh.geometry;
    geo.deleteAttribute('normal');
    geo.computeVertexNormals();
    mesh.material = new T.MeshPhysicalMaterial({
      color: 0x0d0d0f, metalness: 0.35, roughness: 0.42,
      clearcoat: 0.3, clearcoatRoughness: 0.32, envMapIntensity: 1.0,
      side: mesh.material.side,
    });
  }

  function fitCage(T, model, parent) {
    model.rotation.y = Math.PI;
    const wrap = new T.Group(); wrap.add(model);
    let b = new T.Box3().setFromObject(wrap);
    model.position.sub(b.getCenter(new T.Vector3()));
    const size = b.getSize(new T.Vector3());
    const W = 1.93, H = 1.27, D = 0.6;          // 137 x 92.5 x 49.5 mm at this body's scale
    wrap.scale.set(W / size.x, H / size.y, D / size.z);
    wrap.position.set(0, -0.6 + H / 2, 0.02);   // base plate just under the body, a touch forward for the grip
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      cleanCage(T, o);
    });
    parent.add(wrap);
    return wrap;
  }
  let kickRender = () => {};

  function init() {
    const T = window.THREE, K = window.GLTFKit;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: coarse ? 'low-power' : 'high-performance' });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio(T), 0.02).texture;
    pmrem.dispose();

    // lights: warm key from above-front-right (casts the soft shadows), cool rim from behind-left,
    // a crimson kicker from behind-right that edges the camera in the site's red
    const key = new T.DirectionalLight(0xfff3e8, 2.4);
    key.position.set(2.6, 4.2, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 0.5, far: 14 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
    scene.add(key);
    const rim = new T.DirectionalLight(0xa9c2ff, 2.2); rim.position.set(-4.5, 2, -3.5); scene.add(rim);
    const kicker = new T.DirectionalLight(0xff2b4b, 0.7); kicker.position.set(3.5, 0.4, -5); scene.add(kicker);
    scene.add(new T.HemisphereLight(0xfff4ea, 0x0a0a0a, 0.18));
    const camera = new T.PerspectiveCamera(24, 1, 0.1, 100);

    const rig = new T.Group();          // turns as a whole: scroll pose + pointer tilt + drag spin
    scene.add(rig);
    const inner = new T.Group();        // shifted so the assembled camera spins around its own middle
    rig.add(inner);
    const lensPivot = new T.Group();    // sits on the mount axis; the lens slides and twists inside it
    inner.add(lensPivot);
    let tip = null, M = null, radius = 1.6, baseDist = 6, camDist = 0;

    const loader = new K.GLTFLoader();
    loader.setMeshoptDecoder(K.MeshoptDecoder);
    const get = url => new Promise((ok, fail) => loader.load(url, g => ok(g.scene), undefined, fail));

    // Callouts: each note is pinned to a point on its part (worked out from the part's box once
    // the lens is home), projected to the screen every frame, with a leader line out to its card.
    // A note fades when its part turns away from you, so cards never point at hidden things.
    const notes = (() => {
      const els = [...stage.querySelectorAll('.kit-note')];
      const svg = stage.querySelector('.kit-leads');
      if (!els.length || !svg) return { setup() {}, place() {} };
      const NS = 'http://www.w3.org/2000/svg';
      const items = els.map(el => {
        const line = document.createElementNS(NS, 'polyline');
        svg.appendChild(line);
        const n = el.dataset.n.split(',').map(Number);
        return { el, pin: el.querySelector('.kit-pin'), card: el.querySelector('.kit-card'), line,
          part: el.dataset.part, at: null, n: new T.Vector3(...n).normalize(), shown: -1 };
      });
      items.forEach(it => it.card.addEventListener('click', () => {
        const open = !it.el.classList.contains('open');
        items.forEach(o => { o.el.classList.remove('open'); o.card.setAttribute('aria-expanded', 'false'); });
        if (open) { it.el.classList.add('open'); it.card.setAttribute('aria-expanded', 'true'); }
        kickRender();
      }));
      // taps on a card shouldn't start a spin
      items.forEach(it => it.card.addEventListener('pointerdown', e => e.stopPropagation()));
      const box = o => { inner.updateMatrixWorld(true); const b = new T.Box3(); o.traverse(m => { if (m.isMesh) b.expandByObject(m); }); return b; };
      const toInner = (b) => { const m = new T.Matrix4().copy(inner.matrixWorld).invert(); return b.clone().applyMatrix4(m); };
      const v = new T.Vector3(), w = new T.Vector3(), cam = new T.Vector3(), c0 = new T.Vector3();
      return {
        setup(body, cage, lens) {
          const bb = toInner(box(body)), cb = cage ? toInner(box(cage)) : bb;
          const r = 0.42 * Math.max(0.1, bb.max.y - bb.min.y);        // lens barrel radius, roughly
          items.forEach(it => {
            it.at = new T.Vector3();
            if (it.part === 'lens') it.at.set(M.mount[0], M.mount[1] + r, M.mount[2] + M.lensLength * 0.55);
            if (it.part === 'body') it.at.set(bb.min.x + (bb.max.x - bb.min.x) * 0.28, bb.min.y + (bb.max.y - bb.min.y) * 0.72, bb.max.z);
            if (it.part === 'cage') it.at.set(cb.min.x + (cb.max.x - cb.min.x) * 0.66, cb.max.y - 0.02, (cb.min.z + cb.max.z) * 0.5);
          });
        },
        place(show) {
          const W = stage.clientWidth, H = stage.clientHeight;
          if (svg.getAttribute('viewBox') !== `0 0 ${W} ${H}`) svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
          inner.updateMatrixWorld(true);
          camera.getWorldPosition(cam);
          c0.setFromMatrixPosition(inner.matrixWorld).project(camera);
          const cx = (c0.x + 1) / 2 * W, cy = (1 - c0.y) / 2 * H;
          const narrow = W < 640, pad = narrow ? 12 : 22, gap = narrow ? 7 : 10;
          const cols = { l: [], r: [] };
          items.forEach(it => {
            if (!it.at) return;
            v.copy(it.at).applyMatrix4(inner.matrixWorld);
            w.copy(it.n).transformDirection(inner.matrixWorld);
            const facing = w.dot(cam.clone().sub(v).normalize());
            it.a = show ? Math.max(0, Math.min(1, (facing - 0.08) * 4)) : 0;
            v.project(camera);
            it.x = (v.x + 1) / 2 * W; it.y = (1 - v.y) / 2 * H;
            it.cw = it.card.offsetWidth; it.ch = it.card.offsetHeight;
            if (it.a > 0.02) cols[it.x < cx ? 'l' : 'r'].push(it);
            it.pin.style.transform = `translate(${it.x}px, ${it.y}px)`;
            if (Math.abs(it.a - it.shown) > 0.01) {
              it.shown = it.a;
              it.el.style.opacity = it.a; it.line.style.opacity = it.a;
              it.el.style.pointerEvents = it.a > 0.5 ? '' : 'none';
              if (it.a < 0.5 && it.el.classList.contains('open')) { it.el.classList.remove('open'); it.card.setAttribute('aria-expanded', 'false'); }
            }
          });
          // phones: short chips in a row along the top, in the same left-to-right order as their
          // pins; an opened one drops to the bottom as a full-width card
          if (narrow) {
            const vis = cols.l.concat(cols.r).sort((p, q) => p.x - q.x);
            const row = vis.filter(it => !it.el.classList.contains('open'));
            const total = row.reduce((t, it) => t + it.cw, 0) + gap * Math.max(0, row.length - 1);
            let x = Math.max(pad, (W - total) / 2);
            row.forEach(it => {
              const ky = 58;
              it.card.style.transform = `translate(${x}px, ${ky}px)`;
              const lx = x + it.cw / 2, ly = ky + it.ch;
              it.line.setAttribute('points', `${lx},${ly} ${lx},${ly + 10} ${it.x},${it.y}`);
              x += it.cw + gap;
            });
            vis.filter(it => it.el.classList.contains('open')).forEach(it => {
              const ky = H - it.ch - pad;
              it.card.style.transform = `translate(${pad}px, ${ky}px)`;
              const lx = Math.max(pad + 20, Math.min(W - pad - 20, it.x));
              it.line.setAttribute('points', `${it.x},${it.y} ${lx},${ky}`);
            });
            return;
          }
          // cards sit in a column at each edge, in the same top-to-bottom order as their pins,
          // nudged apart so they never overlap; the leader line bends once to reach them
          const top = narrow ? 52 : pad, bottom = H - (narrow ? 86 : 96);
          for (const side of ['l', 'r']) {
            const col = cols[side].sort((p, q) => p.y - q.y);
            let y = top;
            col.forEach(it => { it.ky = Math.max(y, Math.min(bottom - it.ch, it.y - it.ch / 2)); y = it.ky + it.ch + gap; });
            let lim = bottom;
            for (let i = col.length - 1; i >= 0; i--) { const it = col[i]; it.ky = Math.min(it.ky, lim - it.ch); lim = it.ky - gap; }
            col.forEach(it => {
              it.ky = Math.max(top, it.ky);
              const kx = side === 'l' ? pad : W - it.cw - pad;
              const lx = side === 'l' ? kx + it.cw : kx;
              const ly = Math.max(it.ky + 14, Math.min(it.ky + it.ch - 14, it.y));
              const bend = side === 'l' ? Math.max(lx + 14, Math.min(it.x - 10, lx + 40)) : Math.min(lx - 14, Math.max(it.x + 10, lx - 40));
              it.card.style.transform = `translate(${kx}px, ${it.ky}px)`;
              it.line.setAttribute('points', `${it.x},${it.y} ${bend},${ly} ${lx},${ly}`);
            });
          }
        },
      };
    })();

    Promise.all([get(stage.dataset.body), stage.dataset.cage ? get(stage.dataset.cage).catch(() => null) : null]).then(([body, cageModel]) => {
      M = JSON.parse(stage.dataset.fit);
      // body: centred on its own box, front (mount side) facing +z
      const b = new T.Box3().setFromObject(body);
      body.position.sub(b.getCenter(new T.Vector3()));
      body.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        o.material.envMapIntensity = 0.95;
      });
      inner.add(body);
      dress(T, inner, renderer);
      const cage = cageModel ? fitCage(T, cageModel, inner) : null;
      // lens: built in code (lens-model.js), axis along y with the mount face at y = 0.
      // Tip it forward so its axis runs along +z, mount end against the body.
      const lens = window.buildSigmaLens(T, M.lensLength);
      lens.rotation.y = Math.PI;   // markings end up on top, like a mounted lens
      lens.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      tip = new T.Group(); tip.rotation.x = Math.PI / 2; tip.add(lens);
      lensPivot.add(tip);
      lensPivot.position.set(M.mount[0], M.mount[1], M.mount[2]);
      notes.setup(body, cage, lens);
      measure();
      stage.classList.add('kit-ready');
      resize();
    }).catch(() => stage.classList.add('kit-failed'));

    // Centre the assembled camera on the spin axis and find how far it reaches in any direction,
    // so it fits the frame at every angle of a spin.
    function measure() {
      inner.updateMatrixWorld(true);
      const c = new T.Box3().setFromObject(inner).getCenter(new T.Vector3());
      inner.position.sub(c);
      inner.updateMatrixWorld(true);
      const v = new T.Vector3(); let r2 = 0;
      inner.traverse(o => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i += 3) r2 = Math.max(r2, v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).lengthSq());
      });
      radius = Math.sqrt(r2);
    }
    function resize() {
      const w = stage.clientWidth, h = canvas.clientHeight || stage.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const vf = camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * camera.aspect);
      baseDist = radius * (camera.aspect < 1 ? 1.22 : stage.querySelector('.kit-note') ? 1.3 : 1.06) / Math.sin(Math.min(vf, hf));   // tall screens: the long lens points sideways, so leave more room
      camDist = 0;
      camera.updateProjectionMatrix();
      render(true);
    }

    // Scroll progress: 0 as the stage enters from below, 1 once it's comfortably on screen.
    const ease = x => 1 - Math.pow(1 - x, 3);
    const clamp = x => Math.max(0, Math.min(1, x));
    const TAU = Math.PI * 2;
    let px = 0, py = 0, tx = 0, ty = 0, last = '', raf = 0, clicked = false;
    // drag spin, like a turntable: sideways turns it all the way round, up/down tips it (limited so
    // it never flips over). A flick coasts briefly; it then stays where you left it.
    let spinY = 0, spinX = 0, velY = 0, velX = 0, dragging = false, spun = false, lastX = 0, lastY = 0, lastT = 0;
    // idle float: when nobody is touching it, it hovers and sways a little; fades out the moment you grab it
    let floatAmt = 0, touchedAt = 0, visible = false, lastFrame = 0;
    new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) kick(); }).observe(stage);
    function progress() {
      const r = stage.getBoundingClientRect(), vh = innerHeight;
      return clamp((vh - r.top) / (vh * 0.55 + r.height * 0.45));
    }
    function render(force) {
      if (!tip) return false;
      const p = reduce ? 1 : progress();
      const slide = ease(clamp(p / 0.62));                 // lens travels in and lines up
      const seat = ease(clamp((p - 0.62) / 0.26));         // pushes onto the mount and twists
      px += (tx - px) * 0.1; py += (ty - py) * 0.1;
      let moving = Math.abs(tx - px) > 1e-3 || Math.abs(ty - py) > 1e-3;
      if (!dragging) {
        spinY += velY; spinX += velX;
        velY *= 0.9; velX *= 0.85;
        if (Math.abs(velY) < 3e-4) velY = 0;
        if (Math.abs(velX) < 3e-4) velX = 0;
        moving = moving || velY || velX;
      }
      spinX = Math.max(-1.5 - 0.12, Math.min(1.5 - 0.12, spinX));   // tip right over to see the top or the bottom
      const now = performance.now(), t = now / 1000;
      const idle = !reduce && visible && !dragging && !velY && !velX && now - touchedAt > 1200;
      floatAmt += ((idle ? 1 : 0) - floatAmt) * (idle ? 0.025 : 0.15);
      if (floatAmt < 1e-3) floatAmt = 0;
      const f = floatAmt;
      rig.position.y = Math.sin(t * 1.05) * 0.045 * f;
      rig.rotation.z = Math.sin(t * 0.7 + 1) * 0.025 * f;
      rig.rotation.y = M.yaw - 0.35 * (1 - slide) + px * 0.45 + spinY + Math.sin(t * 0.42) * 0.09 * f;
      rig.rotation.x = 0.12 + py * 0.22 + spinX + Math.sin(t * 0.55 + 2) * 0.03 * f;
      if (!reduce && visible) moving = true;
      // tipped toward the top or bottom, the lens points at you: pull back a little so it stays in frame
      const want = baseDist * (1 + 0.28 * Math.min(1, Math.abs(spinX) / 1.2));
      camDist = camDist ? camDist + (want - camDist) * 0.12 : want;
      camera.position.set(0, camDist * 0.2, camDist);
      camera.lookAt(0, -radius * 0.04, 0);
      if (Math.abs(want - camDist) > 1e-3) moving = true;
      // lens: from off to the side and in front, to just off the mount, then home
      const away = 1 - slide;
      tip.position.set(away * M.from[0], away * M.from[1], away * M.from[2] + (1 - seat) * M.gap);
      lensPivot.rotation.z = (1 - seat) * -1.05 + away * -0.6;     // quarter-ish twist to lock
      tip.rotation.y = away * 0.5;
      const locked = seat > 0.985;
      if (locked !== clicked) { clicked = locked; stage.classList.toggle('kit-locked', locked); }
      if (coarse && f && !force && now - lastFrame < 33) return true;   // phones: float at 30fps
      lastFrame = now;
      const k = [p.toFixed(4), px.toFixed(4), py.toFixed(4), spinY.toFixed(4), spinX.toFixed(4), camDist.toFixed(4), f ? t.toFixed(3) : 0].join();
      if (force || k !== last) { last = k; renderer.render(scene, camera); notes.place(locked); }
      return !!moving || dragging;
    }
    const tick = () => { raf = 0; if (render()) raf = requestAnimationFrame(tick); };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    kickRender = () => { last = ''; kick(); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => resize());

    // pointer tilt (mouse only): the camera leans toward the cursor
    if (!coarse && !reduce) {
      stage.addEventListener('pointermove', e => {
        if (dragging || spun || e.pointerType !== 'mouse') return;   // once you've spun it, hover tilt stops fighting you
        const r = stage.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        kick();
      });
      stage.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
    }

    // drag / swipe to spin. touch-action: pan-y (CSS) leaves vertical swipes to the page.
    const SENS = 0.009;   // radians per pixel: a ~350px drag is about half a turn
    stage.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      dragging = true; spun = true; velY = velX = 0; tx = ty = 0; touchedAt = performance.now();
      lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('kit-dragging', 'kit-spun');
      kick();
    });
    stage.addEventListener('pointermove', e => {
      if (!dragging) return;
      const now = performance.now(), dt = Math.max(8, now - lastT);
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      spinY += dx * SENS;
      if (e.pointerType === 'mouse') spinX += dy * SENS * 0.7;
      // velocity per frame (~16ms), smoothed so a flick carries on naturally
      velY = velY * 0.4 + (dx * SENS) * (16 / dt) * 0.6;
      velX = e.pointerType === 'mouse' ? velX * 0.4 + (dy * SENS * 0.7) * (16 / dt) * 0.6 : 0;
      lastX = e.clientX; lastY = e.clientY; lastT = now; touchedAt = now;
      kick();
    });
    const end = () => {
      if (!dragging) return;
      dragging = false; touchedAt = performance.now();
      if (performance.now() - lastT > 90) velY = velX = 0;   // held still before letting go: no coast
      velY = Math.max(-0.25, Math.min(0.25, velY));
      stage.classList.remove('kit-dragging');
      kick();
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('lostpointercapture', end);
  }
})();
