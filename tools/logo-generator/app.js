/* app.js — UI for the logo generator (uses window.LogoCore + window.CustomSource) */
(function () {
  'use strict';
  const L = window.LogoCore;
  const CS = window.CustomSource;
  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'logo-generator';
  const FILE_KEY = 'logo-generator:file';
  const MAX_FILE = 15 * 1024 * 1024;

  const DEFAULTS = Object.assign({}, L.PRESETS.brand, {
    source: 'file',
    preset: 'brand', layout: 'horizontal', transparent: true,
    radius: 8, padding: 25, width: 1024,
    cmyk: {},        // built-in logo: manual print values per colour key
    // own file
    map: {},         // original hex → new hex
    mono: false, monoColor: '#0F172A',
    trim: true, removeWhite: false,
    fileCmyk: {},    // own file: manual print values ('mono', original hex, 'background')
  });
  delete DEFAULTS.label;

  let state = load();
  let file = null;          // { name, base, size, kind, data }
  let rasterCache = { key: null, value: null };

  const BUILTIN_LABELS = { mark: 'Znak', symbol: 'Litera B', wordmark: 'Napis' };
  const FORMATS = [
    { id: 'svg',  ext: 'svg',  desc: 'Wektor, strony WWW' },
    { id: 'png',  ext: 'png',  desc: 'Raster z przezroczystością' },
    { id: 'jpg',  ext: 'jpg',  desc: 'Raster, zawsze z tłem' },
    { id: 'webp', ext: 'webp', desc: 'Lekki raster do WWW' },
    { id: 'pdf',  ext: 'pdf',  desc: 'Wektor RGB, dokumenty cyfrowe' },
    { id: 'eps',  ext: 'eps',  desc: 'Wektor RGB, Illustrator' },
    { id: 'ico',  ext: 'ico',  desc: 'Favicon 16/32/48' },
  ];
  const PRINT_FORMATS = [
    { id: 'pdf-cmyk', ext: 'pdf', desc: 'Wektor CMYK, dla drukarni' },
    { id: 'eps-cmyk', ext: 'eps', desc: 'Wektor CMYK, Illustrator/DTP' },
  ];
  const MIME = {
    svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp',
    pdf: 'application/pdf', eps: 'application/postscript', ico: 'image/x-icon',
    zip: 'application/zip',
  };

  // ─── State ────────────────────────────────────────────────────────────────
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return Object.assign({}, DEFAULTS, saved || {});
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  let frame = 0;
  function set(patch) {
    state = Object.assign({}, state, patch);
    save();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  }

  const isFile = () => state.source === 'file';
  const hasSource = () => !isFile() || !!file;
  const isRaster = () => isFile() && file && file.kind === 'raster';
  const normHex = (v) => {
    v = String(v || '').trim();
    if (!v.startsWith('#')) v = '#' + v;
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return null;
    if (v.length === 4) v = '#' + v.slice(1).split('').map((c) => c + c).join('');
    return v.toUpperCase();
  };

  // ─── Colours (built-in logo keys, file mapping, background) ────────────────────
  // Each entry: { key, label, hex, orig?, store: 'cmyk'|'fileCmyk', set(hex) }
  function colorEntries() {
    const list = [];
    if (!isFile()) {
      Object.keys(BUILTIN_LABELS).forEach((k) => list.push({
        key: k, label: BUILTIN_LABELS[k], hex: state[k], store: 'cmyk',
        set: (hex) => set({ [k]: hex, preset: matchPreset({ [k]: hex }) }),
      }));
    } else if (file) {
      if (state.mono) {
        list.push({ key: 'mono', label: 'Kolor logo', hex: state.monoColor, store: 'fileCmyk', set: (hex) => set({ monoColor: hex }) });
      } else if (file.kind === 'svg') {
        file.data.colors.forEach((orig) => list.push({
          key: orig, label: orig, orig, hex: state.map[orig] || orig, store: 'fileCmyk',
          set: (hex) => set({ map: Object.assign({}, state.map, { [orig]: hex }) }),
        }));
      }
    }
    return list;
  }
  const bgEntry = () => ({
    key: 'background', label: 'Tło', hex: state.background, store: isFile() ? 'fileCmyk' : 'cmyk',
    set: (hex) => set({ background: hex, preset: isFile() ? state.preset : matchPreset({ background: hex }) }),
  });
  const manualCmyk = (e) => {
    const v = state[e.store] && state[e.store][e.key];
    return Array.isArray(v) && v.length === 4 ? v : null;
  };
  const cmykFor = (e) => manualCmyk(e) || L.hexToCmyk(e.hex);

  function matchPreset(patch) {
    const next = Object.assign({}, state, patch);
    const keys = ['mark', 'symbol', 'wordmark', 'background'];
    const found = Object.entries(L.PRESETS).find(([, p]) =>
      keys.every((k) => p[k].toUpperCase() === String(next[k]).toUpperCase()) && p.knockout === next.knockout);
    return found ? found[0] : 'custom';
  }

  // ─── Scenes ───────────────────────────────────────────────────────────────
  function fileScene(over) {
    const o = Object.assign({}, state, over || {});
    const items = file.data.items.map((it) => {
      const key = o.mono ? 'mono' : it.orig;
      const hex = o.mono ? o.monoColor : (o.map[it.orig] || it.orig);
      const manual = o.fileCmyk[key];
      return Object.assign({}, it, { color: hex, cmyk: Array.isArray(manual) ? manual : L.hexToCmyk(hex) });
    });
    const box = o.trim ? L.bboxOf(items) : file.data.box;
    return L.frameScene(items, box, {
      padding: o.padding, transparent: o.transparent, background: o.background,
      backgroundCmyk: Array.isArray(o.fileCmyk.background) ? o.fileCmyk.background : null,
      square: !!o.square, title: file.name,
    });
  }

  function sceneOf(over) {
    if (isFile()) return fileScene(over);
    const o = Object.assign({}, state, over || {});
    const s = L.buildScene(o);
    if (Array.isArray(o.cmyk.background)) s.backgroundCmyk = s.background ? o.cmyk.background : null;
    return s;
  }

  function faviconOver(over) {
    return isFile()
      ? Object.assign({ square: true, padding: 6, transparent: true }, over || {})
      : Object.assign({ layout: 'mark', padding: 0, transparent: true }, over || {});
  }

  // Raster source: processed pixels (cached) and their frame.
  function rasterProcessed() {
    const opts = { removeWhite: state.removeWhite, mono: state.mono, monoColor: state.monoColor, trim: state.trim };
    const key = JSON.stringify(opts);
    if (rasterCache.key !== key) {
      const p = CS.processRaster(file.data, opts);
      const c = document.createElement('canvas');
      c.width = p.width; c.height = p.height;
      c.getContext('2d').putImageData(new ImageData(p.rgba, p.width, p.height), 0, 0);
      rasterCache = { key, value: Object.assign(p, { canvas: c }) };
    }
    return rasterCache.value;
  }

  function rasterFrame(over) {
    const o = Object.assign({}, state, over || {});
    const p = rasterProcessed();
    let w = p.width, h = p.height, ox = 0, oy = 0;
    if (o.square) { const s = Math.max(w, h); ox = (s - w) / 2; oy = (s - h) / 2; w = h = s; }
    const pad = (Math.max(0, +o.padding || 0) / 100) * Math.min(w, h);
    return {
      width: w + pad * 2, height: h + pad * 2, ox: ox + pad, oy: oy + pad, img: p,
      background: o.transparent ? null : o.background,
    };
  }

  // Draw the current logo into a canvas of a given pixel width.
  async function drawCanvas(width, over, forceBg) {
    if (isRaster()) {
      const fr = rasterFrame(over);
      const w = Math.round(width), h = Math.max(1, Math.round(width * fr.height / fr.width));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      const bg = fr.background || forceBg;
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
      const k = w / fr.width;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(fr.img.canvas, fr.ox * k, fr.oy * k, fr.img.width * k, fr.img.height * k);
      return c;
    }
    const scene = sceneOf(over);
    const w = Math.round(width);
    const h = Math.max(1, Math.round(width * scene.height / scene.width));
    const url = URL.createObjectURL(new Blob([L.toSVG(scene, { width: w })], { type: MIME.svg }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (!scene.background && forceBg) { ctx.fillStyle = forceBg; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);
      return c;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function canvasBytes(canvas, ext) {
    const type = MIME[ext];
    const blob = await new Promise((res) => canvas.toBlob(res, type, 0.92));
    if (!blob || blob.type !== type) throw new Error(`Ta przeglądarka nie umie zapisać formatu .${ext}.`);
    return new Uint8Array(await blob.arrayBuffer());
  }

  function rasterSvg(over) {
    const fr = rasterFrame(over);
    const n = (v) => Math.round(v * 100) / 100;
    const href = fr.img.canvas.toDataURL('image/png');
    const title = String(file.name).replace(/[&<>"]/g, '');
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(fr.width)} ${n(fr.height)}" role="img" aria-label="${title}">`,
      `<title>${title}</title>`,
      fr.background ? `<rect width="100%" height="100%" fill="${fr.background}"/>` : '',
      `<image href="${href}" x="${n(fr.ox)}" y="${n(fr.oy)}" width="${fr.img.width}" height="${fr.img.height}"/>`,
      '</svg>',
    ].join('\n');
  }

  function formatAvailable(id) {
    if (!hasSource()) return 'Najpierw wgraj plik z logo.';
    if (isRaster() && id.startsWith('eps')) return 'EPS wymaga logo w SVG (wektorowego).';
    return null;
  }

  async function exportFormat(id, over) {
    const enc = new TextEncoder();
    const ptWidth = Math.max(72, state.width * 0.75); // px → pt at 96 dpi
    const mode = id.endsWith('-cmyk') ? 'cmyk' : 'rgb';
    const kind = id.replace('-cmyk', '');
    switch (kind) {
      case 'svg': return enc.encode(isRaster() ? rasterSvg(over) : L.toSVG(sceneOf(over)));
      case 'pdf': {
        if (!isRaster()) return enc.encode(L.toPDF(sceneOf(over), ptWidth, { colorMode: mode }));
        const fr = rasterFrame(over);
        const c = await drawCanvas(fr.width, Object.assign({}, over, { transparent: true }));
        const data = c.getContext('2d').getImageData(0, 0, c.width, c.height);
        const bg = bgEntry();
        const monoE = colorEntries().find((e) => e.key === 'mono');
        return L.toPDFRaster({ width: c.width, height: c.height, rgba: data.data }, ptWidth, {
          colorMode: mode, title: file.name,
          tintCmyk: state.mono && monoE ? cmykFor(monoE) : null,
          background: fr.background, backgroundCmyk: fr.background ? cmykFor(bg) : null,
        });
      }
      case 'eps': return enc.encode(L.toEPS(sceneOf(over), ptWidth, { colorMode: mode }));
      case 'ico': {
        const pngs = [];
        for (const size of [16, 32, 48]) pngs.push({ size, bytes: await canvasBytes(await drawCanvas(size, faviconOver()), 'png') });
        return L.toICO(pngs);
      }
      default: {
        const forceBg = kind === 'jpg' ? state.background : null; // JPEG has no alpha
        return canvasBytes(await drawCanvas(state.width, over, forceBg), kind);
      }
    }
  }

  function baseName(layout) {
    if (isFile()) return file ? file.base : 'logo';
    return `logo_${layout || state.layout}_${state.preset || 'custom'}`;
  }

  // ─── Files ────────────────────────────────────────────────────────────────
  async function loadFile(f, restoring) {
    if (!f) return;
    if (f.size > MAX_FILE) throw new Error('Plik jest większy niż 15 MB.');
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    const isSvg = f.type === 'image/svg+xml' || ext === 'svg';
    if (!isSvg && !/^image\/(png|jpeg|webp)$/.test(f.type) && !['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      throw new Error('Nieobsługiwany format. Wgraj SVG, PNG, JPG albo WebP.');
    }
    const data = isSvg ? CS.importSvg(await f.text()) : await CS.importRaster(f);
    file = {
      name: f.name, size: f.size, kind: data.kind, data,
      base: f.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'logo',
    };
    rasterCache = { key: null, value: null };
    if (!restoring) {
      persistFile(f, isSvg);
      set({ source: 'file', map: {}, fileCmyk: {}, mono: false, monoColor: data.colors[0] || '#0F172A' });
    } else {
      render();
    }
  }

  async function persistFile(f, isSvg) {
    try {
      if (f.size > 3 * 1024 * 1024) { localStorage.removeItem(FILE_KEY); return; }
      const payload = { name: f.name, type: f.type || (isSvg ? 'image/svg+xml' : 'image/png') };
      if (isSvg) payload.text = await f.text();
      else payload.dataUrl = await new Promise((res, rej) => {
        const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f);
      });
      localStorage.setItem(FILE_KEY, JSON.stringify(payload));
    } catch (e) { /* storage full — the file just won't be remembered */ }
  }

  async function restoreFile() {
    try {
      const p = JSON.parse(localStorage.getItem(FILE_KEY) || 'null');
      if (!p) return;
      const blob = p.text != null ? new Blob([p.text], { type: p.type }) : await (await fetch(p.dataUrl)).blob();
      await loadFile(new File([blob], p.name, { type: p.type }), true);
    } catch (e) { localStorage.removeItem(FILE_KEY); }
  }

  // ─── Build static controls ────────────────────────────────────────────────
  document.querySelectorAll('.lg-segment__item').forEach((b) =>
    b.addEventListener('click', () => set({ source: b.dataset.source })));

  $('fileInput').addEventListener('change', (e) => run('Wczytywanie pliku', async () => {
    await loadFile(e.target.files[0]);
    e.target.value = '';
    return `Wczytano: ${file.name}`;
  }));
  $('fileRemove').addEventListener('click', () => {
    file = null;
    localStorage.removeItem(FILE_KEY);
    render();
  });
  // Drag & drop anywhere on the page
  let dragDepth = 0;
  document.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; $('drop').classList.add('is-dragging'); });
  document.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('drop').classList.remove('is-dragging'); } });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0; $('drop').classList.remove('is-dragging');
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (f) run('Wczytywanie pliku', async () => { await loadFile(f); return `Wczytano: ${file.name}`; });
  });

  $('mono').addEventListener('change', (e) => set({ mono: e.target.checked }));
  $('trim').addEventListener('change', (e) => set({ trim: e.target.checked }));
  $('removeWhite').addEventListener('change', (e) => set({ removeWhite: e.target.checked }));
  $('mapReset').addEventListener('click', () => set({ map: {}, mono: false }));

  Object.entries(L.LAYOUTS).forEach(([key, label]) => $('layout').add(new Option(label, key)));

  const presetsEl = $('presets');
  Object.entries(L.PRESETS).forEach(([key, p]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lg-preset';
    b.setAttribute('role', 'radio');
    b.dataset.preset = key;
    const thumb = L.toSVG(L.buildScene(Object.assign({}, p, { layout: 'mark', transparent: false, padding: 20 })));
    b.innerHTML = `<span class="lg-preset__thumb">${thumb}</span><span>${p.label}</span>`;
    b.addEventListener('click', () => {
      const { label, ...colors } = p;
      set(Object.assign(colors, { preset: key, transparent: state.transparent, cmyk: {} }));
    });
    presetsEl.appendChild(b);
  });

  $('layout').addEventListener('change', (e) => set({ layout: e.target.value }));
  $('transparent').addEventListener('change', (e) => set({ transparent: e.target.checked }));
  $('knockout').addEventListener('change', (e) => set({ knockout: e.target.checked, preset: matchPreset({ knockout: e.target.checked }) }));
  $('radius').addEventListener('input', (e) => set({ radius: +e.target.value }));
  $('padding').addEventListener('input', (e) => set({ padding: +e.target.value }));
  $('width').addEventListener('change', (e) => {
    const v = Math.round(Math.min(8192, Math.max(16, +e.target.value || DEFAULTS.width)));
    set({ width: v });
  });
  $('reset').addEventListener('click', () => {
    state = Object.assign({}, DEFAULTS, { source: state.source,
      monoColor: file ? (file.data.colors[0] || DEFAULTS.monoColor) : DEFAULTS.monoColor });
    save(); render();
  });
  $('cmykAuto').addEventListener('click', () => set(isFile() ? { fileCmyk: {} } : { cmyk: {} }));

  [256, 512, 1024, 2048, 4096].forEach((w) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn--ghost btn--xs';
    b.textContent = w;
    b.addEventListener('click', () => set({ width: w }));
    $('widthChips').appendChild(b);
  });

  function formatButton(f, container, print) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lg-format';
    b.dataset.id = f.id;
    b.innerHTML = `<span class="lg-format__ext">.${f.ext}${print ? ' <span class="lg-format__tag">CMYK</span>' : ''}</span>` +
      `<span class="lg-format__desc" data-desc="${f.desc}">${f.desc}</span>`;
    b.addEventListener('click', () => run(`Pobieranie .${f.ext}${print ? ' (CMYK)' : ''}`, async () => {
      const bytes = await exportFormat(f.id);
      const name = f.id === 'ico' ? 'favicon.ico' : `${baseName()}${print ? '_cmyk' : ''}.${f.ext}`;
      download(name, bytes, MIME[f.ext]);
    }));
    container.appendChild(b);
  }
  FORMATS.forEach((f) => formatButton(f, $('formats'), false));
  PRINT_FORMATS.forEach((f) => formatButton(f, $('formatsPrint'), true));

  $('copySvg').addEventListener('click', () => run('Kopiowanie', async () => {
    await navigator.clipboard.writeText(new TextDecoder().decode(await exportFormat('svg')));
    return 'Skopiowano kod SVG do schowka.';
  }));

  $('zip').addEventListener('click', () => run('Tworzenie paczki ZIP', async () => {
    const files = [];
    const enc = new TextEncoder();
    const add = async (name, id, over) => { if (!formatAvailable(id)) files.push({ name, bytes: await exportFormat(id, over) }); };
    if (isFile()) {
      for (const f of FORMATS) if (f.id !== 'ico') await add(`${baseName()}.${f.ext}`, f.id);
      for (const f of PRINT_FORMATS) await add(`print-cmyk/${baseName()}_cmyk.${f.ext}`, f.id);
    } else {
      for (const layout of Object.keys(L.LAYOUTS)) {
        for (const f of FORMATS) if (f.id !== 'ico') await add(`${layout}/${baseName(layout)}.${f.ext}`, f.id, { layout });
        for (const f of PRINT_FORMATS) await add(`print-cmyk/${baseName(layout)}_cmyk.${f.ext}`, f.id, { layout });
      }
    }
    files.push({ name: 'favicon/favicon.ico', bytes: await exportFormat('ico') });
    files.push({ name: 'favicon/favicon.svg', bytes: await exportFormat('svg', faviconOver()) });
    const touchBg = isFile() ? (state.transparent ? '#FFFFFF' : state.background) : state.mark;
    const touch = faviconOver({ transparent: false, background: touchBg, radius: 0, padding: 12 });
    files.push({ name: 'favicon/apple-touch-icon.png', bytes: await canvasBytes(await drawCanvas(180, touch), 'png') });
    files.push({ name: 'favicon/icon-192.png', bytes: await canvasBytes(await drawCanvas(192, faviconOver()), 'png') });
    files.push({ name: 'favicon/icon-512.png', bytes: await canvasBytes(await drawCanvas(512, faviconOver()), 'png') });
    const settings = Object.assign({ file: file ? file.name : null }, state);
    files.push({ name: 'settings.json', bytes: enc.encode(JSON.stringify(settings, null, 2)) });
    download(`${isFile() ? baseName() : `logo_${state.preset || 'custom'}`}.zip`, L.toZIP(files), MIME.zip);
    return `Gotowe: ${files.length} plików w paczce ZIP.`;
  }));

  const themeBtn = $('themeToggle');
  themeBtn.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeBtn.textContent = dark ? 'Tryb jasny' : 'Tryb ciemny';
  });

  // ─── Helpers ──────────────────────────────────────────────────────────────
  function download(name, bytes, type) {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function run(label, fn) {
    const status = $('status');
    status.textContent = `${label}…`;
    try {
      const msg = await fn();
      status.textContent = msg || 'Gotowe.';
    } catch (err) {
      status.textContent = `Błąd: ${err.message}`;
    }
  }

  const fmtSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} kB`);

  // Keyed list sync: rebuild rows only when the set of keys changes,
  // otherwise update values (keeps focus while typing).
  function syncRows(container, entries, build, update) {
    const sig = entries.map((e) => e.key).join('|');
    if (container.dataset.sig !== sig) {
      container.innerHTML = '';
      entries.forEach((e) => container.appendChild(build(e)));
      container.dataset.sig = sig;
    }
    Array.from(container.children).forEach((row, i) => update(row, entries[i]));
  }

  function colorField(e) {
    const row = document.createElement('div');
    row.className = 'lg-color';
    const id = `col-${Math.random().toString(36).slice(2, 8)}`;
    row.innerHTML =
      `<input type="color" class="lg-color__swatch" aria-label="${e.label}: kolor">` +
      `<label class="lg-color__label" for="${id}">${e.label}</label>` +
      `<input class="input input--sm lg-color__hex" id="${id}" maxlength="7" spellcheck="false">`;
    const [sw, , hex] = row.children;
    row._entry = e;
    sw.addEventListener('input', () => row._entry.set(sw.value.toUpperCase()));
    hex.addEventListener('change', () => {
      const v = normHex(hex.value);
      if (v) row._entry.set(v); else hex.value = row._entry.hex;
    });
    return row;
  }
  function updateColorField(row, e) {
    row._entry = e;
    const [sw, , hex] = row.children;
    sw.value = e.hex;
    if (document.activeElement !== hex) hex.value = e.hex;
  }

  function mapRow(e) {
    const row = document.createElement('div');
    row.className = 'lg-map__row';
    const orig = document.createElement('span');
    orig.className = 'lg-map__orig';
    orig.title = `Oryginalny kolor ${e.orig}`;
    orig.style.backgroundColor = e.orig;
    const arrow = document.createElement('span');
    arrow.className = 'lg-map__arrow';
    arrow.textContent = '→';
    arrow.setAttribute('aria-hidden', 'true');
    const field = colorField(Object.assign({}, e, { label: `Zamiast ${e.orig}` }));
    row.append(orig, arrow, field);
    return row;
  }
  function updateMapRow(row, e) {
    updateColorField(row.children[2], Object.assign({}, e, { label: `Zamiast ${e.orig}` }));
  }

  function cmykRow(e) {
    const row = document.createElement('div');
    row.className = 'lg-cmyk__row';
    const inputs = ['C', 'M', 'Y', 'K'].map((ch, i) =>
      `<label class="lg-cmyk__field"><span class="lg-cmyk__ch">${ch}</span>` +
      `<input class="input input--sm lg-cmyk__input" type="number" min="0" max="100" step="1" data-i="${i}" aria-label="${e.label} ${ch} %"></label>`).join('');
    row.innerHTML =
      `<span class="lg-cmyk__swatch" title="Przybliżony podgląd koloru CMYK"></span>` +
      `<span class="lg-cmyk__name"><span class="lg-cmyk__label"></span><span class="lg-cmyk__mode"></span></span>` +
      `<div class="lg-cmyk__inputs">${inputs}</div>`;
    row._entry = e;
    row.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => {
      const en = row._entry;
      const vals = Array.from(row.querySelectorAll('input')).map((x) => Math.min(100, Math.max(0, Math.round(+x.value || 0))));
      set({ [en.store]: Object.assign({}, state[en.store], { [en.key]: vals }) });
    }));
    return row;
  }
  function updateCmykRow(row, e) {
    row._entry = e;
    const manual = !!manualCmyk(e);
    const vals = cmykFor(e);
    row.querySelectorAll('input').forEach((inp, i) => { if (document.activeElement !== inp) inp.value = vals[i]; });
    row.querySelector('.lg-cmyk__label').textContent = e.label;
    row.querySelector('.lg-cmyk__swatch').style.backgroundColor = L.cmykToHex(vals);
    row.querySelector('.lg-cmyk__mode').textContent = manual ? ' · ręcznie' : ' · auto';
    row.classList.toggle('is-manual', manual);
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  function render() {
    const fileMode = isFile();
    document.querySelectorAll('.lg-segment__item').forEach((b) =>
      b.setAttribute('aria-checked', String(b.dataset.source === state.source)));
    $('fileControls').hidden = !fileMode;
    $('builtinControls').hidden = fileMode;

    // Own file panel
    $('fileInfo').hidden = !file;
    $('fileOpts').hidden = !file;
    $('dropTitle').textContent = file ? 'Wgraj inny plik (przeciągnij albo kliknij)' : 'Przeciągnij plik z logo albo kliknij, aby wybrać';
    if (file) {
      $('fileName').textContent = file.name;
      $('fileMeta').textContent = file.kind === 'svg'
        ? `SVG · wektor · ${file.data.colors.length} kolor(y) · ${fmtSize(file.size)}`
        : `${file.data.width} × ${file.data.height} px · raster · ${fmtSize(file.size)}`;
      const warns = file.data.warnings || [];
      $('fileWarnings').hidden = !warns.length;
      $('warnList').innerHTML = '';
      warns.forEach((w) => { const li = document.createElement('li'); li.textContent = w; $('warnList').appendChild(li); });
      $('mono').checked = state.mono;
      $('trim').checked = state.trim;
      $('removeWhite').checked = state.removeWhite;
      $('removeWhiteWrap').hidden = file.kind !== 'raster';
      $('rasterColorNote').hidden = !(file.kind === 'raster' && !state.mono);
      const entries = colorEntries();
      syncRows($('monoColor'), state.mono ? entries : [], colorField, updateColorField);
      syncRows($('colorMap'), state.mono || file.kind !== 'svg' ? [] : entries, mapRow, updateMapRow);
      $('mapReset').hidden = file.kind !== 'svg' || (!state.mono && !Object.keys(state.map).length);
    }

    // built-in logo panel
    if (!fileMode) {
      $('layout').value = state.layout;
      $('knockout').checked = state.knockout;
      $('radius').value = state.radius;
      $('radiusOut').textContent = state.radius >= 16 ? 'koło' : state.radius;
      syncRows($('builtinColors'), colorEntries(), colorField, updateColorField);
      const disabled = {
        symbol: state.knockout || state.layout === 'wordmark',
        mark: state.layout === 'wordmark',
        wordmark: state.layout === 'mark',
      };
      Array.from($('builtinColors').children).forEach((row) => row.classList.toggle('is-disabled', !!disabled[row._entry.key]));
      presetsEl.querySelectorAll('.lg-preset').forEach((b) =>
        b.setAttribute('aria-checked', String(b.dataset.preset === state.preset)));
    }

    // Shared
    $('transparent').checked = state.transparent;
    syncRows($('bgColor'), [bgEntry()], colorField, updateColorField);
    $('bgColor').classList.toggle('is-muted', state.transparent);
    $('padding').value = state.padding;
    $('paddingOut').textContent = `${state.padding}%`;
    $('width').value = state.width;
    syncRows($('cmykRows'), hasSource() ? colorEntries().concat(state.transparent ? [] : [bgEntry()]) : [], cmykRow, updateCmykRow);
    $('cmykRasterNote').hidden = !(isRaster() && !state.mono);

    // Preview
    const preview = $('preview');
    $('emptyState').hidden = hasSource();
    preview.hidden = !hasSource();
    preview.innerHTML = '';
    if (hasSource()) {
      let ratio;
      if (isRaster()) {
        const fr = rasterFrame();
        ratio = fr.width / fr.height;
        drawCanvas(Math.min(1200, Math.max(200, Math.round(fr.width))), {}).then((c) => {
          c.className = 'lg-stage__canvas';
          preview.innerHTML = '';
          preview.appendChild(c);
        });
      } else {
        const scene = sceneOf();
        ratio = scene.width / scene.height;
        preview.innerHTML = L.toSVG(scene);
      }
      preview.className = 'lg-stage__logo' + (ratio < 1.4 ? (ratio < 1.05 ? ' is-mark' : ' is-stacked') : '');
      const h = Math.round(state.width / ratio);
      $('dims').textContent = `${state.width} × ${h} px · proporcje ${ratio.toFixed(2)}:1`;
    } else {
      $('dims').textContent = '';
    }

    // Export availability
    document.querySelectorAll('.lg-format').forEach((b) => {
      const reason = formatAvailable(b.dataset.id);
      b.disabled = !!reason;
      const desc = b.querySelector('.lg-format__desc');
      desc.textContent = reason && hasSource() ? reason : desc.dataset.desc;
      if (isRaster() && b.dataset.id.startsWith('pdf')) desc.textContent = 'Obraz osadzony w PDF' + (b.dataset.id.endsWith('cmyk') ? ' (CMYK)' : '');
    });
    $('zip').disabled = !hasSource();
    $('copySvg').disabled = !hasSource();
    $('widthHelp').textContent = isRaster()
      ? `Plik źródłowy ma ${file.data.width} px szerokości. Większe rozmiary będą rozmyte. PDF zawiera obraz w oryginalnej rozdzielczości.`
      : 'PDF i EPS są wektorowe: skalują się bez utraty jakości. Plik ICO zawiera ' + (fileMode ? 'logo wpasowane w kwadrat' : 'sam znak') + ' w rozmiarach 16, 32 i 48 px.';
    $('zipHelp').textContent = fileMode
      ? 'Paczka ZIP: logo we wszystkich formatach, PDF i EPS w CMYK oraz zestaw favicon (ICO, SVG, 180, 192, 512 px).'
      : 'Paczka ZIP: każdy układ w każdym formacie (także PDF i EPS w CMYK) i zestaw favicon (ICO, SVG, 180, 192, 512 px).';
  }

  render();
  restoreFile();
})();
