// Templates, resume page rendering and pagination. Everything here turns a resume object into page elements.
const FONTS = {
  inter: ['Inter', 'Inter', 'sans-serif'], figtree: ['Figtree', 'Figtree', 'sans-serif'], lato: ['Lato', 'Lato', 'sans-serif'],
  montserrat: ['Montserrat', 'Montserrat', 'sans-serif'], serif4: ['Source Serif', 'Source Serif 4 R', 'serif'], garamond: ['Garamond', 'EB Garamond R', 'serif'],
};
const PAPER = { a4: [794, 1123], letter: [816, 1056] };

// cols: one = single column, left/right = which side the narrow column sits on.
// head: full = header across the page, side = photo in the narrow column and name in the main one.
// contact: head | side. skill: bars | dots | segs | tags | text. side: extra section types that start in the narrow column.
// art: organic shapes behind the page, photo cut to a shape, and the profile set in the header.
const TEMPLATES = [
  { id: 'lagoon', name: 'Lagoon', tag: 'Creative', about: 'Wide navy name, flowing shapes and a cut-out photo', cols: 'right', head: 'full', contact: 'side', skill: 'segs', accent: '#0b3470', font: 'figtree', photo: 1, art: 1, display: 'Archivo Wide', side: ['refs'] },
  { id: 'harbor', name: 'Harbor', tag: 'Photo', about: 'Solid color sidebar with your photo', cols: 'left', head: 'side', contact: 'side', skill: 'bars', accent: '#1f3a5f', font: 'lato', photo: 1 },
  { id: 'slate', name: 'Slate', tag: 'Simple', about: 'Plain single column, easy for hiring software to read', cols: 'one', head: 'full', contact: 'head', skill: 'text', accent: '#1b1c1f', font: 'inter' },
  { id: 'meridian', name: 'Meridian', tag: 'Modern', about: 'Color band on top, details on the right', cols: 'right', head: 'full', contact: 'head', skill: 'dots', accent: '#0f6b5c', font: 'figtree', photo: 1 },
  { id: 'ledger', name: 'Ledger', tag: 'Classic', about: 'Centered serif with fine rules', cols: 'one', head: 'full', contact: 'head', skill: 'text', accent: '#5a1f2b', font: 'garamond' },
  { id: 'atlas', name: 'Atlas', tag: 'Modern', about: 'A timeline runs through your history', cols: 'right', head: 'full', contact: 'side', skill: 'bars', accent: '#2b50d8', font: 'inter', photo: 1 },
  { id: 'compass', name: 'Compass', tag: 'Simple', about: 'Dates in their own column', cols: 'one', head: 'full', contact: 'head', skill: 'dots', accent: '#b3401f', font: 'serif4', photo: 1 },
  { id: 'poppy', name: 'Poppy', tag: 'Creative', about: 'Big name on a bright block', cols: 'left', head: 'full', contact: 'side', skill: 'tags', accent: '#e8442e', font: 'montserrat', photo: 1 },
  { id: 'grid', name: 'Grid', tag: 'Modern', about: 'Swiss layout with headings in the margin', cols: 'one', head: 'full', contact: 'head', skill: 'tags', accent: '#d0103a', font: 'inter' },
  { id: 'quill', name: 'Quill', tag: 'Classic', about: 'Elegant serif with a slim left column', cols: 'left', head: 'full', contact: 'side', skill: 'text', accent: '#3f5135', font: 'garamond', photo: 1 },
  { id: 'beacon', name: 'Beacon', tag: 'Creative', about: 'Headings on solid color labels', cols: 'one', head: 'full', contact: 'head', skill: 'bars', accent: '#6a2c91', font: 'figtree', photo: 1 },
  { id: 'monarch', name: 'Monarch', tag: 'Classic', about: 'Dark executive header, formal serif', cols: 'one', head: 'full', contact: 'head', skill: 'dots', accent: '#22262e', font: 'serif4', photo: 1 },
  { id: 'juniper', name: 'Juniper', tag: 'Photo', about: 'Soft tinted sidebar on the right', cols: 'right', head: 'side', contact: 'side', skill: 'dots', accent: '#1d7a8c', font: 'lato', photo: 1 },
];
const tplOf = r => TEMPLATES.find(t => t.id === r.tpl) || TEMPLATES[0];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- color helpers: all page colours are computed to plain hex so the PDF gets the same ones
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const lum = h => rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
function colours(a) {
  if (!/^#[0-9a-f]{6}$/i.test(a)) a = '#1f3a5f';
  const on = lum(a) > .36 ? '#17181b' : '#ffffff';
  let ink = a; for (let i = 0; i < 12 && lum(ink) > .2; i++) ink = mix(ink, '#000000', .12); // readable on white
  // soft companions for the illustrated template, taken from the accent's own hue
  const [R, G, B] = rgb(a), hi = Math.max(R, G, B), lo = Math.min(R, G, B), d = hi - lo, hue = !d ? 230 : 60 * (hi === R ? ((G - B) / d + 6) % 6 : hi === G ? (B - R) / d + 2 : (R - G) / d + 4);
  const hsl = (h, s, l) => hex([0, 8, 4].map(n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }));
  return { p: hsl((hue + 17) % 360, d ? .62 : 0, .81), q: '#f3dfdd', bgc: mix('#ffffff', hsl((hue + 17) % 360, d ? .62 : 0, .6), .07), m: mix(ink, '#ffffff', .3), a, on, ink, on2: mix(on, a, .2), on3: mix(on, a, .68), t: mix('#ffffff', a, .09), t2: mix('#ffffff', a, .28) };
}

