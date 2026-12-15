/**
 * custom-source.js — import a user's own logo file (browser only).
 *
 * SVG  → converted to the LogoCore scene model (vector paths with resolved
 *        colours, transforms and stroke styles), so it can be recoloured and
 *        exported to every format, including vector PDF/EPS in CMYK.
 * PNG / JPG / WebP → kept as pixels; can be tinted to one colour, have a
 *        white background removed and be trimmed. Exported as raster formats
 *        and as PDF with the image embedded (RGB or CMYK).
 *
 * Exposes window.CustomSource.
 */
(function () {
  'use strict';
  const L = window.LogoCore;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SKIP_ANCESTORS = 'defs,clipPath,mask,symbol,marker,pattern,linearGradient,radialGradient,filter';
  const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
  const MAX_RASTER = 4096;

  // ─── Colour parsing ───────────────────────────────────────────────────────
  function parseColor(str) {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/.exec(str || '');
    if (!m) return null;
    const hex = '#' + [m[1], m[2], m[3]].map((v) => Math.round(+v).toString(16).padStart(2, '0')).join('').toUpperCase();
    let a = m[4] == null ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
    return { hex, alpha: a };
  }

  // ─── SVG import ───────────────────────────────────────────────────────────
  function sanitize(doc) {
    doc.querySelectorAll('script, foreignObject, iframe, object, embed, audio, video, animate, animateTransform, animateMotion, set')
      .forEach((el) => el.remove());
    doc.querySelectorAll('*').forEach((el) => {
      for (const a of Array.from(el.attributes)) {
        const name = a.name.toLowerCase();
        if (name.startsWith('on')) el.removeAttribute(a.name);
        if ((name === 'href' || name === 'xlink:href') && !a.value.trim().startsWith('#') && el.localName !== 'image') {
          el.removeAttribute(a.name);
        }
      }
    });
    // External references inside <style> (fonts, images) are not allowed.
    doc.querySelectorAll('style').forEach((st) => { st.textContent = st.textContent.replace(/@import[^;]*;|url\(\s*['"]?(?!#)[^)]*\)/g, 'none'); });
  }

  function expandUses(doc, warnings) {
    for (let pass = 0; pass < 6; pass++) {
      const uses = Array.from(doc.querySelectorAll('use')).filter((u) => !u.closest('defs,symbol'));
      if (!uses.length) return;
      for (const use of uses) {
        const ref = (use.getAttribute('href') || use.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '').trim();
        const target = ref.startsWith('#') ? doc.getElementById(ref.slice(1)) : null;
        if (!target) { use.remove(); continue; }
        const g = doc.createElementNS(SVG_NS, 'g');
        for (const a of Array.from(use.attributes)) {
          if (!['x', 'y', 'width', 'height', 'href', 'xlink:href', 'transform', 'id'].includes(a.name)) g.setAttribute(a.name, a.value);
        }
        const x = parseFloat(use.getAttribute('x')) || 0, y = parseFloat(use.getAttribute('y')) || 0;
        g.setAttribute('transform', `${use.getAttribute('transform') || ''} translate(${x} ${y})`);
        let clone;
        if (target.localName === 'symbol') {
          if (target.getAttribute('viewBox')) warnings.add('Symbol z własnym viewBox został wstawiony bez skalowania. Sprawdź proporcje.');
          clone = doc.createElementNS(SVG_NS, 'g');
          Array.from(target.childNodes).forEach((c) => clone.appendChild(c.cloneNode(true)));
        } else {
          clone = target.cloneNode(true);
        }
        clone.removeAttribute('id');
        g.appendChild(clone);
        use.replaceWith(g);
      }
    }
  }

  function gradientColor(root, url, warnings) {
    const byId = (id) => root.querySelector(`[id="${CSS.escape(id)}"]`);
    const id = /url\(\s*["']?#([^"')]+)/.exec(url);
    let grad = id && byId(id[1]);
    // follow gradient href chains for stops
    for (let i = 0; grad && i < 5 && !grad.querySelector('stop'); i++) {
      const h = (grad.getAttribute('href') || grad.getAttribute('xlink:href') || '').slice(1);
      grad = h ? byId(h) : null;
    }
    const stops = grad ? Array.from(grad.querySelectorAll('stop')) : [];
    if (!stops.length) return null;
    warnings.add('Gradienty zastąpiono jednolitym kolorem (pierwszy kolor gradientu).');
    const cs = getComputedStyle(stops[0]);
    const c = parseColor(cs.stopColor);
    if (!c) return null;
    c.alpha *= parseFloat(cs.stopOpacity || '1');
    return c;
  }

  function geometry(el) {
    const v = (name) => { try { return el[name].baseVal.value; } catch (e) { return 0; } };
    switch (el.localName) {
      case 'path': return L.parsePathData(el.getAttribute('d'));
      case 'rect': {
        const x = v('x'), y = v('y'), w = v('width'), h = v('height');
        if (w <= 0 || h <= 0) return [];
        let rx = el.hasAttribute('rx') ? v('rx') : null, ry = el.hasAttribute('ry') ? v('ry') : null;
        if (rx == null) rx = ry || 0; if (ry == null) ry = rx;
        rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
        if (!rx || !ry) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
        return L.parsePathData(`M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}` +
          `A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`);
      }
      case 'circle': case 'ellipse': {
        const cx = v('cx'), cy = v('cy');
        const rx = el.localName === 'circle' ? v('r') : v('rx'), ry = el.localName === 'circle' ? v('r') : v('ry');
        if (rx <= 0 || ry <= 0) return [];
        return L.parsePathData(`M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`);
      }
      case 'line': return [['M', v('x1'), v('y1')], ['L', v('x2'), v('y2')]];
      case 'polyline': case 'polygon': {
        const pts = Array.from(el.points || []);
        if (!pts.length) return [];
        const p = pts.map((pt, i) => [i ? 'L' : 'M', pt.x, pt.y]);
        if (el.localName === 'polygon') p.push(['Z']);
        return p;
      }
      default: return [];
    }
  }

  function isHidden(el, root) {
    for (let e = el; e && e !== root.parentNode; e = e.parentNode) {
      if (e.nodeType !== 1) continue;
      if (getComputedStyle(e).display === 'none') return true;
    }
    return getComputedStyle(el).visibility !== 'visible';
  }

  function inheritedOpacity(el, root) {
    let o = 1;
    for (let e = el; e && e !== root.parentNode; e = e.parentNode) {
      if (e.nodeType === 1) o *= parseFloat(getComputedStyle(e).opacity || '1');
    }
    return o;
  }

  function importSvg(text) {
    const warnings = new Set();
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const root = doc.documentElement;
    if (doc.querySelector('parsererror') || root.localName !== 'svg') throw new Error('To nie jest poprawny plik SVG.');
    sanitize(doc);
    expandUses(doc, warnings);

    // Viewport: viewBox, else width/height.
    let vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some((x) => !isFinite(x)) || vb[2] <= 0 || vb[3] <= 0) {
      const w = parseFloat(root.getAttribute('width')) || 0, h = parseFloat(root.getAttribute('height')) || 0;
      vb = w > 0 && h > 0 ? [0, 0, w, h] : null;
    }

    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;left:-100000px;top:0;opacity:0;pointer-events:none;';
    const svg = document.importNode(root, true);
    if (vb) {
      svg.setAttribute('viewBox', vb.join(' '));
      svg.setAttribute('width', vb[2]); svg.setAttribute('height', vb[3]);
    } else {
      svg.setAttribute('width', 1000); svg.setAttribute('height', 1000);
    }
    svg.setAttribute('preserveAspectRatio', 'none');
    host.appendChild(svg);
    document.body.appendChild(host);

    const items = [];
    const colors = new Map(); // hex → uses
    try {
      // Coordinates relative to the root <svg> viewport, mapped back to viewBox units.
      const rootInv = svg.getScreenCTM().inverse();
      const vbM = vb ? [1, 0, 0, 1, vb[0], vb[1]] : [1, 0, 0, 1, 0, 0];
      const counts = { text: 0, image: 0, filter: 0, clip: 0, dash: 0 };

      svg.querySelectorAll('text').forEach((t) => { if (!t.closest(SKIP_ANCESTORS)) counts.text++; });
      svg.querySelectorAll('image').forEach((t) => { if (!t.closest(SKIP_ANCESTORS)) counts.image++; });

      for (const el of svg.querySelectorAll('*')) {
        if (!SHAPES.has(el.localName) || el.closest(SKIP_ANCESTORS) || el.closest('text')) continue;
        if (isHidden(el, svg)) continue;
        let path = geometry(el);
        if (!path.length) continue;
        const sm = rootInv.multiply(el.getScreenCTM());
        const m = [sm.a, sm.b, sm.c, sm.d, sm.e + vbM[4], sm.f + vbM[5]];
        path = L.transformPath(path, m);
        const cs = getComputedStyle(el);
        const opacity = inheritedOpacity(el, svg);
        for (let e = el; e && e !== svg; e = e.parentNode) {
          const ecs = getComputedStyle(e);
          if (ecs.filter && ecs.filter !== 'none') counts.filter++;
          if ((ecs.clipPath && ecs.clipPath !== 'none') || (ecs.mask && ecs.mask !== 'none')) counts.clip++;
        }

        const paint = (value, alphaProp) => {
          if (!value || value === 'none') return null;
          const c = value.startsWith('url') ? gradientColor(svg, value, warnings)
            || parseColor(value.replace(/^url\([^)]*\)\s*/, '')) : parseColor(value);
          if (!c) return null;
          const a = c.alpha * parseFloat(alphaProp || '1') * opacity;
          return a <= 0.001 ? null : { hex: c.hex, alpha: a };
        };

        const fill = paint(cs.fill, cs.fillOpacity);
        if (fill && el.localName !== 'line') {
          items.push({ type: 'fill', orig: fill.hex, color: fill.hex, path, evenodd: cs.fillRule === 'evenodd', opacity: fill.alpha < 1 ? fill.alpha : null });
          colors.set(fill.hex, (colors.get(fill.hex) || 0) + 1);
        }
        const stroke = paint(cs.stroke, cs.strokeOpacity);
        const sw = parseFloat(cs.strokeWidth) || 0;
        if (stroke && sw > 0) {
          const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
          if (cs.strokeDasharray && cs.strokeDasharray !== 'none') counts.dash++;
          items.push({
            type: 'stroke', orig: stroke.hex, color: stroke.hex, path, width: sw * scale,
            linecap: cs.strokeLinecap || 'butt', linejoin: cs.strokeLinejoin || 'miter',
            miterlimit: parseFloat(cs.strokeMiterlimit) || 4, opacity: stroke.alpha < 1 ? stroke.alpha : null,
          });
          colors.set(stroke.hex, (colors.get(stroke.hex) || 0) + 1);
        }
      }

      if (counts.text) warnings.add(`Plik zawiera tekst (${counts.text}), którego nie da się przenieść. Zamień tekst na krzywe w programie graficznym (np. Illustrator: „Utwórz kontury”, Figma: „Outline stroke / Flatten”) i wgraj plik ponownie.`);
      if (counts.image) warnings.add(`Plik zawiera osadzone obrazy (${counts.image}). Zostały pominięte.`);
      if (counts.filter) warnings.add('Filtry (cienie, rozmycia) zostały pominięte.');
      if (counts.clip) warnings.add('Maski i ścieżki przycinające zostały pominięte. Kształty mogą wystawać.');
      if (counts.dash) warnings.add('Linie przerywane zostały zamienione na ciągłe.');
    } finally {
      host.remove();
    }

    if (!items.length) throw new Error('Nie znaleziono w pliku żadnych kształtów do narysowania.');
    const box = vb ? { x: vb[0], y: vb[1], w: vb[2], h: vb[3] } : L.bboxOf(items);
    return {
      kind: 'svg', items, box,
      colors: Array.from(colors.entries()).sort((a, b) => b[1] - a[1]).map(([hex]) => hex),
      warnings: Array.from(warnings),
    };
  }

  // ─── Raster import ────────────────────────────────────────────────────────
  async function importRaster(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      let w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) throw new Error('Nie udało się odczytać obrazu.');
      const warnings = [];
      const k = Math.min(1, MAX_RASTER / Math.max(w, h));
      if (k < 1) { w = Math.round(w * k); h = Math.round(h * k); warnings.push(`Obraz zmniejszono do ${w} × ${h} px.`); }
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      const data = c.getContext('2d').getImageData(0, 0, w, h);
      let hasAlpha = false;
      for (let i = 3; i < data.data.length; i += 4) if (data.data[i] < 250) { hasAlpha = true; break; }
      warnings.push('To plik rastrowy (piksele). Do druku i dużych formatów najlepiej wgrać logo w SVG. Wtedy PDF i EPS będą wektorowe.');
      return { kind: 'raster', width: w, height: h, rgba: data.data, hasAlpha, warnings, colors: dominantColors(data.data) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // A few most common opaque, non-white colours (initial tint colour).
  function dominantColors(rgba) {
    const bins = new Map();
    for (let i = 0; i < rgba.length; i += 16) {
      if (rgba[i + 3] < 200) continue;
      if (Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) > 235) continue; // background white
      const key = ((rgba[i] >> 4) << 8) | ((rgba[i + 1] >> 4) << 4) | (rgba[i + 2] >> 4);
      bins.set(key, (bins.get(key) || 0) + 1);
    }
    return Array.from(bins.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) =>
      '#' + [(k >> 8) & 15, (k >> 4) & 15, k & 15].map((v) => (v * 17).toString(16).padStart(2, '0')).join('').toUpperCase());
  }

  /**
   * Process raster pixels: remove white background, tint to one colour, trim.
   * opts: { removeWhite, mono, monoColor, trim }
   * Returns { width, height, rgba } (a new buffer).
   */
  function processRaster(src, opts) {
    const out = new Uint8ClampedArray(src.rgba);
    const [tr, tg, tb] = opts.mono ? hexBytes(opts.monoColor) : [0, 0, 0];
    for (let i = 0; i < out.length; i += 4) {
      if (opts.removeWhite) {
        // Distance from white → alpha, with a soft ramp for anti-aliased edges.
        const minc = Math.min(out[i], out[i + 1], out[i + 2]);
        const a = minc >= 245 ? 0 : minc <= 200 ? 1 : (245 - minc) / 45;
        out[i + 3] = Math.round(out[i + 3] * a);
      }
      if (opts.mono) {
        // Opaque image (e.g. JPG on white): darkness becomes coverage, so
        // anti-aliasing against the white survives. Transparent images keep alpha.
        if (!opts.removeWhite && !src.hasAlpha) {
          const lum = (out[i] * 0.299 + out[i + 1] * 0.587 + out[i + 2] * 0.114) / 255;
          out[i + 3] = Math.round(out[i + 3] * (1 - lum));
        }
        out[i] = tr; out[i + 1] = tg; out[i + 2] = tb;
      }
    }
    let x0 = 0, y0 = 0, x1 = src.width, y1 = src.height;
    if (opts.trim) {
      x0 = src.width; y0 = src.height; x1 = 0; y1 = 0;
      for (let y = 0; y < src.height; y++) {
        for (let x = 0; x < src.width; x++) {
          if (out[(y * src.width + x) * 4 + 3] > 8) {
            if (x < x0) x0 = x; if (x >= x1) x1 = x + 1;
            if (y < y0) y0 = y; if (y >= y1) y1 = y + 1;
          }
        }
      }
      if (x1 <= x0 || y1 <= y0) { x0 = 0; y0 = 0; x1 = src.width; y1 = src.height; }
    }
    const w = x1 - x0, h = y1 - y0;
    if (w === src.width && h === src.height) return { width: w, height: h, rgba: out };
    const cropped = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      cropped.set(out.subarray(((y + y0) * src.width + x0) * 4, ((y + y0) * src.width + x1) * 4), y * w * 4);
    }
    return { width: w, height: h, rgba: cropped };
  }

  function hexBytes(hex) {
    const v = parseInt(String(hex).replace('#', ''), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  window.CustomSource = { importSvg, importRaster, processRaster };
})();
