// The app: home screen, editor, saving. Data stays in this browser (one localStorage entry per resume).
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const app = $('#app'), stage = $('#stage'), dlg = $('#dlg'), HOSTED = !!window.claude?.use;
const I = Object.fromEntries(Object.entries({
  back: 'M15 5l-7 7 7 7', undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0 0 12', down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6', x: 'M6 6l12 12M18 6L6 18', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  more: 'M5 12h.01M12 12h.01M19 12h.01', edit: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', look: 'M4 4h16v16H4zM4 9h16M10 9v11', eye: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', hide: 'M3 3l18 18M2 12c5-8 15-8 20 0-5 8-15 8-20 0z', plus: 'M12 5v14M5 12h14',
}).map(([k, d]) => [k, `<svg viewBox="0 0 24 ${/undo|redo/.test(k) ? 28 : 24}" aria-hidden="true"><path d="${d}"/></svg>`]));

// ---------- saving
const KEY = 'gp:r:'; let R = [], cur = null, saveBad = false;
const num = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d, str = v => typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 20000) : '';
// Anything read back from storage, a backup or a link passes through here, so a damaged or hostile file can't break the page.
function normalise(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.sections)) return null;
  const r = blankResume(TEMPLATES.some(t => t.id === x.tpl) ? x.tpl : 'slate'), pick = (o, s) => Object.fromEntries(Object.keys(o).map(k => [k, str(s?.[k])]));
  Object.assign(r, { id: /^[a-z0-9]{4,12}$/.test(x.id) ? x.id : uid(), name: str(x.name) || 'My resume', updated: +x.updated || Date.now(), accent: /^#[0-9a-f]{6}$/i.test(x.accent) ? x.accent : '', font: Object.hasOwn(FONTS, x.font) ? x.font : '',
    size: num(x.size, .75, 1.25, 1), gap: num(x.gap, .4, 1.8, 1), paper: x.paper === 'letter' ? 'letter' : 'a4', skill: ['bars', 'dots', 'segs', 'tags', 'text'].includes(x.skill) ? x.skill : '', photoOn: x.photoOn !== false });
  r.d = { ...pick(r.d, x.d), photo: typeof x.d?.photo === 'string' && x.d.photo.length < 6e5 && x.d.photo.startsWith('data:image/') ? x.d.photo : '' };
  r.letter = pick(r.letter, x.letter); r.letter.html = cleanRich(r.letter.html);
  const id = v => /^[a-z0-9]{4,12}$/.test(v) ? v : uid();
  r.sections = x.sections.filter(s => s && Object.hasOwn(KINDS, s.k)).slice(0, 40).map(s => {
    const o = { id: id(s.id), k: s.k, title: str(s.title) || KINDS[s.k].title, off: !!s.off }; if (typeof s.side === 'boolean') o.side = s.side;
    if (KINDS[s.k].text) o.html = cleanRich(str(s.html));
    else o.items = (Array.isArray(s.items) ? s.items : []).filter(Boolean).slice(0, 80).map(i => ({ id: id(i.id), a: str(i.a), b: str(i.b), c: str(i.c), from: str(i.from), to: str(i.to), html: cleanRich(str(i.html)), lv: num(i.lv, 0, 5, 0) }));
    return o;
  });
  return r;
}
function loadAll() {
  try { R = Object.keys(localStorage).filter(k => k.startsWith(KEY)).map(k => { try { return normalise(JSON.parse(localStorage[k])); } catch { return null; } }).filter(Boolean); } catch { saveBad = true; }
}
function store(r) {
  try { localStorage.setItem(KEY + r.id, JSON.stringify(r)); saveBad = false; }
  catch { if (!saveBad) toast('This browser is not saving. Download a backup before you close the page.'); saveBad = true; }
}
const drop = r => { R = R.filter(x => x !== r); try { localStorage.removeItem(KEY + r.id); } catch { } };
const addResume = r => { R.push(r); store(r); navigator.storage?.persist?.().catch(() => { }); return r; };

// ---------- undo
let hist = [], at = 0, hTimer, sTimer;
const snap = () => JSON.stringify({ ...cur, updated: 0 });
function changed(now) {
  cur.updated = Date.now(); clearTimeout(sTimer); sTimer = setTimeout(() => cur && store(cur), 250);
  clearTimeout(hTimer); if (now) commit(); else hTimer = setTimeout(commit, 500);
  preview(); meter();
}
function commit() {
  if (!cur) return; const s = snap(); if (s === hist[at]) return;
  hist = hist.slice(Math.max(0, at - 60), at + 1); hist.push(s); at = hist.length - 1; undoState();
}
function undoState() { const u = $('[data-act=undo]'), r = $('[data-act=redo]'); if (u) { u.disabled = at < 1; r.disabled = at >= hist.length - 1; } }
function step(n) {
  clearTimeout(hTimer); commit(); if (!hist[at + n]) return; at += n;
  const o = JSON.parse(hist[at]); for (const k of Object.keys(cur)) delete cur[k]; Object.assign(cur, o, { updated: Date.now() }); store(cur); drawPane(); $('#rname').value = cur.name; preview(); undoState();
}
const flush = () => { if (cur) { clearTimeout(sTimer); store(cur); } };
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && flush());

// ---------- messages
let tTimer;
function toast(msg, label, fn) {
  const t = $('#toast'); t.textContent = msg; clearTimeout(tTimer);
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.classList.remove('on'); fn(); }; t.append(b); }
  t.classList.add('on'); tTimer = setTimeout(() => t.classList.remove('on'), label ? 7000 : 3500);
}
function sheetDlg(html) { dlg.innerHTML = `<button class="ib x" data-act="close" aria-label="Close">${I.x}</button>${html}`; if (!dlg.open) dlg.showModal(); }
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

// ---------- drawing pages
const seen = {};
const fontsFor = async r => { const f = FONTS[r.font] || FONTS[tplOf(r).font]; if (tplOf(r).art) await loadGrain(); return seen[f[1]] ||= Promise.all(['', 'bold ', 'italic ', 'italic bold '].map(s => document.fonts.load(`${s}16px "${f[1]}"`)).concat(document.fonts.load('bold 16px "Archivo Wide"'))).catch(() => { }); };
const ro = new ResizeObserver(es => es.forEach(e => scale(e.target)));
function scale(s) { const p = s.firstElementChild; if (p) p.style.transform = `scale(${s.clientWidth / parseFloat(p.style.width)})`; }
function mount(s, pg) { s.style.aspectRatio = `${parseFloat(pg.style.width)}/${parseFloat(pg.style.height)}`; s.replaceChildren(pg); pg.inert = true; ro.observe(s); scale(s); }
let queue = [], busy = false;
async function pump() {
  if (busy) return; busy = true;
  while (queue.length) { const [el, r] = queue.shift(); if (!el.isConnected) continue; await fontsFor(r); mount(el, layout(r, stage)[0]); await new Promise(f => setTimeout(f)); }
  busy = false;
}
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target._r) { io.unobserve(e.target); queue.push([e.target, e.target._r]); pump(); } }), { rootMargin: '400px' });
const thumb = (el, r) => { const [w, h] = PAPER[r.paper]; el.style.aspectRatio = `${w}/${h}`; el._r = r; io.observe(el); };

