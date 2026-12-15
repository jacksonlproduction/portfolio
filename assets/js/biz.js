// Business page (carlsbad-videographer.html): the project cards are plain links to YouTube in the HTML,
// so search engines and no-JS visitors see them. Here they open in the site's video player instead,
// and get the sharpest thumbnail YouTube has (the HTML ships the always-there small one).
(() => {
  const P = window.PROJECTS || [];
  document.querySelectorAll('.biz-grid [data-yt]').forEach(a => {
    const i = P.findIndex(p => p.youtube === a.dataset.yt);
    if (i < 0) return;
    // if no thumbnail loads, hide it so the tinted backdrop shows instead of a broken image
    const hide = img => () => { img.style.display = 'none'; const ph = img.closest('.card-phone'); if (ph) ph.style.display = 'none'; };
    if (window.thumbSources && window.loadThumb) {
      a.querySelectorAll('.card-media img').forEach(img => window.loadThumb(img, window.thumbSources(P[i]), hide(img)));
    }
    a.addEventListener('click', e => {
      if (!window.Lightbox || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
      e.preventDefault();
      window.Lightbox.open(i);
    });
  });
})();
