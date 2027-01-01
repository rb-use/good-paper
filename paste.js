// Quick paste: turns pasted text (an AI answer, a list, an old resume) into resume sections. Nothing is sent anywhere.

// The request a person copies into any AI. Its layout is what readResume handles best, though it also copes with looser answers.
const AI_PROMPT = about => `Write the content for my resume. Reply with one plain text code block in exactly this layout, and nothing else. Leave out any section that does not apply.

NAME:
JOB TITLE:
EMAIL:
PHONE:
CITY:
LINKEDIN:
WEBSITE:

## PROFILE
Two or three short sentences, under 60 words in total.

## WORK
Job title | Employer | City | Start | End
- What I did or achieved
- Another point

## EDUCATION
Degree or course | School | City | Start | End

## SKILLS
Skill | level from 1 to 5

## LANGUAGES
Language | Native, Fluent, Advanced, Intermediate or Basic

## CERTIFICATES
Certificate | Issued by | Date

## PROJECTS
Project | Role or tools | | Start | End
- What it was

## VOLUNTEERING
Role | Organization | City | Start | End
- What I did

## REFERENCES
Name | Company or role | Email | Phone

## INTERESTS
A short list

Rules:
- Newest job first, three to five points per job, each starting with a verb.
- Use only facts I give you. Do not invent employers, dates, numbers or references. Where something is missing, write it in [brackets] so I can fill it in.

About me:
${about.trim() || '[Write your jobs, schools, skills and the job you want here]'}`;

const HEADS = {
  personal: ['personal details', 'personal information', 'personal info', 'contact', 'contact details', 'contact information', 'contact info', 'details'],
  summary: ['profile', 'summary', 'professional summary', 'career summary', 'executive summary', 'about', 'about me', 'objective', 'career objective', 'personal statement', 'professional profile'],
  work: ['work', 'work experience', 'experience', 'professional experience', 'employment', 'employment history', 'work history', 'career history', 'relevant experience', 'jobs'],
  edu: ['education', 'education and training', 'academic background', 'qualifications', 'schools'],
  skills: ['skills', 'key skills', 'core skills', 'technical skills', 'soft skills', 'hard skills', 'core competencies', 'skills and tools', 'areas of expertise', 'expertise', 'additional skills'],
  langs: ['languages', 'language', 'language skills'],
  certs: ['certificates', 'certifications', 'certificates and licenses', 'certifications and licenses', 'licenses', 'licenses and certifications', 'courses', 'training', 'certificate', 'courses and certificates'],
  projects: ['projects', 'personal projects', 'key projects', 'selected projects', 'portfolio projects'],
  vol: ['volunteering', 'volunteer', 'volunteer experience', 'volunteer work', 'community involvement'],
  refs: ['references', 'reference', 'referees'],
  hobbies: ['interests', 'hobbies', 'hobbies and interests', 'interests and hobbies', 'personal interests'],
};
const headKind = t => { const k = t.toLowerCase().replace(/&/g, 'and').replace(/licence/g, 'license').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); return Object.keys(HEADS).find(h => HEADS[h].includes(k)) || ''; };

const BULLET = /^\s*(?:[-*•●▪◦‣·–]|\d{1,2}[.)])\s+/, EMAIL = /[^\s<>()|,;]+@[^\s<>()|,;]+\.[a-z]{2,}/i, PHONE = /\+?\(?\d[\d\s().-]{6,}\d/;
const CHAT = /^(sure|certainly|of course|absolutely|here(’|')?s|here is|let me know|would you like|feel free|i hope|if you(’|')?d|if you want|if you would|want me to|good luck|this resume)\b/i;
const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter)\\.?,?\\s+';
const DAY = `(?:${MON}|\\d{1,2}[/.])?(?:19|20)\\d{2}`, NOW = 'present|current|currently|now|today|ongoing';
const RANGE = new RegExp(`(${DAY})\\s*(?:-|–|—|to|until)\\s*(${DAY}|${NOW})(?![\\w])`, 'i'), ONE = new RegExp(`\\b${DAY}\\b(?!\\d)`, 'i'), ONLY = new RegExp(`^(?:${DAY}|${NOW})$`, 'i');
const nowWord = d => new RegExp(`^(?:${NOW})$`, 'i').test(d) ? 'Present' : d;