// ---------- home
let filter = 'All';
function home() {
  flush(); cur = null; document.title = 'Good Paper resume builder'; R.sort((a, b) => b.updated - a.updated);
  app.innerHTML = `<div class="home"><header class="mast"><div class="wrap"><div class="brand"><span><img src="icons/icon-192.png" alt="">Good Paper</span></div>
    ${R.length ? `<h1>Your resumes</h1><div class="mine">${R.map(r => `<div class="card"><button class="open" data-act="open" data-id="${r.id}" aria-label="Open ${esc(r.name)}"><span class="sheet"></span></button><div class="row"><div><b>${esc(r.name)}</b><small>${esc(when(r.updated))}</small></div><button class="ib" data-act="menu" data-id="${r.id}" aria-label="Options for ${esc(r.name)}">${I.more}</button></div></div>`).join('')}</div>`
      : `<h1>Pick a template to start</h1><p>Fill it in on your phone or computer and save a PDF. No account. Your resumes stay in this browser.</p>`}</div></header>
    <main class="wrap pick">${R.length ? '<h2>Start a new one</h2>' : ''}<div class="chips" ${R.length ? '' : 'style="margin-top:0"'}>${['All', ...new Set(TEMPLATES.map(t => t.tag))].map(t => `<button class="chip" data-act="filter" data-v="${t}" aria-pressed="${t === filter}">${t}</button>`).join('')}</div><div class="gal"></div></main>
    <footer class="foot"><div class="wrap"><div><h2>Keep a backup</h2><p>Resumes are stored only in this browser. Save a backup file now and then, or to move them to another device.</p><div class="bs">${R.length ? '<button class="btn" data-act="backup">Download backup</button>' : ''}<button class="btn alt" data-act="restore">Open a backup</button></div></div>
    <div><h2>Use it like an app</h2><p>${HOSTED ? 'Once this is on its own web address, you can add it to your home screen and it works offline.' : 'On iPhone, tap Share, then Add to Home Screen. On Android, open the browser menu and tap Install or Add to Home screen. It then works offline, and iPhones are less likely to clear your saved resumes.'}</p></div></div></footer></div>`;
  $$('.card').forEach((c, i) => thumb($('.sheet', c), R[i])); gallery(); scrollTo(0, 0);
}
function gallery() {
  const g = $('.gal'); g.innerHTML = '';
  for (const t of TEMPLATES.filter(t => filter === 'All' || t.tag === filter)) {
    g.insertAdjacentHTML('beforeend', `<button class="tp" data-act="use" data-v="${t.id}"><span class="sheet"></span><b>${t.name}</b><small>${t.about}</small></button>`); thumb($('.tp:last-child .sheet', g), sampleResume(t.id));
  }
}
const when = t => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5 + .5); return d < 1 ? 'Edited today' : d < 2 ? 'Edited yesterday' : 'Edited ' + new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); };

// ---------- editor
let ui = { tab: 'edit', kind: 'resume', open: 'd', item: '' };
function edit(r, push = true) {
  cur = r; pasted = aboutMe = letterText = advert = ''; hist = [snap()]; at = 0; ui = { tab: 'edit', kind: 'resume', open: 'd', item: '' }; if (push) try { history.pushState({ ed: 1 }, ''); } catch { }
  document.title = r.name + ' - Good Paper';
  app.innerHTML = `<div class="ed"><header class="bar"><button class="ib" data-act="home" aria-label="Back to your resumes">${I.back}</button><input id="rname" aria-label="Resume name" maxlength="80" value="${esc(r.name)}" autocomplete="off"><button class="ib" data-act="undo" aria-label="Undo">${I.undo}</button><button class="ib" data-act="redo" aria-label="Redo">${I.redo}</button><button class="btn" data-act="pdf">PDF</button></header>
    <div class="tabs" role="tablist">${[['edit', 'Edit', 'edit'], ['design', 'Design', 'look'], ['preview', 'Preview', 'eye']].map(([k, l, i]) => `<button class="tab" role="tab" data-act="tab" data-v="${k}" aria-selected="${k === 'edit'}">${I[i]}${l}</button>`).join('')}</div>
    <div class="pane"></div><div class="desk"><div class="meta"></div><div class="pages"></div></div></div>`;
  $('.tabs').style.order = 3; drawPane(); undoState(); preview();
}
const fld = (path, label, val, ph = '', x = '') => `<label class="fl ${x.includes('w2') ? 'w2' : ''}"><span>${label}</span><input class="in" id="f-${path.replace(/\W/g, '-')}" data-p="${path}" value="${esc(val)}" placeholder="${esc(ph)}" ${x.replace('w2', '')}></label>`;
const rich = (path, label, html, ph, phrases) => `<div class="fl w2 rt"><span id="l-${path.replace(/\W/g, '-')}">${label}</span><div class="rb"><button class="ib" data-act="fmt" data-v="bold" aria-label="Bold"><b>B</b></button><button class="ib" data-act="fmt" data-v="italic" aria-label="Italic"><i>I</i></button><button class="ib" data-act="fmt" data-v="insertUnorderedList" aria-label="Bullet list">${I.list}</button>${phrases ? '<button class="ph2" data-act="phrases">Suggestions</button>' : ''}</div><div class="in ce" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="l-${path.replace(/\W/g, '-')}" data-r="${path}" data-ph="${esc(ph)}">${html}</div></div>`;

