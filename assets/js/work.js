// Project cards with hover-to-preview. Clicking one opens the shared lightbox.
//   index.html: #work-grid shows your top three (top: true in projects.js) + a "See all work" link.
//   work.html:  #work-all-grid shows every project, with filter chips.
(() => {
  const grid = document.getElementById('work-grid');
  const allGrid = document.getElementById('work-all-grid');
  if (!grid && !allGrid) return;
  const P = window.PROJECTS || [];
  let TOP = P.filter(p => p.top).slice(0, 3);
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
    into.append(li);
    btn.addEventListener('click', () => {
      if (li.dataset.held) { delete li.dataset.held; return; }   // that was a press-and-hold preview, not a tap
      if (window.Lightbox) window.Lightbox.open(i);
    });
    return { p, i, li, media, video };
  }
  const topCards = grid ? TOP.map(p => makeCard(p, grid, true)) : [];
  const cards = allGrid ? P.map(p => makeCard(p, allGrid, false)) : [];   // the All work page (filters act on these)
  const everyCard = topCards.concat(cards);
  document.getElementById('work-static')?.remove();   // the build-time list (tools/prerender.js); the cards stand in for it now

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

  /* ───────── See all work (link to work.html) ───────── */
  const allCount = document.getElementById('work-all-count');
  if (allCount) allCount.textContent = P.length;
  const allLink = document.getElementById('work-all-btn');
  if (allLink && P.length <= TOP.length) allLink.closest('.work-all-toggle').hidden = true;

  /* ───────── Filters ───────── */
  const filters = document.getElementById('work-filters');
  const count = document.getElementById('work-count');
  if (count) count.textContent = allGrid ? P.length : TOP.length;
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