// Markdown is removed from single values; in sentences **bold** is kept as bold.
const plain = s => String(s ?? '').replace(/\[([^\]]+)\]\((?:https?:|mailto:|tel:)[^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').replace(/^[*_]+|[*_]+$/g, '').trim();
const value = s => { const v = plain(s).replace(/^[\s|,;:–—-]+|[\s|,;:–—]+$/g, ''); return /^\[[^\]]*\]$|^(n\/?a|none|not (provided|specified|applicable)|unknown|tbd|-+)$/i.test(v) ? '' : v; }; // an untouched placeholder is better left blank
const sentence = s => esc(s.replace(/\[([^\]]+)\]\((?:https?:|mailto:)[^)]*\)/g, '$1').replace(/`/g, '').trim()).replace(/(\*\*|__)(.+?)\1/g, '<b>$2</b>').replace(/\*\*|__/g, '').replace(/(^|\s)\*(\S[^*]*)\*(?=\s|$|[.,;])/g, '$1<i>$2</i>');
const newItem = o => ({ id: uid(), a: '', b: '', c: '', from: '', to: '', html: '', lv: 0, ...o });
const keyOf = (k, i) => ((i.a || richText(i.html)) + (['skills', 'langs', 'refs'].includes(k) ? '' : '|' + i.b + '|' + i.from)).toLowerCase().replace(/\s+/g, ' ').trim();

function takeDates(s) {
  let m = s.match(RANGE); if (m) return { from: m[1].trim(), to: nowWord(m[2].trim()), rest: s.replace(m[0], ' ').replace(/\(\s*\)|\[\s*\]/g, ' ') };
  m = s.match(ONE); return m ? { from: '', to: m[0].trim(), rest: s.replace(m[0], ' ').replace(/\(\s*\)|\[\s*\]/g, ' ') } : { from: '', to: '', rest: s };
}

const LV = [[5, /expert|master|proficient|excellent|native/i], [4, /advanced|strong|very good|fluent/i], [3, /intermediate|good|competent|working/i], [2, /basic|fair|elementary/i], [1, /beginner|novice|learning/i]];
const LANG = [['Native', /native|mother tongue|bilingual|first language/i], ['Fluent', /fluent|full professional|\bc2\b/i], ['Advanced', /advanced|proficient|professional|\bc1\b/i], ['Intermediate', /intermediate|conversational|good|limited working|\bb[12]\b/i], ['Basic', /basic|beginner|elementary|\ba[12]\b/i]];
function readShort(k, lines) {
  const out = [];
  for (let s of lines) {
    s = plain(s.replace(BULLET, '').replace(/^#+\s*/, '')); if (!s) continue;
    const cells = s.split(/\s*\|\s*/).filter(Boolean), level = x => k === 'langs' ? LANG.find(l => l[1].test(x))?.[0] || '' : /^[1-5](\s*\/\s*5)?$/.test(x) ? +x[0] : /^\d+%$/.test(x) ? Math.max(1, Math.min(5, Math.round(parseInt(x) / 20))) : LV.find(l => l[1].test(x) && x.split(' ').length < 4)?.[0] || 0;
    const put = (a, w) => { a = value(a).replace(/^and\s+/i, '').replace(/\.$/, ''); if (!a) return; out.push(newItem({ a: a.slice(0, 120), ...(k === 'langs' ? { b: w || '' } : { lv: w || 0 }) })); };
    if (cells.length === 2 && level(cells[1])) { put(cells[0], level(cells[1])); continue; }
    if (cells.length > 1) s = cells.join(', ');
    const label = s.match(/^([^:,;(]{2,40}):\s+(.+)$/); if (label && !level(label[2])) s = label[2]; // "Computer: Word, Excel" keeps only the skills
    for (const part of s.split(/\s*[,;•·](?![^(]*\))\s*/)) {
      const m = part.match(/^(.*?)\s*(?:\(([^)]*)\)|\s[-–—]\s*(.+)|:\s*(.+))$/), tail = m && (m[2] || m[3] || m[4]).trim(), w = tail && level(tail);
      if (w) put(m[1], w); else put(part, 0);
    }
  }
  return out;
}

function readRefs(lines) {
  const out = []; let cur = null, gap = true;
  const note = s => { cur.notes.push(s); }, isContact = s => EMAIL.test(s) || PHONE.test(s);
  for (const raw of lines) {
    let s = plain(raw.replace(BULLET, '').replace(/^#+\s*/, '')); if (!s) { gap = true; continue; }
    const lab = s.match(/^(name|company|role|title|position|relationship|e-?mail|phone|tel|mobile|contact)\s*:\s*(.*)$/i);
    if (lab) {
      const v = value(lab[2]); if (!v) continue;
      if (/name/i.test(lab[1])) { cur = newItem({ a: v, notes: [] }); out.push(cur); } else if (!cur) continue;
      else if (/mail|phone|tel|mobile|contact/i.test(lab[1])) note(v); else cur.b = [cur.b, v].filter(Boolean).join(', ');
      gap = false; continue;
    }
    const parts = (/\|/.test(s) ? s.split('|') : s.split(/,(?![^(]*\))|\s[–—-]\s/)).map(value).filter(Boolean), con = parts.filter(isContact), rest = parts.filter(p => !isContact(p));
    if (!rest.length) { if (cur) con.forEach(note); gap = false; continue; }
    if (cur && !gap && !cur.b && !cur.notes.length && !BULLET.test(raw) && !/\|/.test(s)) { cur.b = rest.join(', '); con.forEach(note); continue; } // the line under a name
    cur = newItem({ a: rest[0], b: rest.slice(1).join(', '), notes: con }); out.push(cur); gap = false;
  }
  return out.map(({ notes, ...i }) => ({ ...i, html: notes.map(n => `<p>${esc(n)}</p>`).join('') }));
}

function readEntries(k, lines) {
  const out = []; let cur = null, gap = true, weight = 0, bullet = false;
  const start = o => { cur = { ...newItem(o), L: [], lv0: weight, dot: bullet }; out.push(cur); }, blankish = () => cur && !cur.L.length;
  const place = s => { // "Store Manager at Northside Market, Austin, TX"
    const m = s.match(k === 'work' || k === 'vol' ? /^(.+?)\s+(?:[–—-]|at|@)\s+(.+)$/i : /^(.+?)\s+[–—-]\s+(.+)$/), bits = x => x.split(/,(?![^(]*\))/).map(value).filter(Boolean);
    if (m) { const [b, ...c] = bits(m[2]); return [value(m[1]), b || '', c.join(', ')]; }
    const [a, b, ...c] = bits(s); return [a || '', b || '', c.join(', ')];
  };
  for (const raw of lines) {
    if (!raw.trim()) { gap = true; continue; }
    bullet = BULLET.test(raw); weight = /^\s*#+\s/.test(raw) ? 2 : /^\s*\*\*[^*]+\*\*/.test(raw) ? 1 : 0;
    // a bold line right under a title is its employer, not another job
    const head = weight > 0 && !(blankish() && !cur.b && (gap ? weight < cur.lv0 : weight < 2)), s = raw.replace(BULLET, '').replace(/^\s*#+\s*/, '').trim();
    const entry = k === 'certs' || ((!cur || cur.dot) && (k === 'edu' || /\|/.test(s) || ONE.test(s))); // some lists put a bullet on every job or school
    if (bullet && !entry) { if (!cur) start({}); cur.L.push([1, s]); gap = false; continue; }
    const p = plain(s), cells = p.split('|').map(value);
    if (cells.length === 5 && !blankish()) { const [a, b, c, from, to] = cells; start({ a, b, c, from, to: nowWord(to) }); gap = false; continue; } // the layout the prompt asks for
    if (cells.length > 1) {
      const texts = [], d = [];
      for (const c of cells) { if (!c) continue; if (RANGE.test(c) && c.replace(RANGE, '').trim().length < 3) { const t = takeDates(c); d.push(t.from, t.to); } else if (ONLY.test(c)) d.push(nowWord(c)); else texts.push(c); }
      const dates = d.length > 1 ? { from: d[0], to: d[1] } : { to: d[0] || '' };
      if (blankish() && !bullet && !cur.b && !head && (!gap || cur.lv0)) { cur.b = texts[0] || ''; cur.c = texts.slice(1).join(', '); if (d.length) Object.assign(cur, dates); }
      else { const [a = '', b = '', ...c] = texts; start({ a, b, c: c.join(', '), ...dates }); if (texts.length === 1) { [cur.a, cur.b, cur.c] = place(a); } }
      gap = false; continue;
    }
    const t = takeDates(p), rest = value(t.rest), long = rest.length > 110 || (/[.!?]$/.test(p) && rest.split(' ').length > 9);
    if (!rest) { if (cur) { cur.from ||= t.from; cur.to ||= t.to; } gap = false; continue; }
    if (cur && long) { cur.L.push([0, s]); gap = false; continue; }
    if (blankish() && !bullet && !head && !cur.b && !(gap && (cur.from || cur.to))) { const [b, c1, c2] = place(rest); cur.b = b; cur.c = [c1, c2].filter(Boolean).join(', '); if (t.to) { cur.from = t.from; cur.to = t.to; } gap = false; continue; }
    if (blankish() && !bullet && !head && !gap && !t.to) { cur.L.push([0, s]); continue; }
    const [a, b, c] = place(rest); start({ a, b, c, from: t.from, to: t.to }); gap = false;
  }
  return out.map(({ L, lv0, dot, ...i }) => ({ ...i, html: cleanRich(L.map(([b, x]) => b ? `<ul><li>${sentence(x)}</li></ul>` : `<p>${sentence(x)}</p>`).join('')) })).filter(itemFull);
}
const readText = lines => { // paragraphs, with wrapped lines joined
  const out = []; let p = null;
  for (const l of lines) { if (!l.trim()) { p = null; continue; } if (BULLET.test(l)) { out.push([1, l.replace(BULLET, '')]); p = null; } else if (p) p[1] += ' ' + l.trim(); else out.push(p = [0, l]); }
  return cleanRich(out.map(([b, x]) => b ? `<ul><li>${sentence(x)}</li></ul>` : `<p>${sentence(x)}</p>`).join(''));
};

const toLines = t => String(t).slice(0, 60000).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b\u2028\ufeff]/g, '').replace(/\\([*_|#-])/g, '$1').split('\n').filter(l => !/^\s*(```.*|[-*_=]{3,}|\|?[\s:|-]*-{3,}[\s:|-]*)\s*$/.test(l)).map(l => l.replace(/^\s*\|(.*)\|\s*$/, '$1'));
function readList(k, text) { // one section
  let L = toLines(text); const first = L.findIndex(l => l.trim()); if (first >= 0 && headKind(L[first].replace(/:.*$/, '')) === k) L[first] = L[first].includes(':') ? L[first].replace(/^[^:]*:/, '') : '';
  L = L.filter(l => !CHAT.test(plain(l)));
  const seenKeys = new Set();
  return (k === 'skills' || k === 'langs' ? readShort(k, L) : k === 'refs' ? readRefs(L) : readEntries(k, L)).filter(i => itemFull(i) && !seenKeys.has(keyOf(k, i)) && seenKeys.add(keyOf(k, i))).slice(0, 60);
}