function drawPane() {
  const p = $('.pane'), y = p.scrollTop, r = cur, seg = `<div class="seg">${[['resume', 'Resume'], ['letter', 'Cover letter']].map(([k, l]) => `<button data-act="kind" data-v="${k}" aria-pressed="${ui.kind === k}">${l}</button>`).join('')}</div>`;
  p.innerHTML = ui.tab === 'design' ? design() : seg + (ui.kind === 'letter' ? letterForm() : `<div class="meter"></div>${personal()}${r.sections.map(secHTML).join('')}<div class="h3">Add a section</div><div class="adds" style="margin-top:0">${Object.entries(KINDS).filter(([k, v]) => v.multi || !r.sections.some(s => s.k === k)).map(([k, v]) => `<button class="chip" data-act="addsec" data-v="${k}">${v.title}</button>`).join('')}</div><p class="note extra">Already have the text? <button class="now" data-act="paste">Paste it from an AI or a document</button></p>`);
  p.scrollTop = y; if (ui.tab === 'design') { const base = r; $$('.dg .tp').forEach(b => thumb($('.sheet', b), { ...base, tpl: b.dataset.v, accent: '', font: '' })); } meter();
}
function meter() {
  const m = $('.meter'); if (!m || !cur) return; const c = CHECKS(cur), s = c.reduce((a, x) => a + (x[1] ? x[0] : 0), 0), n = c.find(x => !x[1]);
  m.innerHTML = `<div class="t"><span>${s === 100 ? 'All the essentials are in' : 'Resume progress'}</span><span>${s}%</span></div><div class="tr"><i style="width:${s}%"></i></div>${n ? `<button data-act="goto" data-v="${n[3]}">Next: ${n[2]}</button>` : ''}`;
}
function personal() {
  const d = cur.d, o = ui.open === 'd', t = tplOf(cur);
  return `<section class="sec ${o ? 'open' : ''}"><div class="sh"><button class="tg" data-act="sec" data-id="d" aria-expanded="${o}">Personal details<span class="ib chev">${I.down}</span></button></div>${o ? `<div class="sb"><div class="grid">
    <div class="photo w2">${d.photo ? `<img src="${esc(d.photo)}" alt="Your photo">` : '<div class="no">Photo</div>'}<div><div class="bs"><button class="btn soft" data-act="photo">${d.photo ? 'Change' : 'Add photo'}</button>${d.photo ? '<button class="btn soft" data-act="nophoto">Remove</button>' : ''}</div>${t.photo ? '' : `<p class="note">The ${t.name} template does not show a photo.</p>`}</div></div>
    ${fld('d.name', 'Full name', d.name, 'First and last name', 'w2 autocomplete="name"')}${fld('d.title', 'Job title you want', d.title, 'Store manager', 'w2 autocomplete="organization-title"')}${fld('d.email', 'Email', d.email, 'you@example.com', 'w2 type="email" inputmode="email" autocomplete="email" autocapitalize="off"')}
    ${fld('d.phone', 'Phone', d.phone, '', 'type="tel" autocomplete="tel"')}${fld('d.city', 'City', d.city, 'Austin, TX', '')}${fld('d.linkedin', 'LinkedIn', d.linkedin, 'linkedin.com/in/you', 'w2 inputmode="url" autocapitalize="off"')}${fld('d.site', 'Website or portfolio', d.site, '', 'w2 inputmode="url" autocapitalize="off"')}${fld('d.extra', 'Anything else', d.extra, "Driver's license, work permit", 'w2')}</div></div>` : ''}</section>`;
}
function secHTML(s, n) {
  const K = KINDS[s.k], o = ui.open === s.id, cnt = s.items?.filter(itemFull).length;
  let b = '';
  if (o) {
    const two = tplOf(cur).cols !== 'one';
    b = `<div class="sb"><div class="tools"><button class="ib" data-act="mvsec" data-v="-1" ${n ? '' : 'disabled'} aria-label="Move section up">${I.up}</button><button class="ib" data-act="mvsec" data-v="1" ${n < cur.sections.length - 1 ? '' : 'disabled'} aria-label="Move section down">${I.down}</button><button class="ib" data-act="hidesec" aria-pressed="${!!s.off}" aria-label="${s.off ? 'Show section' : 'Hide section'}">${s.off ? I.hide : I.eye}</button><button class="ib" data-act="delsec" aria-label="Delete section">${I.trash}</button>${two ? `<button class="now" data-act="side" style="margin-left:8px">Move to ${isSide(s, tplOf(cur)) ? 'wide' : 'narrow'} column</button>` : ''}</div>
      <div class="grid" style="margin-bottom:14px">${fld(`s.${s.id}.title`, 'Heading', s.title, K.title, 'w2')}</div>`;
    if (K.text) b += rich(`s.${s.id}.html`, 'Text', s.html, K.hint);
    else {
      if (K.rows) b += s.items.map((i, j) => `<div class="rw" data-item="${i.id}"><input class="in" data-p="i.${s.id}.${i.id}.a" value="${esc(i.a)}" placeholder="${j ? '' : K.f[0][2]}" aria-label="${K.f[0][1]}">${s.k === 'langs' ? `<select class="in" data-p="i.${s.id}.${i.id}.b" aria-label="Level">${LANG_LEVELS.map(l => `<option ${l === i.b ? 'selected' : ''} value="${l}">${l || 'Level'}</option>`).join('')}</select>` : `<select class="in" data-p="i.${s.id}.${i.id}.lv" aria-label="Level">${LEVELS.map((l, k) => `<option value="${k}" ${k === (i.lv || 0) ? 'selected' : ''}>${l || 'No level'}</option>`).join('')}</select>`}<button class="ib" data-act="delitem" aria-label="Remove">${I.x}</button></div>`).join('');
      else b += s.items.map((i, j) => itemHTML(s, i, j, K)).join('');
      b += `<div class="adds"><button class="btn soft" data-act="additem">${I.plus}${K.add}</button><button class="now" data-act="pastelist">Paste several</button></div>`;
    }
    b += '</div>';
  }
  return `<section class="sec ${o ? 'open' : ''} ${s.off ? 'off' : ''}" data-sec="${s.id}"><div class="sh"><button class="tg" data-act="sec" data-id="${s.id}" aria-expanded="${o}"><span>${esc(s.title)}</span>${s.off ? '<small>Hidden</small>' : cnt ? `<small>${cnt}</small>` : ''}<span class="ib chev">${I.down}</span></button></div>${b}</section>`;
}
function itemHTML(s, i, j, K) {
  const o = ui.item === i.id;
  return `<div class="it ${o ? 'open' : ''}" data-item="${i.id}"><div class="ih"><button class="ig" data-act="item" aria-expanded="${o}"><span><b>${esc(i.a || i.b) || 'New entry'}</b><small>${esc([i.a && i.b, [i.from, i.to].filter(has).join(' – ')].filter(has).join(', '))}</small></span><span class="ib chev">${I.down}</span></button></div>${o ? `<div class="ibd"><div class="grid">${K.f.map(([k, l, ph]) => fld(`i.${s.id}.${i.id}.${k}`, l, i[k], ph, /^[abc]$/.test(k) ? 'w2' : '')).join('')}
    ${K.f.some(f => f[0] === 'to') && K.f.some(f => f[0] === 'from') ? '<div class="w2" style="margin-top:-10px"><button class="now" data-act="present">I still do this</button></div>' : ''}${rich(`i.${s.id}.${i.id}.html`, K.desc, i.html, K.phrases ? 'Use the list button for bullet points. Start with a verb and add numbers where you can.' : '', K.phrases)}</div>
    <div class="tools" style="margin:8px 0 0 -10px"><button class="ib" data-act="mvitem" data-v="-1" ${j ? '' : 'disabled'} aria-label="Move up">${I.up}</button><button class="ib" data-act="mvitem" data-v="1" ${j < s.items.length - 1 ? '' : 'disabled'} aria-label="Move down">${I.down}</button><button class="ib" data-act="delitem" aria-label="Delete entry">${I.trash}</button></div></div>` : ''}</div>`;
}
function letterForm() {
  const l = cur.letter;
  return `<p class="note" style="margin-bottom:16px">Your name and contact details come from the resume, and the letter uses the same template.</p><div class="grid">${fld('l.to', 'Who it is to', l.to, 'Hiring Manager', 'w2')}${fld('l.company', 'Company', l.company, '', 'w2')}${fld('l.address', 'Company address', l.address, '', 'w2')}${fld('l.date', 'Date', l.date, today(), 'w2')}${fld('l.subject', 'Subject line', l.subject, 'Application for store manager', 'w2')}
  ${rich('l.html', 'Letter', l.html, 'Dear Hiring Manager, ...')}<label class="fl w2"><span>Sign-off</span><textarea class="in" rows="2" data-p="l.sign" placeholder="Sincerely,&#10;Your name">${esc(l.sign)}</textarea></label></div>${richText(l.html) ? '' : '<div class="adds"><button class="btn soft" data-act="starter">Start from an outline</button></div>'}<p class="note extra">Already have the text? <button class="now" data-act="paste">Paste it from an AI or a document</button></p>`;
}
const SWATCH = ['#1b1c1f', '#1f3a5f', '#2b50d8', '#1d7a8c', '#0f6b5c', '#3f5135', '#b3401f', '#d0103a', '#5a1f2b', '#6a2c91', '#e8442e', '#e0a100'];
function design() {
  const r = cur, T = tplOf(r), a = (r.accent || T.accent).toLowerCase(), f = r.font || T.font;
  return `<div class="h3">Template</div><div class="dg">${TEMPLATES.map(t => `<button class="tp" data-act="tpl" data-v="${t.id}" aria-pressed="${t.id === T.id}"><span class="sheet"></span><b>${t.name}</b></button>`).join('')}</div>
  <div class="h3">Color</div><div class="sw">${SWATCH.map(c => `<button data-act="accent" data-v="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${c === a}"></button>`).join('')}<label title="Any colour"><input type="color" id="anyc" value="${a}" aria-label="Pick any colour"></label></div>
  <div class="h3">Font</div><div class="fonts">${Object.entries(FONTS).map(([k, v]) => `<button data-act="font" data-v="${k}" style="font-family:'${v[1]}',${v[2]}" aria-pressed="${k === f}">${v[0]}</button>`).join('')}</div>
  <div class="h3">Size and spacing</div><label class="rg">Text size<input type="range" data-n="size" min=".75" max="1.25" step=".01" value="${r.size}"></label><label class="rg">Spacing<input type="range" data-n="gap" min=".4" max="1.8" step=".05" value="${r.gap}"></label><div class="adds"><button class="btn soft" data-act="fit">Fit to one page</button><button class="btn soft" data-act="resetsize">Reset</button></div>
  <div class="h3">Skill levels</div><div class="seg">${[['bars', 'Bars'], ['dots', 'Dots'], ['segs', 'Blocks'], ['tags', 'Tags'], ['text', 'Text']].map(([k, l]) => `<button data-act="skill" data-v="${k}" aria-pressed="${(r.skill || T.skill) === k}">${l}</button>`).join('')}</div>
  <div class="h3">Page</div><div class="seg">${[['letter', 'US Letter'], ['a4', 'A4']].map(([k, l]) => `<button data-act="paper" data-v="${k}" aria-pressed="${r.paper === k}">${l}</button>`).join('')}</div>${T.photo && r.d.photo ? `<label class="ck"><input type="checkbox" id="phon" ${r.photoOn ? 'checked' : ''}>Show my photo</label>` : ''}`;
}

