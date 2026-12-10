// Build step (run by build.sh): writes the project list from assets/js/projects.js into the HTML in
// dist/, wherever a page has <!--prerender:projects-->. The cards and the 3D reel are drawn by
// JavaScript, so without this the page source has no project titles or captions for search engines
// (and AI search crawlers) that read the HTML without running scripts. The page's own scripts swap
// this list out once they've built the real cards.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/projects.js'), 'utf8'), sandbox);
const P = sandbox.window.PROJECTS || [];

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = p => p.vertical ? `https://www.youtube.com/shorts/${encodeURIComponent(p.youtube)}` : `https://www.youtube.com/watch?v=${encodeURIComponent(p.youtube)}`;
const items = P.map(p => {
  const meta = [p.client, p.kind, p.stat].filter(Boolean).join(' · ');
  const title = p.youtube ? `<a href="${url(p)}"><b>${esc(p.title)}</b></a>` : `<b>${esc(p.title)}</b>`;
  return `<li>${title} <i>${esc(meta)}</i>${p.blurb ? ` <span>${esc(p.blurb)}</span>` : ''}</li>`;
}).join('');

let n = 0;
for (const f of fs.readdirSync(dist).filter(f => f.endsWith('.html'))) {
  const file = path.join(dist, f);
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('<!--prerender:projects-->')) continue;
  fs.writeFileSync(file, html.split('<!--prerender:projects-->').join(items));
  n++;
}
console.log(`prerender: ${P.length} projects written into ${n} page(s)`);