const FIELDS = [['name', /^(full )?name$/], ['title', /^(desired |target )?(job title|title|headline|position|role|profession)$/], ['email', /^e-?mail( address)?$/], ['phone', /^(phone|mobile|cell|tel|telephone|phone number)$/], ['city', /^(city|location|address|based in)$/], ['linkedin', /^linked ?in$/], ['site', /^(website|portfolio|site|web|github|website or portfolio)$/]];
function readPersonal(lines) {
  const d = {}, set = (k, v) => { v = value(v); if (v && !d[k]) d[k] = v.slice(0, 200); }, loose = [];
  for (const raw of lines) {
    const h = /^\s*#\s/.test(raw), s = plain(raw.replace(BULLET, '').replace(/^\s*#+\s*/, '')); if (!s || CHAT.test(s)) continue;
    for (const part of s.split(/\s*[|•·]\s*/)) {
      const m = part.match(/^([^:]{2,24}):\s*(.*)$/), f = m && FIELDS.find(x => x[1].test(m[1].replace(/[^\w -]/g, '').trim().toLowerCase()));
      if (f) { set(f[0], m[2]); continue; } if (m && !/^https?$/i.test(m[1])) continue;
      const p = value(part); if (!p) continue;
      if (EMAIL.test(p)) set('email', p.match(EMAIL)[0]); else if (/linkedin\.com/i.test(p)) set('linkedin', p); else if (PHONE.test(p) && !/[a-z]{4}/i.test(p)) set('phone', p.match(PHONE)[0]);
      else if (/^(https?:\/\/|www\.)|^[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(p)) set('site', p); else if (/[|•·]/.test(s) || d.name || loose.length || h || (p.split(' ').length <= 5 && !/[.:!?\d]/.test(p))) loose.push(p);
    }
  }
  for (const p of loose) if (p.length < 70 && !/[.!?]$/.test(p)) { if (!d.name && !/\d/.test(p)) d.name = p; else if (!d.city && /^[\p{L} .'-]+,\s*[\p{L} .]+$/u.test(p) && d.title) d.city = p; else if (!d.title && !d.city && !/,\s*[A-Z]{2}$/.test(p)) d.title = p; else if (!d.city && /,/.test(p)) d.city = p; }
  return d;
}

// Returns { d: personal fields, list: [{ k, title, html | items }] } from a whole pasted resume.
function readResume(text) {
  const L = toLines(text), parts = [{ k: 'personal', lines: [] }]; let depth = 9;
  for (const l of L) {
    const bare = plain(l.replace(/^\s*#+\s*/, '')), md = l.match(/^\s*(#+)\s/)?.[1].length || 0, cur = parts.at(-1);
    const whole = bare.length < 45 && !BULLET.test(l) && headKind(bare.replace(/:$/, ''));
    if (whole) { parts.push({ k: whole, lines: [] }); if (md) depth = md; continue; }
    const m = !BULLET.test(l) && bare.match(/^([^:]{3,30}):\s+(.+)$/), k = m && headKind(m[1]); // "Skills: Excel, Driving"
    if (k && k !== 'personal' && (cur.k !== 'skills' || k !== 'skills')) { parts.push({ k, lines: [m[2]] }); continue; }
    if (md && parts.length > 1 && md <= depth && bare) { parts.push({ k: 'custom', title: bare.replace(/:$/, '').slice(0, 60), lines: [] }); continue; }
    cur.lines.push(l);
  }
  const d = readPersonal(parts.filter(p => p.k === 'personal').flatMap(p => p.lines)), list = [];
  for (const p of parts.slice(1)) {
    if (p.k === 'personal') continue;
    const lines = p.lines.filter(l => !CHAT.test(plain(l))), old = p.k !== 'custom' && list.find(x => x.k === p.k);
    if (KINDS[p.k].text) { const html = readText(lines); if (!richText(html)) continue; if (old) old.html += html; else list.push({ k: p.k, title: KINDS[p.k].title, html }); continue; }
    const items = p.k === 'custom' && !lines.some(l => /\|/.test(l)) ? [newItem({ html: readText(lines) })].filter(itemFull) : readList(p.k, lines.join('\n'));
    if (!items.length) continue;
    if (old) old.items.push(...items.filter(i => !old.items.some(o => keyOf(p.k, o) === keyOf(p.k, i)))); else list.push({ k: p.k, title: p.title || KINDS[p.k].title, items });
  }
  if (!list.length && !Object.keys(d).some(k => k !== 'name' && k !== 'title')) return { d: {}, list }; // a stray word is not a name
  return { d, list };
}

// Copying from a chat page drops "- " and "#" from the plain text, so rebuild them from the copied HTML.
function htmlToText(html) {
  let o = ''; const nl = () => { if (o && !o.endsWith('\n')) o += '\n'; };
  const walk = n => { for (const c of n.childNodes) {
    if (c.nodeType === 3) { if (c.parentNode.closest('pre')) o += c.data; else { const t = c.data.replace(/\s+/g, ' '); if (t.trim() || (o && !/\s$/.test(o))) o += /(^|\n)$/.test(o) ? t.trimStart() : t; } continue; }
    if (c.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|BUTTON|SVG)$/i.test(c.tagName)) continue; const T = c.tagName;
    if (T === 'BR') { o += '\n'; continue; }
    if (/^H[1-6]$/.test(T)) { nl(); o += '\n' + '#'.repeat(+T[1]) + ' '; walk(c); nl(); continue; }
    if (T === 'LI') { nl(); o += '- '; const at = o.length; walk(c); o = o.slice(0, at) + o.slice(at).trimStart(); nl(); continue; }
    if (T === 'TD' || T === 'TH') { walk(c); if (c.nextElementSibling) o += ' | '; continue; }
    if (/^(B|STRONG)$/.test(T) && c.textContent.trim()) { o += '**'; walk(c); o = o.trimEnd() + '**'; continue; }
    const block = /^(P|DIV|UL|OL|TR|TABLE|SECTION|ARTICLE|PRE|BLOCKQUOTE)$/.test(T); if (block) nl(); walk(c); if (block) { nl(); if (T === 'P' && !c.closest('li')) o += '\n'; }
  } };
  walk(new DOMParser().parseFromString(html, 'text/html').body); return o.replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- cover letters
// What the AI may use from the resume. Contact details and references are left out on purpose.
function resumeFacts(r) {
  const o = [], dates = i => [i.from, i.to].filter(has).join(' - ');
  if (has(r.d.name)) o.push('Name: ' + r.d.name); if (has(r.d.title)) o.push('Job title: ' + r.d.title);
  for (const s of r.sections) {
    if (s.off || s.k === 'refs') continue;
    if (s.html !== undefined && !s.items) { if (richText(s.html)) o.push('', s.title + ':', ...richLines(s.html).map(l => l.t.trim())); continue; }
    const it = s.items.filter(itemFull); if (!it.length) continue; o.push('', s.title + ':');
    if (s.k === 'skills' || s.k === 'langs') o.push(it.map(i => i.a + (s.k === 'langs' && i.b ? ` (${i.b})` : '')).join(', '));
    else for (const i of it) o.push([i.a, i.b, i.c, dates(i)].filter(has).join(', '), ...richLines(i.html).map(l => '- ' + l.t.trim()));
  }
  return o.join('\n').trim();
}
const AI_LETTER = (r, job) => `Write a cover letter for me. Reply with one plain text code block in exactly this layout, and nothing else.

TO: name of the person, or Hiring Manager
COMPANY:
ADDRESS:
SUBJECT:

LETTER:
Dear ...,

Three or four short paragraphs, under 250 words in total, with a blank line between them.

Sincerely,
${r.d.name.trim() || '[Your name]'}

Rules:
- Use only facts from my resume below. Do not invent employers, results or numbers. Where something is missing, write it in [brackets] so I can fill it in.
- Match my experience to what the job asks for. Plain, natural wording, no cliches.
- Leave a line empty if you do not know it.

The job:
${job.trim() || '[Paste the job advert here, or write the job title and company]'}

My resume:
${resumeFacts(r) || '[Write your jobs, schools and skills here]'}`;

const GREET = /^(dear\b|to whom it may concern|hello\b|hi\b|good (morning|afternoon|day)\b)/i;
const CLOSE = /^(yours\b|sincerely|kind(est)? regards|best( regards| wishes)?\b|warm(est)? regards|regards|respectfully|many thanks|thank you|thanks|with (thanks|appreciation|gratitude|best wishes|kind regards))/i;
const LFIELD = [['to', /^(to|recipient|addressed to|hiring manager|contact( person)?|name of recipient)$/], ['company', /^(company|company name|organi[sz]ation|employer)$/], ['address', /^(address|company address|location)$/], ['subject', /^(subject|subject line|re|regarding)$/], ['date', /^date$/]];
const LDATE = new RegExp(`^(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day,?\\s+)?(?:${MON}\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\d{4}|\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{1,4})$`, 'i');

// Returns only the parts it found: { to, company, address, subject, date, html, sign }
function readLetter(text, me = {}) {
  const mine = s => String(s).replace(/\[(?:your |my )?(?:full )?name\]/gi, m => me.name?.trim() || m);
  let L = toLines(mine(text)).map(l => l.trim()); const o = {}, short = s => s.length < 60;
  const set = (k, v) => { v = value(v); if (v && !o[k]) o[k] = v.slice(0, 200); };
  const g = L.findIndex(l => GREET.test(plain(l.replace(/^(#+\s*)?(?:cover )?letter\s*:\s*/i, ''))) && plain(l).length < 90);
  const mark = L.findIndex(l => /^(#+\s*)?(\*\*)?(cover )?letter(\s+body)?\s*:?(\*\*)?:?$/i.test(l)), start = g >= 0 ? g : mark + 1;
  // above the greeting: labelled fields, or a typed letterhead where whatever follows the date is the recipient
  const free = []; let dated = -1;
  for (const raw of L.slice(0, start)) {
    const s = plain(raw.replace(/^#+\s*/, '')); if (!s) { free.push(''); continue; }
    const m = s.match(/^([^:]{2,24}):\s*(.*)$/), f = m && LFIELD.find(x => x[1].test(m[1].trim().toLowerCase()));
    if (f) { set(f[0], m[2]); continue; } if (m || CHAT.test(s) || /^(cover )?letter$/i.test(s)) continue;
    if (LDATE.test(s)) { set('date', s); dated = free.length; continue; }
    if (/^\[date\]$/i.test(s)) { dated = free.length; continue; }
    free.push(EMAIL.test(s) || PHONE.test(s) || /^(https?:|www\.|linkedin)/i.test(s) ? '' : s);
  }
  if (dated >= 0 && !o.to && !o.company) {
    const b = free.slice(dated).map(value).filter(Boolean).filter(x => x !== me.name?.trim());
    if (b.length) { let to = b.shift(); if (b.length && /\b(manager|recruit\w*|director|head|lead|officer|team|coordinator|hr|human resources|ceo|owner|principal)\b/i.test(b[0])) to += ', ' + b.shift(); set('to', to); if (b.length) set('company', b.shift()); set('address', b.join(', ')); }
  }
  L = L.slice(start); if (g >= 0) L[0] = L[0].replace(/^(#+\s*)?(?:cover )?letter\s*:\s*/i, '');
  L = L.filter((l, i) => { const m = i < 6 && plain(l).match(/^(subject|re|regarding)\s*:\s*(.+)$/i); if (m) set('subject', m[2]); return !m; });
  // the closing is the last short "Sincerely," style line; the name sits under it and anything after is chat or contact details
  let end = -1; L.forEach((l, i) => { const s = plain(l); if (i && CLOSE.test(s) && s.length < 40 && !/[.!?]$/.test(s)) end = i; });
  if (end > 0) {
    let [c, ...inline] = plain(L[end]).split(/,\s+/); const names = [...inline, ...L.slice(end + 1).map(plain)].filter(s => s && short(s) && !CHAT.test(s) && !EMAIL.test(s) && !PHONE.test(s) && !/[:?!]|^(www|https?|linkedin|p\.?s\b)/i.test(s) && !/\.$/.test(s)).slice(0, 1);
    o.sign = c.replace(/,?$/, ',') + '\n' + (names[0] || me.name?.trim() || ''); L = L.slice(0, end);
  } else { while (L.length && (!L.at(-1) || CHAT.test(plain(L.at(-1))))) L.pop(); }
  if (g < 0) while (L.length && (!L[0] || CHAT.test(plain(L[0])))) L.shift();
  const P = []; let open = false;
  for (const l of L) {
    if (!l) { open = false; continue; }
    if (BULLET.test(l)) { P.push([1, l.replace(BULLET, '')]); open = false; continue; }
    const last = P.at(-1); // lines cut at a fixed width are joined again; a finished sentence or a long line ends its paragraph
    if (open && last.w >= 45 && last.w <= 100) last[1] += ' ' + l; else P.push([0, l]);
    P.at(-1).w = l.length; open = !(GREET.test(plain(l)) && l.length < 90);
  }
  const html = cleanRich(P.map(([b, x]) => b ? `<ul><li>${sentence(x)}</li></ul>` : `<p>${sentence(x.replace(/^#+\s*/, ''))}</p>`).join(''));
  if (richText(html).length >= 60) o.html = html; else { delete o.sign; if (!Object.keys(o).some(k => k === 'to' || k === 'company' || k === 'subject')) return {}; }
  return o;
}