let pTimer, pTok = 0;
function preview(now) { clearTimeout(pTimer); pTimer = setTimeout(drawPreview, now ? 0 : 180); }
async function drawPreview() {
  const desk = $('.desk'); if (!desk || !cur || !desk.offsetParent) return; const k = ++pTok, r = cur; await fontsFor(r); if (k !== pTok || cur !== r) return;
  const pgs = layout(r, stage, ui.kind), box = $('.pages', desk);
  while (box.children.length > pgs.length) { ro.unobserve(box.lastChild); box.lastChild.remove(); }
  pgs.forEach((p, i) => { let s = box.children[i]; if (!s) { s = document.createElement('div'); s.className = 'sheet'; box.append(s); } mount(s, p); });
  $('.meta', desk).textContent = pgs.length === 1 ? '1 page' : pgs.length + ' pages';
}

// ---------- typing
function target(path) {
  const [t, a, b, c] = path.split('.');
  if (t === 'd') return [cur.d, a]; if (t === 'l') return [cur.letter, a];
  const s = cur.sections.find(x => x.id === a); return t === 's' ? [s, b] : [s?.items.find(i => i.id === b), c];
}
app.addEventListener('input', e => {
  const t = e.target; if (!cur) return;
  if (t.id === 'rname') { cur.name = t.value; document.title = (t.value || 'Untitled') + ' - Good Paper'; return changed(); }
  if (t.id === 'anyc') { cur.accent = t.value; return changed(); }
  if (t.id === 'phon') { cur.photoOn = t.checked; return changed(true); }
  if (t.dataset.n) { cur[t.dataset.n] = +t.value; return changed(); }
  const p = t.dataset.p || t.dataset.r; if (!p) return; const [o, k] = target(p); if (!o) return;
  o[k] = t.dataset.r ? cleanRich(t.innerHTML) : k === 'lv' ? +t.value : t.value;
  if (t.dataset.r && !t.textContent.trim() && !$('li', t)) t.innerHTML = '';
  const it = t.closest('.it'); if (it && (k === 'a' || k === 'b')) $('.ig b', it).textContent = o.a || o.b || 'New entry';
  if (p.startsWith('s.') && k === 'title') $('.tg span', t.closest('.sec')).textContent = t.value;
  changed();
});
app.addEventListener('paste', e => { if (!e.target.closest?.('.ce')) return; e.preventDefault(); const c = e.clipboardData, h = c.getData('text/html'), t = c.getData('text/plain'); const lines = t.split(/\n+/).map(x => x.trim()).filter(Boolean);
  document.execCommand('insertHTML', false, h ? cleanRich(h) : lines.length < 2 ? esc(t) : cleanRich(lines.map(l => /^[•●▪\-*]\s+/.test(l) ? `<li>${esc(l.replace(/^\S\s+/, ''))}</li>` : `<p>${esc(l)}</p>`).join(''))); });
app.addEventListener('focusin', e => { if (e.target.matches('.ce')) { try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { } } });
app.addEventListener('mousedown', e => { if (e.target.closest('[data-act=fmt]')) e.preventDefault(); }); // keep the text selection
app.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && cur && !e.target.matches('input,textarea,.ce')) { e.preventDefault(); step(e.shiftKey ? 1 : -1); }
  if (e.key === 'Enter' && e.target.closest('.rw') && e.target.matches('input')) { e.preventDefault(); act.additem(e.target); } });