// ---- rich text: stored HTML is reduced to flat lines holding only b, i and safe links
function richLines(html) {
  const out = []; let cur = null;
  const open = li => { cur = { li, h: '', t: '' }; out.push(cur); };
  const walk = (n, w) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) {
        const t = c.data.replace(/\s+/g, ' '); if (!t.trim() && !(cur && cur.t)) continue;
        if (!cur) open(false);
        cur.h += w[0] + esc(t) + w[1]; cur.t += t; continue;
      }
      if (c.nodeType !== 1) continue;
      const T = c.tagName;
      if (/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT)$/.test(T)) continue;
      if (T === 'BR') { cur = null; continue; }
      const block = /^(P|DIV|LI|UL|OL|H\d|BLOCKQUOTE|TR)$/.test(T);
      if (T === 'LI') open(true); else if (block && !(cur && cur.li && !cur.t)) cur = null;
      let x = w;
      if (/^(B|STRONG)$/.test(T) || +c.style?.fontWeight >= 600 || c.style?.fontWeight === 'bold') x = [x[0] + '<b>', '</b>' + x[1]];
      if (/^(I|EM)$/.test(T) || c.style?.fontStyle === 'italic') x = [x[0] + '<i>', '</i>' + x[1]];
      const u = T === 'A' && c.getAttribute('href');
      if (u && /^(https?:|mailto:)/i.test(u)) x = [x[0] + `<a href="${esc(u)}">`, '</a>' + x[1]];
      walk(c, x);
      if (block) cur = null;
    }
  };
  walk(new DOMParser().parseFromString(html || '', 'text/html').body, ['', '']);
  return out.filter(l => l.t.trim());
}
function cleanRich(html) {
  let s = '', ul = false;
  for (const l of richLines(html)) {
    if (l.li !== ul) { s += l.li ? '<ul>' : '</ul>'; ul = l.li; }
    s += l.li ? `<li>${l.h}</li>` : `<p>${l.h}</p>`;
  }
  return s + (ul ? '</ul>' : '');
}
const richText = html => richLines(html).map(l => l.t.trim()).join(' ');

