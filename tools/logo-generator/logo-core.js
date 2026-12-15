/**
 * logo-core.js — sample logo geometry + format writers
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

  // ─── Symbol: rounded square with a geometric "B" ───────────────────────────
  const MARK = 32;

  function letterB() {
    // Outer contour + two counters (even-odd), optically centred in the 32 box.
    // Stem, bars and bowls are all 3 units thick.
    const outer = [['M', 10.5, 8], ['L', 17, 8]]
      .concat(arc(17, 12, 4, -Math.PI / 2, Math.PI / 2, false))   // top bowl → waist (17,16)
      .concat([['L', 18, 16]])
      .concat(arc(18, 20, 4, -Math.PI / 2, Math.PI / 2, false))   // bottom bowl → (18,24)
      .concat([['L', 10.5, 24], ['Z']]);
    const counter = (x0, cx, y0, r) => [['M', x0, y0], ['L', cx, y0]]
      .concat(arc(cx, y0 + r, r, -Math.PI / 2, Math.PI / 2, false))
      .concat([['L', x0, y0 + 2 * r], ['Z']]);
    return outer.concat(counter(13.5, 16.25, 11, 1.75), counter(13.5, 17.25, 17.5, 1.75));
  }

  // ─── Wordmark "brand": monoline geometric glyphs ────────────────────────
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
    b() {
      const cx = H + BOWL_R;
      return {
        width: 2 * BOWL_R + SW,
        strokes: [circle(cx, BOWL_CY, BOWL_R), [['M', cx - BOWL_R, ASC], ['L', cx - BOWL_R, BASE]]],
        fills: [],
      };
    },
    r() {
      const cx = H + BOWL_R;
      const end = Math.PI * 1.7;
      return {
        width: BOWL_R * (1 + Math.cos(end)) + SW,
        strokes: [[['M', H, BASE], ['L', H, BOWL_CY]].concat(arc(cx, BOWL_CY, BOWL_R, Math.PI, end, false))],
        fills: [],
      };
    },
    a() {
      const cx = H + BOWL_R;
      return {
        width: 2 * BOWL_R + SW,
        strokes: [circle(cx, BOWL_CY, BOWL_R), [['M', cx + BOWL_R, XH], ['L', cx + BOWL_R, BASE]]],
        fills: [],
      };
    },
    n() {
      const cx = H + BOWL_R;
      return {
        width: 2 * BOWL_R + SW,
        strokes: [[['M', H, BASE], ['L', H, BOWL_CY]]
          .concat(arc(cx, BOWL_CY, BOWL_R, Math.PI, Math.PI * 2, false))
          .concat([['L', cx + BOWL_R, BASE]])],
        fills: [],
      };
    },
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
    const wm = wordmark('brand');
    const C = { mark: cmykOf('mark', o), symbol: cmykOf('symbol', o), wordmark: cmykOf('wordmark', o) };

    const addMark = (dx, dy) => {
      const square = translate(roundedRect(0, 0, MARK, MARK, o.radius), dx, dy);
      const d = translate(letterB(), dx, dy);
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

  // ─── Generic scene utilities ───────────────────────────────────────────────
  const n = (v) => (Math.round(v * 1000) / 1000).toString();

  // Bounding box from path points (control points included: a safe, slightly
  // generous box) widened by half the stroke width.
  function bboxOf(items) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const it of items) {
      const hw = it.type === 'stroke' ? (it.width || 0) / 2 : 0;
      for (const c of it.path) {
        for (let i = 1; i < c.length; i += 2) {
          x0 = Math.min(x0, c[i] - hw); x1 = Math.max(x1, c[i] + hw);
          y0 = Math.min(y0, c[i + 1] - hw); y1 = Math.max(y1, c[i + 1] + hw);
        }
      }
    }
    if (!isFinite(x0)) return { x: 0, y: 0, w: 1, h: 1 };
    return { x: x0, y: y0, w: Math.max(x1 - x0, 1e-6), h: Math.max(y1 - y0, 1e-6) };
  }

  /**
   * Place items in a frame with clear space and an optional background.
   * box: region of the item coordinates to show {x,y,w,h};
   * o: { padding (% of the shorter side), transparent, background, backgroundCmyk, square }
   */
  function frameScene(items, box, o) {
    o = o || {};
    let { x, y, w, h } = box;
    if (o.square) {
      const s = Math.max(w, h);
      x -= (s - w) / 2; y -= (s - h) / 2; w = h = s;
    }
    const pad = (Math.max(0, +o.padding || 0) / 100) * Math.min(w, h);
    return {
      width: w + pad * 2,
      height: h + pad * 2,
      title: o.title,
      background: o.transparent ? null : o.background,
      backgroundCmyk: o.transparent ? null : (o.backgroundCmyk || hexToCmyk(o.background)),
      items: items.map((it) => Object.assign({}, it, { path: translate(it.path, pad - x, pad - y) })),
    };
  }

  // ─── SVG path data → absolute M/L/C/Z ──────────────────────────────────────
  function parsePathData(d) {
    const s = String(d || '');
    let i = 0;
    const ws = () => { while (i < s.length && /[\s,]/.test(s[i])) i++; };
    const num = () => {
      ws();
      const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(s.slice(i));
      if (!m) throw new Error('bad number');
      i += m[0].length;
      return parseFloat(m[0]);
    };
    const flag = () => {
      ws();
      const ch = s[i++];
      if (ch !== '0' && ch !== '1') throw new Error('bad flag');
      return ch === '1';
    };
    const hasNum = () => { ws(); return i < s.length && /[-+.\d]/.test(s[i]); };

    const out = [];
    let cx = 0, cy = 0, sx = 0, sy = 0;     // current point, subpath start
    let lc = null, lq = null;               // last cubic / quadratic control point
    let cmd = null;
    try {
      while (true) {
        ws();
        if (i >= s.length) break;
        if (/[a-zA-Z]/.test(s[i])) cmd = s[i++];
        else if (!cmd) break;
        else if (cmd === 'M') cmd = 'L';
        else if (cmd === 'm') cmd = 'l';
        const rel = cmd === cmd.toLowerCase();
        const C = cmd.toUpperCase();
        const ox = rel ? cx : 0, oy = rel ? cy : 0;
        let nlc = null, nlq = null;
        switch (C) {
          case 'M': { cx = ox + num(); cy = oy + num(); sx = cx; sy = cy; out.push(['M', cx, cy]); break; }
          case 'L': { cx = ox + num(); cy = oy + num(); out.push(['L', cx, cy]); break; }
          case 'H': { cx = ox + num(); out.push(['L', cx, cy]); break; }
          case 'V': { cy = oy + num(); out.push(['L', cx, cy]); break; }
          case 'C': {
            const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num();
            cx = ox + num(); cy = oy + num();
            out.push(['C', x1, y1, x2, y2, cx, cy]); nlc = [x2, y2]; break;
          }
          case 'S': {
            const x1 = lc ? 2 * cx - lc[0] : cx, y1 = lc ? 2 * cy - lc[1] : cy;
            const x2 = ox + num(), y2 = oy + num();
            cx = ox + num(); cy = oy + num();
            out.push(['C', x1, y1, x2, y2, cx, cy]); nlc = [x2, y2]; break;
          }
          case 'Q': case 'T': {
            let qx, qy;
            if (C === 'Q') { qx = ox + num(); qy = oy + num(); }
            else { qx = lq ? 2 * cx - lq[0] : cx; qy = lq ? 2 * cy - lq[1] : cy; }
            const x = ox + num(), y = oy + num();
            out.push(['C', cx + (2 / 3) * (qx - cx), cy + (2 / 3) * (qy - cy),
                           x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), x, y]);
            cx = x; cy = y; nlq = [qx, qy]; break;
          }
          case 'A': {
            const rx = num(), ry = num(), rot = num(), large = flag(), sweep = flag();
            const x = ox + num(), y = oy + num();
            arcToCubics(cx, cy, rx, ry, rot, large, sweep, x, y).forEach((c) => out.push(c));
            cx = x; cy = y; break;
          }
          case 'Z': { out.push(['Z']); cx = sx; cy = sy; cmd = null; break; }
          default: throw new Error('bad command');
        }
        lc = nlc; lq = nlq;
        if (C !== 'Z' && !hasNum() && i < s.length && !/[a-zA-Z]/.test(s[i])) break;
      }
    } catch (e) { /* keep what parsed so far, as browsers do */ }
    return out;
  }

  // SVG elliptical arc (endpoint form) → cubic Béziers
  function arcToCubics(x1, y1, rx, ry, phiDeg, large, sweep, x2, y2) {
    if (x1 === x2 && y1 === y2) return [];
    rx = Math.abs(rx); ry = Math.abs(ry);
    if (!rx || !ry) return [['L', x2, y2]];
    const phi = (phiDeg * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
    const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
    const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
    const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    let co = Math.sqrt(Math.max(0, num / den));
    if (large === sweep) co = -co;
    const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
    const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
    const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
    const ang = (ux, uy, vx, vy) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    const segs = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
    const step = dt / segs, k = (4 / 3) * Math.tan(step / 4);
    const pt = (t) => [cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
                       cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
    const der = (t) => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin,
                        -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
    const out = [];
    let t = t1;
    for (let i = 0; i < segs; i++) {
      const a = pt(t), da = der(t), b = pt(t + step), db = der(t + step);
      out.push(['C', a[0] + k * da[0], a[1] + k * da[1], b[0] - k * db[0], b[1] - k * db[1],
        i === segs - 1 ? x2 : b[0], i === segs - 1 ? y2 : b[1]]);
      t += step;
    }
    return out;
  }

  // m = [a, b, c, d, e, f] (SVG matrix): x' = a x + c y + e, y' = b x + d y + f
  function transformPath(path, m) {
    return path.map((cmd) => {
      if (cmd[0] === 'Z') return cmd;
      const out = [cmd[0]];
      for (let i = 1; i < cmd.length; i += 2) {
        const x = cmd[i], y = cmd[i + 1];
        out.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
      }
      return out;
    });
  }

  // ─── Serialisers ───────────────────────────────────────────────────────────
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function pathToSvg(path) {
    return path.map((c) => c[0] + c.slice(1).map(n).join(' ')).join('');
  }

  function toSVG(scene, opts) {
    const size = (opts && opts.width) || null;
    const title = esc(scene.title || 'brand');
    const attrs = size
      ? ` width="${n(size)}" height="${n(size * scene.height / scene.width)}"`
      : '';
    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(scene.width)} ${n(scene.height)}"${attrs} role="img" aria-label="${title}">`);
    parts.push(`<title>${title}</title>`);
    if (scene.background) parts.push(`<rect width="100%" height="100%" fill="${scene.background}"/>`);
    for (const it of scene.items) {
      const d = pathToSvg(it.path);
      const op = it.opacity != null && it.opacity < 1 ? ` ${it.type === 'fill' ? 'fill' : 'stroke'}-opacity="${n(it.opacity)}"` : '';
      if (it.type === 'fill') {
        parts.push(`<path d="${d}" fill="${it.color}"${it.evenodd ? ' fill-rule="evenodd"' : ''}${op}/>`);
      } else {
        const ml = it.miterlimit && it.miterlimit !== 4 ? ` stroke-miterlimit="${n(it.miterlimit)}"` : '';
        parts.push(`<path d="${d}" fill="none" stroke="${it.color}" stroke-width="${n(it.width)}" stroke-linecap="${it.linecap || 'round'}" stroke-linejoin="${it.linejoin || 'round'}"${ml}${op}/>`);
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

  const CAPS = { butt: 0, round: 1, square: 2 };
  const JOINS = { miter: 0, round: 1, bevel: 2 };

  // Shared PostScript-style drawing ops; dialect = 'pdf' | 'eps'
  // colorMode = 'rgb' (DeviceRGB) | 'cmyk' (DeviceCMYK, for print)
  // Returns graphics-state entries for transparency (PDF only; EPS has none).
  function drawOps(scene, scale, dialect, colorMode) {
    const pdf = dialect === 'pdf';
    const cmyk = colorMode === 'cmyk';
    const r3 = (x) => Math.round(x * 1000) / 1000;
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
    const gstates = {}; // alpha → name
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
      if (!it.path.length) continue;
      const q = it.cmyk || hexToCmyk(it.color);
      const alpha = it.opacity != null && it.opacity < 1 ? r3(it.opacity) : null;
      let pre = '', post = '';
      if (pdf && alpha != null) {
        const key = String(alpha);
        if (!gstates[key]) gstates[key] = `GS${Object.keys(gstates).length}`;
        pre = `q /${gstates[key]} gs\n`; post = '\nQ';
      }
      if (it.type === 'fill') {
        const col = colorOp(it.color, q, 'fill');
        out.push(pdf ? `${pre}${col}\n${pathOps(it.path)}\n${it.evenodd ? 'f*' : 'f'}${post}`
                     : `${col}\nnewpath\n${pathOps(it.path)}\n${it.evenodd ? 'eofill' : 'fill'}`);
      } else {
        const col = colorOp(it.color, q, 'stroke');
        const cap = CAPS[it.linecap || 'round'], join = JOINS[it.linejoin || 'round'];
        const ml = it.miterlimit || 4;
        out.push(pdf ? `${pre}${col}\n${n(it.width * scale)} w ${cap} J ${join} j ${n(ml)} M\n${pathOps(it.path)}\nS${post}`
                     : `${col}\n${n(it.width * scale)} setlinewidth ${cap} setlinecap ${join} setlinejoin ${n(ml)} setmiterlimit\nnewpath\n${pathOps(it.path)}\nstroke`);
      }
    }
    return { W, H: Hh, body: out.join('\n'), gstates };
  }

  function pdfDocument(objs) {
    // objs: array of strings or {dict, bytes:Uint8Array} (binary stream)
    const enc = new TextEncoder();
    const chunks = [];
    let len = 0;
    const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
    push('%PDF-1.4\n');
    const offsets = [];
    objs.forEach((o, i) => {
      offsets.push(len);
      if (typeof o === 'string') push(`${i + 1} 0 obj\n${o}\nendobj\n`);
      else {
        push(`${i + 1} 0 obj\n<< ${o.dict} /Length ${o.bytes.length} >>\nstream\n`);
        push(o.bytes);
        push('\nendstream\nendobj\n');
      }
    });
    const xref = len;
    let tail = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((off) => { tail += String(off).padStart(10, '0') + ' 00000 n \n'; });
    tail += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    push(tail);
    const out = new Uint8Array(len);
    let p = 0;
    chunks.forEach((c) => { out.set(c, p); p += c.length; });
    return out;
  }

  const pdfStr = (s) => '(' + String(s).replace(/[^\x20-\x7e]/g, '?').replace(/([()\\])/g, '\\$1') + ')';

  // widthPt: page width in PostScript points (1/72 in)
  // opts.colorMode: 'rgb' (default) | 'cmyk'. Returns a string (all ASCII).
  function toPDF(scene, widthPt, opts) {
    const mode = (opts && opts.colorMode) || 'rgb';
    const scale = (widthPt || 300) / scene.width;
    const { W, H: Hh, body, gstates } = drawOps(scene, scale, 'pdf', mode);
    const gs = Object.entries(gstates).map(([a, name]) => `/${name} << /Type /ExtGState /ca ${a} /CA ${a} >>`).join(' ');
    const title = `${scene.title || 'brand'} logo${mode === 'cmyk' ? ' CMYK' : ''}`;
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [4 0 R] /Count 1 >>',
      `<< /Title ${pdfStr(title)} /Producer (logo generator) >>`,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(Hh)}] /Contents 5 0 R /Resources << ${gs ? `/ExtGState << ${gs} >>` : ''} >> >>`,
      `<< /Length ${body.length} >>\nstream\n${body}\nendstream`,
    ];
    return new TextDecoder().decode(pdfDocument(objs));
  }

  async function deflate(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /**
   * PDF with an embedded raster image (for PNG/JPG sources).
   * img: { width, height, rgba: Uint8ClampedArray (non-premultiplied) }
   * opts: { colorMode: 'rgb'|'cmyk', tintCmyk?: [c,m,y,k] (single-colour art),
   *         background?, backgroundCmyk?, title? }
   * Returns Promise<Uint8Array>.
   */
  async function toPDFRaster(img, widthPt, opts) {
    opts = opts || {};
    const mode = opts.colorMode || 'rgb';
    const px = img.width * img.height;
    const comps = mode === 'cmyk' ? 4 : 3;
    const color = new Uint8Array(px * comps);
    const alpha = new Uint8Array(px);
    let hasAlpha = false;
    const tint = opts.tintCmyk ? opts.tintCmyk.map((v) => Math.round(v * 2.55)) : null;
    for (let i = 0; i < px; i++) {
      const r = img.rgba[i * 4], g = img.rgba[i * 4 + 1], b = img.rgba[i * 4 + 2], a = img.rgba[i * 4 + 3];
      alpha[i] = a; if (a < 255) hasAlpha = true;
      if (comps === 3) { color[i * 3] = r; color[i * 3 + 1] = g; color[i * 3 + 2] = b; continue; }
      if (tint) { color.set(tint, i * 4); continue; }
      const k = 255 - Math.max(r, g, b);
      const f = (x) => (k >= 255 ? 0 : Math.round(((255 - x - k) / (255 - k)) * 255));
      color[i * 4] = f(r); color[i * 4 + 1] = f(g); color[i * 4 + 2] = f(b); color[i * 4 + 3] = k;
    }
    const zc = await deflate(color), za = hasAlpha ? await deflate(alpha) : null;
    const filter = zc ? '/Filter /FlateDecode' : '';
    const W = widthPt || 300, Hh = W * img.height / img.width;
    let bg = '';
    if (opts.background) {
      const q = opts.backgroundCmyk || hexToCmyk(opts.background);
      bg = (mode === 'cmyk' ? q.map((v) => Math.round(v * 10) / 1000).join(' ') + ' k'
                            : hexToRgb(opts.background).join(' ') + ' rg') + `\n0 0 ${n(W)} ${n(Hh)} re f\n`;
    }
    const content = `${bg}q ${n(W)} 0 0 ${n(Hh)} 0 0 cm /Im0 Do Q`;
    const title = `${opts.title || 'logo'}${mode === 'cmyk' ? ' CMYK' : ''}`;
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [4 0 R] /Count 1 >>',
      `<< /Title ${pdfStr(title)} /Producer (logo generator) >>`,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(Hh)}] /Contents 5 0 R /Resources << /XObject << /Im0 6 0 R >> >> >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      { dict: `/Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /Device${mode === 'cmyk' ? 'CMYK' : 'RGB'} /BitsPerComponent 8 ${filter}${hasAlpha ? ' /SMask 7 0 R' : ''}`, bytes: zc || color },
    ];
    if (hasAlpha) objs.push({ dict: `/Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceGray /BitsPerComponent 8 ${filter}`, bytes: za || alpha });
    return pdfDocument(objs);
  }

  function toEPS(scene, widthPt, opts) {
    const mode = (opts && opts.colorMode) || 'rgb';
    const scale = (widthPt || 300) / scene.width;
    const { W, H: Hh, body } = drawOps(scene, scale, 'eps', mode);
    return [
      '%!PS-Adobe-3.0 EPSF-3.0',
      `%%BoundingBox: 0 0 ${Math.ceil(W)} ${Math.ceil(Hh)}`,
      `%%HiResBoundingBox: 0 0 ${n(W)} ${n(Hh)}`,
      `%%Title: ${String(scene.title || 'brand').replace(/[^\x20-\x7e]/g, '?')} logo${mode === 'cmyk' ? ' CMYK' : ''}`,
      '%%Creator: logo generator',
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

  return {
    PRESETS, LAYOUTS, buildScene, frameScene, bboxOf, parsePathData, transformPath,
    hexToCmyk, cmykToHex, toSVG, toPDF, toPDFRaster, toEPS, toICO, toZIP, crc32,
  };
});