// ---------- buttons
const secOf = b => cur.sections.find(s => s.id === b.closest('.sec').dataset.sec), move = (a, i, n) => { const [x] = a.splice(i, 1); a.splice(i + n, 0, x); }, byId = b => R.find(r => r.id === b.dataset.id);
const redraw = () => { drawPane(); changed(true); };
const undoable = msg => { redraw(); toast(msg, 'Undo', () => cur && step(-1)); };
const act = {
  close: () => dlg.close(),
  open: b => edit(byId(b)), home: () => { if (history.state?.ed) history.back(); else home(); }, undo: () => step(-1), redo: () => step(1),
  filter: b => { filter = b.dataset.v; $$('.chip').forEach(c => c.setAttribute('aria-pressed', c === b)); gallery(); },
  use: b => { const t = TEMPLATES.find(t => t.id === b.dataset.v), last = R.find(r => has(r.d.name)); sheetDlg(`<h2>Start with ${t.name}</h2><p class="note">You can switch template at any time without losing anything.</p><label class="fl" style="margin-top:14px"><span>Name this resume</span><input class="in" id="newname" placeholder="Mom, or Warehouse jobs" maxlength="80"></label><div class="st"><button class="btn" data-act="new" data-v="${t.id}" data-w="blank">Start empty</button>${last ? `<button class="btn alt" data-act="new" data-v="${t.id}" data-w="copy" data-id="${last.id}">Copy from ${esc(last.name)}</button>` : ''}<button class="btn alt" data-act="new" data-v="${t.id}" data-w="sample">Start from the example</button></div>`); },
  new: b => {
    const w = b.dataset.w, src = byId(b), r = w === 'sample' ? sampleResume(b.dataset.v) : w === 'copy' ? { ...structuredClone(src), id: uid(), tpl: b.dataset.v, accent: '', font: '', updated: Date.now() } : blankResume(b.dataset.v);
    const n = $('#newname').value.trim(); r.name = n || (w === 'copy' ? src.name + ' copy' : w === 'sample' ? r.name : 'My resume'); dlg.close(); edit(addResume(r));
  },
  menu: b => { const r = byId(b); sheetDlg(`<h2>${esc(r.name)}</h2><div class="st"><button class="btn" data-act="open2" data-id="${r.id}">Edit</button><button class="btn alt" data-act="dup" data-id="${r.id}">Make a copy for another job</button>${HOSTED ? '' : `<button class="btn alt" data-act="link" data-id="${r.id}">Send to another device</button>`}<button class="btn alt" data-act="backup" data-id="${r.id}">Download backup</button><button class="btn bad" data-act="del" data-id="${r.id}">Delete</button></div>`); },
  open2: b => { dlg.close(); edit(byId(b)); },
  dup: b => { const r = byId(b); dlg.close(); addResume({ ...structuredClone(r), id: uid(), name: r.name + ' copy', updated: Date.now() }); home(); toast('Copy made'); },
  del: b => { const r = byId(b); dlg.close(); drop(r); home(); toast('Deleted ' + r.name, 'Undo', () => { addResume(r); if (!cur) home(); }); },
  link: async b => { const r = byId(b), u = await makeLink(r); sheetDlg(`<h2>Send to another device</h2><p class="note">Opening this link adds a copy of ${esc(r.name)} there. The resume is inside the link itself, so only send it to people who may read it. ${r.d.photo ? 'The photo is not included.' : ''}</p><textarea class="in" rows="3" readonly style="margin-top:12px">${esc(u)}</textarea><div class="st">${navigator.share ? '<button class="btn" data-act="sharelink">Share link</button>' : ''}<button class="btn ${navigator.share ? 'alt' : ''}" data-act="copylink">Copy link</button></div>`); },
  sharelink: () => navigator.share({ title: 'Resume', url: $('textarea', dlg).value }).catch(() => { }),
  copylink: async () => { const t = $('textarea', dlg); try { await navigator.clipboard.writeText(t.value); toast('Link copied'); dlg.close(); } catch { t.select(); } },
  backup: b => { const r = byId(b); if (dlg.open) dlg.close(); saveFile(new Blob([JSON.stringify({ app: 'good-paper', v: 1, resumes: r ? [r] : R })], { type: 'application/json' }), `${r ? slug(r.name) : 'resumes'}-backup.json`); },
  restore: () => $('#pickBackup').click(),
  tab: b => { ui.tab = b.dataset.v === 'preview' ? ui.tab === 'design' ? 'design' : 'edit' : b.dataset.v; const pv = b.dataset.v === 'preview'; $('.ed').classList.toggle('preview', pv); $$('.tab').forEach(t => t.setAttribute('aria-selected', t === b)); if (!pv) { $('.pane').scrollTop = 0; drawPane(); } preview(1); },
  kind: b => { ui.kind = b.dataset.v; drawPane(); preview(1); },
  goto: b => { const v = b.dataset.v; let s = v === 'd' ? { id: 'd' } : cur.sections.find(x => x.k === v && !x.off) || cur.sections.find(x => x.k === v); if (!s) { s = section(v); cur.sections.push(s); changed(true); } if (s.off) { s.off = false; changed(true); } ui.open = s.id; ui.item = s.items?.[0]?.id || ''; if (s.items && !s.items.length) return addItem(s); drawPane(); show(s.id); },
  sec: b => { ui.open = ui.open === b.dataset.id ? '' : b.dataset.id; ui.item = ''; drawPane(); if (ui.open) show(ui.open); },
  addsec: b => { const s = section(b.dataset.v); cur.sections.push(s); ui.open = s.id; if (s.items) addItem(s); else { redraw(); show(s.id); } },
  mvsec: b => { const s = secOf(b); move(cur.sections, cur.sections.indexOf(s), +b.dataset.v); redraw(); show(s.id); },
  hidesec: b => { const s = secOf(b); s.off = !s.off; redraw(); }, side: b => { const s = secOf(b); s.side = !isSide(s, tplOf(cur)); redraw(); },
  delsec: b => { const s = secOf(b); cur.sections = cur.sections.filter(x => x !== s); ui.open = ''; undoable(`Deleted ${s.title}`); },
  item: b => { const id = b.closest('.it').dataset.item; ui.item = ui.item === id ? '' : id; drawPane(); },
  additem: b => addItem(secOf(b)),
  mvitem: b => { const s = secOf(b), id = b.closest('[data-item]').dataset.item; move(s.items, s.items.findIndex(i => i.id === id), +b.dataset.v); redraw(); },
  delitem: b => { const s = secOf(b), id = b.closest('[data-item]').dataset.item; s.items = s.items.filter(i => i.id !== id); undoable('Removed'); },
  present: b => { const s = secOf(b), i = s.items.find(x => x.id === b.closest('.it').dataset.item); i.to = 'Present'; redraw(); },
  fmt: b => { const c = $('.ce', b.closest('.rt')); if (!c.contains(document.activeElement) && document.activeElement !== c) c.focus(); document.execCommand(b.dataset.v); c.dispatchEvent(new Event('input', { bubbles: true })); },
  phrases: b => { phraseFor = $('.ce', b.closest('.rt')).dataset.r; phraseDlg(phraseCat); }, phcat: b => phraseDlg(b.dataset.v),
  phrase: b => { const [o, k] = target(phraseFor); if (!o) return; o[k] = cleanRich(o[k] + li(esc(b.textContent))); b.disabled = true; const c = $(`[data-r="${phraseFor}"]`); if (c) c.innerHTML = o[k]; changed(true); },
  paste: () => pasteDlg(), copyprompt: b => copyText(ui.kind === 'letter' ? AI_LETTER(cur, $('#pabout').value) : AI_PROMPT($('#pabout').value), $('#pprompt'), b),
  readpaste: () => { if (ui.kind === 'letter') { letterText = $('#ptext').value; found = readLetter(letterText, cur.d); return letterReview(); } pasted = $('#ptext').value; found = readResume(pasted); reviewDlg(); }, pasteback: () => pasteDlg(), pastemode: b => { pasteMode = b.dataset.v; $$('[data-act=pastemode]', dlg).forEach(x => x.setAttribute('aria-pressed', x === b)); },
  usepaste: () => ui.kind === 'letter' ? useLetter() : usePaste(), pastelist: b => listDlg(secOf(b)), uselist: () => useList(),
  photo: () => $('#pickPhoto').click(), nophoto: () => { cur.d.photo = ''; undoable('Photo removed'); },
  starter: () => { const l = cur.letter, d = cur.d; l.date ||= today(); l.sign ||= 'Sincerely,\n' + (d.name || 'Your name'); l.html = cleanRich(`<p>Dear ${esc(l.to || 'Hiring Manager')},</p><p>I am applying for the [job title] role${l.company ? ' at ' + esc(l.company) : ''}. I am ${d.title ? 'an experienced ' + esc(d.title.toLowerCase()) : 'a [your current role]'} and I am interested because [reason].</p><p>In my last role I [your best result, with a number]. I also [a second strength the job advert asks for].</p><p>I would be glad to talk about how I can help. Thank you for your time.</p>`); redraw(); },
  tpl: b => { cur.tpl = b.dataset.v; cur.accent = cur.font = cur.skill = ''; redraw(); }, accent: b => { cur.accent = b.dataset.v; redraw(); }, font: b => { cur.font = b.dataset.v; redraw(); }, skill: b => { cur.skill = b.dataset.v; redraw(); }, paper: b => { cur.paper = b.dataset.v; redraw(); },
  resetsize: () => { cur.size = cur.gap = 1; redraw(); },
  fit: async () => { await fontsFor(cur); const n = () => layout(cur, stage, ui.kind).length, o = [cur.size, cur.gap]; if (n() === 1) return toast('It already fits on one page'); for (let i = 1; i <= 12; i++) { cur.gap = Math.max(.5, +(o[1] - i * .05).toFixed(2)); cur.size = Math.max(.78, +(o[0] - i * .02).toFixed(2)); if (n() === 1) { redraw(); return toast('Fits on one page now', 'Undo', () => cur && step(-1)); } } [cur.size, cur.gap] = o; toast('Too much text for one page. Shorten or hide something first.'); },
  pdf: () => pdf(), print: () => { $('#printout').replaceChildren(...layout(cur, stage, ui.kind)); dlg.close(); print(); },
};
function addItem(s) {
  const i = { id: uid(), a: '', b: '', c: '', from: '', to: '', html: '', lv: s.k === 'skills' ? 4 : 0 };
  if (KINDS[s.k].rows || s.k === 'refs' || !s.items.length) s.items.push(i); else s.items.unshift(i); // newest job first
  ui.item = i.id; redraw(); const f = $(`[data-p="i.${s.id}.${i.id}.a"]`); f?.focus({ preventScroll: true }); f?.closest('.it,.rw').scrollIntoView({ block: 'nearest' });
}
// ---------- quick paste (the reading itself is in paste.js)
let pasted = '', aboutMe = '', found = null, pasteMode = 'add', listFor = '';
async function copyText(t, box, b) { try { await navigator.clipboard.writeText(t); b.textContent = 'Copied. Now paste it into any AI'; setTimeout(() => { b.textContent = 'Copy the request'; }, 5000); } catch { box.value = t; box.hidden = false; box.focus(); box.select(); } }
function pasteDlg() {
  if (ui.kind === 'letter') return letterDlg();
  sheetDlg(`<h2>Paste your resume text</h2><p class="note">Use an AI answer, an old resume or your own notes. You can check it before anything changes.</p>
    <details class="ask" ${aboutMe ? 'open' : ''}><summary>Need the text? Ask an AI for it</summary><label class="fl"><span>About you (optional)</span><textarea class="in" id="pabout" rows="3" placeholder="Jobs, schools, skills, and the job you want">${esc(aboutMe)}</textarea></label><button class="btn soft" data-act="copyprompt">Copy the request</button><p class="note">Paste it into any AI, then copy the whole answer back here.</p><textarea class="in" id="pprompt" rows="4" readonly hidden aria-label="Request to copy"></textarea></details>
    <label class="fl" style="margin-top:14px"><span>Text to use</span><textarea class="in" id="ptext" rows="8" placeholder="Paste here">${esc(pasted)}</textarea></label><div class="st"><button class="btn" id="pgo" data-act="readpaste" ${pasted.trim() ? '' : 'disabled'}>Check it</button></div>`);
}
// the same steps for the cover letter
let letterText = '', advert = '';
const LPARTS = [['to', 'Who it is to'], ['company', 'Company'], ['address', 'Company address'], ['date', 'Date'], ['subject', 'Subject line'], ['html', 'Letter'], ['sign', 'Sign-off']];
function letterDlg() {
  sheetDlg(`<h2>Paste your cover letter</h2><p class="note">Use an AI answer, an old letter or your own notes. You can check it before anything changes.</p>
    <details class="ask" ${advert ? 'open' : ''}><summary>Need the text? Ask an AI for it</summary><label class="fl"><span>The job (optional)</span><textarea class="in" id="pabout" rows="4" placeholder="Paste the job advert, or write the job title and company">${esc(advert)}</textarea></label><button class="btn soft" data-act="copyprompt">Copy the request</button><p class="note">It includes your name, profile, jobs, education and skills from this resume, so the AI can use them. Your contact details and references are left out. Paste it into any AI, then copy the whole answer back here.</p><textarea class="in" id="pprompt" rows="4" readonly hidden aria-label="Request to copy"></textarea></details>
    <label class="fl" style="margin-top:14px"><span>Text to use</span><textarea class="in" id="ptext" rows="8" placeholder="Paste here">${esc(letterText)}</textarea></label><div class="st"><button class="btn" id="pgo" data-act="readpaste" ${letterText.trim() ? '' : 'disabled'}>Check it</button></div>`);
}
function letterReview() {
  const l = cur.letter, parts = LPARTS.filter(([k]) => found[k]), old = k => k === 'html' ? richText(l.html) : l[k].trim(), now = k => k === 'html' ? richText(found.html) : found[k];
  if (!parts.length) return sheetDlg('<h2>Nothing to fill in yet</h2><p class="note">I could not find a letter in that text. It works best when it starts with a greeting such as Dear Hiring Manager.</p><div class="st"><button class="btn" data-act="pasteback">Go back to the text</button></div>');
  const clash = parts.some(([k]) => old(k) && old(k) !== now(k));
  sheetDlg(`<h2>Check your letter</h2><p class="note">Untick anything you don't want. You can edit it all afterwards.</p><ul class="fnd">${parts.map(([k, t]) => `<li><label class="ck"><input type="checkbox" data-f="${k}" checked><span>${t}${old(k) && old(k) !== now(k) ? ' <small>replaces yours</small>' : ''}</span></label><div class="pv">${k === 'html' ? richLines(found.html).map(x => `<div>${x.li ? '• ' : ''}${esc(x.t.trim())}</div>`).join('') : esc(found[k]).replace(/\n/g, '<br>')}</div></li>`).join('')}</ul>
    ${parts.some(([k]) => /\[[^\]\n]{2,}\]/.test(now(k))) ? '<p class="warn">Some text is still in [brackets]. Fill those in after adding.</p>' : ''}${clash ? '<p class="warn">You already have some of this. Ticked parts replace what is there now.</p>' : ''}
    <div class="st"><button class="btn" data-act="usepaste">${clash ? 'Replace ticked parts' : 'Use this letter'}</button><button class="btn alt" data-act="pasteback">Back to the text</button></div>`);
  dlg.scrollTop = 0;
}
function useLetter() {
  const on = $$('[data-f]', dlg).filter(x => x.checked).map(x => x.dataset.f); clearTimeout(hTimer); commit(); const before = at;
  for (const k of on) cur.letter[k] = found[k]; if (on.includes('html')) cur.letter.date ||= today();
  dlg.close(); redraw(); $('.pane').scrollTop = 0; letterText = '';
  if (at > before) toast('Added to your letter', 'Undo', () => cur && step(-1)); else toast('Nothing changed');
}
const LABEL = { name: 'Name', title: 'Job title', email: 'Email', phone: 'Phone', city: 'City', linkedin: 'LinkedIn', site: 'Website' };
const filled = s => KINDS[s.k].text ? !!richText(s.html) : s.items.some(itemFull), homeOf = f => cur.sections.find(s => s.k === f.k && (f.k !== 'custom' || s.title.trim().toLowerCase() === f.title.trim().toLowerCase()));
function reviewDlg() {
  const { d, list } = found, keys = Object.keys(LABEL).filter(k => d[k]), clash = keys.some(k => has(cur.d[k]) && cur.d[k] !== d[k]) || list.some(f => homeOf(f) && filled(homeOf(f)));
  if (!keys.length && !list.length) return sheetDlg('<h2>Nothing to fill in yet</h2><p class="note">I could not find resume sections in that text. It works best with headings such as Work, Education, Skills and References.</p><div class="st"><button class="btn" data-act="pasteback">Go back to the text</button></div>');
  const row = (i, t, n, body) => `<li><label class="ck"><input type="checkbox" data-f="${i}" checked><span>${esc(t)}${n ? ` <small>${n}</small>` : ''}</span></label><div class="pv">${body}</div></li>`;
  const line = (k, i) => `<div>${esc([i.a, k === 'skills' ? LEVELS[i.lv] : i.b, i.c, [i.from, i.to].filter(has).join(' – ')].filter(has).join(', ') || richText(i.html).slice(0, 140))}${i.a && i.html ? ` <small>${KINDS[k].phrases || k === 'vol' || k === 'projects' ? `${richLines(i.html).length} ${richLines(i.html).length === 1 ? 'point' : 'points'}` : esc(richText(i.html).slice(0, 90))}</small>` : ''}</div>`;
  sheetDlg(`<h2>Check what was found</h2><p class="note">Untick anything you don't want. You can edit it all afterwards.</p><ul class="fnd">${keys.length ? row('d', 'Personal details', 0, keys.map(k => `<div>${LABEL[k]}: ${esc(d[k])}</div>`).join('')) : ''}${list.map((f, i) => row(i, f.title, f.items ? f.items.length : 0, f.items ? f.k === 'skills' ? `<div>${f.items.map(x => esc(x.a)).join(', ')}</div>` : f.items.map(x => line(f.k, x)).join('') : esc(richText(f.html)))).join('')}</ul>
    ${/\[[^\]\n]{2,}\]/.test(list.map(f => richText(f.html) + (f.items || []).map(i => [i.a, i.b, i.c, i.from, i.to, richText(i.html)].join(' ')).join(' ')).join(' ')) ? '<p class="warn">Some text is still in [brackets]. Fill those in after adding.</p>' : ''}
    ${clash ? `<div class="h3">You already have some of this</div><div class="seg" style="margin-bottom:6px"><button data-act="pastemode" data-v="add" aria-pressed="${pasteMode === 'add'}">Keep and add</button><button data-act="pastemode" data-v="replace" aria-pressed="${pasteMode === 'replace'}">Replace</button></div><p class="note">Keep and add never changes what you wrote. Replace swaps the ticked parts for the new text.</p>` : ''}
    <div class="st"><button class="btn" data-act="usepaste">Add to my resume</button><button class="btn alt" data-act="pasteback">Back to the text</button></div>`);
  dlg.scrollTop = 0; if (!clash) pasteMode = 'add';
}
function usePaste() {
  const on = new Set($$('[data-f]', dlg).filter(x => x.checked).map(x => x.dataset.f)), swap = pasteMode === 'replace'; clearTimeout(hTimer); commit(); const before = at;
  if (on.has('d')) for (const [k, v] of Object.entries(found.d)) if (swap || !has(cur.d[k])) cur.d[k] = v;
  found.list.forEach((f, n) => {
    if (!on.has(String(n))) return; let s = homeOf(f); if (!s) { s = section(f.k, { title: f.title }); cur.sections.push(s); }
    const kept = s; if (KINDS[f.k].text) { if (swap || !filled(kept)) { kept.html = f.html; kept.off = false; } return; }
    kept.items = swap ? f.items : mergeItems(f.k, kept.items, f.items); kept.off = false;
  });
  ui.open = ''; ui.item = ''; dlg.close(); redraw(); $('.pane').scrollTop = 0; pasted = '';
  if (at > before) toast('Added to your resume', 'Undo', () => cur && step(-1)); else toast('Your resume already had all of that');
}
const mergeItems = (k, have, add) => { const old = have.filter(itemFull), keys = new Set(old.map(i => keyOf(k, i))); return [...old, ...add.filter(i => !keys.has(keyOf(k, i)))]; };
const LISTPH = { skills: 'Teamwork, Excel, Driving', langs: 'English (Native), Spanish (Basic)', refs: 'Full name, Manager at Company, email, phone', certs: 'First Aid, Red Cross, 2024', work: 'Job title | Employer | City | Start | End\n- What you did' };
function listDlg(s) {
  listFor = s.id; const rows = KINDS[s.k].rows, one = ['refs', 'certs'].includes(s.k);
  sheetDlg(`<h2>Paste several: ${esc(s.title)}</h2><p class="note">${rows ? 'Separate them with commas or new lines.' : one ? 'Put each one on its own line.' : 'Start each one on a new line, with its bullet points under it.'}</p><textarea class="in" id="plist" rows="7" style="margin-top:12px" aria-label="Text to paste" placeholder="${esc(LISTPH[s.k] || KINDS[s.k].f.slice(0, 2).map(f => f[1]).join(' | '))}"></textarea><div class="pv" id="pfound" aria-live="polite"></div><div class="st"><button class="btn" id="plgo" data-act="uselist" disabled>Add</button></div>`);
  $('#plist').focus();
}
function listFound() { const s = cur.sections.find(x => x.id === listFor), all = readList(s.k, $('#plist').value), fresh = mergeItems(s.k, s.items, all).slice(s.items.filter(itemFull).length); return { s, all, fresh }; }
function listPreview() {
  const { s, all, fresh } = listFound(), b = $('#plgo'); b.disabled = !fresh.length; b.textContent = fresh.length ? `Add ${fresh.length}` : 'Add';
  $('#pfound').innerHTML = fresh.map(i => `<div>${esc([i.a, s.k === 'skills' ? LEVELS[i.lv] : i.b, i.c, [i.from, i.to].filter(has).join(' – ')].filter(has).join(', '))}${i.html ? ` <small>${esc(richText(i.html).slice(0, 90))}</small>` : ''}</div>`).join('') + (all.length > fresh.length ? `<div><small>${all.length - fresh.length} already in your list</small></div>` : '');
}
function useList() { const { s, fresh } = listFound(); if (!fresh.length) return; s.items = [...s.items.filter(itemFull), ...fresh]; ui.open = s.id; ui.item = ''; dlg.close(); undoable(`Added ${fresh.length}`); }
dlg.addEventListener('input', e => { const t = e.target; if (t.id === 'ptext') { if (ui.kind === 'letter') letterText = t.value; else pasted = t.value; $('#pgo').disabled = !t.value.trim(); } if (t.id === 'pabout') { if (ui.kind === 'letter') advert = t.value; else aboutMe = t.value; } if (t.id === 'plist') listPreview(); });
dlg.addEventListener('paste', e => {
  const t = e.target; if (t.id !== 'ptext' && t.id !== 'plist') return; const h = e.clipboardData.getData('text/html'); if (!/<(li|h[1-6]|table|p)\b/i.test(h)) return;
  e.preventDefault(); t.setRangeText(htmlToText(h), t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true }));
});
const show = id => $(id === 'd' ? '.sec' : `[data-sec="${id}"]`)?.scrollIntoView({ block: 'start' });
let phraseFor = '', phraseCat = 'Any job';
function phraseDlg(cat) { phraseCat = cat; sheetDlg(`<h2>Suggestions</h2><p class="note">Tap to add, then edit so it is true for you. Replace anything in [brackets].</p><select class="in" id="phsel" style="margin-top:12px" aria-label="Type of work">${Object.keys(PHRASES).map(k => `<option ${k === cat ? 'selected' : ''}>${k}</option>`).join('')}</select><ul class="pl">${PHRASES[cat].map(p => `<li><button data-act="phrase">${esc(p)}</button></li>`).join('')}</ul><div class="st"><button class="btn" data-act="close">Done</button></div>`); }
dlg.addEventListener('change', e => { if (e.target.id === 'phsel') phraseDlg(e.target.value); });
document.addEventListener('click', e => { const b = e.target.closest?.('[data-act]'); if (b && !b.disabled) act[b.dataset.act](b); });
addEventListener('popstate', () => { if (dlg.open) dlg.close(); if (cur) home(); });

