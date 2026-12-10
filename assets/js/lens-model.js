// Sigma 28-45mm F1.8 DG DN | Art, built from code instead of a scanned/AI mesh: the barrel is a
// perfectly round lathe traced from Sigma's side photo, and the markings are drawn as crisp text.
// window.buildSigmaLens(THREE, length) returns a Group: optical axis along +y, mount face at y = 0,
// front of the lens at y = length. Measurements below are in pixels of that 1500px photo
// (lens runs from y = 24 at the front to y = 1475 at the mount; the axis is at x = 752).
window.buildSigmaLens = (T, length = 2.27) => {
  const TOP = 24, BOT = 1475, AXIS = 752, LPX = BOT - TOP;
  const k = length / LPX;                       // scene units per photo pixel
  const H = y => (BOT - y) * k;                 // photo row -> height above the mount

  // Outline: [photo y, radius px]. Repeated y = a sharp step between two diameters.
  const P = [
    [1436, 214], [1436, 232], [1426, 236], [1400, 238], [1394, 281], [1388, 292], [1262, 293],
    [1250, 297], [1225, 309], [1200, 323], [1176, 339], [1165, 346], [1165, 350], [1080, 350],
    [1080, 345], [940, 345], [930, 352], [922, 357], [905, 369], [840, 369], [838, 375],
    [662, 375], [656, 369], [640, 369], [632, 380], [620, 382], [450, 382], [442, 386],
    [356, 386], [350, 390], [150, 392], [146, 388], [116, 387], [112, 394], [92, 394],
    [90, 384], [40, 384], [30, 372], [24, 343],
  ];
  const pts = P.map(([y, r]) => new T.Vector2(r * k, H(y)));

  // ── markings texture: x = around the barrel (front of the lens at the centre), y = along it ──
  const TW = 4096, TH = 2048;
  const tex = document.createElement('canvas'); tex.width = TW; tex.height = TH;
  const bump = document.createElement('canvas'); bump.width = TW; bump.height = TH;
  const rough = document.createElement('canvas'); rough.width = TW; rough.height = TH;
  const g = tex.getContext('2d'), b = bump.getContext('2d'), rg = rough.getContext('2d');
  const row = y => (y - TOP) / LPX * TH;                 // photo row -> texture row
  const band = (y0, y1, color, bumpShade, roughness) => {
    g.fillStyle = color; g.fillRect(0, row(y0), TW, row(y1) - row(y0));
    b.fillStyle = bumpShade; b.fillRect(0, row(y0), TW, row(y1) - row(y0));
    rg.fillStyle = `rgb(${roughness},${roughness},${roughness})`; rg.fillRect(0, row(y0), TW, row(y1) - row(y0));
  };
  // ridged rubber grip: fine vertical ribs, in colour and in the bump map
  const ribs = (y0, y1, count, from = 0, to = 1) => {
    const h0 = row(y0), h1 = row(y1), w = TW / count;
    for (let i = Math.floor(from * count); i < to * count; i++) {
      g.fillStyle = '#181818'; g.fillRect(i * w, h0, w * 0.45, h1 - h0);
      b.fillStyle = '#ffffff'; b.fillRect(i * w, h0, w * 0.45, h1 - h0);
      b.fillStyle = '#000000'; b.fillRect(i * w + w * 0.45, h0, w * 0.55, h1 - h0);
    }
  };
  band(TOP, BOT, '#141414', '#808080', 110);
  band(24, 92, '#111', '#808080', 90);                  // filter ring
  band(92, 116, '#151515', '#808080', 80);              // front lip
  band(150, 348, '#0f0f0f', '#808080', 200); ribs(150, 348, 360);     // zoom ring
  band(350, 446, '#1b1b1b', '#808080', 60);             // polished band
  band(662, 838, '#0f0f0f', '#808080', 200); ribs(662, 838, 300);     // focus ring
  band(1080, 1165, '#121212', '#808080', 160); ribs(1080, 1165, 220, 0, 0.465); ribs(1080, 1165, 220, 0.72, 1);   // grip all round except the aperture scale
  band(1262, 1394, '#111', '#808080', 120);
  // soft sheen lines where the photo shows highlights
  const sheen = (y, a) => { const gr = g.createLinearGradient(0, row(y) - 14, 0, row(y) + 14); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, row(y) - 14, TW, 28); };
  sheen(398, .06); sheen(905, .05);

  // Text and marks, placed by their position in the photo (x relative to the lens axis).
  // Arc length around the barrel for a photo x-offset at radius r, so the text sits where it does on the real lens.
  const arcX = (dx, r) => r * Math.asin(Math.max(-1, Math.min(1, dx / r)));
  const at = (dx, y, r, draw) => {
    const sx = TW / (2 * Math.PI * r), sy = TH / LPX;       // texture px per photo px at this radius
    g.save(); g.translate(TW / 2 + arcX(dx, r) * sx, row(y)); g.scale(sx, sy); draw(g); g.restore();
  };
  const text = (s, dx, y, r, size, color = '#ececec', weight = 500, family = 'Poppins, Helvetica, Arial, sans-serif') =>
    at(dx, y, r, c => { c.fillStyle = color; c.font = `${weight} ${size}px ${family}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); });
  const tick = (dx, y0, y1, r, w = 5, color = '#ececec') => at(dx, y0, r, c => { c.fillStyle = color; c.fillRect(-w / 2, 0, w, y1 - y0); });

  at(0, 104, 394, c => { c.fillStyle = '#f2f2f2'; c.beginPath(); c.roundRect(-16, -4, 32, 8, 4); c.fill(); });   // front index mark
  // Art badge and AF-L button
  at(-282, 545, 382, c => {
    const gr = c.createRadialGradient(-6, -8, 2, 0, 0, 22); gr.addColorStop(0, '#d9d9d9'); gr.addColorStop(1, '#8d8d8d');
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a2a2a'; c.font = '600 26px Poppins, Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('A', 0, 2);
  });
  at(0, 545, 382, c => {
    c.fillStyle = '#0b0b0b'; c.beginPath(); c.arc(0, 0, 47, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 3; c.stroke();
  });
  b.save(); b.translate(TW / 2, row(545)); b.scale(TW / (2 * Math.PI * 382), TH / LPX); b.strokeStyle = '#fff'; b.lineWidth = 6; b.beginPath(); b.arc(0, 0, 47, 0, Math.PI * 2); b.stroke(); b.restore();
  // zoom scale
  [['28', 0], ['35', 162], ['40', 270], ['45', 325]].forEach(([s, dx]) => text(s, dx, 884, 369, 25));
  tick(0, 911, 930, 369, 6);
  // engraving on the body
  text('99920118', 219, 991, 345, 15, '#8c7a55', 400);
  text('28-45mm 1:1.8 DG DN \u00f882', 0, 1055, 345, 24, '#ececec', 400);
  text('SIGMA', 247, 1052, 345, 22, '#ececec', 700);
  // aperture ring: scale ticks and numbers
  tick(0, 1090, 1127, 350, 5);
  for (let i = 0; i <= 21; i++) { const dx = 60 + i * 12.5; tick(dx, 1108, i % 3 ? 1118 : 1126, 350, 2.4); }
  [['A', 0], ['16', 73], ['11', 127], ['8', 177], ['5.6', 221], ['4', 261], ['2.8', 293], ['1.8', 326]]
    .forEach(([s, dx]) => text(s, dx, 1151, 350, s.length > 2 ? 18 : 22));

  const map = new T.CanvasTexture(tex); map.encoding = T.sRGBEncoding; map.anisotropy = 8;
  const bumpMap = new T.CanvasTexture(bump);
  const roughnessMap = new T.CanvasTexture(rough);

  // ── geometry ──
  const lathe = new T.LatheGeometry(pts, 256, -Math.PI, Math.PI * 2);
  // UVs by height (not by outline point), so the texture rows line up with the photo
  const pos = lathe.attributes.position, uv = lathe.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, 1 - (BOT - pos.getY(i) / k - TOP) / LPX);
  map.flipY = bumpMap.flipY = roughnessMap.flipY = true;
  // satin anodised finish: a soft clearcoat picks up long highlights from the studio lights
  const barrelMat = new T.MeshPhysicalMaterial({ map, bumpMap, bumpScale: 0.004, roughnessMap, roughness: 0.9, metalness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.32 });
  const lens = new T.Group();
  lens.add(new T.Mesh(lathe, barrelMat));

  // front: black inner rings, then the glass
  const frontY = H(TOP);
  const ringMat = new T.MeshStandardMaterial({ color: 0x080808, roughness: 0.85, metalness: 0, envMapIntensity: 0.35, side: T.DoubleSide });
  const inner = new T.LatheGeometry([
    new T.Vector2(343 * k, frontY), new T.Vector2(330 * k, frontY - 4 * k), new T.Vector2(318 * k, frontY - 40 * k),
    new T.Vector2(300 * k, frontY - 56 * k), new T.Vector2(292 * k, frontY - 72 * k),
  ], 128);
  lens.add(new T.Mesh(inner, ringMat));
  const glassMat = new T.MeshPhysicalMaterial({
    color: 0x020305, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 600], envMapIntensity: 1.4,
  });
  // front element: a shallow dome sitting inside the barrel, not bulging past the filter ring
  const GR = 900, GA = Math.asin(292 / GR);
  const dome = new T.SphereGeometry(GR * k, 96, 24, 0, Math.PI * 2, 0, GA);
  const glass = new T.Mesh(dome, glassMat);
  glass.position.y = frontY - 70 * k - Math.cos(GA) * GR * k;
  lens.add(glass);

  // rear: chrome L-mount ring and the rear element
  const chrome = new T.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1, roughness: 0.16 });
  const mount = new T.LatheGeometry([
    new T.Vector2(200 * k, H(1436)), new T.Vector2(232 * k, H(1436)), new T.Vector2(232 * k, H(1475)), new T.Vector2(200 * k, H(1475)),
  ], 128);
  lens.add(new T.Mesh(mount, chrome));
  const rearGlass = new T.Mesh(new T.CircleGeometry(196 * k, 96), glassMat);
  rearGlass.rotation.x = Math.PI / 2; rearGlass.position.y = H(1470);
  lens.add(rearGlass);
  const rearCap = new T.Mesh(new T.CircleGeometry(214 * k, 96), ringMat);
  rearCap.rotation.x = Math.PI / 2; rearCap.position.y = H(1436);
  lens.add(rearCap);

  return lens;
};
