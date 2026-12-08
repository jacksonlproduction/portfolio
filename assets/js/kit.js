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
    panel(7, 4, 0xffffff, 5, 0.5, 8, 2.5);      // overhead softbox
    panel(1.1, 9, 0xd9e4ff, 4, -8, 1, 0.5);      // cool strip, left
    panel(1.1, 9, 0xffcfa8, 4.5, 7.5, 1.5, -4);  // warm strip, back right
    panel(3, 3, 0xffffff, 1.6, 6, 2.5, 6);       // small key reflector, front right
    panel(12, 2, 0xffffff, 0.35, 0, -5, 4);      // floor bounce
    return s;
  }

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
    let tip = null, M = null, radius = 1.6;

    const loader = new K.GLTFLoader();
    loader.setMeshoptDecoder(K.MeshoptDecoder);
    const get = url => new Promise((ok, fail) => loader.load(url, g => ok(g.scene), undefined, fail));

    get(stage.dataset.body).then(body => {
      M = JSON.parse(stage.dataset.fit);
      // body: centred on its own box, front (mount side) facing +z
      const b = new T.Box3().setFromObject(body);
      body.position.sub(b.getCenter(new T.Vector3()));
      body.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        o.material.envMapIntensity = 1.25;
      });
      inner.add(body);
      // lens: built in code (lens-model.js), axis along y with the mount face at y = 0.
      // Tip it forward so its axis runs along +z, mount end against the body.
      const lens = window.buildSigmaLens(T, M.lensLength);
      lens.rotation.y = Math.PI;   // markings end up on top, like a mounted lens
      lens.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      tip = new T.Group(); tip.rotation.x = Math.PI / 2; tip.add(lens);
      lensPivot.add(tip);
      lensPivot.position.set(M.mount[0], M.mount[1], M.mount[2]);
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
      const dist = radius * (camera.aspect < 1 ? 1.04 : 0.86) / Math.sin(Math.min(vf, hf));   // tall screens: the long lens points sideways, so leave more room
      camera.position.set(0, dist * 0.2, dist);
      camera.lookAt(0, -radius * 0.04, 0);
      camera.updateProjectionMatrix();
      render(true);
    }

    // Scroll progress: 0 as the stage enters from below, 1 once it's comfortably on screen.
    const ease = x => 1 - Math.pow(1 - x, 3);
    const clamp = x => Math.max(0, Math.min(1, x));
    const TAU = Math.PI * 2;
    let px = 0, py = 0, tx = 0, ty = 0, last = '', raf = 0, clicked = false;
    // drag spin: yaw is free, pitch is limited; a flick keeps coasting, and after a few idle seconds
    // it drifts back to the hero angle
    let spinY = 0, spinX = 0, velY = 0, velX = 0, dragging = false, lastX = 0, lastY = 0, lastT = 0, idleAt = 0;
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
        velY *= 0.95; velX *= 0.9;
        if (Math.abs(velY) < 2e-4) velY = 0;
        if (Math.abs(velX) < 2e-4) velX = 0;
        if (!velY && !velX && performance.now() - idleAt > 3500) {
          spinY = Math.atan2(Math.sin(spinY), Math.cos(spinY));   // take the short way home
          spinY += (0 - spinY) * 0.045; spinX += (0 - spinX) * 0.06;
          if (Math.abs(spinY) < 1e-3) spinY = 0;
          if (Math.abs(spinX) < 1e-3) spinX = 0;
        }
        moving = moving || velY || velX || spinY || spinX;
      }
      spinX = Math.max(-0.55, Math.min(0.55, spinX));
      rig.rotation.y = M.yaw - 0.35 * (1 - slide) + px * 0.45 + spinY;
      rig.rotation.x = 0.12 + py * 0.22 + spinX;
      // lens: from off to the side and in front, to just off the mount, then home
      const away = 1 - slide;
      tip.position.set(away * M.from[0], away * M.from[1], away * M.from[2] + (1 - seat) * M.gap);
      lensPivot.rotation.z = (1 - seat) * -1.05 + away * -0.6;     // quarter-ish twist to lock
      tip.rotation.y = away * 0.5;
      const locked = seat > 0.985;
      if (locked !== clicked) { clicked = locked; stage.classList.toggle('kit-locked', locked); }
      const k = [p.toFixed(4), px.toFixed(4), py.toFixed(4), spinY.toFixed(4), spinX.toFixed(4)].join();
      if (force || k !== last) { last = k; renderer.render(scene, camera); }
      return !!moving || dragging;
    }
    const tick = () => { raf = 0; if (render()) raf = requestAnimationFrame(tick); };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => resize());

    // pointer tilt (mouse only): the camera leans toward the cursor
    if (!coarse && !reduce) {
      stage.addEventListener('pointermove', e => {
        if (dragging || e.pointerType !== 'mouse') return;
        const r = stage.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        kick();
      });
      stage.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
    }

    // drag / swipe to spin. touch-action: pan-y (CSS) leaves vertical swipes to the page.
    const SENS = 0.011;   // radians per pixel: a ~300px drag is about half a turn
    stage.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      dragging = true; velY = velX = 0;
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
      if (e.pointerType === 'mouse') spinX += dy * SENS * 0.6;
      // velocity per frame (~16ms), smoothed so a flick carries on naturally
      velY = velY * 0.4 + (dx * SENS) * (16 / dt) * 0.6;
      velX = e.pointerType === 'mouse' ? velX * 0.4 + (dy * SENS * 0.6) * (16 / dt) * 0.6 : 0;
      lastX = e.clientX; lastY = e.clientY; lastT = now;
      kick();
    });
    const end = () => {
      if (!dragging) return;
      dragging = false; idleAt = performance.now();
      if (performance.now() - lastT > 90) velY = velX = 0;   // held still before letting go: no coast
      velY = Math.max(-0.35, Math.min(0.35, velY));
      stage.classList.remove('kit-dragging');
      kick();
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('lostpointercapture', end);
  }
})();