// ---------- files
const slug = s => s.normalize('NFD').replace(/[ŁłØøĐđß]/g, c => ({ Ł: 'L', ł: 'l', Ø: 'O', ø: 'o', Đ: 'D', đ: 'd', ß: 'ss' }[c])).replace(/[\u0300-\u036f'’]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'my'; // plain letters, since some phones drop other file names
async function saveFile(blob, name) {
  if (HOSTED) { try { const d = await claude.use('downloads'); if (!d) throw 0; await d.save({ filename: name, data: blob }); return true; } catch { toast('The file was not saved'); return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
async function pdf() {
  flush(); const r = cur, kind = ui.kind, name = `${slug(r.d.name || r.name)}-${kind === 'letter' ? 'cover-letter' : 'resume'}.pdf`;
  const holes = /\[[^\]]+\]/.test(kind === 'letter' ? richText(r.letter.html) : r.sections.filter(s => !s.off).map(s => richText(s.html) + (s.items || []).map(i => richText(i.html)).join(' ')).join(' '));
  sheetDlg('<h2>Making your PDF</h2><p class="note">This takes a few seconds the first time.</p>');
  try {
    await fontsFor(r); await PDFMaker.load();
    // laid out in its own box, so a preview refresh can't replace the pages while they are being copied
    const own = stage.cloneNode(false); own.removeAttribute('id'); own.style.cssText = 'position:fixed;left:-5000px;top:0'; document.body.append(own);
    let out; try { const pgs = layout(r, own, kind); await Promise.all($$('img', own).map(i => i.decode().catch(() => { }))); out = await PDFMaker.make(pgs, `${r.d.name || r.name} - ${kind === 'letter' ? 'Cover letter' : 'Resume'}`, r.d.name); } finally { own.remove(); }
    if (!dlg.open || cur !== r) return;
    const file = new File([out.blob], name, { type: 'application/pdf' }), can = !HOSTED && navigator.canShare?.({ files: [file] });
    sheetDlg(`<h2>Your PDF is ready</h2><p class="note">${esc(name)}, ${out.pages} ${out.pages === 1 ? 'page' : 'pages'}</p>${holes ? '<p class="warn">There is still text in [brackets] to replace.</p>' : ''}${out.missing.length ? `<p class="warn">These characters are not in the resume fonts and were left out: ${esc(out.missing.slice(0, 12).join(' '))}${HOSTED ? '' : '. Use Print and choose Save as PDF to keep them.'}</p>` : ''}<div class="st"><button class="btn" id="save">Save PDF</button>${can ? '<button class="btn alt" id="send">Share or send</button>' : ''}${HOSTED ? '' : '<button class="btn alt" data-act="print">Print</button>'}</div>`);
    $('#save').onclick = async () => { if (await saveFile(out.blob, name)) dlg.close(); };
    if (can) $('#send').onclick = () => navigator.share({ files: [file] }).catch(() => { });
  } catch (e) { console.error(e); sheetDlg(`<h2>The PDF could not be made</h2><p class="note">${esc(e.message || e)}. Check your connection and try again.</p><div class="st"><button class="btn" data-act="pdf">Try again</button></div>`); }
}
$('#pickPhoto').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !cur) return;
  try {
    const u = URL.createObjectURL(f), im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'), n = Math.min(im.naturalWidth, im.naturalHeight); c.width = c.height = 640;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 640, 640); x.drawImage(im, (im.naturalWidth - n) / 2, (im.naturalHeight - n) * .3, n, n, 0, 0, 640, 640); URL.revokeObjectURL(u);
    cur.d.photo = c.toDataURL('image/jpeg', .86); cur.photoOn = true; redraw();
  } catch { toast('That picture could not be opened. Try a JPG or PNG.'); }
};
$('#pickBackup').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()), l = (Array.isArray(j.resumes) ? j.resumes : []).map(normalise).filter(Boolean); if (!l.length) throw 0; let n = 0; for (const r of l) { const old = R.find(x => x.id === r.id); if (old && old.updated >= r.updated) continue; if (old) drop(old); addResume(r); n++; } home(); toast(n ? `Added ${n} ${n === 1 ? 'resume' : 'resumes'}` : 'You already have everything in that backup'); }
  catch { toast('That file is not a Good Paper backup'); }
};
// A resume can travel inside a link: compressed into the part after #, which browsers never send to a server.
const pipe = async (data, S) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(S)).arrayBuffer());
async function makeLink(r) { const x = structuredClone(r); x.d.photo = ''; const b = await pipe(JSON.stringify(x), new CompressionStream('deflate-raw')); let s = ''; b.forEach(c => s += String.fromCharCode(c)); return location.href.split('#')[0] + '#r=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function openLink() {
  if (!location.hash.startsWith('#r=')) return; const h = location.hash.slice(3); history.replaceState(null, '', location.pathname + location.search);
  try {
    const b = Uint8Array.from(atob(h.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), r = normalise(JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate-raw'))))); if (!r) throw 0; r.id = uid();
    sheetDlg(`<h2>Add this resume?</h2><p class="note">${esc(r.name)}${r.d.name ? ', for ' + esc(r.d.name) : ''}. It will be saved in this browser.</p><div class="st"><button class="btn" id="addit">Add it</button><button class="btn alt" data-act="close">No thanks</button></div>`); $('#addit').onclick = () => { dlg.close(); addResume(r); home(); };
  } catch { toast('That link is incomplete. Ask for it to be sent again.'); }
}
loadAll(); home(); openLink(); addEventListener('hashchange', openLink);
if ('serviceWorker' in navigator && !HOSTED && isSecureContext) {
  // When a new version arrives, move to it at once on the home screen, or offer it while a resume is open. Saved resumes are not affected.
  const had = !!navigator.serviceWorker.controller; let moved = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || moved) return; moved = true; if (!cur && !dlg.open) location.reload(); else toast('A new version is ready', 'Reload', () => { flush(); location.reload(); }); });
  navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => document.hidden || r.update().catch(() => { }))).catch(() => { });
}