// ---- blocks: a section becomes a flat list of pieces, so a page can break between any two
const IC = {
  email: 'M3 5h18v14H3zM3 6l9 7 9-7', phone: 'M7 2h10v20H7zM11 18.5h2', city: 'M12 22c5-6 7-9 7-12a7 7 0 1 0-14 0c0 3 2 6 7 12zM12 7.5v5M9.5 10h5',
  site: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18', link: 'M10 14l4-4M8 11l-3 3a3.5 3.5 0 0 0 5 5l3-3M16 13l3-3a3.5 3.5 0 0 0-5-5l-3 3',
};
const icon = k => `<svg class="ic" viewBox="0 0 24 24"><path d="${IC[k]}" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
const bare = u => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
const href = u => /^https?:\/\//i.test(u) ? u : 'https://' + u;
function contacts(d) {
  const o = [];
  if (d.email) o.push(['email', d.email, /^\S+@\S+$/.test(d.email) ? 'mailto:' + d.email : '']);
  if (d.phone) o.push(['phone', d.phone, 'tel:' + d.phone.replace(/[^\d+]/g, '')]);
  if (d.city) o.push(['city', d.city, '']);
  if (d.site) o.push(['site', bare(d.site), href(d.site)]);
  if (d.linkedin) o.push(['link', bare(d.linkedin), href(d.linkedin)]);
  if (d.extra) o.push(['link', d.extra, '']);
  return o.map(([k, t, u]) => `<span class="ct">${icon(k)}${u ? `<a href="${esc(u)}">${esc(t)}</a>` : `<span>${esc(t)}</span>`}</span>`);
}
const LEVELS = ['', 'Beginner', 'Basic', 'Good', 'Strong', 'Expert'];
const has = v => !!(v && String(v).trim());
const itemFull = i => ['a', 'b', 'c', 'from', 'to'].some(k => has(i[k])) || (i.html && richText(i.html));
const isSide = (s, T) => s.side ?? (['skills', 'langs', 'hobbies'].includes(s.k) || !!T?.side?.includes(s.k));

function descBlocks(html) {
  return richLines(html).map(l => ({ h: l.li ? `<div class="b li"><span class="bu">•</span><div>${l.h}</div></div>` : `<div class="b tx">${l.h}</div>` }));
}
function sectionBlocks(s, T, r, narrow) {
  if (s.off) return [];
  const B = [], chunk = (a, n) => a.reduce((o, x, i) => (i % n ? o[o.length - 1].push(x) : o.push([x]), o), []);
  if (s.k === 'summary' || s.k === 'hobbies') B.push(...descBlocks(s.html));
  else if (s.k === 'skills' || s.k === 'langs') {
    const it = s.items.filter(i => has(i.a)), st = r.skill || T.skill, lv = i => +i.lv || 0;
    if (!it.length) return [];
    const word = i => s.k === 'langs' ? i.b : '';
    if (st === 'tags') B.push({ h: `<div class="b tags">${it.map(i => `<span>${esc(i.a)}${word(i) ? ' · ' + esc(word(i)) : ''}</span>`).join('')}</div>` });
    else if (st === 'text' && !narrow) B.push({ h: `<div class="b tx">${it.map(i => esc(i.a) + (word(i) ? ` (${esc(word(i))})` : '')).join(', ')}</div>` });
    else for (const row of chunk(it, narrow ? 1 : 2)) B.push({ h: `<div class="b sks">${row.map(i => {
      const n = s.k === 'langs' ? ({ Native: 5, Fluent: 5, Advanced: 4, Intermediate: 3, Basic: 2 }[i.b] || 0) : lv(i);
      const m = st === 'text' || !n ? (word(i) ? `<em>${esc(word(i))}</em>` : '') : st === 'bars' ? `<i class="mtr"><i style="width:${n * 20}%"></i></i>`
        : st === 'segs' ? `<i class="sgm">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</i>`
        : `<i class="pips">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</i>`;
      return `<div class="sk ${st}"><span>${esc(i.a)}</span>${m}</div>`;
    }).join('')}</div>` });
  } else for (const i of s.items.filter(itemFull)) {
    const dt = [i.from, i.to].filter(has).map(esc).join(' – '), org = [i.b, i.c].filter(has).map(esc).join(', ');
    const D = descBlocks(i.html), one = T.art ? [i.a, i.b, i.c].filter(has).map(esc).join(', ') : '';
    B.push({ keep: D.length > 0, h: `<div class="b eh"><i class="nub"></i><div class="dt">${dt}</div><div class="tt">${one ? `<b class="ro">${one}</b>` : has(i.a) ? `<b class="ro">${esc(i.a)}</b>` : ''}${org && !one ? `<div class="or">${org}</div>` : ''}</div></div>` }, ...D);
  }
  return B.length ? [{ keep: true, h: `<div class="b h"><span>${esc(s.title)}</span></div>` }, ...B] : [];
}

function pageShell(r, T, n, letter) {
  const [w, h] = PAPER[r.paper] || PAPER.a4, c = colours(r.accent || T.accent), f = FONTS[r.font] || FONTS[T.font], e = document.createElement('div');
  e.className = `pg t-${T.id} c-${letter ? 'one' : T.cols}${n ? ' cont' : ''}${letter ? ' letter' : ''}`;
  e.style.cssText = `width:${w}px;height:${h}px;font-family:"${f[1]}",Inter,${f[2]};--s:${r.size || 1};--g:${r.gap || 1};` + Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(';');
  return e;
}
// one long word in a name shrinks the wide display type instead of breaking
const nameHTML = d => `<div class="nm" style="--nf:${Math.min(1, 9.5 / Math.max(1, ...String(d.name).split(/\s+/).map(w => w.length))).toFixed(3)}">${esc(d.name || 'Your name')}</div>${has(d.title) ? `<div class="jt">${esc(d.title)}</div>` : ''}`;
const photoHTML = (r, T) => T.photo && r.d.photo && r.photoOn !== false && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(r.d.photo) ? `<img class="ph" alt="" src="${r.d.photo}">` : '';

// ---- shapes for the illustrated template, built from curves (only M, C and Z, which pdf.js relies on)
const CUT = 'M12 0C-22 62 16 108 50 142C92 184 62 236 104 266C146 296 196 262 244 270C290 278 322 274 352 256C352 170 352 85 352 0C238 0 126 0 12 0Z'; // photo, 352 x 290
function petal(x, y, deg, len, w) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), n = w * .36, P = (a, b) => `${(x + a * c - b * s).toFixed(1)} ${(y + a * s + b * c).toFixed(1)}`;
  return `M${P(0, -n)}C${P(len * .38, -n)} ${P(len * .52, -w)} ${P(len * .8, -w)}C${P(len * .94, -w)} ${P(len, -w * .55)} ${P(len, 0)}C${P(len, w * .55)} ${P(len * .94, w)} ${P(len * .8, w)}C${P(len * .52, w)} ${P(len * .38, n)} ${P(0, n)}Z`;
}
// Printed-paper grain: specks that thicken toward one corner, light from the top left and shade at the bottom right.
// Two sizes keep the specks equally fine on small petals and large waves. Made once, then shared by the page and the PDF.
const GRAIN = {}; let grainJob, clipNo = 0;
const loadGrain = () => grainJob ||= Promise.all([['w', 200], ['w', 360], ['d', 200], ['d', 360]].map(([k, z], i) => new Promise(ok => {
  const n = z * 2, c = document.createElement('canvas'), x = c.getContext('2d'), im = x.createImageData(n, n), D = im.data; c.width = c.height = n;
  let q = 77 + i * 1013; const rnd = () => { q = q + 0x6D2B79F5 | 0; let t = Math.imul(q ^ q >>> 15, 1 | q); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const raw = new Float32Array(n * n), A = new Uint8Array(n * n);
  for (let j = 0; j < n * n; j++) {
    const u = (j % n) / n, v = Math.floor(j / n) / n, t = (u + v) / 2 + .05 * Math.sin(u * 9 + 2) * Math.cos(v * 8), f = k === 'w' ? 1 - t : t; // the wave keeps the shading from looking ruled
    if (rnd() < .05 + .8 * Math.max(0, f) ** 2.4) raw[j] = 130 + 125 * rnd();
  }
  for (let j = 0; j < n * n; j++) { // soften each speck over its neighbors, so it scales without a grid showing
    const e = (j + 1) % n ? 1 : 0, g = j + n < n * n ? n : 0;
    A[j] = Math.min(255, (raw[j] + raw[j + e] + raw[j + g] + raw[j + g + e]) * .42); D[j * 4] = D[j * 4 + 1] = D[j * 4 + 2] = k === 'w' ? 255 : 8; D[j * 4 + 3] = A[j];
  }
  x.putImageData(im, 0, 0); c.toBlob(b => { if (b) GRAIN[k + z] = { url: URL.createObjectURL(b), alpha: A, n, gray: k === 'w' ? 255 : 8 }; ok(); });
})));
const STRENGTH = { a: [.42, .5], p: [.75, .2], q: [.85, .13] }; // light and shade, per fill
function shape(f, d) {
  const v = d.match(/-?[\d.]+/g).map(Number), xs = v.filter((_, i) => !(i % 2)), ys = v.filter((_, i) => i % 2), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0;
  const z = Math.max(W, H) <= 200 ? 200 : 360, id = 'gr' + ++clipNo, at = `x="${(x0 + (W - z) / 2).toFixed(1)}" y="${(y0 + (H - z) / 2).toFixed(1)}" width="${z}" height="${z}"`;
  return `<g><path fill="var(--${f})" d="${d}"/><clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${['w', 'd'].map((k, i) => GRAIN[k + z] ? `<image data-g="${k + z}" href="${GRAIN[k + z].url}" ${at} opacity="${STRENGTH[f][i]}" decoding="sync"/>` : '').join('')}</g></g>`;
}
function artHTML(r, n, letter) {
  const [w, h] = PAPER[r.paper] || PAPER.a4, S = [], add = (f, ...d) => d.forEach(x => S.push(shape(f, x))), Y = v => (h + v).toFixed(1), X = v => (w + v).toFixed(1);
  add('q', `M96 ${Y(4)}C104 ${Y(-52)} 146 ${Y(-92)} 204 ${Y(-94)}C262 ${Y(-96)} 268 ${Y(-52)} 318 ${Y(-40)}C346 ${Y(-33)} 352 ${Y(-14)} 354 ${Y(4)}Z`);
  add('p', `M-4 ${Y(-148)}C34 ${Y(-150)} 28 ${Y(-92)} 62 ${Y(-78)}C98 ${Y(-63)} 126 ${Y(-88)} 154 ${Y(-56)}C172 ${Y(-35)} 170 ${Y(-14)} 190 ${Y(4)}C126 ${Y(4)} 60 ${Y(4)} -4 ${Y(4)}Z`);
  add('q', `M${X(4)} ${Y(-196)}C${X(-40)} ${Y(-192)} ${X(-22)} ${Y(-134)} ${X(-54)} ${Y(-108)}C${X(-88)} ${Y(-80)} ${X(-116)} ${Y(-62)} ${X(-104)} ${Y(4)}C${X(-68)} ${Y(4)} ${X(-32)} ${Y(4)} ${X(4)} ${Y(4)}Z`);
  add('a', ...[[-158, 172, 17], [-131, 142, 19], [-103, 128, 21], [-74, 132, 21], [-46, 140, 18]].map(([d, l, k]) => petal(392, h + 26, d, l, k)), `M318 ${Y(8)}C334 ${Y(-34)} 446 ${Y(-34)} 466 ${Y(8)}Z`);
  if (!letter) add('p', petal(w + 14, h * .56, -146, 74, 19), petal(w + 16, h * .56 + 20, 180, 66, 17), petal(w + 14, h * .56 + 42, 145, 76, 19));
  if (!letter && !n) { add('p', CUT.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${+a + w - 350} ${b}`)); }
  const over = !letter && !n ? `<svg class="art ov" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${[petal(w + 24, 282, 178, 196, 21), petal(w + 24, 290, 151, 152, 21), petal(w + 22, 296, 122, 108, 18)].map(d => shape('a', d)).join('')}</svg>` : '';
  const ph = !letter && !n && photoHTML(r, tplOf(r));
  return `<svg class="art" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${S.join('')}</svg>${ph ? ph.replace('class="ph"', `class="cut" style="clip-path:path('${CUT}')"`) : ''}${over}`;
}

