// Project cards with hover-to-preview. Clicking one opens the shared lightbox.
//   index.html: #work-grid shows your top three (top: true in projects.js); #rail-track is a sideways strip of
//               every project, with its own filter chips and a "See all work" tile at the end.
//   work.html:  #work-all-grid shows every project, with filter chips.
(() => {
  const grid = document.getElementById('work-grid');
  const allGrid = document.getElementById('work-all-grid');
  const rail = document.getElementById('rail-track');
  if (!grid && !allGrid) return;
  const P = window.PROJECTS || [];
  let TOP = P.filter(p => p.top).slice(0, 4);
  if (!TOP.length) TOP = P.slice(0, 3);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const pad2 = n => String(n).padStart(2, '0');
  const plural = k => (/^(Social|Drone)$/.test(k) ? k : k + 's');

  /* ───────── Build cards ───────── */
  function makeCard(p, into, isTop) {
    const i = P.indexOf(p);
    const li = document.createElement('li');
    li.className = 'card rv';
    li.dataset.kind = p.kind;
    if (isTop && p.featured) li.classList.add('featured');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'card-link';
    btn.setAttribute('aria-label', `Watch ${p.title}, ${(window.projectMeta ? window.projectMeta(p, ['kind', 'year']) : p.kind).toLowerCase()}`);

    const media = document.createElement('div');
    media.className = 'card-media';
    media.dataset.cursor = 'play';
    media.dataset.label = 'Watch';
    media.style.setProperty('--a', p.tint[0]);
    media.style.setProperty('--b', p.tint[1]);
    media.innerHTML =
      '<span class="card-zoom"></span><span class="card-leak"></span><span class="card-grain"></span>' +
      '<span class="card-tag">Preview</span><span class="card-len"></span><span class="card-num"></span>' +
      '<span class="card-progress"><i></i></span>';
    media.querySelector('.card-len').textContent = p.length || '';
    media.querySelector('.card-num').textContent = pad2(i + 1);
    if (p.stat) {
      const badge = document.createElement('span');
      badge.className = 'card-badge';
      badge.textContent = p.stat;
      media.append(badge);
    }

    const thumbs = window.thumbSources ? window.thumbSources(p) : [];
    // if no thumbnail loads, hide it and let the tinted backdrop show instead of a broken image
    const hide = im => () => { im.style.display = 'none'; const ph = im.closest('.card-phone'); if (ph) ph.style.display = 'none'; };
    if (thumbs.length && p.vertical) {
      // Shorts: blurred thumbnail fills the card, the vertical frame stands in the middle like a phone
      media.classList.add('vertical');
      const bg = document.createElement('img');
      bg.alt = ''; bg.loading = 'lazy'; bg.className = 'card-bg';
      const phone = document.createElement('span'); phone.className = 'card-phone';
      const fg = document.createElement('img');
      fg.alt = ''; fg.loading = 'lazy';
      phone.append(fg);
      media.prepend(bg, phone);
      window.loadThumb(bg, thumbs, hide(bg));
      window.loadThumb(fg, thumbs, hide(fg));
    } else if (thumbs.length) {
      const img = document.createElement('img');
      img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      media.prepend(img);
      window.loadThumb(img, thumbs, hide(img));
    }
    let video = null;
    if (p.preview) {
      video = document.createElement('video');
      video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'none';
      video.setAttribute('aria-hidden', 'true');
      video.addEventListener('playing', () => video.classList.add('ready'));
      media.prepend(video);
    }

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.innerHTML = '<h3 class="card-title"></h3><p class="card-year"></p><p class="card-kind"></p>';
    meta.querySelector('.card-title').textContent = p.title;
    meta.querySelector('.card-year').textContent = p.year || '';
    meta.querySelector('.card-kind').textContent = window.projectMeta ? window.projectMeta(p, ['client', 'kind']) : p.kind;

    btn.append(media, meta);
    li.append(btn);
    into.insertBefore(li, into.querySelector('.rail-end'));   // the rail keeps its "See all work" tile last
    btn.addEventListener('click', () => {
      if (li.dataset.held) { delete li.dataset.held; return; }   // that was a press-and-hold preview, not a tap
      if (window.Lightbox) window.Lightbox.open(i);
    });
    return { p, i, li, media, video };
  }
  const topCards = grid ? TOP.map(p => makeCard(p, grid, true)) : [];
  // one featured piece + three more: put the three side by side
  if (grid && TOP.some(p => p.featured) && TOP.length === 4) grid.classList.add('three-up');
  const cards = allGrid ? P.map(p => makeCard(p, allGrid, false)) : [];   // the All work page (filters act on these)
  const railCards = rail ? P.map(p => makeCard(p, rail, false)) : [];   // every project, top three included, so each filter is complete
  railCards.forEach(c => c.li.classList.remove('rv'));   // the strip reveals as one piece
  const everyCard = topCards.concat(cards, railCards);
  document.getElementById('work-static')?.remove();   // the build-time list (tools/prerender.js); the cards stand in for it now

  // Card numbers count what's on show (01, 02, 03…), so a filtered list never starts at 04
  const renumber = list => { let n = 0; list.forEach(c => { if (!c.li.hidden) c.media.querySelector('.card-num').textContent = pad2(++n); }); };
  renumber(topCards); renumber(cards); renumber(railCards);

  /* ───────── Preview: hover on desktop, press and hold on touch ───────── */
  // A short rest on a card (or holding a finger on it) plays its real video in place: a muted YouTube loop (ytloop.js).
  const ytOK = !!window.YTLoop;
  function startYT(c) {
    if (!ytOK || c.yt || !c.p.youtube || c.p.preview) return;
    c.yt = window.YTLoop.create(c.p.youtube);
    const phone = c.media.querySelector('.card-phone');
    if (phone && phone.style.display !== 'none') phone.append(c.yt.el);
    else c.media.insertBefore(c.yt.el, c.media.querySelector('.card-leak'));   // above the thumbnail, under the tags
  }
  function stopYT(c) {
    clearTimeout(c.ytTimer);
    if (!c.yt) return;
    const y = c.yt;
    c.yt = null;
    y.el.classList.remove('live');
    setTimeout(() => y.destroy(), 400);
  }
  function play(c, delay = 350) {
    if (c.li.classList.contains('playing')) return;
    c.li.classList.add('playing');
    clearTimeout(c.ytTimer);
    c.ytTimer = setTimeout(() => startYT(c), delay);
    if (c.video) {
      if (!c.video.src) c.video.src = c.p.preview;
      c.video.play().catch(() => {});
    }
  }
  function stop(c) {
    c.li.classList.remove('playing');
    stopYT(c);
    if (c.video) c.video.pause();
  }
  if (canHover) {
    everyCard.forEach(c => {
      c.media.addEventListener('pointerenter', () => play(c));
      c.media.addEventListener('pointerleave', () => stop(c));
    });
  } else {
    // Touch: press and hold a card to preview it, let go to stop. A quick tap still opens the full video,
    // and a finger that starts moving is a scroll, so it cancels the hold.
    const HOLD_MS = 280;
    everyCard.forEach(c => {
      let timer = 0, sx = 0, sy = 0;
      const cancel = () => { clearTimeout(timer); timer = 0; };
      const release = () => { cancel(); if (c.li.classList.contains('held')) { c.li.classList.remove('held'); stop(c); } };
      c.media.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse') return;
        delete c.li.dataset.held;
        sx = e.clientX; sy = e.clientY;
        cancel();
        timer = setTimeout(() => {
          timer = 0;
          c.li.dataset.held = '1';
          c.li.classList.add('held');
          play(c, 0);
        }, HOLD_MS);
      });
      c.media.addEventListener('pointermove', e => {
        if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel();
      });
      c.media.addEventListener('pointerup', release);
      c.media.addEventListener('pointercancel', () => { release(); delete c.li.dataset.held; });
      c.media.addEventListener('contextmenu', e => e.preventDefault());   // no long-press menu
    });
  }

  addEventListener('lightbox:change', e => { if (e.detail.open) everyCard.forEach(stop); });

  // reveal the all-work cards in a gentle left-to-right ripple
  const rippleDelays = () => { let n = 0; cards.forEach(c => { if (!c.li.hidden) c.li.style.setProperty('--rd', `${(n++ % 3) * 0.08}s`); }); };
  rippleDelays();

  /* ───────── More work strip (home page) ───────── */
  if (rail) setupRail();
  function setupRail() {
    const box = document.getElementById('rail');
    if (!railCards.length) { box.hidden = true; return; }
    const prev = document.getElementById('rail-prev');
    const next = document.getElementById('rail-next');
    const railCount = document.getElementById('rail-count');
    const chipBox = document.getElementById('rail-chips');
    const setCount = () => { if (railCount) railCount.textContent = railCards.filter(c => !c.li.hidden).length; };
    setCount();

    // arrows: page by about one screen of cards, greyed out at either end
    const step = () => Math.max(rail.clientWidth * 0.8, 240);
    prev.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
    next.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
    const sync = () => {
      const max = rail.scrollWidth - rail.clientWidth - 2;
      prev.disabled = rail.scrollLeft <= 2;
      next.disabled = rail.scrollLeft >= max;
      box.classList.toggle('at-start', rail.scrollLeft <= 2);
      box.classList.toggle('at-end', rail.scrollLeft >= max);
    };
    rail.addEventListener('scroll', sync, { passive: true });
    addEventListener('resize', sync);
    sync();

    // mouse: drag the strip sideways (touch and trackpads already scroll it natively)
    let down = null, dragged = false;
    rail.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = { x: e.clientX, left: rail.scrollLeft }; dragged = false;
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!dragged && Math.abs(dx) > 6) { dragged = true; box.classList.add('dragging'); }
      if (dragged) rail.scrollLeft = down.left - dx;
    });
    addEventListener('pointerup', () => { down = null; box.classList.remove('dragging'); });
    // a drag isn't a click: swallow the click that ends it so no video opens
    rail.addEventListener('click', e => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
    rail.addEventListener('dragstart', e => e.preventDefault());

    // filter chips for just the strip
    const kinds = [];
    railCards.forEach(c => { if (!kinds.includes(c.p.kind)) kinds.push(c.p.kind); });
    if (kinds.length < 2) { chipBox.hidden = true; return; }
    let cur = 'all';
    const chips = ['all', ...kinds].map(k => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.cursor = 'link';
      b.setAttribute('aria-pressed', k === 'all' ? 'true' : 'false');
      b.textContent = k === 'all' ? 'All' : plural(k);
      b.addEventListener('click', () => {
        if (k === cur) return;
        cur = k;
        chips.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        railCards.forEach(c => { c.li.hidden = !(k === 'all' || c.p.kind === k); if (c.li.hidden) stop(c); });
        rail.scrollLeft = 0;
        renumber(railCards); setCount(); sync();
        if (!reduce) railCards.filter(c => !c.li.hidden).forEach((c, n) => c.li.animate(
          [{ opacity: 0, transform: 'translateX(30px)' }, { opacity: 1, transform: 'none' }],
          { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)', delay: n * 50, fill: 'backwards' }));
      });
      chipBox.append(b);
      return b;
    });
  }

  /* ───────── Filters ───────── */
  const filters = document.getElementById('work-filters');
  const count = document.getElementById('work-count');
  if (count) count.textContent = P.length;
  if (!filters || !allGrid) return;
  const kinds = [];
  P.forEach(p => { if (!kinds.includes(p.kind)) kinds.push(p.kind); });
  const tally = k => P.filter(p => k === 'all' || p.kind === k).length;
  const chips = ['all', ...kinds].map(k => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.kind = k;
    b.dataset.cursor = 'link';
    b.setAttribute('aria-pressed', k === 'all' ? 'true' : 'false');
    b.textContent = k === 'all' ? 'All' : plural(k);
    const sup = document.createElement('sup');
    sup.textContent = tally(k);
    b.append(sup);
    b.addEventListener('click', () => setFilter(k));
    filters.append(b);
    return b;
  });
  if (kinds.length < 2) filters.hidden = true;   // nothing to filter yet

  let current = 'all';
  function setFilter(k) {
    if (k === current) return;
    current = k;
    chips.forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === k ? 'true' : 'false'));

    // FLIP: remember where visible cards were, change the layout, then animate from old to new spots.
    const before = new Map(cards.map(c => [c, c.li.hidden ? null : c.li.getBoundingClientRect()]));
    cards.forEach(c => {
      const show = k === 'all' || c.p.kind === k;
      c.li.hidden = !show;
      if (!show) stop(c);
      c.li.classList.add('in'); // never leave a re-shown card waiting for a scroll reveal
    });
    rippleDelays();
    renumber(cards);
    if (count) count.textContent = cards.filter(c => !c.li.hidden).length;
    if (reduce) return;
    cards.forEach(c => {
      if (c.li.hidden) return;
      const a = before.get(c);
      const b = c.li.getBoundingClientRect();
      if (!a) {
        c.li.animate(
          [{ opacity: 0, transform: 'translateY(40px) scale(.96)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }],
          { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)', delay: 80 }
        );
      } else {
        const dx = a.left - b.left, dy = a.top - b.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          c.li.animate(
            [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
            { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' }
          );
        }
      }
    });
  }
})();
