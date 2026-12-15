/**
 * logo-core.js — devl.dev logo geometry + format writers
 *
 * Pure JavaScript, no dependencies. Works in the browser (window.LogoCore)
 * and in Node (require('./logo-core.js')).
 *
 * The logo is defined once as vector geometry (cubic Bézier paths) and is
 * serialised to SVG, PDF and EPS from the same source, so every format is
 * pixel-identical and font-independent. Raster formats (PNG/JPG/WebP/ICO)
 * are produced in the browser by rasterising the SVG.
 *
 * Colour: every item carries both an sRGB hex (screen formats) and a CMYK
 * quadruple 0–100 (print formats). CMYK defaults to a naive conversion of the
 * hex value and can be overridden per colour with curated print values.
 *
 * Grid: the symbol is a 32 × 32 unit square. The wordmark shares its
 * baseline (y = 24) and uses a 3-unit monoline stroke with round caps.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LogoCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const K = 0.5522847498; // Bézier circle constant

  // ─── Colour presets (values mirror tokens.css primitives) ──────────────────
  const PRESETS = {
    brand: {
      label: 'Brand — jasne tło',
      mark: '#4F46E5',      // --color-interactive-primary (indigo-600)
      symbol: '#FFFFFF',    // --color-interactive-primary-fg
      wordmark: '#0F172A',  // --color-text-primary (slate-900)
      background: '#FFFFFF',
      knockout: false,
    },
    brandDark: {
      label: 'Brand — ciemne tło',
      mark: '#6366F1',      // indigo-500 (dark-mode primary)
      symbol: '#FFFFFF',
      wordmark: '#F8FAFC',  // --color-text-primary (dark)
      background: '#020617',// --color-bg-canvas (dark)
      knockout: false,
    },
    monoDark: {
      label: 'Monochrom — ciemny',
      mark: '#0F172A', symbol: '#0F172A', wordmark: '#0F172A',
      background: '#FFFFFF', knockout: true,
    },
    monoLight: {
      label: 'Monochrom — biały (negatyw)',
      mark: '#FFFFFF', symbol: '#FFFFFF', wordmark: '#FFFFFF',
      background: '#0F172A', knockout: true,
    },
    indigo: {
      label: 'Monochrom — indigo',
      mark: '#4F46E5', symbol: '#4F46E5', wordmark: '#4F46E5',
      background: '#EEF2FF', knockout: true,
    },
    black: {
      label: 'Czarny (druk)',
      mark: '#000000', symbol: '#000000', wordmark: '#000000',
      background: '#FFFFFF', knockout: true,
    },
  };

  const LAYOUTS = {
    horizontal: 'Poziomy (znak + nazwa)',
    stacked: 'Pionowy (znak nad nazwą)',
    mark: 'Sam znak',
    wordmark: 'Sam napis',
  };

  // ─── Path helpers ──────────────────────────────────────────────────────────
  // A path is an array of commands: ['M',x,y] ['L',x,y] ['C',x1,y1,x2,y2,x,y] ['Z']

  function roundedRect(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (r === 0) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
    const c = r * K;
    return [
      ['M', x + r, y],
      ['L', x + w - r, y],
      ['C', x + w - r + c, y, x + w, y + r - c, x + w, y + r],
      ['L', x + w, y + h - r],
      ['C', x + w, y + h - r + c, x + w - r + c, y + h, x + w - r, y + h],
      ['L', x + r, y + h],
      ['C', x + r - c, y + h, x, y + h - r + c, x, y + h - r],
      ['L', x, y + r],
      ['C', x, y + r - c, x + r - c, y, x + r, y],
      ['Z'],
    ];
  }

  // Arc as cubic Béziers. Angles in radians, SVG orientation (y down).
  function arc(cx, cy, r, a0, a1, withMove) {
    const out = [];
    const segs = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
    const step = (a1 - a0) / segs;
    const t = (4 / 3) * Math.tan(step / 4);
    let a = a0;
    if (withMove) out.push(['M', cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    for (let i = 0; i < segs; i++) {
      const b = a + step;
      const x0 = cx + r * Math.cos(a), y0 = cy + r * Math.sin(a);
      const x3 = cx + r * Math.cos(b), y3 = cy + r * Math.sin(b);
      out.push(['C',
        x0 - t * r * Math.sin(a), y0 + t * r * Math.cos(a),
        x3 + t * r * Math.sin(b), y3 - t * r * Math.cos(b),
        x3, y3]);
      a = b;
    }
    return out;
  }

  function circle(cx, cy, r) {
    return arc(cx, cy, r, 0, Math.PI * 2, true).concat([['Z']]);
  }

  function translate(path, dx, dy) {
    return path.map((cmd) => {
      if (cmd[0] === 'Z') return cmd;
      const out = [cmd[0]];
      for (let i = 1; i < cmd.length; i += 2) out.push(cmd[i] + dx, cmd[i + 1] + dy);
      return out;
    });
  }

  // ─── Symbol: rounded square with a geometric "D" ───────────────────────────
  const MARK = 32;

  function letterD() {
    // Outer contour + counter (even-odd), optically centred in the 32 box.
    const outer = [
      ['M', 9.5, 8], ['L', 15.5, 8],
      ['C', 19.918, 8, 23.5, 11.582, 23.5, 16],
      ['C', 23.5, 20.418, 19.918, 24, 15.5, 24],
      ['L', 9.5, 24], ['Z'],
    ];
    const inner = [
      ['M', 13, 11.5], ['L', 15.5, 11.5],
      ['C', 17.985, 11.5, 20, 13.515, 20, 16],
      ['C', 20, 18.485, 17.985, 20.5, 15.5, 20.5],
      ['L', 13, 20.5], ['Z'],
    ];
    return outer.concat(inner);
  }

  // ─── Wordmark "devl.dev": monoline geometric glyphs ────────────────────────
  const SW = 3;               // stroke width
  const H = SW / 2;
  const BASE = 24 - H;        // stroke centre on baseline
  const XH = 13 + H;          // stroke centre on x-height
  const ASC = 8 + H;          // stroke centre on ascender
  const BOWL_R = (BASE - XH) / 2;
  const BOWL_CY = XH + BOWL_R;
  const TRACK = 2.25;         // gap between glyph ink boxes

  // Each glyph returns { width, strokes:[path], fills:[path] } with ink starting at x=0.
  const GLYPHS = {
    d() {
      const cx = H + BOWL_R;
      return {
        width: 2 * BOWL_R + SW,
        strokes: [circle(cx, BOWL_CY, BOWL_R), [['M', cx + BOWL_R, ASC], ['L', cx + BOWL_R, BASE]]],
        fills: [],
      };
    },
    e() {
      const cx = H + BOWL_R;
      const end = Math.PI * 0.27; // open terminal, lower right
      const p = [['M', cx - BOWL_R, BOWL_CY], ['L', cx + BOWL_R, BOWL_CY]];
      // from 3 o'clock, anticlockwise over the top, round to the lower right
      const a = arc(cx, BOWL_CY, BOWL_R, 0, -(Math.PI * 2 - end), false);
      return { width: 2 * BOWL_R + SW, strokes: [p.concat(a)], fills: [] };
    },
    v() {
      const w = 8.5;
      return {
        width: w + SW,
        strokes: [[['M', H, XH], ['L', H + w / 2, BASE], ['L', H + w, XH]]],
        fills: [],
      };
    },
    l() {
      return { width: SW, strokes: [[['M', H, ASC], ['L', H, BASE]]], fills: [] };
    },
    '.'() {
      return { width: SW + 0.5, strokes: [], fills: [circle(H + 0.25, 24 - 1.75, 1.75)] };
    },
  };

  function wordmark(text) {
    let x = 0;
    const strokes = [], fills = [];
    for (const ch of text) {
      const g = GLYPHS[ch] && GLYPHS[ch]();
      if (!g) continue;
      g.strokes.forEach((p) => strokes.push(translate(p, x, 0)));
      g.fills.forEach((p) => fills.push(translate(p, x, 0)));
      x += g.width + TRACK;
    }
    return { width: x - TRACK, top: 8, bottom: 24, strokes, fills };
  }

  // ─── CMYK helpers ──────────────────────────────────────────────────────────
  // Device-independent approximation (no ICC profile). Good starting point;
  // for exact brand print colours set curated values via opts.cmyk.
  function hexToCmyk(hex) {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const v = parseInt(h.slice(0, 6), 16);
    const r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
    const k = 1 - Math.max(r, g, b);
    if (k >= 1) return [0, 0, 0, 100];
    const f = (x) => Math.round(((1 - x - k) / (1 - k)) * 100);
    return [f(r), f(g), f(b), Math.round(k * 100)];
  }

  // On-screen preview of a CMYK value (same naive model, inverse).
  function cmykToHex(cmyk) {
    const [c, m, y, k] = cmyk.map((x) => Math.min(100, Math.max(0, +x || 0)) / 100);
    const ch = (x) => Math.round(255 * (1 - x) * (1 - k)).toString(16).padStart(2, '0');
    return ('#' + ch(c) + ch(m) + ch(y)).toUpperCase();
  }

  function cmykOf(key, o) {
    const manual = o.cmyk && o.cmyk[key];
    return Array.isArray(manual) && manual.length === 4
      ? manual.map((x) => Math.min(100, Math.max(0, +x || 0)))
      : hexToCmyk(o[key]);
  }

  // ─── Scene builder ─────────────────────────────────────────────────────────
  /**
   * opts: {
   *   layout: 'horizontal'|'stacked'|'mark'|'wordmark',
   *   mark, symbol, wordmark, background: hex colours,
   *   transparent: bool, knockout: bool,
   *   radius: 0–16 (symbol corner radius, 16 = circle),
   *   padding: clear space around the logo in % of logo height (0–100),
   *   cmyk: { mark?, symbol?, wordmark?, background?: [c,m,y,k] } manual print values
   * }
   * returns { width, height, background, backgroundCmyk,
   *           items:[{type:'fill'|'stroke', color, cmyk, path, evenodd?, width?}] }
   */
  function buildScene(input) {
    const o = Object.assign({}, PRESETS.brand, {
      layout: 'horizontal', transparent: true, radius: 8, padding: 25,
    }, input || {});
    const items = [];
    const wm = wordmark('devl.dev');
    const C = { mark: cmykOf('mark', o), symbol: cmykOf('symbol', o), wordmark: cmykOf('wordmark', o) };

    const addMark = (dx, dy) => {
      const square = translate(roundedRect(0, 0, MARK, MARK, o.radius), dx, dy);
      const d = translate(letterD(), dx, dy);
      if (o.knockout) {
        items.push({ type: 'fill', color: o.mark, cmyk: C.mark, path: square.concat(d), evenodd: true });
      } else {
        items.push({ type: 'fill', color: o.mark, cmyk: C.mark, path: square });
        items.push({ type: 'fill', color: o.symbol, cmyk: C.symbol, path: d, evenodd: true });
      }
    };
    const addWord = (dx, dy) => {
      wm.strokes.forEach((p) => items.push({ type: 'stroke', color: o.wordmark, cmyk: C.wordmark, width: SW, path: translate(p, dx, dy) }));
      wm.fills.forEach((p) => items.push({ type: 'fill', color: o.wordmark, cmyk: C.wordmark, path: translate(p, dx, dy) }));
    };

    let w, h;
    const GAP = 10;
    switch (o.layout) {
      case 'mark':
        w = MARK; h = MARK; addMark(0, 0); break;
      case 'wordmark':
        w = wm.width; h = wm.bottom - wm.top; addWord(0, -wm.top); break;
      case 'stacked': {
        w = Math.max(MARK, wm.width);
        h = MARK + GAP + (wm.bottom - wm.top);
        addMark((w - MARK) / 2, 0);
        addWord((w - wm.width) / 2, MARK + GAP - wm.top);
        break;
      }
      default: // horizontal — wordmark baseline aligns with D baseline
        w = MARK + GAP + wm.width; h = MARK;
        addMark(0, 0); addWord(MARK + GAP, 0);
    }

    const pad = (Math.max(0, +o.padding || 0) / 100) * Math.min(w, h);
    const shifted = items.map((it) => Object.assign({}, it, { path: translate(it.path, pad, pad) }));
    return {
      width: w + pad * 2,
      height: h + pad * 2,
      background: o.transparent ? null : o.background,
      backgroundCmyk: o.transparent ? null : cmykOf('background', o),
      items: shifted,
    };
  }

  // ─── Serialisers ───────────────────────────────────────────────────────────
  const n = (v) => (Math.round(v * 1000) / 1000).toString();

  function pathToSvg(path) {
    return path.map((c) => c[0] + c.slice(1).map(n).join(' ')).join('');
  }

  function toSVG(scene, opts) {
    const size = (opts && opts.width) || null;
    const attrs = size
      ? ` width="${n(size)}" height="${n(size * scene.height / scene.width)}"`
      : '';
    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(scene.width)} ${n(scene.height)}"${attrs} role="img" aria-label="devl.dev">`);
    parts.push('<title>devl.dev</title>');
    if (scene.background) parts.push(`<rect width="100%" height="100%" fill="${scene.background}"/>`);
    for (const it of scene.items) {
      const d = pathToSvg(it.path);
      if (it.type === 'fill') {
        parts.push(`<path d="${d}" fill="${it.color}"${it.evenodd ? ' fill-rule="evenodd"' : ''}/>`);
      } else {
        parts.push(`<path d="${d}" fill="none" stroke="${it.color}" stroke-width="${n(it.width)}" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
    }
    parts.push('</svg>');
    return parts.join('\n');
  }

  function hexToRgb(hex) {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const v = parseInt(h.slice(0, 6), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => Math.round((c / 255) * 1000) / 1000);
  }

  // Shared PostScript-style drawing ops; dialect = 'pdf' | 'eps'
  // colorMode = 'rgb' (DeviceRGB) | 'cmyk' (DeviceCMYK, for print)
  function drawOps(scene, scale, dialect, colorMode) {
    const pdf = dialect === 'pdf';
    const cmyk = colorMode === 'cmyk';
    const r3 = (x) => Math.round(x * 1000) / 1000;
    // op: 'fill' | 'stroke'
    const colorOp = (hex, q, op) => {
      if (cmyk) {
        const v = q.map((x) => r3(x / 100)).join(' ');
        return pdf ? `${v} ${op === 'fill' ? 'k' : 'K'}` : `${v} setcmykcolor`;
      }
      const v = hexToRgb(hex).join(' ');
      return pdf ? `${v} ${op === 'fill' ? 'rg' : 'RG'}` : `${v} setrgbcolor`;
    };
    const W = scene.width * scale, Hh = scene.height * scale;
    const out = [];
    const P = (x, y) => `${n(x * scale)} ${n(Hh - y * scale)}`; // flip y
    const pathOps = (path) => path.map((c) => {
      switch (c[0]) {
        case 'M': return P(c[1], c[2]) + (pdf ? ' m' : ' moveto');
        case 'L': return P(c[1], c[2]) + (pdf ? ' l' : ' lineto');
        case 'C': return `${P(c[1], c[2])} ${P(c[3], c[4])} ${P(c[5], c[6])}` + (pdf ? ' c' : ' curveto');
        default: return pdf ? 'h' : 'closepath';
      }
    }).join('\n');

    if (scene.background) {
      const col = colorOp(scene.background, scene.backgroundCmyk || hexToCmyk(scene.background), 'fill');
      out.push(pdf ? `${col}\n0 0 ${n(W)} ${n(Hh)} re f`
                   : `${col}\nnewpath 0 0 moveto ${n(W)} 0 lineto ${n(W)} ${n(Hh)} lineto 0 ${n(Hh)} lineto closepath fill`);
    }
    for (const it of scene.items) {
      const q = it.cmyk || hexToCmyk(it.color);
      if (it.type === 'fill') {
        const col = colorOp(it.color, q, 'fill');
        out.push(pdf ? `${col}\n${pathOps(it.path)}\n${it.evenodd ? 'f*' : 'f'}`
                     : `${col}\nnewpath\n${pathOps(it.path)}\n${it.evenodd ? 'eofill' : 'fill'}`);
      } else {
        const col = colorOp(it.color, q, 'stroke');
        out.push(pdf ? `${col}\n${n(it.width * scale)} w 1 J 1 j\n${pathOps(it.path)}\nS`
                     : `${col}\n${n(it.width * scale)} setlinewidth 1 setlinecap 1 setlinejoin\nnewpath\n${pathOps(it.path)}\nstroke`);
      }
    }
    return { W, H: Hh, body: out.join('\n') };
  }

  // widthPt: page width in PostScript points (1/72 in)
  // opts.colorMode: 'rgb' (default) | 'cmyk'
  function toPDF(scene, widthPt, opts) {
    const mode = (opts && opts.colorMode) || 'rgb';
    const scale = (widthPt || 300) / scene.width;
    const { W, H: Hh, body } = drawOps(scene, scale, 'pdf', mode);
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(Hh)}] /Contents 4 0 R /Resources << >> >>`,
      `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
      `<< /Title (devl.dev logo${mode === 'cmyk' ? ' CMYK' : ''}) /Producer (devl.dev logo generator) >>`,
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    objs.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((off) => { pdf += String(off).padStart(10, '0') + ' 00000 n \n'; });
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return pdf;
  }

  function toEPS(scene, widthPt, opts) {
    const mode = (opts && opts.colorMode) || 'rgb';
    const scale = (widthPt || 300) / scene.width;
    const { W, H: Hh, body } = drawOps(scene, scale, 'eps', mode);
    return [
      '%!PS-Adobe-3.0 EPSF-3.0',
      `%%BoundingBox: 0 0 ${Math.ceil(W)} ${Math.ceil(Hh)}`,
      `%%HiResBoundingBox: 0 0 ${n(W)} ${n(Hh)}`,
      `%%Title: devl.dev logo${mode === 'cmyk' ? ' CMYK' : ''}`,
      '%%Creator: devl.dev logo generator',
      ...(mode === 'cmyk' ? ['%%DocumentProcessColors: Cyan Magenta Yellow Black', '%%LanguageLevel: 2'] : []),
      '%%EndComments',
      'gsave',
      body,
      'grestore',
      'showpage',
      '%%EOF',
      '',
    ].join('\n');
  }

  // ─── Binary containers ─────────────────────────────────────────────────────
  // ICO with embedded PNGs (supported by all modern browsers and Windows Vista+)
  function toICO(pngs /* [{size, bytes:Uint8Array}] */) {
    const count = pngs.length;
    let offset = 6 + 16 * count;
    const total = offset + pngs.reduce((s, p) => s + p.bytes.length, 0);
    const buf = new Uint8Array(total);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, 0, true); dv.setUint16(2, 1, true); dv.setUint16(4, count, true);
    pngs.forEach((p, i) => {
      const e = 6 + i * 16;
      buf[e] = p.size >= 256 ? 0 : p.size;
      buf[e + 1] = p.size >= 256 ? 0 : p.size;
      dv.setUint16(e + 4, 1, true);
      dv.setUint16(e + 6, 32, true);
      dv.setUint32(e + 8, p.bytes.length, true);
      dv.setUint32(e + 12, offset, true);
      buf.set(p.bytes, offset);
      offset += p.bytes.length;
    });
    return buf;
  }

  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // Minimal store-only ZIP writer. files: [{name, bytes:Uint8Array}]
  function toZIP(files) {
    const enc = new TextEncoder();
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const locals = [], centrals = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name);
      const crc = crc32(f.bytes);
      const lh = new Uint8Array(30 + name.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, f.bytes.length, true); lv.setUint32(22, f.bytes.length, true);
      lv.setUint16(26, name.length, true); lh.set(name, 30);
      const ch = new Uint8Array(46 + name.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, f.bytes.length, true); cv.setUint32(24, f.bytes.length, true);
      cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true); ch.set(name, 46);
      locals.push(lh, f.bytes); centrals.push(ch);
      offset += lh.length + f.bytes.length;
    }
    const cdSize = centrals.reduce((s, c) => s + c.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    const parts = locals.concat(centrals, [end]);
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let p = 0;
    parts.forEach((part) => { out.set(part, p); p += part.length; });
    return out;
  }

  return { PRESETS, LAYOUTS, buildScene, hexToCmyk, cmykToHex, toSVG, toPDF, toEPS, toICO, toZIP, crc32 };
});