// Lays the resume out at full size inside `stage` (which must be in the document) and returns the page elements.
function layout(r, stage, kind = 'resume') {
  const T = tplOf(r), letter = kind === 'letter', two = !letter && T.cols !== 'one', d = r.d, pages = [];
  stage.replaceChildren();
  const ph = photoHTML(r, T), ct = contacts(d);
  const headMain = !letter && T.head === 'side', sideContact = two && T.contact === 'side';
  let main = [], side = [];
  if (letter) {
    const L = r.letter || {}, x = (t, c = '') => has(t) && main.push({ h: `<div class="b tx ${c}">${esc(t).replace(/\n/g, '<br>')}</div>` });
    x(L.date, 'ld'); x([L.to, L.role, L.company, L.address].filter(has).join('\n'), 'la'); x(L.subject, 'ls');
    main.push(...descBlocks(L.html).map(b => ({ h: b.h.replace('class="b ', 'class="b lp ') }))); x(L.sign, 'lg');
  } else {
    if (headMain) { main.push({ h: `<div class="b hd inl">${nameHTML(d)}</div>` }); if (ph) side.push({ h: `<div class="b pw">${ph}</div>` }); }
    if (sideContact && ct.length) side.push({ keep: true, h: `<div class="b h"><span>${esc(r.contactTitle || 'Contact')}</span></div>` }, ...ct.map(c => ({ h: `<div class="b cb">${c}</div>` })));
    // Illustrated template: name, title and profile open the wide column, so whatever follows closes up under them at any length.
    // The narrow column starts lower, clear of the photo. A short profile is set larger.
    const top = T.art && r.sections.find(s => s.k === 'summary' && !s.off && richText(s.html));
    if (T.art) {
      const short = top && richText(top.html).length <= 420, L = top ? descBlocks(top.html) : [];
      main.push({ h: `<div class="b hd inl"><div class="hn">${nameHTML(d)}${short ? L.map(b => b.h.replace('class="b ', 'class="in1 ')).join('') : ''}</div></div>` });
      if (!short) main.push(...L.map(b => ({ h: b.h.replace('class="b ', 'class="b in2 ') })));
    }
    for (const s of r.sections) if (s !== top) (two && isSide(s, T) ? side : main).push(...sectionBlocks(s, T, r, two && isSide(s, T)));
  }
  const make = () => {
    const n = pages.length, p = pageShell(r, T, n, letter);
    const inHead = letter || T.contact === 'head' || !two ? `<div class="cl">${ct.join('')}</div>` : '';
    const header = !n && (letter || !(headMain || T.art)) ? `<div class="hd">${letter || T.art ? '' : ph}<div class="hn">${nameHTML(d)}${inHead}</div></div>` : '';
    p.innerHTML = `${T.art ? artHTML(r, n, letter) : ''}${two ? '<div class="sbg"></div>' : ''}${header}<div class="bd">${two && T.cols === 'left' ? '<div class="col sd"></div>' : ''}<div class="col mn"></div>${two && T.cols === 'right' ? '<div class="col sd"></div>' : ''}</div>`;
    stage.append(p); pages.push(p); return p;
  };
  const flow = (blocks, sel) => {
    let n = 0, i = 0, tries = 0;
    while (i < blocks.length) {
      const p = pages[n] || make(), col = p.querySelector(sel);
      if (!col) break;
      col.insertAdjacentHTML('beforeend', blocks.slice(i).map(b => b.h).join(''));
      const kids = [...col.children], lim = p.getBoundingClientRect().bottom - parseFloat(getComputedStyle(p).paddingBottom) + .5;
      let k = kids.findIndex(x => x.getBoundingClientRect().bottom > lim);
      if (k < 0) break;
      while (k > 0 && blocks[i + k - 1].keep) k--; // a heading never sits alone at the foot of a page
      if (k === 0 && (tries++ || n > 0)) k = 1;    // a single piece taller than a page still has to go somewhere
      kids.slice(k).forEach(x => x.remove());
      i += k; n++; if (k) tries = 0;
    }
  };
  make();
  if (T.art && !letter) { // when the opening nearly reaches the narrow column's first heading, line the two up
    const m = pages[0].querySelector('.mn'); m.innerHTML = main[0].h; const h = m.firstElementChild.getBoundingClientRect().height, to = 346;
    if (h < to && h > to - 80 && !main[1]?.h.includes(' in2 ')) main[0].h = main[0].h.replace('class="b hd inl"', `class="b hd inl al" style="min-height:${to}px"`);
    m.replaceChildren();
  }
  flow(main, '.mn'); if (two) flow(side, '.sd');
  return pages;
}
