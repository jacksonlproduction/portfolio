// "What I shoot on": the LUMIX S9 body floats in the About section and, as you scroll, the Sigma
// 28-45mm slides in, lines up with the mount and twists on. Everything loads only when the section
// is close to the screen, and the scene only redraws when the scroll or pointer actually moved it.
(() => {
  const stage = document.getElementById('kit');
  if (!stage || !window.THREE || !window.buildSigmaLens || document.documentElement.classList.contains('lite')) return;
  const canvas = stage.querySelector('.kit-canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(hover: none), (pointer: coarse)').matches;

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

  function init() {
    const T = window.THREE, K = window.GLTFKit;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    const scene = new T.Scene();
    scene.environment = new T.PMREMGenerator(renderer).fromScene(new K.RoomEnvironment(), 0.04).texture;
    const key = new T.DirectionalLight(0xffffff, 1.1); key.position.set(3, 4, 5); scene.add(key);
    const rim = new T.DirectionalLight(0xffd7c2, 0.6); rim.position.set(-4, 2, -3); scene.add(rim);
    const camera = new T.PerspectiveCamera(26, 1, 0.1, 100);

    const rig = new T.Group();          // whole camera; tilts toward the pointer
    scene.add(rig);
    const lensPivot = new T.Group();    // sits on the mount axis; the lens slides and twists inside it
    rig.add(lensPivot);

    const loader = new K.GLTFLoader();
    loader.setMeshoptDecoder(K.MeshoptDecoder);
    const get = url => new Promise((ok, fail) => loader.load(url, g => ok(g.scene), undefined, fail));

    get(stage.dataset.body).then(body => {
      const M = JSON.parse(stage.dataset.fit);
      // body: centred on its own box, front (mount side) facing +z
      center(body);
      rig.add(body);
      // lens: built in code (lens-model.js), axis along y with the mount face at y = 0.
      // Tip it forward so its axis runs along +z, mount end against the body.
      const lens = window.buildSigmaLens(T, M.lensLength);
      lens.rotation.y = Math.PI;   // markings end up on top, like a mounted lens
      const tip = new T.Group(); tip.rotation.x = Math.PI / 2; tip.add(lens);
      lensPivot.add(tip);
      lensPivot.position.set(M.mount[0], M.mount[1], M.mount[2]);
      stage.classList.add('kit-ready');
      resize();
      render(true);
    }).catch(() => stage.classList.add('kit-failed'));

    function center(obj) {
      const b = new T.Box3().setFromObject(obj), c = b.getCenter(new T.Vector3());
      obj.position.sub(c);
    }

    // Frame the finished camera (lens on) so it always fits, whatever the stage's shape.
    let fitSphere = null;
    function measure() {
      const M = JSON.parse(stage.dataset.fit), tip = lensPivot.children[0];
      const saved = [rig.rotation.y, rig.rotation.x, tip.position.clone(), lensPivot.rotation.z, tip.rotation.y];
      rig.rotation.set(0.12, M.yaw, 0); tip.position.set(0, 0, 0); lensPivot.rotation.z = 0; tip.rotation.y = 0;
      rig.updateMatrixWorld(true);
      fitSphere = new T.Box3().setFromObject(rig).getBoundingSphere(new T.Sphere());
      [rig.rotation.y, rig.rotation.x] = saved; tip.position.copy(saved[2]); lensPivot.rotation.z = saved[3]; tip.rotation.y = saved[4];
    }
    function resize() {
      const w = stage.clientWidth, h = canvas.clientHeight || stage.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (!fitSphere && lensPivot.children.length) measure();
      if (fitSphere) {
        const vf = camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * camera.aspect);
        const dist = fitSphere.radius * 0.72 / Math.sin(Math.min(vf, hf));   // the sphere is roomy around a long, thin shape
        const c = fitSphere.center;
        camera.position.set(c.x, c.y + dist * 0.18, c.z + dist);
        camera.lookAt(c);
      }
      camera.updateProjectionMatrix();
      render(true);
    }

    // Scroll progress: 0 as the stage enters from below, 1 once it's comfortably on screen.
    const ease = x => 1 - Math.pow(1 - x, 3);
    const clamp = x => Math.max(0, Math.min(1, x));
    let px = 0, py = 0, tx = 0, ty = 0, last = '', raf = 0, clicked = false;
    function progress() {
      const r = stage.getBoundingClientRect(), vh = innerHeight;
      return clamp((vh - r.top) / (vh * 0.55 + r.height * 0.45));
    }
    function render(force) {
      const M = JSON.parse(stage.dataset.fit);
      const p = reduce ? 1 : progress();
      const slide = ease(clamp(p / 0.62));                 // lens travels in and lines up
      const seat = ease(clamp((p - 0.62) / 0.26));         // pushes onto the mount and twists
      px += (tx - px) * 0.12; py += (ty - py) * 0.12;
      rig.rotation.y = M.yaw - 0.35 * (1 - slide) + px * 0.25;
      rig.rotation.x = 0.12 + py * 0.12;
      // lens: from off to the side and in front, to just off the mount, then home
      const away = 1 - slide;
      lensPivot.children[0].position.set(away * M.from[0], away * M.from[1], away * M.from[2] + (1 - seat) * M.gap);
      lensPivot.children[0].rotation.z = 0;
      lensPivot.rotation.z = (1 - seat) * -1.05 + away * -0.6;     // quarter-ish twist to lock
      lensPivot.children[0].rotation.y = away * 0.5;
      const locked = seat > 0.985;
      if (locked !== clicked) { clicked = locked; stage.classList.toggle('kit-locked', locked); }
      const key = [p.toFixed(4), px.toFixed(4), py.toFixed(4)].join();
      if (!force && key === last) return false;
      last = key;
      renderer.render(scene, camera);
      return Math.abs(tx - px) > 1e-3 || Math.abs(ty - py) > 1e-3;
    }
    const tick = () => { raf = 0; if (render()) raf = requestAnimationFrame(tick); };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { resize(); });
    if (!coarse && !reduce) {
      stage.addEventListener('pointermove', e => {
        const r = stage.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        kick();
      });
      stage.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
    }
  }
})();
