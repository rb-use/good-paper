// Turns laid-out page elements into a PDF with real, selectable text by copying each box and line at its on-screen position.
const PDFMaker = (() => {
  const K = .75, files = { inter: 'inter', figtree: 'figtree', lato: 'lato', montserrat: 'montserrat', 'source serif 4 r': 'serif4', 'eb garamond r': 'garamond', 'archivo wide': 'archivox' };
  let libs; const bytes = {};
  const script = s => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => { libs = null; no(new Error('Could not load ' + s)); }; document.head.append(e); });
  const load = () => libs ||= Promise.all([script('vendor/pdf-lib.min.js'), script('vendor/fontkit.umd.min.js')]);
  const get = n => bytes[n] ||= fetch(`fonts/${n}.ttf`).then(r => { if (!r.ok) throw new Error('Could not load a font'); return r.arrayBuffer(); }).catch(e => { delete bytes[n]; throw e; });
  const colour = s => { const m = (s.match(/[\d.]+/g) || []).map(Number); return m.length < 3 || m[3] === 0 ? null : m.slice(0, 3).map(v => v / 255); };

  async function make(pages, title, author) {
    await load();
    const { PDFDocument, PDFOperator, PDFName, PDFString, PDFHexString, degrees } = PDFLib, op = (n, ...a) => PDFOperator.of(n, a.map(v => typeof v === 'number' ? PDFLib.PDFNumber.of(+v.toFixed(4)) : v));
    const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
    doc.setTitle(title, { showInWindowTitleBar: true }); if (author) doc.setAuthor(author); doc.setCreator('Good Paper'); doc.setLanguage(document.documentElement.lang || 'en');
    const fonts = {}, images = {}, missing = new Set(), ctx = document.createElement('canvas').getContext('2d');
    const font = async n => fonts[n] ||= await (async () => { const f = await doc.embedFont(await get(n), { subset: true }); f.set = new Set(f.getCharacterSet()); f.fk = f.embedder.font; f.id = 'F' + n.replace('-', ''); return f; })();

    // one flat tone seen through a mask of specks: smaller than a color picture, and no dark fringe when a viewer shrinks it
    const grain = g => {
      const img = (bytes, n, more) => doc.context.register(doc.context.flateStream(bytes, { Type: 'XObject', Subtype: 'Image', Width: n, Height: n, ColorSpace: 'DeviceGray', BitsPerComponent: 8, ...more }));
      return img(new Uint8Array([g.gray]), 1, { SMask: img(g.alpha, g.n, { Interpolate: true }) });
    };

    for (const el of pages) {
      const R = el.getBoundingClientRect(), H = R.height * K, pg = doc.addPage([R.width * K, H]), keys = {};
      const X = v => (v - R.left) * K, Y = v => H - (v - R.top) * K, out = (...o) => pg.pushOperators(...o);
      const fill = c => op('rg', ...c), stroke = c => op('RG', ...c);
      const path = (l, t, w, h, r) => {
        const x = X(l), y = Y(t + h); w *= K; h *= K; r = Math.min(r * K, w / 2, h / 2);
        if (r < .1) return [op('re', x, y, w, h)];
        const c = r * .4477;
        return [op('m', x + r, y), op('l', x + w - r, y), op('c', x + w - c, y, x + w, y + c, x + w, y + r), op('l', x + w, y + h - r), op('c', x + w, y + h - c, x + w - c, y + h, x + w - r, y + h),
          op('l', x + r, y + h), op('c', x + c, y + h, x, y + h - c, x, y + h - r), op('l', x, y + r), op('c', x, y + c, x + c, y, x + r, y), op('h')];
      };
      // an outline made of absolute M, C and Z commands, placed relative to box b
      const curves = (d, b) => [...d.matchAll(/([MCZ])([^MCZ]*)/g)].map(([, c, a]) => op(c === 'M' ? 'm' : c === 'C' ? 'c' : 'h', ...(a.match(/-?[\d.]+/g) || []).map((v, i) => i % 2 ? Y(b.top + +v) : X(b.left + +v))));
      const box = (e, cs) => {
        const b = e.getBoundingClientRect(); if (!b.width || !b.height) return;
        const bg = colour(cs.backgroundColor); if (bg) out(op('q'), fill(bg), ...path(b.left, b.top, b.width, b.height, parseFloat(cs.borderTopLeftRadius) || 0), op('f'), op('Q'));
        for (const [s, l, t, w, h] of [['Top', b.left, b.top, b.width, 0], ['Bottom', b.left, b.bottom, b.width, 0], ['Left', b.left, b.top, 0, b.height], ['Right', b.right, b.top, 0, b.height]]) {
          const bw = parseFloat(cs[`border${s}Width`]), c = colour(cs[`border${s}Color`]); if (!bw || !c || cs[`border${s}Style`] === 'none') continue;
          out(op('q'), fill(c), ...path(s === 'Right' ? l - bw : l, s === 'Bottom' ? t - bw : t, w || bw, h || bw, 0), op('f'), op('Q'));
        }
      };
      const text = async (n, cs) => {
        const size = parseFloat(cs.fontSize), fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').toLowerCase(), base = files[fam] || 'inter';
        const st = (+cs.fontWeight >= 600 ? 'b' : '') + (cs.fontStyle === 'italic' ? 'i' : '') || 'r', ls = parseFloat(cs.letterSpacing) || 0, col = colour(cs.color) || [0, 0, 0];
        ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`; const m = ctx.measureText('x'), A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent;
        const rg = document.createRange(), lines = [];
        const put = (a, z) => {
          rg.setStart(n, a); rg.setEnd(n, z); const q = [...rg.getClientRects()].filter(r => r.width > 0);
          if (q.length > 1 && z - a > 1) { let i = a; for (const ch of n.data.slice(a, z)) { put(i, i + ch.length); i += ch.length; } return; }
          if (!q.length) return;
          const r = q[0], L = lines.at(-1), s = n.data.slice(a, z);
          if (L && Math.abs(L.t - r.top) < 2) { if (L.end < a) L.s += ' '; L.s += s; L.end = z; } else lines.push({ s, l: r.left, t: r.top, h: r.height, end: z });
        };
        for (const w of n.data.matchAll(/\S+/g)) put(w.index, w.index + w[0].length);
        for (const L of lines) {
          if (cs.textTransform === 'uppercase') L.s = L.s.toLocaleUpperCase();
          L.s = L.s.normalize('NFC');
          const main = await font(`${base}-${st}`), runs = [];
          for (const ch of L.s) {
            const cp = ch.codePointAt(0); let f = main;
            if (!main.set.has(cp)) { const alt = await font(`inter-${st}`); if (alt.set.has(cp)) f = alt; else { missing.add(ch); continue; } }
            if (runs.at(-1)?.f === f) runs.at(-1).s += ch; else runs.push({ f, s: ch });
          }
          const y = Y(L.t + L.h / 2 + (A - D) / 2); let x = X(L.l);
          for (const { f, s } of runs) {
            const key = keys[f.id] ||= pg.node.newFontDictionary(f.id, f.ref), hx = f.encodeText(s).asString(), g = f.fk.layout(s), u = f.fk.unitsPerEm, parts = []; let adv = 0;
            // glyph by glyph with the font's own kerning, so line widths match the preview
            g.glyphs.forEach((gl, i) => { const p = g.positions[i]; parts.push(`<${hx.slice(i * 4, i * 4 + 4)}>`); adv += p.xAdvance / u * size + ls; const k = (gl.advanceWidth - p.xAdvance) / u * 1000 - ls / size * 1000; if (Math.abs(k) > .01) parts.push(k.toFixed(2)); });
            out(op('q'), op('BT'), fill(col), op('Tf', key, size * K), op('Tm', 1, 0, 0, 1, x, y), PDFOperator.of('TJ', [`[${parts.join(' ')}]`]), op('ET'), op('Q'));
            x += adv * K;
          }
        }
      };
      const walk = async e => {
        const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
        if (e.matches('svg.art')) {
          const b = e.getBoundingClientRect();
          for (const g of e.children) {
            const p = g.firstElementChild, d = p.getAttribute('d'), at = (i, k) => +i.getAttribute(k);
            pg.drawSvgPath(d, { x: X(b.left), y: Y(b.top), scale: K, color: PDFLib.rgb(...colour(getComputedStyle(p).fill)) });
            out(op('q'), ...curves(d, b), op('W'), op('n'));
            for (const i of g.querySelectorAll('image')) {
              const k = i.dataset.g, h = at(i, 'height'), o = at(i, 'opacity');
              const im = images[k] ||= grain(GRAIN[k]), gs = keys['o' + o] ||= pg.node.newExtGState('o', doc.context.obj({ Type: 'ExtGState', ca: o })), xo = keys[k] ||= pg.node.newXObject(k, im);
              out(op('q'), op('gs', gs), op('cm', at(i, 'width') * K, 0, 0, h * K, X(b.left + at(i, 'x')), Y(b.top + at(i, 'y') + h)), op('Do', xo), op('Q'));
            }
            out(op('Q'));
          }
          return;
        }
        if (e.tagName === 'svg') {
          const b = e.getBoundingClientRect(), p = e.querySelector('path'), s = b.width / 24 * K, c = colour(cs.color);
          pg.drawSvgPath(p.getAttribute('d'), { x: X(b.left), y: Y(b.top), scale: s, borderColor: PDFLib.rgb(...c), borderWidth: 1.8 }); return;
        }
        box(e, cs);
        if (e.tagName === 'IMG') {
          const b = e.getBoundingClientRect(), im = images[e.src] ||= await doc[e.src.startsWith('data:image/png') ? 'embedPng' : 'embedJpg'](e.src), s = Math.max(b.width / im.width, b.height / im.height), w = im.width * s, h = im.height * s;
          const cut = cs.clipPath.match(/path\(.*?["'](.*)["']\)/)?.[1], shape = cut
            ? curves(cut, b)
            : path(b.left, b.top, b.width, b.height, parseFloat(cs.borderTopLeftRadius) || 0);
          out(op('q'), ...shape, op('W'), op('n'));
          pg.drawImage(im, { x: X(b.left - (w - b.width) / 2), y: Y(b.top + b.height + (h - b.height) / 2), width: w * K, height: h * K }); out(op('Q')); return;
        }
        for (const c of e.childNodes) if (c.nodeType === 1) await walk(c); else if (c.nodeType === 3 && c.data.trim()) await text(c, cs);
        if (e.tagName === 'A' && e.href) for (const b of e.getClientRects()) {
          pg.node.addAnnot(doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [X(b.left), Y(b.bottom), X(b.right), Y(b.top)], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of(encodeURI(decodeURI(e.href)).replace(/[()\\]/g, c => '%' + c.charCodeAt(0).toString(16))) } })));
        }
      };
      await walk(el);
    }
    return { blob: new Blob([await doc.save()], { type: 'application/pdf' }), pages: pages.length, missing: [...missing].filter(c => c.trim()) };
  }
  return { make, load };
})();
